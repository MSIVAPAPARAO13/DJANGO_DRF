(() => {
  'use strict';

  const API_BASE = '/api/v1';

  const state = {
    activeSection: document.body.dataset.initialSection || 'overview',
    students: [],
    employees: { count: 0, total_pages: 1, current_page: 1, page_size: 6, results: [] },
    blogs: { count: 0, total_pages: 1, current_page: 1, page_size: 6, results: [] },
    employeePage: 1,
    blogPage: 1,
    inspectorEntries: [],
    modalContext: null,
  };

  function getCookie(name) {
    const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
    return match ? decodeURIComponent(match[2]) : null;
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, isError = false) {
    const stack = document.getElementById('toast-stack');
    const toast = document.createElement('div');
    toast.className = `toast${isError ? ' is-error' : ''}`;
    toast.textContent = message;
    stack.appendChild(toast);
    setTimeout(() => toast.remove(), 3400);
  }

  function recordInspector(method, url, statusCode, durationMs, payload) {
    const entry = {
      id: Date.now() + Math.random(),
      method,
      url,
      statusCode,
      durationMs,
      payload,
    };
    state.inspectorEntries.unshift(entry);
    if (state.inspectorEntries.length > 20) {
      state.inspectorEntries.pop();
    }
    renderInspector(entry.id);
  }

  function renderInspector(selectedId) {
    const logEl = document.getElementById('inspector-log');
    const jsonEl = document.getElementById('inspector-json');
    if (!state.inspectorEntries.length) {
      logEl.innerHTML = '<div class="mini-item-sub">No API requests recorded yet.</div>';
      jsonEl.textContent = 'Select any request or click "Test GET" to inspect live JSON output.';
      return;
    }

    const active = state.inspectorEntries.find((item) => item.id === selectedId) || state.inspectorEntries[0];
    logEl.innerHTML = state.inspectorEntries
      .map(
        (item) => `
          <button class="inspector-entry ${item.id === active.id ? 'is-active' : ''}" data-entry-id="${item.id}" type="button">
            <span>${escapeHtml(item.method)} ${escapeHtml(item.url)}</span>
            <span>${item.statusCode} · ${item.durationMs}ms</span>
          </button>
        `
      )
      .join('');

    jsonEl.textContent =
      active.payload === null || active.payload === undefined
        ? `HTTP ${active.statusCode} (No Content)`
        : JSON.stringify(active.payload, null, 2);
  }

  async function apiRequest(path, options = {}) {
    const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
    const method = (options.method || 'GET').toUpperCase();
    const headers = { ...(options.headers || {}) };

    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      const csrfToken = getCookie('csrftoken');
      if (csrfToken) {
        headers['X-CSRFToken'] = csrfToken;
      }
    }

    const start = performance.now();
    const response = await fetch(url, {
      ...options,
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const durationMs = Math.round(performance.now() - start);

    let data = null;
    if (response.status !== 204) {
      const text = await response.text();
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = { detail: text };
        }
      }
    }

    recordInspector(method, url, response.status, durationMs, data);

    if (!response.ok) {
      const error = new Error(formatApiError(data) || `Request failed (${response.status})`);
      error.data = data;
      error.status = response.status;
      throw error;
    }

    return data;
  }

  function formatApiError(data) {
    if (!data) return '';
    if (typeof data === 'string') return data;
    if (data.detail) return data.detail;
    return Object.entries(data)
      .map(([field, messages]) => {
        const text = Array.isArray(messages) ? messages.join(', ') : String(messages);
        return `${field}: ${text}`;
      })
      .join(' | ');
  }

  function buildQuery(params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== '' && value !== null && value !== undefined) {
        searchParams.set(key, String(value));
      }
    });
    const qs = searchParams.toString();
    return qs ? `?${qs}` : '';
  }

  /* Navigation */
  function setActiveSection(section) {
    state.activeSection = section;
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.section === section);
    });
    document.querySelectorAll('.view-section').forEach((sec) => {
      sec.classList.toggle('is-active', sec.id === `section-${section}`);
    });
  }

  /* Data Loaders */
  async function loadStudents({ updateBranchOptions = false } = {}) {
    const query = document.getElementById('student-search').value.trim();
    const branch = document.getElementById('student-branch-filter').value;
    const orderBy = document.getElementById('student-order').value;

    const students = await apiRequest(
      `/students/${buildQuery({ q: query, branch, 'order-by': orderBy })}`
    );
    state.students = students;

    if (updateBranchOptions || (!query && !branch)) {
      populateBranchFilter(students, branch);
    }

    renderStudentsTable();
    updateOverviewAndBadges();
  }

  function populateBranchFilter(students, currentBranch) {
    const select = document.getElementById('student-branch-filter');
    const branches = Array.from(new Set(students.map((s) => s.branch).filter(Boolean))).sort();
    select.innerHTML =
      '<option value="">All Branches</option>' +
      branches.map((b) => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
    select.value = currentBranch || '';
  }

  async function loadEmployees() {
    const q = document.getElementById('employee-search').value.trim();
    const designation = document.getElementById('employee-designation-filter').value.trim();
    const idMin = document.getElementById('employee-id-min').value.trim();
    const idMax = document.getElementById('employee-id-max').value.trim();
    const orderBy = document.getElementById('employee-order').value;
    const pageSize = document.getElementById('employee-page-size').value;

    const data = await apiRequest(
      `/employees/${buildQuery({
        q,
        designation,
        id_min: idMin,
        id_max: idMax,
        'order-by': orderBy,
        page: state.employeePage,
        page_size: pageSize,
      })}`
    );
    state.employees = data;
    renderEmployeesTable();
    updateOverviewAndBadges();
  }

  async function loadBlogs() {
    const q = document.getElementById('blog-search').value.trim();
    const orderBy = document.getElementById('blog-order').value;
    const pageSize = document.getElementById('blog-page-size').value;

    const data = await apiRequest(
      `/blogs/${buildQuery({
        q,
        'order-by': orderBy,
        page: state.blogPage,
        page_size: pageSize,
      })}`
    );
    state.blogs = data;
    renderBlogsGrid();
    updateOverviewAndBadges();
  }

  async function loadAllInitial() {
    try {
      await Promise.all([
        loadStudents({ updateBranchOptions: true }),
        loadEmployees(),
        loadBlogs(),
      ]);
    } catch (err) {
      showToast(err.message || 'Failed to load workspace data.', true);
    }
  }

  /* Renderers */
  function updateOverviewAndBadges() {
    const studentCount = state.students.length;
    const employeeCount = state.employees.count ?? 0;
    const blogCount = state.blogs.count ?? 0;
    const loadedComments = (state.blogs.results || []).reduce(
      (sum, b) => sum + (b.comment_count ?? (b.comments ? b.comments.length : 0)),
      0
    );

    document.getElementById('badge-students').textContent = studentCount;
    document.getElementById('badge-employees').textContent = employeeCount;
    document.getElementById('badge-blogs').textContent = blogCount;

    document.getElementById('kpi-students').textContent = studentCount;
    const branches = new Set(state.students.map((s) => s.branch.toUpperCase()));
    document.getElementById('kpi-students-meta').textContent = `${branches.size} academic branches`;

    document.getElementById('kpi-employees').textContent = employeeCount;
    document.getElementById('kpi-employees-meta').textContent = `${state.employees.total_pages || 1} page(s) available`;

    document.getElementById('kpi-blogs').textContent = blogCount;
    document.getElementById('kpi-blogs-meta').textContent = 'Prefetched comment threads';

    document.getElementById('kpi-comments').textContent = loadedComments;

    const ovStudents = document.getElementById('overview-students-list');
    ovStudents.innerHTML = state.students.length
      ? state.students
          .slice(0, 4)
          .map(
            (s) => `
              <div class="mini-item">
                <div>
                  <div class="mini-item-title">${escapeHtml(s.student_name)}</div>
                  <div class="mini-item-sub">Student ID #${escapeHtml(s.student_id)}</div>
                </div>
                <span class="tag">${escapeHtml(s.branch)}</span>
              </div>
            `
          )
          .join('')
      : '<div class="empty-state">No students found.</div>';

    const ovEmployees = document.getElementById('overview-employees-list');
    const empItems = state.employees.results || [];
    ovEmployees.innerHTML = empItems.length
      ? empItems
          .slice(0, 4)
          .map(
            (e) => `
              <div class="mini-item">
                <div>
                  <div class="mini-item-title">${escapeHtml(e.employee_name)}</div>
                  <div class="mini-item-sub">Emp ID #${escapeHtml(e.employee_id)}</div>
                </div>
                <span class="tag tag-emerald">${escapeHtml(e.designation)}</span>
              </div>
            `
          )
          .join('')
      : '<div class="empty-state">No employees found.</div>';

    const ovBlogs = document.getElementById('overview-blogs-list');
    const blogItems = state.blogs.results || [];
    ovBlogs.innerHTML = blogItems.length
      ? blogItems
          .slice(0, 3)
          .map(
            (b) => `
              <div class="overview-blog-card">
                <div>
                  <h4>${escapeHtml(b.blog_title)}</h4>
                  <p>${escapeHtml(b.blog_body)}</p>
                </div>
                <div class="mini-item-sub">
                  <span class="tag tag-amber">${b.comment_count ?? b.comments.length} comment(s)</span>
                </div>
              </div>
            `
          )
          .join('')
      : '<div class="empty-state">No blogs published yet.</div>';
  }

  function renderStudentsTable() {
    const tbody = document.getElementById('students-tbody');
    document.getElementById('students-count-label').textContent = `${state.students.length} student(s)`;

    if (!state.students.length) {
      tbody.innerHTML = '<tr><td colspan="5"><div class="empty-state">No students match the current filter.</div></td></tr>';
      return;
    }

    tbody.innerHTML = state.students
      .map(
        (s) => `
          <tr>
            <td class="mono-id">#${escapeHtml(s.id)}</td>
            <td class="mono-id">${escapeHtml(s.student_id)}</td>
            <td><strong>${escapeHtml(s.student_name)}</strong></td>
            <td><span class="tag">${escapeHtml(s.branch)}</span></td>
            <td class="text-right">
              <div class="row-actions">
                <button class="btn btn-ghost btn-xs" data-edit-student="${s.id}" type="button">Edit</button>
                <button class="btn btn-danger btn-xs" data-delete-student="${s.id}" type="button">Delete</button>
              </div>
            </td>
          </tr>
        `
      )
      .join('');
  }

  function renderEmployeesTable() {
    const tbody = document.getElementById('employees-tbody');
    const { count = 0, current_page = 1, total_pages = 1, results = [] } = state.employees;

    document.getElementById('employees-count-label').textContent = `${count} employee(s)`;
    document.getElementById('employees-page-label').textContent = `Page ${current_page} of ${total_pages}`;

    if (!results.length) {
      tbody.innerHTML = '<tr><td colspan="5"><div class="empty-state">No employees match the current filters.</div></td></tr>';
    } else {
      tbody.innerHTML = results
        .map(
          (e) => `
            <tr>
              <td class="mono-id">#${escapeHtml(e.id)}</td>
              <td class="mono-id">${escapeHtml(e.employee_id)}</td>
              <td><strong>${escapeHtml(e.employee_name)}</strong></td>
              <td><span class="tag tag-emerald">${escapeHtml(e.designation)}</span></td>
              <td class="text-right">
                <div class="row-actions">
                  <button class="btn btn-ghost btn-xs" data-edit-employee="${e.id}" type="button">Edit</button>
                  <button class="btn btn-danger btn-xs" data-delete-employee="${e.id}" type="button">Delete</button>
                </div>
              </td>
            </tr>
          `
        )
        .join('');
    }

    renderPagination('employees-pagination', current_page, total_pages, (page) => {
      state.employeePage = page;
      loadEmployees();
    });
  }

  function renderBlogsGrid() {
    const grid = document.getElementById('blogs-grid');
    const { current_page = 1, total_pages = 1, results = [] } = state.blogs;

    if (!results.length) {
      grid.innerHTML = '<div class="panel panel-wide"><div class="empty-state">No blog posts match your search.</div></div>';
    } else {
      grid.innerHTML = results
        .map((blog) => {
          const comments = blog.comments || [];
          const commentsHtml = comments.length
            ? comments
                .map(
                  (c) => `
                    <div class="comment-item">
                      <p class="comment-text">${escapeHtml(c.comment_text)}</p>
                      <div class="row-actions">
                        <button class="btn btn-ghost btn-xs" data-edit-comment="${c.id}" data-blog-id="${blog.id}" type="button">Edit</button>
                        <button class="btn btn-danger btn-xs" data-delete-comment="${c.id}" type="button">✕</button>
                      </div>
                    </div>
                  `
                )
                .join('')
            : '<div class="mini-item-sub">No comments yet. Start the discussion below.</div>';

          return `
            <article class="blog-card">
              <div class="blog-card-top">
                <div>
                  <span class="mono-id">Blog #${escapeHtml(blog.id)}</span>
                  <h3 class="blog-title">${escapeHtml(blog.blog_title)}</h3>
                </div>
                <div class="row-actions">
                  <button class="btn btn-ghost btn-xs" data-edit-blog="${blog.id}" type="button">Edit</button>
                  <button class="btn btn-danger btn-xs" data-delete-blog="${blog.id}" type="button">Delete</button>
                </div>
              </div>
              <p class="blog-body">${escapeHtml(blog.blog_body)}</p>
              <div class="comments-box">
                <div class="comments-header">
                  <span>Comments (${comments.length})</span>
                </div>
                <div class="comment-list">${commentsHtml}</div>
                <form class="comment-form" data-add-comment-blog="${blog.id}">
                  <input type="text" name="comment_text" placeholder="Write a comment…" required>
                  <button class="btn btn-secondary btn-sm" type="submit">Post</button>
                </form>
              </div>
            </article>
          `;
        })
        .join('');
    }

    renderPagination('blogs-pagination', current_page, total_pages, (page) => {
      state.blogPage = page;
      loadBlogs();
    });
  }

  function renderPagination(containerId, currentPage, totalPages, onPageChange) {
    const container = document.getElementById(containerId);
    container.innerHTML = `
      <span class="mini-item-sub">Showing page ${currentPage} of ${totalPages}</span>
      <div class="pagination-controls">
        <button class="btn btn-ghost btn-sm" data-page="${currentPage - 1}" ${currentPage <= 1 ? 'disabled' : ''} type="button">← Previous</button>
        <button class="btn btn-ghost btn-sm" data-page="${currentPage + 1}" ${currentPage >= totalPages ? 'disabled' : ''} type="button">Next →</button>
      </div>
    `;
    container.querySelectorAll('[data-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextPage = Number(btn.dataset.page);
        if (nextPage >= 1 && nextPage <= totalPages) {
          onPageChange(nextPage);
        }
      });
    });
  }

  /* Modal Forms */
  function openModal(type, record = null) {
    const modal = document.getElementById('crud-modal');
    const titleEl = document.getElementById('modal-title');
    const fieldsEl = document.getElementById('modal-fields');
    const errorEl = document.getElementById('modal-error');
    const submitBtn = document.getElementById('modal-submit-btn');

    errorEl.hidden = true;
    errorEl.textContent = '';
    state.modalContext = { type, record };

    if (type === 'student') {
      titleEl.textContent = record ? `Edit Student #${record.id}` : 'Add New Student';
      submitBtn.textContent = record ? 'Save Changes' : 'Create Student';
      fieldsEl.innerHTML = `
        <div class="form-group">
          <label for="f-student-id">Student ID</label>
          <input id="f-student-id" name="student_id" type="number" min="1" required value="${escapeHtml(record?.student_id ?? '')}">
        </div>
        <div class="form-group">
          <label for="f-student-name">Student Name</label>
          <input id="f-student-name" name="student_name" type="text" required maxlength="100" value="${escapeHtml(record?.student_name ?? '')}">
        </div>
        <div class="form-group">
          <label for="f-branch">Branch</label>
          <input id="f-branch" name="branch" type="text" required maxlength="100" placeholder="e.g. CSE, ECE, AI&DS" value="${escapeHtml(record?.branch ?? '')}">
        </div>
      `;
    } else if (type === 'employee') {
      titleEl.textContent = record ? `Edit Employee #${record.id}` : 'Add New Employee';
      submitBtn.textContent = record ? 'Save Changes' : 'Create Employee';
      fieldsEl.innerHTML = `
        <div class="form-group">
          <label for="f-employee-id">Employee ID</label>
          <input id="f-employee-id" name="employee_id" type="number" min="1" required value="${escapeHtml(record?.employee_id ?? '')}">
        </div>
        <div class="form-group">
          <label for="f-employee-name">Employee Name</label>
          <input id="f-employee-name" name="employee_name" type="text" required maxlength="100" value="${escapeHtml(record?.employee_name ?? '')}">
        </div>
        <div class="form-group">
          <label for="f-designation">Designation</label>
          <input id="f-designation" name="designation" type="text" required maxlength="100" placeholder="e.g. Backend Engineer" value="${escapeHtml(record?.designation ?? '')}">
        </div>
      `;
    } else if (type === 'blog') {
      titleEl.textContent = record ? `Edit Blog #${record.id}` : 'Create Blog Post';
      submitBtn.textContent = record ? 'Update Blog' : 'Publish Blog';
      fieldsEl.innerHTML = `
        <div class="form-group">
          <label for="f-blog-title">Blog Title</label>
          <input id="f-blog-title" name="blog_title" type="text" required maxlength="100" value="${escapeHtml(record?.blog_title ?? '')}">
        </div>
        <div class="form-group">
          <label for="f-blog-body">Blog Body</label>
          <textarea id="f-blog-body" name="blog_body" rows="5" required>${escapeHtml(record?.blog_body ?? '')}</textarea>
        </div>
      `;
    } else if (type === 'comment') {
      titleEl.textContent = `Edit Comment #${record.id}`;
      submitBtn.textContent = 'Update Comment';
      fieldsEl.innerHTML = `
        <div class="form-group">
          <label for="f-comment-text">Comment Text</label>
          <textarea id="f-comment-text" name="comment_text" rows="3" required>${escapeHtml(record?.comment_text ?? '')}</textarea>
        </div>
      `;
    }

    modal.hidden = false;
  }

  function closeModal() {
    document.getElementById('crud-modal').hidden = true;
    state.modalContext = null;
  }

  async function handleModalSubmit(event) {
    event.preventDefault();
    if (!state.modalContext) return;

    const { type, record } = state.modalContext;
    const formData = new FormData(event.target);
    const errorEl = document.getElementById('modal-error');
    errorEl.hidden = true;

    try {
      if (type === 'student') {
        const payload = {
          student_id: Number(formData.get('student_id')),
          student_name: String(formData.get('student_name') || ''),
          branch: String(formData.get('branch') || ''),
        };
        if (record) {
          await apiRequest(`/students/${record.id}/`, { method: 'PATCH', body: payload });
          showToast('Student updated successfully.');
        } else {
          await apiRequest('/students/', { method: 'POST', body: payload });
          showToast('Student created successfully.');
        }
        closeModal();
        await loadStudents({ updateBranchOptions: true });
      } else if (type === 'employee') {
        const payload = {
          employee_id: Number(formData.get('employee_id')),
          employee_name: String(formData.get('employee_name') || ''),
          designation: String(formData.get('designation') || ''),
        };
        if (record) {
          await apiRequest(`/employees/${record.id}/`, { method: 'PATCH', body: payload });
          showToast('Employee updated successfully.');
        } else {
          await apiRequest('/employees/', { method: 'POST', body: payload });
          showToast('Employee created successfully.');
        }
        closeModal();
        await loadEmployees();
      } else if (type === 'blog') {
        const payload = {
          blog_title: String(formData.get('blog_title') || ''),
          blog_body: String(formData.get('blog_body') || ''),
        };
        if (record) {
          await apiRequest(`/blogs/${record.id}/`, { method: 'PATCH', body: payload });
          showToast('Blog updated successfully.');
        } else {
          await apiRequest('/blogs/', { method: 'POST', body: payload });
          state.blogPage = 1;
          showToast('Blog published successfully.');
        }
        closeModal();
        await loadBlogs();
      } else if (type === 'comment') {
        const payload = {
          blog: record.blog,
          comment_text: String(formData.get('comment_text') || ''),
        };
        await apiRequest(`/comments/${record.id}/`, { method: 'PATCH', body: payload });
        showToast('Comment updated successfully.');
        closeModal();
        await loadBlogs();
      }
    } catch (err) {
      errorEl.textContent = err.message || 'Validation error.';
      errorEl.hidden = false;
    }
  }

  /* Debounce helper for live filters */
  function debounce(fn, wait = 260) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), wait);
    };
  }

  /* Event Wiring */
  function bindEvents() {
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => setActiveSection(btn.dataset.section));
    });

    document.addEventListener('click', async (event) => {
      const navTarget = event.target.closest('[data-nav]');
      if (navTarget) {
        setActiveSection(navTarget.dataset.nav);
        return;
      }

      const openTarget = event.target.closest('[data-open-modal]');
      if (openTarget) {
        openModal(openTarget.dataset.openModal);
        return;
      }

      const testEndpoint = event.target.closest('[data-test-endpoint]');
      if (testEndpoint) {
        const rawPath = testEndpoint.dataset.testEndpoint.replace('/api/v1', '');
        document.getElementById('inspector-drawer').hidden = false;
        try {
          await apiRequest(rawPath);
          showToast(`GET ${testEndpoint.dataset.testEndpoint} succeeded.`);
        } catch (err) {
          showToast(err.message, true);
        }
        return;
      }

      const entryBtn = event.target.closest('[data-entry-id]');
      if (entryBtn) {
        renderInspector(Number(entryBtn.dataset.entryId));
        return;
      }

      const editStudentId = event.target.closest('[data-edit-student]')?.dataset.editStudent;
      if (editStudentId) {
        const rec = state.students.find((s) => s.id === Number(editStudentId));
        if (rec) openModal('student', rec);
        return;
      }

      const delStudentId = event.target.closest('[data-delete-student]')?.dataset.deleteStudent;
      if (delStudentId && confirm('Delete this student record?')) {
        try {
          await apiRequest(`/students/${delStudentId}/`, { method: 'DELETE' });
          showToast('Student deleted.');
          await loadStudents({ updateBranchOptions: true });
        } catch (err) {
          showToast(err.message, true);
        }
        return;
      }

      const editEmpId = event.target.closest('[data-edit-employee]')?.dataset.editEmployee;
      if (editEmpId) {
        const rec = (state.employees.results || []).find((e) => e.id === Number(editEmpId));
        if (rec) openModal('employee', rec);
        return;
      }

      const delEmpId = event.target.closest('[data-delete-employee]')?.dataset.deleteEmployee;
      if (delEmpId && confirm('Delete this employee record?')) {
        try {
          await apiRequest(`/employees/${delEmpId}/`, { method: 'DELETE' });
          showToast('Employee deleted.');
          if ((state.employees.results || []).length === 1 && state.employeePage > 1) {
            state.employeePage -= 1;
          }
          await loadEmployees();
        } catch (err) {
          showToast(err.message, true);
        }
        return;
      }

      const editBlogId = event.target.closest('[data-edit-blog]')?.dataset.editBlog;
      if (editBlogId) {
        const rec = (state.blogs.results || []).find((b) => b.id === Number(editBlogId));
        if (rec) openModal('blog', rec);
        return;
      }

      const delBlogId = event.target.closest('[data-delete-blog]')?.dataset.deleteBlog;
      if (delBlogId && confirm('Delete this blog post and all of its comments?')) {
        try {
          await apiRequest(`/blogs/${delBlogId}/`, { method: 'DELETE' });
          showToast('Blog deleted.');
          if ((state.blogs.results || []).length === 1 && state.blogPage > 1) {
            state.blogPage -= 1;
          }
          await loadBlogs();
        } catch (err) {
          showToast(err.message, true);
        }
        return;
      }

      const editCommentBtn = event.target.closest('[data-edit-comment]');
      if (editCommentBtn) {
        const commentId = Number(editCommentBtn.dataset.editComment);
        const blogId = Number(editCommentBtn.dataset.blogId);
        const blog = (state.blogs.results || []).find((b) => b.id === blogId);
        const comment = blog?.comments?.find((c) => c.id === commentId);
        if (comment) openModal('comment', comment);
        return;
      }

      const delCommentId = event.target.closest('[data-delete-comment]')?.dataset.deleteComment;
      if (delCommentId) {
        try {
          await apiRequest(`/comments/${delCommentId}/`, { method: 'DELETE' });
          showToast('Comment removed.');
          await loadBlogs();
        } catch (err) {
          showToast(err.message, true);
        }
      }
    });

    document.addEventListener('submit', async (event) => {
      const commentForm = event.target.closest('[data-add-comment-blog]');
      if (!commentForm) return;
      event.preventDefault();

      const blogId = Number(commentForm.dataset.addCommentBlog);
      const input = commentForm.querySelector('input[name="comment_text"]');
      const text = input.value.trim();
      if (!text) return;

      try {
        await apiRequest('/comments/', {
          method: 'POST',
          body: { blog: blogId, comment_text: text },
        });
        input.value = '';
        showToast('Comment added.');
        await loadBlogs();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // Student filters
    document.getElementById('student-search').addEventListener('input', debounce(() => loadStudents()));
    document.getElementById('student-branch-filter').addEventListener('change', () => loadStudents());
    document.getElementById('student-order').addEventListener('change', () => loadStudents());
    document.getElementById('student-reset-btn').addEventListener('click', () => {
      document.getElementById('student-search').value = '';
      document.getElementById('student-branch-filter').value = '';
      document.getElementById('student-order').value = 'id';
      loadStudents();
    });

    // Employee filters
    const reloadEmployeesFromStart = debounce(() => {
      state.employeePage = 1;
      loadEmployees();
    });
    document.getElementById('employee-search').addEventListener('input', reloadEmployeesFromStart);
    document.getElementById('employee-designation-filter').addEventListener('input', reloadEmployeesFromStart);
    document.getElementById('employee-id-min').addEventListener('input', reloadEmployeesFromStart);
    document.getElementById('employee-id-max').addEventListener('input', reloadEmployeesFromStart);
    document.getElementById('employee-order').addEventListener('change', () => {
      state.employeePage = 1;
      loadEmployees();
    });
    document.getElementById('employee-page-size').addEventListener('change', () => {
      state.employeePage = 1;
      loadEmployees();
    });
    document.getElementById('employee-reset-btn').addEventListener('click', () => {
      document.getElementById('employee-search').value = '';
      document.getElementById('employee-designation-filter').value = '';
      document.getElementById('employee-id-min').value = '';
      document.getElementById('employee-id-max').value = '';
      document.getElementById('employee-order').value = 'id';
      document.getElementById('employee-page-size').value = '6';
      state.employeePage = 1;
      loadEmployees();
    });

    // Blog filters
    document.getElementById('blog-search').addEventListener(
      'input',
      debounce(() => {
        state.blogPage = 1;
        loadBlogs();
      })
    );
    document.getElementById('blog-order').addEventListener('change', () => {
      state.blogPage = 1;
      loadBlogs();
    });
    document.getElementById('blog-page-size').addEventListener('change', () => {
      state.blogPage = 1;
      loadBlogs();
    });
    document.getElementById('blog-reset-btn').addEventListener('click', () => {
      document.getElementById('blog-search').value = '';
      document.getElementById('blog-order').value = '-id';
      document.getElementById('blog-page-size').value = '6';
      state.blogPage = 1;
      loadBlogs();
    });

    // Modal & Inspector controls
    document.getElementById('crud-form').addEventListener('submit', handleModalSubmit);
    document.getElementById('modal-close-btn').addEventListener('click', closeModal);
    document.getElementById('modal-cancel-btn').addEventListener('click', closeModal);
    document.getElementById('crud-modal').addEventListener('click', (event) => {
      if (event.target.id === 'crud-modal') closeModal();
    });

    document.getElementById('refresh-all-btn').addEventListener('click', loadAllInitial);
    document.getElementById('toggle-inspector-btn').addEventListener('click', () => {
      const drawer = document.getElementById('inspector-drawer');
      drawer.hidden = !drawer.hidden;
    });
    document.getElementById('close-inspector-btn').addEventListener('click', () => {
      document.getElementById('inspector-drawer').hidden = true;
    });
    document.getElementById('clear-inspector-btn').addEventListener('click', () => {
      state.inspectorEntries = [];
      renderInspector();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    setActiveSection(state.activeSection);
    bindEvents();
    renderInspector();
    loadAllInitial();
  });
})();
