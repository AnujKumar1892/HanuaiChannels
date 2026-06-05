import json
import os
import re
from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.http import JsonResponse, HttpResponse
from django.utils.text import slugify
from django.views.decorators.http import require_POST
from django.views.decorators.csrf import csrf_exempt
from django.conf import settings
from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync

from channels_app.models import TeamChannel
from chat.models import ChatMessage
from accounts.models import CustomUser
from notifications.models import Notification


def _member_subtitle(members, request_user):
    """Formats member names like WhatsApp: 'You, Priya, Arjun' or 'You, Priya, +5'."""
    names = []
    for m in members:
        if m.id == request_user.id:
            names.append('You')
        else:
            names.append(m.username.capitalize())
    if len(names) <= 5:
        return ', '.join(names)
    return ', '.join(names[:4]) + ', +' + str(len(names) - 4)


def login_view(request):
    if request.user.is_authenticated:
        if hasattr(request, '_st'):
            return redirect(f'/?_st={request._st}')
        return redirect('dashboard_home')

    if request.method == 'POST':
        username = request.POST.get('username')
        password = request.POST.get('password')
        user = authenticate(request, username=username, password=password)
        if user is not None:
            login(request, user)
            if hasattr(request, '_st'):
                return redirect(f'/?_st={request._st}')
            return redirect('dashboard_home')
        else:
            messages.error(request, 'Invalid username or password')

    return render(request, 'dashboard/login.html')


@login_required
def dashboard_home(request):
    user = request.user

    if user.role == 'admin':
        channels = TeamChannel.objects.exclude(slug__startswith='dm-')
    elif user.role == 'management':
        channels = TeamChannel.objects.exclude(slug='admin').exclude(slug__startswith='dm-')
    else:
        channels = user.team_channels.exclude(slug__in=['admin', 'management']).exclude(slug__startswith='dm-')
    first_channel = channels.first()
    if first_channel:
        return redirect('channel_detail', slug=first_channel.slug)
    return redirect('channel_detail', slug='general') if channels.filter(slug='general').exists() else render(request, 'dashboard/home.html', {'channels': channels})


@login_required
def channel_detail(request, slug):
    user = request.user

    # Handle DM channels - create on demand if needed
    if slug.startswith('dm-'):
        parts = slug.split('-')
        if len(parts) == 3:
            try:
                uid1 = int(parts[1])
                uid2 = int(parts[2])
                ch, created = TeamChannel.objects.get_or_create(
                    slug=slug,
                    defaults={'name': f'DM-{uid1}-{uid2}'}
                )
                if created:
                    ch.members.add(uid1, uid2)
                active_channel = ch
                # Set display name to the other user's name
                me = request.user
                other_id = uid2 if uid1 == me.id else uid1
                try:
                    other_user = CustomUser.objects.get(id=other_id)
                    active_channel.name = other_user.get_full_name() or other_user.username.capitalize()
                except CustomUser.DoesNotExist:
                    pass
            except (ValueError, IndexError):
                return redirect('dashboard_home')
        else:
            return redirect('dashboard_home')
    else:
        active_channel = get_object_or_404(TeamChannel, slug=slug)
        if user.role != 'admin' and active_channel.slug == 'admin':
            return redirect('dashboard_home')
        if user.role not in ['admin', 'management'] and active_channel.slug == 'management':
            return redirect('dashboard_home')

    if user.role == 'admin':
        channels = TeamChannel.objects.exclude(slug__startswith='dm-')
        all_users = CustomUser.objects.all()
    elif user.role == 'management':
        channels = TeamChannel.objects.exclude(slug='admin').exclude(slug__startswith='dm-')
        all_users = CustomUser.objects.exclude(role='admin')
    else:
        channels = user.team_channels.exclude(slug__in=['admin', 'management']).exclude(slug__startswith='dm-')
        all_users = CustomUser.objects.exclude(role='admin')

    messages_list = ChatMessage.objects.filter(
        channel=active_channel,
        is_deleted_for_everyone=False
    ).exclude(deleted_for=request.user).select_related('sender')

    channel_members = active_channel.members.all()

    unread_map = {}
    for ch in channels:
        unread_map[ch.slug] = Notification.objects.filter(
            user=user, channel=ch, is_read=False
        ).count()

    context = {
        'channels': channels,
        'all_users_json': json.dumps([{'id': u.id, 'username': u.username, 'role': u.role, 'initial': u.username[0].upper(), 'email': u.email or '', 'department': u.department or '', 'about': u.about or '', 'profile_pic_url': u.profile_pic_url(), 'last_seen': u.last_seen.isoformat() if u.last_seen else None} for u in all_users]),
        'channels_json': json.dumps([{'name': c.name, 'slug': c.slug, 'description': c.description or '', 'profile_pic_url': c.profile_pic_url, 'member_count': c.members.count(), 'unread': unread_map.get(c.slug, 0)} for c in channels]),
        'active_channel': active_channel,
        'messages': messages_list,
        'channel_members': channel_members,
        'member_subtitle': _member_subtitle(channel_members, request.user),
        'unread_map_json': json.dumps(unread_map),
        'MEDIA_URL': settings.MEDIA_URL,
    }

    return render(request, 'dashboard/channel_detail.html', context)


