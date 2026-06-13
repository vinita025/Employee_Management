# Employee Management System (AMS)

This is the backend for a small employee management system. It handles employees, 
managers, projects, and tasks. You can create employees, set up a manager hierarchy,
assign people to projects, hand out tasks, and the people involved get notified in
real time when something changes.

Stack: Node.js, Express, PostgreSQL with Sequelize, Redis for caching, and Socket.IO
for the live notifications. Auth is done with JWT.

## What it does

- Login/logout with JWT (access + refresh tokens), and three roles: admin, manager, employee
- Create, read, update, delete employees
- Manager hierarchy where one employee can report to several managers at different levels
  (Team Lead, Project Manager, Delivery Manager, etc.)
- Projects that you can assign multiple employees to
- Tasks that belong to a project and get assigned to an employee by a manager
- Employee listing is cached in Redis, and the cache is cleared automatically when
  data changes
- Real-time notifications: the employee gets pinged when a task is assigned to them,
  and their managers get pinged when they update a task
- Pagination, search, filtering, and sorting on the list endpoints
- Validation on requests, a consistent response shape, and a central error handler

## Before you start

You need these installed and running:

- Node.js 18 or newer
- PostgreSQL
- Redis

## Getting it running

```bash
# install packages
npm install

# copy the example env file and fill in your values
cp .env.example .env

# create the database (it's called AMS)
npm run db:create

# create the tables
npm run db:migrate

# add the default admin user
npm run db:seed
```

Then start it:

```bash
npm run dev     # for development, restarts on changes
npm start       # for production
```

It runs on http://localhost:5000 by default. There's a health check at `GET /health`
if you just want to see it's alive.

### Other scripts you might need

| Command | What it does |
|---|---|
| `npm run db:create` | Creates the AMS database |
| `npm run db:migrate` | Runs the migrations |
| `npm run db:migrate:undo` | Undoes the last migration |
| `npm run db:migrate:undo:all` | Undoes all migrations |
| `npm run db:seed` | Seeds the admin user |

## The .env file

Copy `.env.example` to `.env` and fill it in. Here's what's in there:

```env
NODE_ENV=development
PORT=5000
APP_NAME=EmployeeManagementSystem

DB_HOST=localhost
DB_PORT=5432
DB_NAME=AMS
DB_USER=postgres
DB_PASSWORD=
DB_DIALECT=postgres

JWT_SECRET=your_access_secret
JWT_EXPIRES_IN=15m
JWT_REFRESH_SECRET=your_refresh_secret
JWT_REFRESH_EXPIRES_IN=30d

REDIS_HOST=127.0.0.1
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0
CACHE_TTL=3600

SOCKET_CORS_ORIGIN=http://localhost:3000

LOG_LEVEL=debug
LOG_FILE=logs/app.log
```

## Default admin

The seeder creates one admin so you can log in and create everyone else.

- Email: `admin@ams.com`
- Password: `Admin@12345`

Only an admin can create new employees, so start here.

## How responses look

Everything comes back in the same shape so it's easy to work with on the frontend.

Success:

```json
{
  "success": true,
  "message": "Employees fetched successfully",
  "data": {},
  "pagination": {
    "page": 1,
    "limit": 10,
    "totalItems": 42,
    "totalPages": 5,
    "hasNextPage": true,
    "hasPrevPage": false
  }
}
```

The `pagination` block only shows up on list endpoints.

Errors:

```json
{
  "success": false,
  "status": "fail",
  "message": "Employee not found."
}
```

## Logging in

Most routes need a token. Log in first, then send the access token on every request:

```
Authorization: Bearer <accessToken>
```

When the access token expires, hit the refresh-token endpoint to get a new one
instead of logging in again.

## The API

Everything sits under `http://localhost:5000/api`. A lock 🔒 means you need a token.

### Auth — /api/auth

| Method | Path | Token | Who | What |
|---|---|---|---|---|
| POST | `/register` | 🔒 | admin | Create a new user + employee |
| POST | `/login` | no | anyone | Log in, get tokens back |
| POST | `/refresh-token` | no | anyone | Get a fresh access token |
| POST | `/logout` | 🔒 | anyone | Log out |
| GET | `/me` | 🔒 | anyone | Your own profile |

Login body:

```json
{ "email": "admin@ams.com", "password": "Admin@12345" }
```

You get back `accessToken`, `refreshToken`, `user`, and `employee`.

Register body:

```json
{
  "name": "Jane Doe",
  "email": "jane@ams.com",
  "password": "Secret@123",
  "role": "employee",
  "mobileNumber": "+919876543210",
  "designation": "Backend Developer",
  "department": "Engineering"
}
```

Refresh body:

```json
{ "refreshToken": "<token>" }
```

### Employees — /api/employees

| Method | Path | Token | Who | What |
|---|---|---|---|---|
| GET | `/` | 🔒 | anyone | List employees (cached) |
| GET | `/:id` | 🔒 | anyone | One employee |
| POST | `/` | 🔒 | admin | Create an employee |
| PUT | `/:id` | 🔒 | admin, manager, or yourself | Update an employee |
| DELETE | `/:id` | 🔒 | admin | Delete (soft) an employee |

On the list endpoint you can pass: `page`, `limit` (max 100), `search`, `status`
(active, inactive, on_leave, terminated), `department`, `sort` (name, designation,
status, createdAt, joiningDate), and `order` (ASC or DESC).

Create body:

```json
{
  "name": "Jane Doe",
  "email": "jane@ams.com",
  "password": "Secret@123",
  "role": "employee",
  "mobileNumber": "+919876543210",
  "designation": "Backend Developer",
  "department": "Engineering",
  "joiningDate": "2026-01-15"
}
```

