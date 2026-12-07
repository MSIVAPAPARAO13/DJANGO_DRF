from django.core.management.base import BaseCommand
from django.db import transaction

from blogs.models import Blog, Comment
from employees.models import Employee
from students.models import Student

STUDENTS_DATA = [
    {'student_id': 101, 'student_name': 'Siva Paparao', 'branch': 'ECE'},
    {'student_id': 102, 'student_name': 'Ananya Sharma', 'branch': 'CSE'},
    {'student_id': 103, 'student_name': 'Rohan Varma', 'branch': 'ECE'},
    {'student_id': 104, 'student_name': 'Meera Krishnan', 'branch': 'AI & DS'},
    {'student_id': 105, 'student_name': 'Karthik Reddy', 'branch': 'IT'},
    {'student_id': 106, 'student_name': 'Divya Nair', 'branch': 'CSE'},
    {'student_id': 107, 'student_name': 'Arjun Deshmukh', 'branch': 'MECH'},
    {'student_id': 108, 'student_name': 'Priya Patel', 'branch': 'AI & DS'},
    {'student_id': 109, 'student_name': 'Vikram Joshi', 'branch': 'EEE'},
    {'student_id': 110, 'student_name': 'Sneha Kulkarni', 'branch': 'CSE'},
]

EMPLOYEES_DATA = [
    {'employee_id': 1, 'employee_name': 'Siva Paparao', 'designation': 'Full Stack Engineer'},
    {'employee_id': 2, 'employee_name': 'Nayab Rasool', 'designation': 'SDE II - Backend'},
    {'employee_id': 3, 'employee_name': 'Vinay Kumar', 'designation': 'Android Developer'},
    {'employee_id': 4, 'employee_name': 'Kavya Menon', 'designation': 'DevOps Engineer'},
    {'employee_id': 5, 'employee_name': 'Rahul Verma', 'designation': 'Product Designer'},
    {'employee_id': 6, 'employee_name': 'Neha Gupta', 'designation': 'QA Automation Lead'},
    {'employee_id': 7, 'employee_name': 'Siddharth Rao', 'designation': 'Staff API Architect'},
    {'employee_id': 8, 'employee_name': 'Aishwarya Iyer', 'designation': 'Frontend Engineer'},
    {'employee_id': 9, 'employee_name': 'Manish Tiwari', 'designation': 'Data Engineer'},
    {'employee_id': 10, 'employee_name': 'Pooja Hegde', 'designation': 'Engineering Manager'},
]

BLOGS_DATA = [
    {
        'blog_title': 'Building Clean REST APIs with Django REST Framework',
        'blog_body': (
            'Django REST Framework provides ModelViewSet, generic class-based views, and '
            'serializers that eliminate boilerplate while keeping validation explicit and testable.'
        ),
        'comments': [
            'ModelViewSet paired with DefaultRouter cuts URL wiring in half.',
            'Always enforce queryset ordering when using pagination to avoid inconsistent pages.',
        ],
    },
    {
        'blog_title': 'Eliminating N+1 Queries Using prefetch_related and select_related',
        'blog_body': (
            'Nested serializers can silently trigger dozens of SQL queries per request. '
            'Using select_related for ForeignKeys and prefetch_related for reverse relations keeps latency flat.'
        ),
        'comments': [
            'This reduced our /blogs/ endpoint from 12 queries down to just 2.',
            'Adding assertNumQueries in unit tests catches regressions immediately.',
        ],
    },
    {
        'blog_title': 'Custom Filtering and Search in DRF with django-filter',
        'blog_body': (
            'Combining DjangoFilterBackend with SearchFilter and OrderingFilter lets API clients '
            'query exact ranges, case-insensitive substrings, and multi-field sorting cleanly.'
        ),
        'comments': [
            'Remember to include DjangoFilterBackend in filter_backends whenever overriding defaults.',
        ],
    },
    {
        'blog_title': 'Designing Predictable Pagination Contracts for Frontend Apps',
        'blog_body': (
            'Extending PageNumberPagination to return count, total_pages, current_page, and page_size '
            'gives client applications everything needed for responsive table navigation.'
        ),
        'comments': [
            'Returning total_pages directly saves fragile math on the client.',
            'Capping max_page_size at 100 protects database memory under heavy loads.',
        ],
    },
    {
        'blog_title': 'Serializer Validation Patterns for Production APIs',
        'blog_body': (
            'Validating whitespace, positive identifiers, and uniqueness inside ModelSerializer field '
            'validators ensures consistent 400 Bad Request payloads across PUT, PATCH, and POST.'
        ),
        'comments': [
            'Excluding self.instance.pk on uniqueness checks is crucial for PUT/PATCH updates.',
        ],
    },
    {
        'blog_title': 'Connecting Vanilla JS Dashboards to Django CSRF & DRF',
        'blog_body': (
            'Decorating template views with ensure_csrf_cookie and sending X-CSRFToken headers on '
            'mutating fetch requests keeps browser-based SPA workflows secure out of the box.'
        ),
        'comments': [
            'Super clean approach without needing a heavy bundler for internal tools.',
        ],
    },
]


class Command(BaseCommand):
    help = 'Seed realistic sample data for Students, Employees, Blogs, and Comments.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--reset',
            action='store_true',
            help='Clear existing records before seeding fresh data.',
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if options['reset']:
            Comment.objects.all().delete()
            Blog.objects.all().delete()
            Employee.objects.all().delete()
            Student.objects.all().delete()

        for item in STUDENTS_DATA:
            Student.objects.update_or_create(
                student_id=item['student_id'],
                defaults={
                    'student_name': item['student_name'],
                    'branch': item['branch'],
                },
            )

        for item in EMPLOYEES_DATA:
            Employee.objects.update_or_create(
                employee_id=item['employee_id'],
                defaults={
                    'employee_name': item['employee_name'],
                    'designation': item['designation'],
                },
            )

        for entry in BLOGS_DATA:
            blog, _ = Blog.objects.update_or_create(
                blog_title=entry['blog_title'],
                defaults={'blog_body': entry['blog_body']},
            )
            for comment_text in entry['comments']:
                Comment.objects.get_or_create(blog=blog, comment_text=comment_text)

        self.stdout.write(
            self.style.SUCCESS(
                f'Seeded {Student.objects.count()} students, '
                f'{Employee.objects.count()} employees, '
                f'{Blog.objects.count()} blogs, and '
                f'{Comment.objects.count()} comments.'
            )
        )