@login_required
@require_POST
def create_channel(request):
    if request.user.role != 'admin':
        return JsonResponse({'error': 'Unauthorized'}, status=403)

    name = request.POST.get('name', '').strip()
    description = request.POST.get('description', '').strip()
    if name:
        channel = TeamChannel.objects.create(
            name=name,
            slug=slugify(name),
            description=description
        )
        return JsonResponse({'success': True, 'slug': channel.slug, 'name': channel.name})
    return JsonResponse({'error': 'Name required'}, status=400)


@login_required
@require_POST
def edit_channel(request, slug):
    if request.user.role != 'admin':
        return JsonResponse({'error': 'Unauthorized'}, status=403)

    channel = get_object_or_404(TeamChannel, slug=slug)
    if channel.slug in ['admin', 'management']:
        return JsonResponse({'error': 'Cannot edit protected channels'}, status=403)

    name = request.POST.get('name', '').strip()
    description = request.POST.get('description', '').strip()
    if name:
        channel.name = name
        channel.slug = slugify(name)
        channel.description = description
        channel.save()
        return JsonResponse({'success': True, 'slug': channel.slug, 'name': channel.name})
    return JsonResponse({'error': 'Name required'}, status=400)


@login_required
@require_POST
def delete_channel(request, slug):
    if request.user.role != 'admin':
        return JsonResponse({'error': 'Unauthorized'}, status=403)

    channel = get_object_or_404(TeamChannel, slug=slug)
    if channel.slug in ['admin', 'management']:
        return JsonResponse({'error': 'Cannot delete protected channels'}, status=403)

    channel.delete()
    return JsonResponse({'success': True})


@login_required
@require_POST
def manage_channel_users(request, slug):
    if request.user.role != 'admin':
        return JsonResponse({'error': 'Unauthorized'}, status=403)

    channel = get_object_or_404(TeamChannel, slug=slug)
    data = json.loads(request.body)
    user_ids = data.get('user_ids', [])
    action = data.get('action', 'set')

    if action == 'add':
        users = CustomUser.objects.filter(id__in=user_ids)
        channel.members.add(*users)
    elif action == 'remove':
        users = CustomUser.objects.filter(id__in=user_ids)
        channel.members.remove(*users)
    else:
        channel.members.set(user_ids)

    return JsonResponse({
        'success': True,
        'members': [
            {'id': u.id, 'username': u.username, 'role': u.role}
            for u in channel.members.all()
        ]
    })


@login_required
def channel_users_api(request, slug):
    channel = get_object_or_404(TeamChannel, slug=slug)
    members = channel.members.all()
    data = [
        {
            'id': u.id,
            'username': u.username,
            'role': u.role,
            'initial': u.username[0].upper()
        }
        for u in members
    ]
    return JsonResponse({'members': data})