A regular employee can only update their own profile, and they can't change their
own status.

### Hierarchy — /api/hierarchies

| Method | Path | Token | Who | What |
|---|---|---|---|---|
| POST | `/` | 🔒 | admin, manager | Assign a manager to an employee |
| GET | `/employee/:employeeId` | 🔒 | anyone | All managers of an employee |
| GET | `/manager/:managerId/team` | 🔒 | anyone | A manager's direct reports |
| PUT | `/:id` | 🔒 | admin, manager | Change the manager or the level |
| DELETE | `/:id` | 🔒 | admin, manager | Remove a hierarchy mapping |

Assign body:

```json
{
  "employeeId": "uuid-of-employee",
  "managerId": "uuid-of-manager",
  "levelName": "Team Lead"
}
```

An employee can have more than one manager, one per level (like Team Lead, then
Project Manager, then Delivery Manager).

### Projects — /api/projects

| Method | Path | Token | Who | What |
|---|---|---|---|---|
| GET | `/` | 🔒 | anyone | List projects |
| GET | `/:id` | 🔒 | anyone | One project |
| POST | `/` | 🔒 | admin, manager | Create a project |
| PUT | `/:id` | 🔒 | admin, manager | Update a project |
| DELETE | `/:id` | 🔒 | admin | Delete (soft) a project |
| GET | `/:id/members` | 🔒 | anyone | Who's on the project |
| POST | `/:id/members` | 🔒 | admin, manager | Add an employee to the project |
| DELETE | `/:id/members/:employeeId` | 🔒 | admin, manager | Remove them from the project |

List filters: `page`, `limit`, `status` (pending, active, on_hold, completed, cancelled).

Create body:

```json
{
  "name": "Apollo Platform",
  "description": "Internal billing platform",
  "status": "active",
  "startDate": "2026-01-01",
  "endDate": "2026-06-30"
}
```

Add member body:

```json
{ "employeeId": "uuid-of-employee", "roleOnProject": "Developer" }
```

### Tasks — /api/tasks

| Method | Path | Token | Who | What |
|---|---|---|---|---|
| GET | `/` | 🔒 | anyone (scoped to your role) | List tasks |
| GET | `/employee/:employeeId` | 🔒 | yourself or your team | Tasks for one employee |
| GET | `/manager/:managerId` | 🔒 | yourself or your team | Tasks a manager handed out |
| GET | `/:id` | 🔒 | anyone with access | One task |
| POST | `/` | 🔒 | admin, manager | Create and assign a task |
| PUT | `/:id` | 🔒 | depends on role | Update a task |
| PATCH | `/:id/status` | 🔒 | the task owner | Change the status |
| DELETE | `/:id` | 🔒 | admin, manager | Delete (soft) a task |

List filters: `page`, `limit`, `status` (todo, in_progress, in_review, completed,
blocked), `priority` (low, medium, high, critical), `projectId`, `assignedTo`,
`search`, `dueDate`, `sort`, `order`.

Create body:

```json
{
  "title": "Build login API",
  "description": "Implement JWT login",
  "priority": "high",
  "dueDate": "2026-02-01",
  "projectId": "uuid-of-project",
  "assignedTo": "uuid-of-employee"
}
```

Change status body:

```json
{ "status": "in_progress" }
```

A few rules on tasks: an employee can only touch their own tasks, and on a normal
update they can change the description and the status. Managers can update tasks
they created or tasks belonging to their team. Admin can do anything. When a task
is marked completed, the `completedAt` time is set automatically.

## Caching

The employee list and single-employee lookups are cached in Redis. The cache lasts
for `CACHE_TTL` seconds (an hour by default). Whenever an employee is created,
updated, or deleted, the related cache is cleared so you never get stale data.

If Redis happens to be down, it doesn't break anything — the app just skips the cache
and reads from the database.

## Real-time notifications

Socket.IO handles the live stuff. When you connect, pass your access token, and the
server puts you in your own private channel.

```js
import { io } from "socket.io-client";

const socket = io("http://localhost:5000", {
  auth: { token: "<accessToken>" },
});

// a task got assigned to me
socket.on("task:assigned", (data) => console.log(data));

// someone on my team updated a task
socket.on("task:updated", (data) => console.log(data));
```

Two things trigger a notification:

- A manager assigns a task — the employee gets a `task:assigned` event (if they're online)
- An employee updates a task or its status — all of their managers get a `task:updated` event

## Who can do what

| Action | admin | manager | employee |
|---|---|---|---|
| Create employees | yes | no | no |
| Update an employee | yes | yes | only themselves |
| Delete an employee | yes | no | no |
| Manage the hierarchy | yes | yes | no |
| Create/update projects | yes | yes | no |
| Delete a project | yes | no | no |
| Create/assign tasks | yes | yes | no |
| Update a task | yes | own + team | own (description/status) |
| Change task status | yes | yes | only their own |
| Delete a task | yes | only ones they made | no |

## How the code is laid out

```
src/
├── app.js          # express setup, middleware, routes
├── server.js       # starts the http server and socket.io
├── config/         # database and redis setup
├── controllers/    # take the request, call a service, send the response
├── services/       # the actual logic, db calls, caching, notifications
├── models/         # sequelize models and their relationships
├── migrations/     # database tables
├── seeders/        # the default admin
├── routes/         # endpoints and their validation
├── middlewares/    # auth, validation, error handling
├── sockets/        # socket.io auth and the notify helpers
└── utils/          # response helper, errors, cache helper, jwt, logger
```

The idea is: routes call controllers, controllers call services, and the services do
the real work. Keeps things easy to follow.

The database is PostgreSQL, called AMS, and all the tables are made through Sequelize
migrations rather than by hand.
