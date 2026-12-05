// Task Manager Extended - Sudenaz Çetinkaya (79730)
// Plain JavaScript. All data is read and written through the Supabase REST API.

const state = {
  baseUrl: '',      // e.g. https://xxxx.supabase.co/rest/v1
  key: '',          // public (publishable / anon) key from config.json
  categories: [],
  tasks: [],
  editingId: null   // id of the task that is being edited, or null
};

// ---------------------------------------------------------------------
// Supabase REST API
// ---------------------------------------------------------------------

// Sends one HTTP request to Supabase and returns the response data.
async function request(method, path, data) {
  const headers = {
    'apikey': state.key,
    'Content-Type': 'application/json',
    'Prefer': 'return=representation'   // return the created / changed rows
  };
  // Older Supabase projects use a JWT "anon" key that must also be sent as a Bearer token.
  if (state.key.startsWith('eyJ')) {
    headers['Authorization'] = 'Bearer ' + state.key;
  }

  const response = await fetch(state.baseUrl + path, {
    method: method,
    headers: headers,
    body: data ? JSON.stringify(data) : undefined
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || `${method} ${path} failed with status ${response.status}`);
  }

  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

// GET /categories?select=*
function getCategories() {
  return request('GET', '/categories?select=*&order=id.asc');
}

// POST /categories
function createCategory(name) {
  return request('POST', '/categories', { name: name });
}

// GET /tasks?select=*,categories(name)  + optional filters
// categories(name) asks Supabase to follow the foreign key category_id
// and add the name of the category to every task.
function getTasks(categoryId, completed) {
  let path = '/tasks?select=*,categories(name)';
  if (categoryId !== '') {
    path += '&category_id=eq.' + categoryId;    // e.g. category_id=eq.1
  }
  if (completed !== '') {
    path += '&completed=eq.' + completed;       // completed=eq.true or eq.false
  }
  path += '&order=id.asc';
  return request('GET', path);
}

// POST /tasks
function createTask(task) {
  return request('POST', '/tasks', task);
}

// PATCH /tasks?id=eq.{id}
function updateTask(id, changes) {
  return request('PATCH', '/tasks?id=eq.' + id, changes);
}

// DELETE /tasks?id=eq.{id}
function deleteTask(id) {
  return request('DELETE', '/tasks?id=eq.' + id);
}

// ---------------------------------------------------------------------
// Loading data
// ---------------------------------------------------------------------

async function loadCategories() {
  state.categories = await getCategories();
  showCategories();
}

async function loadTasks() {
  const categoryId = document.getElementById('categoryFilter').value;
  const completed = document.getElementById('statusFilter').value;
  state.tasks = await getTasks(categoryId, completed);
  showTasks();
}

// ---------------------------------------------------------------------
// Showing data on the page
// (textContent is used everywhere, so text from the database is never run as HTML)
// ---------------------------------------------------------------------

function showCategories() {
  const list = document.getElementById('categoryList');
  list.innerHTML = '';
  for (const category of state.categories) {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = category.name;
    const id = document.createElement('span');
    id.className = 'count';
    id.textContent = 'id ' + category.id;
    li.append(name, id);
    list.append(li);
  }

  // Category drop-down in the "Add a task" form
  fillCategoryOptions(document.getElementById('taskCategory'));

  // Category filter: keep the selected value if it still exists
  const filter = document.getElementById('categoryFilter');
  const selected = filter.value;
  filter.innerHTML = '';
  filter.append(new Option('All', ''));
  fillCategoryOptions(filter, false);
  filter.value = selected;
  if (filter.value !== selected) filter.value = '';
}

function fillCategoryOptions(select, clear = true) {
  if (clear) select.innerHTML = '';
  for (const category of state.categories) {
    select.append(new Option(category.name, category.id));
  }
}

function showTasks() {
  const list = document.getElementById('taskList');
  list.innerHTML = '';

  const done = state.tasks.filter(task => task.completed).length;
  document.getElementById('taskSummary').textContent =
    `Showing ${state.tasks.length} task(s), ${done} completed.`;

  if (state.tasks.length === 0) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'No tasks found.';
    list.append(li);
    return;
  }

  for (const task of state.tasks) {
    if (task.id === state.editingId) {
      list.append(createEditItem(task));
    } else {
      list.append(createTaskItem(task));
    }
  }
}