@login_required
@require_POST
def broadcast_message(request):
    if request.user.role != 'admin':
        return JsonResponse({'error': 'Unauthorized'}, status=403)

    data = json.loads(request.body)
    message_text = data.get('message', '').strip()
    target = data.get('target', 'all')
    channel_slugs = data.get('channels', [])
    user_ids = data.get('user_ids', [])

    if not message_text:
        return JsonResponse({'error': 'Message required'}, status=400)

    channel_layer = get_channel_layer()
    created_messages = []

    if target == 'all':
        channels = TeamChannel.objects.all()
        for ch in channels:
            msg = ChatMessage.objects.create(
                channel=ch, sender=request.user,
                message=message_text, is_delivered=True
            )
            created_messages.append({
                'id': msg.id, 'channel': ch.slug, 'channel_name': ch.name
            })
            async_to_sync(channel_layer.group_send)(
                f'chat_{ch.id}',
                {
                    'type': 'chat_message',
                    'message': message_text,
                    'sender': request.user.username,
                    'sender_id': request.user.id,
                    'message_id': msg.id,
                    'is_broadcast': True,
                }
            )
            # Notify members
            for member in ch.members.exclude(id=request.user.id):
                Notification.objects.create(
                    user=member, type='broadcast',
                    title=f"Broadcast from {request.user.username}",
                    body=message_text[:200], channel=ch, message=msg
                )
                async_to_sync(channel_layer.group_send)(
                    f'user_notifications_{member.id}',
                    {
                        'type': 'notification_event',
                        'ntype': 'broadcast',
                        'title': f"Broadcast from {request.user.username}",
                        'body': message_text[:200],
                        'channel': ch.name,
                        'channel_slug': ch.slug,
                        'sender': request.user.username,
                        'message_id': msg.id,
                    }
                )
    elif target == 'selected' and channel_slugs:
        channels = TeamChannel.objects.filter(slug__in=channel_slugs)
        for ch in channels:
            msg = ChatMessage.objects.create(
                channel=ch, sender=request.user,
                message=message_text, is_delivered=True
            )
            created_messages.append({
                'id': msg.id, 'channel': ch.slug, 'channel_name': ch.name
            })
            async_to_sync(channel_layer.group_send)(
                f'chat_{ch.id}',
                {
                    'type': 'chat_message',
                    'message': message_text,
                    'sender': request.user.username,
                    'sender_id': request.user.id,
                    'message_id': msg.id,
                    'is_broadcast': True,
                }
            )
            for member in ch.members.exclude(id=request.user.id):
                Notification.objects.create(
                    user=member, type='broadcast',
                    title=f"Broadcast from {request.user.username}",
                    body=message_text[:200], channel=ch, message=msg
                )
                async_to_sync(channel_layer.group_send)(
                    f'user_notifications_{member.id}',
                    {
                        'type': 'notification_event',
                        'ntype': 'broadcast',
                        'title': f"Broadcast from {request.user.username}",
                        'body': message_text[:200],
                        'channel': ch.name,
                        'channel_slug': ch.slug,
                        'sender': request.user.username,
                        'message_id': msg.id,
                    }
                )
    elif target == 'user' and user_ids:
        for uid in user_ids:
            user_channel_slug = f'dm-{min(request.user.id, uid)}-{max(request.user.id, uid)}'
            ch, _ = TeamChannel.objects.get_or_create(
                slug=user_channel_slug,
                defaults={'name': f'DM-{min(request.user.id, uid)}-{max(request.user.id, uid)}'}
            )
            msg = ChatMessage.objects.create(
                channel=ch, sender=request.user,
                message=message_text, is_delivered=True
            )
            ch.members.add(request.user.id, uid)
            created_messages.append({
                'id': msg.id, 'channel': ch.slug, 'channel_name': ch.name
            })
            async_to_sync(channel_layer.group_send)(
                f'chat_{ch.id}',
                {
                    'type': 'chat_message',
                    'message': message_text,
                    'sender': request.user.username,
                    'sender_id': request.user.id,
                    'message_id': msg.id,
                }
            )
            target_user = CustomUser.objects.filter(id=uid).first()
            if target_user and target_user.id != request.user.id:
                Notification.objects.create(
                    user=target_user, type='message',
                    title=f"Message from {request.user.username}",
                    body=message_text[:200], channel=ch, message=msg
                )
                async_to_sync(channel_layer.group_send)(
                    f'user_notifications_{target_user.id}',
                    {
                        'type': 'notification_event',
                        'ntype': 'message',
                        'title': f"Message from {request.user.username}",
                        'body': message_text[:200],
                        'channel': ch.name,
                        'channel_slug': ch.slug,
                        'sender': request.user.username,
                        'message_id': msg.id,
                    }
                )

    return JsonResponse({'success': True, 'messages': created_messages})


