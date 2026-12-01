/**
 * - Fetches data from the server (GET)
 * - Submits new todos via fetch (POST)
 * - Deletes todos (DELETE)
 */

const API = '/api/todos';

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

function showMessage(el, text, type = 'success') {
  if (!el) return;
  el.textContent = text;
  el.className = `message ${type}`;
  el.hidden = false;
  setTimeout(() => { el.hidden = true; }, 4000);
}

// Fetch all todos
async function fetchTodos() {
  try {
    const res = await fetch(API);
    if (!res.ok) throw new Error('Failed to load todos');
    return await res.json();
  } catch (err) {
    console.error(err);
    return [];
  }
}

// results table
async function renderResultsTable() {
  const tbody = document.getElementById('todos-body');
  const emptyMsg = document.getElementById('empty-message');
  if (!tbody) return;

  const todos = await fetchTodos();

  tbody.innerHTML = '';

  if (todos.length === 0) {
    if (emptyMsg) emptyMsg.hidden = false;
    return;
  }
  if (emptyMsg) emptyMsg.hidden = true;

  todos.forEach(todo => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${todo.id}</td>
      <td>${escapeHtml(todo.task)}</td>
      <td><span class="priority-tag ${todo.priority}">${todo.priority}</span></td>
      <td>${formatDate(todo.creation_date)}</td>
      <td><strong>${formatDate(todo.deadline)}</strong></td>
      <td>
        <button class="btn btn-danger" data-id="${todo.id}">Delete</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  // delete handlers
  tbody.querySelectorAll('.btn-danger').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      if (!confirm('Delete this task?')) return;
      await deleteTodo(id);
      renderResultsTable();
    });
  });
}

// render preview
async function renderPreview() {
  const list = document.getElementById('preview-list');
  if (!list) return;

  const todos = await fetchTodos();
  const latest = todos.slice(-3).reverse();

  list.innerHTML = '';

  if (latest.length === 0) {
    list.innerHTML = '<p class="empty">No tasks yet.</p>';
    return;
  }

  latest.forEach(todo => {
    const div = document.createElement('div');
    div.className = `todo-item priority-${todo.priority}`;
    div.innerHTML = `
      <div>
        <div class="task-text">${escapeHtml(todo.task)}</div>
        <div class="meta">${todo.priority} · due ${formatDate(todo.deadline)}</div>
      </div>
    `;
    list.appendChild(div);
  });
}

// add todo
async function addTodo(data) {
  const res = await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Could not add task');
  }
  return res.json();
}

// delete todo
async function deleteTodo(id) {
  const res = await fetch(`${API}/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Could not delete');
  return res.json();
}

// escape
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// bootstrap
document.addEventListener('DOMContentLoaded', () => {
  // Set default creation date to today on the form
  const dateInput = document.getElementById('creation_date');
  if (dateInput && !dateInput.value) {
    dateInput.value = new Date().toISOString().slice(0, 10);
  }

  // form submission (inside index.html)
  const form = document.getElementById('todo-form');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msgEl = document.getElementById('form-message');

      const data = {
        task: form.task.value.trim(),
        priority: form.priority.value,
        creation_date: form.creation_date.value || undefined
      };

      try {
        const created = await addTodo(data);
        showMessage(msgEl, `Added “${created.task}” – deadline set to ${created.deadline}`, 'success');
        form.reset();
        if (dateInput) dateInput.value = new Date().toISOString().slice(0, 10);
        form.priority.value = 'medium';
        renderPreview();
      } catch (err) {
        showMessage(msgEl, err.message, 'error');
      }
    });
  }

  // results (tasks) page
  if (document.getElementById('todos-body')) {
    renderResultsTable();
    const refreshBtn = document.getElementById('refresh-btn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', renderResultsTable);
    }
  }

  // preview on home page
  renderPreview();
});
