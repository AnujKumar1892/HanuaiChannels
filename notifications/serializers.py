from rest_framework import serializers
from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    channel_slug = serializers.CharField(source='channel.slug', read_only=True)
    channel_name = serializers.CharField(source='channel.name', read_only=True)
    sender = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = [
            'id', 'type', 'title', 'body', 'channel', 'channel_slug',
            'channel_name', 'sender', 'is_read', 'created_at',
        ]

    def get_sender(self, obj):
        if obj.message:
            return obj.message.sender.username
        return None
