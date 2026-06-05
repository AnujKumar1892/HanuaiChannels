import json
import logging
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.utils import timezone
from django.contrib.auth import get_user_model

logger = logging.getLogger(__name__)

from chat.models import ChatMessage
from channels_app.models import TeamChannel
from notifications.models import Notification

User = get_user_model()

online_users = {}


@database_sync_to_async
def get_channel_by_slug(slug):
    return TeamChannel.objects.get(slug=slug)


@database_sync_to_async
def create_notification(user, ntype, title, body, channel=None, message=None):
    return Notification.objects.create(
        user=user, type=ntype, title=title,
        body=body, channel=channel, message=message
    )


@database_sync_to_async
def get_unread_count(user_id):
    return Notification.objects.filter(user_id=user_id, is_read=False).count()


@database_sync_to_async
def check_membership(channel_obj, user):
    if user.role == 'admin':
        return True
    return channel_obj.members.filter(id=user.id).exists()


@database_sync_to_async
def save_message(channel_obj, user, message, file_url=None, file_name=None, is_image=False):
    msg = ChatMessage.objects.create(
        channel=channel_obj,
        sender=user,
        message=message,
        is_delivered=True
    )
    if file_url:
        if is_image:
            msg.image.name = file_url.split('/media/')[-1] if '/media/' in file_url else file_url
        else:
            msg.file.name = file_url.split('/media/')[-1] if '/media/' in file_url else file_url
        msg.save()
    return msg


@database_sync_to_async
def get_online_users_for_channel(channel_id):
    return list(online_users.get(channel_id, set()))


class ChatConsumer(AsyncWebsocketConsumer):

    async def connect(self):
        self.slug = self.scope['url_route']['kwargs']['slug']
        self.channel_obj = await get_channel_by_slug(self.slug)
        self.channel_id = self.channel_obj.id
        self.room_group_name = f'chat_{self.channel_id}'
        self.user_notification_group = f'user_notifications_{self.scope["user"].id}'
        self.user_id = self.scope["user"].id
        self.username = self.scope["user"].username

        await self.channel_layer.group_add(
            self.room_group_name, self.channel_name
        )
        await self.channel_layer.group_add(
            self.user_notification_group, self.channel_name
        )

        await self.accept()
        logger.info(f"[ChatConsumer] Connected: user={self.username}, slug={self.slug}, room={self.room_group_name}, channel_name={self.channel_name}")

        await self.update_last_seen()

        if self.channel_id not in online_users:
            online_users[self.channel_id] = set()
        online_users[self.channel_id].add(self.user_id)

        await self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'presence_update',
                'user_id': self.user_id,
                'username': self.username,
                'action': 'online',
            }
        )

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(
            self.room_group_name, self.channel_name
        )
        await self.channel_layer.group_discard(
            self.user_notification_group, self.channel_name
        )

        await self.update_last_seen()

        if self.channel_id in online_users:
            online_users[self.channel_id].discard(self.user_id)
            if not online_users[self.channel_id]:
                del online_users[self.channel_id]

        await self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'presence_update',
                'user_id': self.user_id,
                'username': self.username,
                'action': 'offline',
            }
        )

    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
        except json.JSONDecodeError:
            await self.send(text_data=json.dumps({
                'type': 'error',
                'message': 'Invalid message format',
            }))
            return

        event_type = data.get('type')
        logger.info(f"[ChatConsumer] receive: type={event_type}, data={data}")

        if event_type == 'typing':
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'typing_status',
                    'sender': data.get('sender'),
                    'sender_id': data.get('sender_id'),
                    'is_typing': data.get('is_typing'),
                }
            )
            return

        if event_type == 'seen':
            message_id = data.get('message_id')
            if message_id:
                await self.mark_message_seen(message_id)
                await self.channel_layer.group_send(
                    self.room_group_name, {'type': 'message_seen', 'message_id': message_id}
                )
            return

        message = data.get('message')
        if message:
            try:
                is_member = await check_membership(self.channel_obj, self.scope['user'])
                if not is_member:
                    await self.send(text_data=json.dumps({
                        'type': 'error',
                        'message': 'You are not a member of this channel',
                    }))
                    return

                saved_message = await self.save_message_helper(message)
                logger.info(f"[ChatConsumer] message saved: id={saved_message.id}, text='{saved_message.message}'")

                # Echo back to sender directly (guaranteed delivery)
                echo_payload = {
                    'type': 'message',
                    'message': saved_message.message or '',
                    'sender': saved_message.sender.username,
                    'sender_id': saved_message.sender.id,
                    'message_id': saved_message.id,
                }
                await self.send(text_data=json.dumps(echo_payload))
                logger.info(f"[ChatConsumer] direct echo sent to sender for msg_id={saved_message.id}")

                # Broadcast to all group members (including sender, frontend deduplicates)
                await self.channel_layer.group_send(
                    self.room_group_name,
                    {
                        'type': 'chat_message',
                        'message': saved_message.message or '',
                        'sender': saved_message.sender.username,
                        'sender_id': saved_message.sender.id,
                        'message_id': saved_message.id,
                    }
                )
                logger.info(f"[ChatConsumer] group_send chat_message done for msg_id={saved_message.id}")

                await self.notify_channel_members(saved_message)
            except Exception as e:
                logger.error(f"[ChatConsumer] Error in receive: {e}", exc_info=True)
                await self.send(text_data=json.dumps({
                    'type': 'error',
                    'message': f'Server error: {str(e)}',
                }))

    @database_sync_to_async
    def save_message_helper(self, message):
        return ChatMessage.objects.create(
            channel=self.channel_obj,
            sender=self.scope['user'],
            message=message,
            is_delivered=True
        )

    @database_sync_to_async
    def mark_message_seen(self, message_id):
        ChatMessage.objects.filter(
            id=message_id, is_seen=False
        ).exclude(
            sender=self.scope['user']
        ).update(
            is_seen=True, is_delivered=True, seen_at=timezone.now()
        )

    async def notify_channel_members(self, msg):
        members = await self.get_channel_members_list()
        sender = self.scope['user']
        channel_name = self.channel_obj.name

        all_admins = await self.get_admin_users()
        notified_ids = {m.id for m in members} | {sender.id}
        for admin in all_admins:
            if admin.id not in notified_ids:
                members.append(admin)
                notified_ids.add(admin.id)

        for member in members:
            if member.id == sender.id:
                continue
            await create_notification(
                user=member,
                ntype='message',
                title=f"New message in #{channel_name}",
                body=msg.message[:200] if msg.message else '',
                channel=self.channel_obj,
                message=msg
            )
            await self.channel_layer.group_send(
                f'user_notifications_{member.id}',
                {
                    'type': 'notification_event',
                    'ntype': 'message',
                    'title': f"New message in #{channel_name}",
                    'body': msg.message[:200] if msg.message else '',
                    'channel': channel_name,
                    'channel_slug': self.slug,
                    'sender': sender.username,
                    'message_id': msg.id,
                }
            )

    @database_sync_to_async
    def get_channel_members_list(self):
        return list(self.channel_obj.members.all())

    @database_sync_to_async
    def get_admin_users(self):
        return list(User.objects.filter(role__in=['admin', 'management']))

    @database_sync_to_async
    def update_last_seen(self):
        User.objects.filter(id=self.user_id).update(last_seen=timezone.now())

    async def chat_message(self, event):
        payload = {
            'type': 'message',
            'message': event['message'],
            'sender': event['sender'],
            'sender_id': event['sender_id'],
            'message_id': event['message_id'],
        }
        if event.get('file_url'):
            payload['file_url'] = event['file_url']
            payload['file_name'] = event['file_name']
            payload['is_image'] = event['is_image']
        if event.get('is_broadcast'):
            payload['is_broadcast'] = True
        logger.info(f"[ChatConsumer] chat_message handler: sending to ws, msg_id={event.get('message_id')}")
        await self.send(text_data=json.dumps(payload))

    async def typing_status(self, event):
        await self.send(text_data=json.dumps({
            'type': 'typing',
            'sender': event['sender'],
            'sender_id': event['sender_id'],
            'is_typing': event['is_typing'],
        }))

    async def message_seen(self, event):
        await self.send(text_data=json.dumps({
            'type': 'seen',
            'message_id': event['message_id'],
        }))

    async def presence_update(self, event):
        await self.send(text_data=json.dumps({
            'type': 'presence',
            'user_id': event['user_id'],
            'username': event['username'],
            'action': event['action'],
        }))

    async def notification_event(self, event):
        logger.info(f"[ChatConsumer] notification_event for {self.username}: {event.get('title')}")
        await self.send(text_data=json.dumps({
            'type': 'notification',
            'ntype': event['ntype'],
            'title': event['title'],
            'body': event['body'],
            'channel': event['channel'],
            'channel_slug': event['channel_slug'],
            'sender': event['sender'],
            'message_id': event['message_id'],
        }))


