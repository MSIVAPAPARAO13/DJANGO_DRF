from rest_framework import serializers
from .models import Blog, Comment


class CommentSerializer(serializers.ModelSerializer):
    blog_title = serializers.CharField(source='blog.blog_title', read_only=True)

    class Meta:
        model = Comment
        fields = ['id', 'blog', 'blog_title', 'comment_text']

    def validate_comment_text(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('Comment text cannot be blank.')
        return cleaned


class BlogSerializer(serializers.ModelSerializer):
    comments = CommentSerializer(many=True, read_only=True)
    comment_count = serializers.SerializerMethodField()

    class Meta:
        model = Blog
        fields = ['id', 'blog_title', 'blog_body', 'comment_count', 'comments']

    def get_comment_count(self, obj):
        # Uses prefetched comments cache when available, avoiding extra queries.
        return len(obj.comments.all())

    def validate_blog_title(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('Blog title cannot be blank.')
        return cleaned

    def validate_blog_body(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('Blog body cannot be blank.')
        return cleaned