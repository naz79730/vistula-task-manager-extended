# Vistula Task Manager Extended

A task manager web application built with plain **HTML, CSS and JavaScript**.
All data is stored in **Supabase (PostgreSQL)** and accessed through the **Supabase REST API**. There is no separate backend server.

| | |
|---|---|
| **Student** | Sudenaz Çetinkaya |
| **Student ID** | **79730** |
| **Teammate** | Salih Efe Öztürk (79732) |
| **Live application** | https://naz79730.github.io/vistula-task-manager-extended/ |
| **Statistics page** | https://naz79730.github.io/vistula-task-manager-extended/statistics.html |
| **Application info** | https://naz79730.github.io/vistula-task-manager-extended/info.json |

## Features

- Display, create, edit and delete tasks
- Mark tasks as completed or incomplete
- Display and create categories
- Assign a category to a new task and change the category of an existing task (Edit)
- Category name shown next to every task
- Filter tasks by category and by completion status (both filters can be combined, e.g. *University + Incomplete*)
- Statistics page (`statistics.html`), added by my teammate through a Pull Request

## Files

| File | Purpose |
|---|---|
| `index.html` | Main page |
| `style.css` | Styles |
| `app.js` | Application logic and all REST API requests |
| `config.json` | Public Supabase configuration (project URL and publishable key) |
| `info.json` | Application information (`studentId`, `applicationName`, `version`) |
| `statistics.html` | Statistics page (implemented by my teammate) |
| `database.sql` | SQL that creates the tables, the relationship, sample data and RLS policies |

## Database structure

### `categories`

| Column | Type | Rules |
|---|---|---|
| `id` | `BIGINT` | Primary key, generated automatically (identity) |
| `name` | `TEXT` | Required, unique |

### `tasks`

| Column | Type | Rules |
|---|---|---|
| `id` | `BIGINT` | Primary key, generated automatically (identity) |
| `title` | `TEXT` | Required |
| `description` | `TEXT` | Optional |
| `completed` | `BOOLEAN` | Default `false` |
| `category_id` | `BIGINT` | Required, **foreign key** → `categories.id` |

## Relationship between tasks and categories

The relationship is **one-to-many**:

- one **category** can have **many tasks**,
- every **task** belongs to exactly **one category**.

```
categories (1) ───────< (many) tasks
   id  <──────────────────  category_id
```

`tasks.category_id` is a foreign key that references `categories.id`. The database therefore does not allow a task with a category id that does not exist. The foreign key uses `ON DELETE RESTRICT`, so a category that still has tasks cannot be deleted.

Because of the foreign key, Supabase can return the category name together with each task: `select=*,categories(name)`.

## Row Level Security

RLS is enabled on both tables. The application has no login, so the policies give the public `anon` role (the publishable key used in the browser) these rights:

| Table | Allowed for `anon` |
|---|---|
| `categories` | `SELECT`, `INSERT` |
| `tasks` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` |

Only the public publishable key is stored in `config.json`. The secret / service role key and the database password are **not** in this repository.

## REST API requests

Base URL: `https://<project-ref>.supabase.co/rest/v1`
Every request sends the header `apikey: <publishable key>`.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/categories?select=*` | Retrieve all categories |
| `POST` | `/categories` | Create a category |
| `GET` | `/tasks?select=*,categories(name)` | Retrieve tasks together with category names |
| `GET` | `/tasks?category_id=eq.1` | Retrieve tasks from category 1 (University) |
| `GET` | `/tasks?completed=eq.false` | Retrieve incomplete tasks |
| `GET` | `/tasks?select=*,categories(name)&category_id=eq.1&completed=eq.false` | Incomplete University tasks (both filters) |
| `POST` | `/tasks` | Create a task |
| `PATCH` | `/tasks?id=eq.1` | Update a task, including its category |
| `DELETE` | `/tasks?id=eq.1` | Delete a task |

### Examples (curl)

```bash
URL=https://<project-ref>.supabase.co/rest/v1
KEY=<publishable key>

# All categories
curl "$URL/categories?select=*" -H "apikey: $KEY"

# Create a category
curl -X POST "$URL/categories" -H "apikey: $KEY" -H "Content-Type: application/json" \
  -H "Prefer: return=representation" -d '{"name":"Sport"}'

# Tasks with category names
curl "$URL/tasks?select=*,categories(name)" -H "apikey: $KEY"

# Tasks in category 1
curl "$URL/tasks?category_id=eq.1" -H "apikey: $KEY"

# Incomplete tasks
curl "$URL/tasks?completed=eq.false" -H "apikey: $KEY"

# Update task 1: mark it completed and move it to category 2
curl -X PATCH "$URL/tasks?id=eq.1" -H "apikey: $KEY" -H "Content-Type: application/json" \
  -H "Prefer: return=representation" -d '{"completed":true,"category_id":2}'
```

## How to run locally

```bash
git clone https://github.com/naz79730/vistula-task-manager-extended.git
cd vistula-task-manager-extended
python3 -m http.server 8000
```

Then open http://localhost:8000. (A local server is needed because the app loads `config.json` with `fetch`.)

To use your own database: create a Supabase project, run `database.sql` in the SQL Editor, and put your project URL and publishable key into `config.json`.

## Team collaboration (Pull Requests)

Both Pull Requests are merged.

| Pull Request | Author | Description |
|---|---|---|
| [naz79730/vistula-task-manager-extended#1](https://github.com/naz79730/vistula-task-manager-extended/pull/1) | Salih Efe Öztürk (79732) | Adds `statistics.html` to my repository. I reviewed, tested and merged it. |
| [vistula-team-project-79732/vistula-task-manager-extended#1](https://github.com/vistula-team-project-79732/vistula-task-manager-extended/pull/1) | Sudenaz Çetinkaya (79730) | Adds `statistics.html` to Salih's repository. |