// One task in normal (read) mode
function createTaskItem(task) {
  const li = document.createElement('li');
  li.className = task.completed ? 'task completed' : 'task';

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = task.completed;
  checkbox.title = 'Completed';
  checkbox.addEventListener('change', () =>
    safely(async () => {
      await updateTask(task.id, { completed: checkbox.checked });
      await loadTasks();
    }));

  const body = document.createElement('div');
  body.className = 'task-body';

  const title = document.createElement('span');
  title.className = 'task-title';
  title.textContent = task.title;

  const badge = document.createElement('span');
  badge.className = 'badge';
  badge.textContent = task.categories ? task.categories.name : '-';

  body.append(title, badge);

  if (task.description) {
    const description = document.createElement('div');
    description.className = 'task-description';
    description.textContent = task.description;
    body.append(description);
  }

  const buttons = document.createElement('div');
  buttons.className = 'task-buttons';

  const editButton = document.createElement('button');
  editButton.className = 'light';
  editButton.textContent = 'Edit';
  editButton.addEventListener('click', () => {
    state.editingId = task.id;
    showTasks();
  });

  const deleteButton = document.createElement('button');
  deleteButton.className = 'delete';
  deleteButton.textContent = 'Delete';
  deleteButton.addEventListener('click', () => {
    if (!confirm('Delete "' + task.title + '"?')) return;
    safely(async () => {
      await deleteTask(task.id);
      await loadTasks();
    }, 'Task deleted.');
  });

  buttons.append(editButton, deleteButton);
  li.append(checkbox, body, buttons);
  return li;
}

// One task in edit mode: title, description and category can be changed
function createEditItem(task) {
  const li = document.createElement('li');
  li.className = 'task';

  const form = document.createElement('form');
  form.className = 'task-body edit-fields';

  const title = document.createElement('input');
  title.value = task.title;
  title.required = true;
  title.maxLength = 100;

  const description = document.createElement('input');
  description.value = task.description || '';
  description.placeholder = 'Description (optional)';
  description.maxLength = 250;

  const category = document.createElement('select');
  fillCategoryOptions(category);
  category.value = task.category_id;

  const buttons = document.createElement('div');
  buttons.className = 'task-buttons';
  const save = document.createElement('button');
  save.type = 'submit';
  save.textContent = 'Save';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'light';
  cancel.textContent = 'Cancel';
  cancel.addEventListener('click', () => {
    state.editingId = null;
    showTasks();
  });
  buttons.append(save, cancel);

  form.append(title, description, category, buttons);
  form.addEventListener('submit', event => {
    event.preventDefault();
    safely(async () => {
      await updateTask(task.id, {
        title: title.value.trim(),
        description: description.value.trim() || null,
        category_id: Number(category.value)
      });
      state.editingId = null;
      await loadTasks();
    }, 'Task updated.');
  });

  li.append(form);
  return li;
}

// ---------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------

function showStatus(text, isError) {
  const status = document.getElementById('status');
  status.textContent = text;
  status.className = isError ? 'status error' : 'status';
  status.hidden = false;
  clearTimeout(showStatus.timer);
  showStatus.timer = setTimeout(() => { status.hidden = true; }, 4000);
}

// Runs an action and shows an error message if it fails.
async function safely(action, successText) {
  try {
    await action();
    if (successText) showStatus(successText, false);
  } catch (error) {
    console.error(error);
    showStatus(error.message, true);
  }
}

// ---------------------------------------------------------------------
// Forms and filters
// ---------------------------------------------------------------------

document.getElementById('categoryForm').addEventListener('submit', event => {
  event.preventDefault();
  const input = document.getElementById('categoryName');
  const name = input.value.trim();
  if (name === '') return;
  safely(async () => {
    await createCategory(name);
    input.value = '';
    await loadCategories();
  }, 'Category "' + name + '" added.');
});

document.getElementById('taskForm').addEventListener('submit', event => {
  event.preventDefault();
  const title = document.getElementById('taskTitle');
  const description = document.getElementById('taskDescription');
  const category = document.getElementById('taskCategory');
  if (title.value.trim() === '') return;
  safely(async () => {
    await createTask({
      title: title.value.trim(),
      description: description.value.trim() || null,
      category_id: Number(category.value)
    });
    title.value = '';
    description.value = '';
    await loadTasks();
  }, 'Task added.');
});

// Both filters can be used together, e.g. University + Incomplete
document.getElementById('categoryFilter').addEventListener('change', () => safely(loadTasks));
document.getElementById('statusFilter').addEventListener('change', () => safely(loadTasks));

// ---------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------

async function start() {
  const config = await fetch('config.json', { cache: 'no-store' }).then(r => r.json());
  state.baseUrl = config.supabaseUrl.replace(/\/$/, '') + '/rest/v1';
  state.key = config.supabaseAnonKey;

  fetch('info.json', { cache: 'no-store' })
    .then(r => r.json())
    .then(info => {
      document.getElementById('footer').textContent =
        `${info.applicationName} v${info.version} - Student ID: ${info.studentId}`;
    })
    .catch(() => {});

  await loadCategories();
  await loadTasks();
}

safely(start);
