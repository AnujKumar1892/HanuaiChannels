from rest_framework import serializers
from .models import ChatMessage
from accounts.serializers import UserSerializer


class ChatMessageSerializer(serializers.ModelSerializer):
    sender = UserSerializer(read_only=True)
    channel_name = serializers.CharField(source='channel.name', read_only=True)
    channel_slug = serializers.CharField(source='channel.slug', read_only=True)
    file_url = serializers.SerializerMethodField()
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = ChatMessage
        fields = [
            'id', 'sender', 'message', 'file_url', 'image_url',
            'channel', 'channel_name', 'channel_slug',
            'is_edited', 'is_delivered', 'is_seen', 'is_deleted_for_everyone',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['sender', 'created_at', 'updated_at']

    def get_file_url(self, obj):
        if obj.file:
            return obj.file.url
        return None

    def get_image_url(self, obj):
        if obj.image:
            return obj.image.url
        return None


class MessageCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChatMessage
        fields = ['message']
