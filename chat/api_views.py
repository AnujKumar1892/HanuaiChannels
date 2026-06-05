from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404
from django.utils import timezone
import os
from .models import ChatMessage
from .serializers import ChatMessageSerializer
from channels_app.models import TeamChannel
from notifications.models import Notification
from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync


class IsChannelMemberPermission(permissions.BasePermission):
    def has_permission(self, request, view):
        channel_slug = view.kwargs.get('slug')
        if not channel_slug:
            return True
        try:
            channel = TeamChannel.objects.get(slug=channel_slug)
            if request.user.role == 'admin':
                return True
            return channel.members.filter(id=request.user.id).exists()
        except TeamChannel.DoesNotExist:
            return False


class MessageListView(generics.ListAPIView):
    serializer_class = ChatMessageSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        slug = self.kwargs['slug']
        channel = get_object_or_404(TeamChannel, slug=slug)
        user = self.request.user

        if user.role != 'admin' and not channel.members.filter(id=user.id).exists():
            return ChatMessage.objects.none()

        return ChatMessage.objects.filter(
            channel=channel,
            is_deleted_for_everyone=False
        ).exclude(deleted_for=user).select_related('sender', 'channel').order_by('created_at')


class MessageCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, slug):
        channel = get_object_or_404(TeamChannel, slug=slug)
        user = request.user

        if user.role == 'employee' and not channel.members.filter(id=user.id).exists():
            return Response({'error': 'Not a member'}, status=status.HTTP_403_FORBIDDEN)

        message = request.data.get('message', '').strip()
        if not message:
            return Response({'error': 'Message required'}, status=status.HTTP_400_BAD_REQUEST)

        chat_message = ChatMessage.objects.create(
            channel=channel,
            sender=user,
            message=message,
            is_delivered=True,
        )
        serializer = ChatMessageSerializer(chat_message)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class MessageEditView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, message_id):
        message = get_object_or_404(ChatMessage, id=message_id)
        if message.sender != request.user:
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        if message.is_deleted_for_everyone:
            return Response({'error': 'Message deleted'}, status=status.HTTP_400_BAD_REQUEST)

        new_text = request.data.get('message', '').strip()
        if not new_text:
            return Response({'error': 'Message required'}, status=status.HTTP_400_BAD_REQUEST)

        message.message = new_text
        message.is_edited = True
        message.save()
        serializer = ChatMessageSerializer(message)
        return Response(serializer.data)


class MessageDeleteForMeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, message_id):
        message = get_object_or_404(ChatMessage, id=message_id)
        message.deleted_for.add(request.user)
        return Response({'success': True})


class MessageDeleteForEveryoneView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, message_id):
        message = get_object_or_404(ChatMessage, id=message_id)
        if message.sender != request.user and request.user.role != 'admin':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)

        message.is_deleted_for_everyone = True
        message.message = "This message was deleted"
        message.file = None
        message.image = None
        message.save()
        return Response({'success': True})


class MessageHistoryView(generics.ListAPIView):
    serializer_class = ChatMessageSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        channel_slug = self.request.query_params.get('channel')
        search = self.request.query_params.get('search', '')
        days = self.request.query_params.get('days', '')

        qs = ChatMessage.objects.filter(
            is_deleted_for_everyone=False
        ).exclude(deleted_for=user).select_related('sender', 'channel')

        if user.role == 'admin':
            pass
        elif user.role == 'management':
            qs = qs.exclude(channel__slug='admin')
        else:
            qs = qs.filter(channel__in=user.team_channels.all())

        if channel_slug and channel_slug != 'all':
            qs = qs.filter(channel__slug=channel_slug)
        if search:
            qs = qs.filter(message__icontains=search)
        if days:
            try:
                from datetime import timedelta
                qs = qs.filter(created_at__gte=timezone.now() - timedelta(days=int(days)))
            except ValueError:
                pass

        return qs.order_by('-created_at')[:100]


class UploadFileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, slug):
        channel = get_object_or_404(TeamChannel, slug=slug)
        user = request.user

        if user.role == 'employee' and not channel.members.filter(id=user.id).exists():
            return Response({'error': 'Not a member'}, status=status.HTTP_403_FORBIDDEN)

        uploaded_file = request.FILES.get('file')
        if not uploaded_file:
            return Response({'error': 'File required'}, status=status.HTTP_400_BAD_REQUEST)

        message_text = request.data.get('message', '').strip()

        msg = ChatMessage.objects.create(
            channel=channel, sender=user,
            message=message_text or '', is_delivered=True
        )

        ext = os.path.splitext(uploaded_file.name)[1].lower()
        image_exts = {'.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'}
        if ext in image_exts:
            msg.image = uploaded_file
        else:
            msg.file = uploaded_file
        msg.save()

        file_url = msg.file.url if msg.file else msg.image.url
        async_to_sync(get_channel_layer().group_send)(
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

        return Response({
            'success': True,
            'message_id': msg.id,
            'file_url': file_url,
            'file_name': uploaded_file.name,
            'is_image': ext in image_exts,
        })