@login_required
def message_history_api(request):
    user = request.user
    channel_slug = request.GET.get('channel')
    search = request.GET.get('search', '')
    days = request.GET.get('days', '')

    msgs = ChatMessage.objects.filter(
        is_deleted_for_everyone=False
    ).exclude(deleted_for=user).select_related('sender', 'channel')

    if user.role == 'admin':
        pass
    elif user.role == 'management':
        msgs = msgs.exclude(channel__slug='admin')
    else:
        msgs = msgs.filter(channel__in=user.team_channels.all())

    if channel_slug and channel_slug != 'all':
        msgs = msgs.filter(channel__slug=channel_slug)
    if search:
        msgs = msgs.filter(message__icontains=search)
    if days:
        from django.utils import timezone
        from datetime import timedelta
        try:
            msgs = msgs.filter(created_at__gte=timezone.now() - timedelta(days=int(days)))
        except ValueError:
            pass

    msgs = msgs.order_by('-created_at')[:100]

    data = [
        {
            'id': m.id,
            'message': m.message,
            'sender': m.sender.username,
            'sender_role': m.sender.role,
            'channel': m.channel.name,
            'channel_slug': m.channel.slug,
            'created_at': m.created_at.isoformat(),
            'is_edited': m.is_edited,
        }
        for m in msgs
    ]
    return JsonResponse({'messages': data})


@login_required
def notifications_api(request):
    user = request.user
    notifs = Notification.objects.filter(user=user)[:50]
    unread_count = Notification.objects.filter(user=user, is_read=False).count()
    data = [
        {
            'id': n.id,
            'type': n.type,
            'title': n.title,
            'body': n.body,
            'channel_slug': n.channel.slug if n.channel else None,
            'is_read': n.is_read,
            'created_at': n.created_at.isoformat(),
        }
        for n in notifs
    ]
    return JsonResponse({'notifications': data, 'unread_count': unread_count})


@login_required
@require_POST
def mark_notifications_read(request):
    data = json.loads(request.body)
    nid = data.get('notification_id')
    if nid:
        Notification.objects.filter(id=nid, user=request.user).update(is_read=True)
    else:
        Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
    return JsonResponse({'success': True})


@login_required
@require_POST
def clear_notifications(request):
    Notification.objects.filter(user=request.user).delete()
    return JsonResponse({'success': True})


@login_required
def delete_for_me(request, message_id):
    message = get_object_or_404(ChatMessage, id=message_id)
    message.deleted_for.add(request.user)
    return redirect('channel_detail', slug=message.channel.slug)


@login_required
def delete_for_everyone(request, message_id):
    message = get_object_or_404(ChatMessage, id=message_id)
    if message.sender == request.user or request.user.role == 'admin':
        message.is_deleted_for_everyone = True
        message.message = "This message was deleted"
        message.file = None
        message.image = None
        message.save()
    return redirect('channel_detail', slug=message.channel.slug)


@login_required
@require_POST
def edit_message(request, message_id):
    message = get_object_or_404(ChatMessage, id=message_id)
    if message.sender != request.user:
        return JsonResponse({'error': 'Unauthorized'}, status=403)
    if message.is_deleted_for_everyone:
        return JsonResponse({'error': 'Message deleted'}, status=400)

    data = json.loads(request.body)
    new_message = data.get('message', '').strip()
    if new_message:
        message.message = new_message
        message.is_edited = True
        message.save()
        return JsonResponse({'success': True})
    return JsonResponse({'error': 'Message required'}, status=400)


