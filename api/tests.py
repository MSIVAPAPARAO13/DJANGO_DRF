from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from blogs.models import Blog, Comment
from employees.models import Employee
from students.models import Student


class StudentAPITests(APITestCase):
    def setUp(self):
        self.s1 = Student.objects.create(student_id=101, student_name='Siva Paparao', branch='ECE')
        self.s2 = Student.objects.create(student_id=102, student_name='Ananya Sharma', branch='CSE')

    def test_list_search_filter_and_order_students(self):
        res = self.client.get('/api/v1/students/', {'q': 'Ananya'})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 1)
        self.assertEqual(res.data[0]['student_name'], 'Ananya Sharma')

        res_branch = self.client.get('/api/v1/students/', {'branch': 'ece'})
        self.assertEqual(res_branch.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_branch.data), 1)
        self.assertEqual(res_branch.data[0]['student_id'], 101)

        res_order = self.client.get('/api/v1/students/', {'order-by': '-student_id'})
        self.assertEqual([s['student_id'] for s in res_order.data], [102, 101])

    def test_create_duplicate_student_id_rejected(self):
        res = self.client.post(
            '/api/v1/students/',
            {'student_id': 101, 'student_name': 'Duplicate', 'branch': 'CSE'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('student_id', res.data)

    def test_patch_and_delete_student(self):
        res = self.client.patch(
            f'/api/v1/students/{self.s1.pk}/',
            {'branch': 'AI & DS'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['branch'], 'AI & DS')

        del_res = self.client.delete(f'/api/v1/students/{self.s1.pk}/')
        self.assertEqual(del_res.status_code, status.HTTP_204_NO_CONTENT)


class EmployeeAPITests(APITestCase):
    def setUp(self):
        self.e1 = Employee.objects.create(employee_id=1, employee_name='Siva', designation='Full Stack Engineer')
        self.e2 = Employee.objects.create(employee_id=2, employee_name='Nayab', designation='Backend Engineer')
        self.e3 = Employee.objects.create(employee_id=3, employee_name='Vinay', designation='Android Developer')

    def test_employee_filters_id_range_and_designation(self):
        res = self.client.get(
            '/api/v1/employees/',
            {'designation': 'engineer', 'id_min': self.e2.pk, 'id_max': self.e3.pk},
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 1)
        self.assertEqual(res.data['results'][0]['employee_name'], 'Nayab')

    def test_employee_pagination_metadata(self):
        res = self.client.get('/api/v1/employees/', {'page_size': 2})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 3)
        self.assertEqual(res.data['total_pages'], 2)
        self.assertEqual(res.data['current_page'], 1)
        self.assertEqual(len(res.data['results']), 2)

    def test_employee_blank_validation(self):
        res = self.client.post(
            '/api/v1/employees/',
            {'employee_id': 99, 'employee_name': '   ', 'designation': 'QA'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('employee_name', res.data)


class BlogAndCommentAPITests(APITestCase):
    def setUp(self):
        for i in range(1, 5):
            blog = Blog.objects.create(blog_title=f'DRF Guide {i}', blog_body=f'Body content {i}')
            Comment.objects.create(blog=blog, comment_text=f'Comment A on {i}')
            Comment.objects.create(blog=blog, comment_text=f'Comment B on {i}')

    def test_blogs_prefetch_avoids_n_plus_one(self):
        # Count + Blogs + Prefetched Comments = 3 queries regardless of number of blogs.
        with self.assertNumQueries(3):
            res = self.client.get('/api/v1/blogs/', {'page_size': 10})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 4)
        self.assertEqual(res.data['results'][0]['comment_count'], 2)

    def test_blogs_search_substring_in_title(self):
        res = self.client.get('/api/v1/blogs/', {'q': 'Guide 3'})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 1)

    def test_comments_filter_by_blog(self):
        blog = Blog.objects.first()
        res = self.client.get('/api/v1/comments/', {'blog': blog.pk})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 2)
        self.assertEqual(res.data['results'][0]['blog_title'], blog.blog_title)


class FrontendViewsTests(APITestCase):
    def test_dashboard_and_students_pages_render(self):
        home_res = self.client.get(reverse('dashboard'))
        self.assertEqual(home_res.status_code, status.HTTP_200_OK)
        self.assertContains(home_res, 'Django REST Workspace')

        students_res = self.client.get('/students/')
        self.assertEqual(students_res.status_code, status.HTTP_200_OK)
        self.assertContains(students_res, 'data-initial-section="students"')