class NotificationConsumer(AsyncWebsocketConsumer):

    async def connect(self):
        self.user = self.scope['user']
        if self.user.is_anonymous:
            await self.close()
            return

        self.notification_group = f'user_notifications_{self.user.id}'
        await self.channel_layer.group_add(
            self.notification_group, self.channel_name
        )
        await self.accept()
        logger.info(f"[NotificationConsumer] Connected: user={self.user.username}, group={self.notification_group}")

        unread_count = await get_unread_count(self.user.id)
        await self.send(text_data=json.dumps({
            'type': 'unread_count',
            'count': unread_count,
        }))

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(
            self.notification_group, self.channel_name
        )

    async def receive(self, text_data):
        data = json.loads(text_data)
        if data.get('type') == 'mark_read':
            nid = data.get('notification_id')
            await self.mark_notifications_read(nid)
            count = await get_unread_count(self.user.id)
            await self.send(text_data=json.dumps({
                'type': 'unread_count',
                'count': count,
            }))

    @database_sync_to_async
    def mark_notifications_read(self, notification_id=None):
        qs = Notification.objects.filter(user=self.user, is_read=False)
        if notification_id:
            qs = qs.filter(id=notification_id)
        qs.update(is_read=True)

    async def notification_event(self, event):
        logger.info(f"[NotificationConsumer] notification_event for {self.user.username}: {event.get('title')}")
        await self.send(text_data=json.dumps({
            'type': 'notification',
            'ntype': event['ntype'],
            'title': event['title'],
            'body': event['body'],
            'channel': event['channel'],
            'channel_slug': event['channel_slug'],
            'sender': event['sender'],
            'message_id': event['message_id'],
        }))

    async def unread_count(self, event):
        await self.send(text_data=json.dumps({
            'type': 'unread_count',
            'count': event['count'],
        }))
