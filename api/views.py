
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import generics, status, viewsets
from rest_framework.decorators import api_view
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.response import Response

from blogs.models import Blog, Comment
from blogs.serializers import BlogSerializer, CommentSerializer
from employees.filters import EmployeeFilter
from employees.models import Employee
from students.models import Student

from .paginations import CustomPagination
from .serializers import EmployeeSerializer, StudentSerializer

STUDENT_ALLOWED_ORDERING = {
    'id', '-id',
    'student_id', '-student_id',
    'student_name', '-student_name',
    'branch', '-branch',
}


@api_view(['GET', 'POST'])
def studentsView(request):
    """List students with optional search, branch filtering, and ordering, or create a student."""
    if request.method == 'GET':
        students = Student.objects.all()

        query = request.query_params.get('q', '').strip()
        if query:
            filters = Q(student_name__icontains=query) | Q(branch__icontains=query)
            if query.isdigit():
                filters |= Q(student_id=int(query))
            students = students.filter(filters)

        branch = request.query_params.get('branch', '').strip()
        if branch:
            students = students.filter(branch__iexact=branch)

        order_by = request.query_params.get('order-by', 'id').strip()
        if order_by not in STUDENT_ALLOWED_ORDERING:
            order_by = 'id'
        students = students.order_by(order_by)

        serializer = StudentSerializer(students, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    serializer = StudentSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET', 'PUT', 'PATCH', 'DELETE'])
def studentDetailView(request, pk):
    """Retrieve, update (full or partial), or delete a single student."""
    student = get_object_or_404(Student, pk=pk)

    if request.method == 'GET':
        serializer = StudentSerializer(student)
        return Response(serializer.data, status=status.HTTP_200_OK)

    if request.method in ('PUT', 'PATCH'):
        serializer = StudentSerializer(
            student,
            data=request.data,
            partial=(request.method == 'PATCH'),
        )
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    student.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


class EmployeeViewSet(viewsets.ModelViewSet):
    """CRUD viewset for employees with django-filter, search, ordering, and pagination."""

    queryset = Employee.objects.all().order_by('id')
    serializer_class = EmployeeSerializer
    pagination_class = CustomPagination
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_class = EmployeeFilter
    search_fields = ['employee_name', 'designation', 'employee_id']
    ordering_fields = ['id', 'employee_id', 'employee_name', 'designation']


class BlogsView(generics.ListCreateAPIView):
    """List and create blogs with prefetched comments, search, ordering, and pagination."""

    queryset = Blog.objects.prefetch_related('comments').order_by('-id')
    serializer_class = BlogSerializer
    pagination_class = CustomPagination
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    search_fields = ['blog_title', 'blog_body']
    ordering_fields = ['id', 'blog_title']


class BlogDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieve, update, or delete a blog post with prefetched comments."""

    queryset = Blog.objects.prefetch_related('comments')
    serializer_class = BlogSerializer
    lookup_field = 'pk'


class CommentsView(generics.ListCreateAPIView):
    """List and create comments with blog relation preloaded."""

    queryset = Comment.objects.select_related('blog').order_by('-id')
    serializer_class = CommentSerializer
    pagination_class = CustomPagination
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['blog']
    search_fields = ['comment_text', 'blog__blog_title']
    ordering_fields = ['id', 'blog']


class CommentDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieve, update, or delete a comment."""

    queryset = Comment.objects.select_related('blog')
    serializer_class = CommentSerializer
    lookup_field = 'pk'