@login_required
@require_POST
def upload_file(request):
    channel_slug = request.POST.get('channel_slug', '').strip()
    message_text = request.POST.get('message', '').strip()
    uploaded_file = request.FILES.get('file')

    if not channel_slug or not uploaded_file:
        return JsonResponse({'error': 'Channel and file required'}, status=400)

    channel = get_object_or_404(TeamChannel, slug=channel_slug)
    user = request.user

    if user.role == 'employee' and user not in channel.members.all():
        return JsonResponse({'error': 'Not a member of this channel'}, status=403)

    msg = ChatMessage.objects.create(
        channel=channel, sender=user,
        message=message_text or '',
        is_delivered=True
    )

    ext = os.path.splitext(uploaded_file.name)[1].lower()
    image_exts = {'.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'}
    if ext in image_exts:
        msg.image = uploaded_file
    else:
        msg.file = uploaded_file
    msg.save()

    channel_layer = get_channel_layer()
    file_url = msg.file.url if msg.file else msg.image.url
    async_to_sync(channel_layer.group_send)(
        f'chat_{channel.id}',
        {
            'type': 'chat_message',
            'message': message_text or '',
            'sender': user.username,
            'sender_id': user.id,
            'message_id': msg.id,
            'file_url': file_url,
            'file_name': uploaded_file.name,
            'is_image': ext in image_exts,
        }
    )

    for member in channel.members.exclude(id=user.id):
        Notification.objects.create(
            user=member, type='message',
            title=f"File from {user.username}",
            body=message_text[:200] if message_text else uploaded_file.name,
            channel=channel, message=msg
        )

    return JsonResponse({
        'success': True,
        'message_id': msg.id,
        'file_url': file_url,
        'file_name': uploaded_file.name,
        'is_image': ext in image_exts,
    })


def logout_view(request):
    logout(request)
    return redirect('login')


@login_required
def update_profile(request):
    if request.content_type == 'application/json':
        data = json.loads(request.body)
        user_id = data.get('user_id')
        if user_id and request.user.role == 'admin':
            user = get_object_or_404(CustomUser, id=user_id)
        else:
            user = request.user
        email = data.get('email', '').strip()
        department = data.get('department', '').strip()
        about = data.get('about', '').strip()
        if email:
            user.email = email
        user.department = department if department else None
        user.about = about if about else None
        if request.user.role == 'admin' and data.get('role'):
            new_role = data.get('role')
            if new_role in ['admin', 'management', 'employee']:
                user.role = new_role
        user.save()
        return JsonResponse({'success': True, 'email': user.email or '', 'department': user.department or '', 'about': user.about or '', 'role': user.role})
    elif request.FILES.get('profile_pic'):
        user_id = request.POST.get('user_id')
        if user_id and request.user.role == 'admin':
            user = get_object_or_404(CustomUser, id=user_id)
        else:
            user = request.user
        user.profile_pic = request.FILES['profile_pic']
        user.save()
        return JsonResponse({'success': True, 'profile_pic_url': user.profile_pic_url()})
    return JsonResponse({'error': 'Invalid request'}, status=400)


@login_required
@require_POST
def upload_channel_pic(request, slug):
    if request.user.role != 'admin':
        return JsonResponse({'error': 'Unauthorized'}, status=403)
    channel = get_object_or_404(TeamChannel, slug=slug)
    if request.FILES.get('profile_pic'):
        channel.profile_pic = request.FILES['profile_pic']
        channel.save()
        return JsonResponse({'success': True, 'profile_pic_url': channel.profile_pic_url})
    return JsonResponse({'error': 'No file'}, status=400)


@login_required
def channel_shared_content(request, slug):
    channel = get_object_or_404(TeamChannel, slug=slug)
    messages_list = ChatMessage.objects.filter(channel=channel).order_by('-created_at')

    media, docs, links = [], [], []

    for msg in messages_list:
        if msg.image:
            media.append({
                'id': msg.id,
                'image_url': msg.image.url,
                'created_at': msg.created_at.isoformat(),
            })
        if msg.file:
            ext = os.path.splitext(msg.file.name)[1].lower()
            docs.append({
                'id': msg.id,
                'file_url': msg.file.url,
                'file_name': os.path.basename(msg.file.name),
                'file_ext': ext,
                'created_at': msg.created_at.isoformat(),
            })
        if msg.message:
            urls = re.findall(r'https?://[^\s]+', msg.message)
            for url in urls:
                links.append({
                    'id': msg.id,
                    'url': url,
                    'created_at': msg.created_at.isoformat(),
                })

    return JsonResponse({'media': media, 'docs': docs, 'links': links})

