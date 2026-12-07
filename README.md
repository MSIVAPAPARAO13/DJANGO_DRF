# DJANGO_DRF

A full-stack Django & Django REST Framework workspace featuring RESTful APIs for **Students**, **Employees**, and **Blogs & Comments**, paired with a modern single-page administrative dashboard and live API Inspector.

## Screenshots

### Workspace Overview
![Workspace Overview](screenshots/01-overview.png)

### Live API Inspector
![Live API Inspector](screenshots/02-api-inspector.png)

### Students Directory
![Students Directory](screenshots/03-students.png)

### Employees Management (Filtered & Paginated)
![Employees Management](screenshots/04-employees.png)

### Blogs & Nested Comment Threads
![Blogs and Comments](screenshots/05-blogs-comments.png)

---

## Features & Improvements

- **Unified Frontend Workspace (`/`, `/students/`)**:
  - Responsive dashboard built with Django templates, modular CSS, and vanilla JavaScript.
  - Full CRUD modals, CSRF-protected mutations, inline comment threads, and a collapsible **Live API Inspector** to view HTTP status, latency, and JSON responses in real time.
- **Students API (`/api/v1/students/`)**:
  - Supports `GET`, `POST`, `PUT`, `PATCH`, and `DELETE`.
  - Search (`?q=`), branch filtering (`?branch=`), and safe ordering (`?order-by=`).
  - Validates positive, unique `student_id` and non-blank text fields.
- **Employees API (`/api/v1/employees/`)**:
  - DRF `ModelViewSet` with `DjangoFilterBackend`, `SearchFilter`, `OrderingFilter`, and `CustomPagination`.
  - Fixed `EmployeeFilter` supporting `employee_name`, `designation`, `id_min`, and `id_max`.
- **Blogs & Comments API (`/api/v1/blogs/`, `/api/v1/comments/`)**:
  - Eliminates N+1 queries with `prefetch_related('comments')` on blogs and `select_related('blog')` on comments.
  - Exposes `comment_count` and nested comments directly inside blog responses.
- **Idempotent Data Seeding (`seed_data`)**:
  - Built-in management command (`python manage.py seed_data`) to populate realistic Students, Employees, Blogs, and Comments.

---

## API Endpoints

| Method | Endpoint | Capabilities |
| --- | --- | --- |
| `GET`, `POST` | `/api/v1/students/` | Search (`?q=`), branch filter (`?branch=`), ordering (`?order-by=`) |
| `GET`, `PUT`, `PATCH`, `DELETE` | `/api/v1/students/<pk>/` | Retrieve, full/partial update, delete |
| `GET`, `POST` | `/api/v1/employees/` | `EmployeeFilter` (`id_min`, `id_max`, `employee_name`, `designation`), search, ordering, pagination (`?page=`, `?page_size=`) |
| `GET`, `PUT`, `PATCH`, `DELETE` | `/api/v1/employees/<pk>/` | Retrieve, update, delete |
| `GET`, `POST` | `/api/v1/blogs/` | Prefetched nested comments, search, ordering, pagination |
| `GET`, `PUT`, `PATCH`, `DELETE` | `/api/v1/blogs/<pk>/` | Retrieve, update, delete blog |
| `GET`, `POST` | `/api/v1/comments/` | Filter by blog (`?blog=<id>`), search, ordering, pagination |
| `GET`, `PUT`, `PATCH`, `DELETE` | `/api/v1/comments/<pk>/` | Retrieve, update, delete comment |

---

## Local Setup

```bash
# 1. Create and activate a virtual environment
python -m venv env
env\Scripts\activate  # Windows

# 2. Install dependencies
pip install -r requirements.txt

# 3. Apply migrations and seed sample data
python manage.py migrate
python manage.py seed_data

# 4. Run tests
python manage.py test

# 5. Start the development server
python manage.py runserver
```

Open `http://127.0.0.1:8000/` in your browser.
