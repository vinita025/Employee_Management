# AMS — Manual Testing Guide

Generated from the actual implementation. Every endpoint, body, enum, cache key, and
socket event below is taken from the real code, not assumptions.

## Reference values (from code)

**Base URL:** `http://localhost:5000/api`  ·  **Health:** `http://localhost:5000/health`

**Seeded admin:** `admin@ams.com` / `Admin@12345`

**Enums:**
- User `role`: `admin` | `manager` | `employee`
- Employee `status`: `active` | `inactive` | `on_leave` | `terminated`
- Project `status`: `pending` | `active` | `on_hold` | `completed` | `cancelled`
- Task `status`: `todo` | `in_progress` | `in_review` | `completed` | `blocked`
- Task `priority`: `low` | `medium` | `high` | `critical`

**Redis cache keys:** `emp:list:*`, `emp:single:<id>`, `proj:list:*`, `proj:single:<id>` (TTL 3600s)

**Socket events:** client emits `join` (with userId); server emits `task:assigned` (to assignee), `task:updated` (to managers)

**CLI tool paths (this machine):**
- psql: `"C:\Program Files\PostgreSQL\17\bin\psql.exe"`
- redis: `"C:\Program Files\Memurai\memurai-cli.exe"`

**Standard success shape:**
```json
{ "success": true, "message": "...", "data": { }, "pagination": { } }
```
**Standard error shape:**
```json
{ "success": false, "status": "fail", "message": "..." }
```

---

## Step 1: Start PostgreSQL

Already runs as a Windows service. Verify:
```powershell
Get-Service postgresql-x64-17
(Test-NetConnection 127.0.0.1 -Port 5432).TcpTestSucceeded   # expect True
```
**Verify DB exists:**
```powershell
$env:PGPASSWORD="Post@#123"
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -h localhost -d AMS -c "\dt"
```
Expect 7 tables: `users`, `employees`, `employee_hierarchies`, `projects`, `employee_projects`, `tasks`, `SequelizeMeta`.

## Step 2: Start Redis

Runs as a service. Verify:
```powershell
Get-Service Memurai
& "C:\Program Files\Memurai\memurai-cli.exe" PING     # expect PONG
```

## Step 3: Run Migrations (only on a fresh DB)

Already done. For a clean re-run from scratch:
```powershell
npm run db:migrate:undo:all
npm run db:migrate
npm run db:seed
```
**Verify:**
```powershell
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -h localhost -d AMS -c "SELECT name FROM \"SequelizeMeta\";"
```
Expect all 6 migration filenames listed.

## Step 4: Start Server

```powershell
npm run dev
```
Expect in console:
```
PostgreSQL connected successfully
Redis connected successfully
Socket.IO initialised and listening for connections
Server running on port 5000 [development]
```
**Verify:** open `http://localhost:5000/health` → `{ "success": true, ... }`

> Tip: keep this terminal open. Open a **second** PowerShell window for the test commands below.
> In every block below, after Step 5 you must set `$AH` (auth header) from the login token.

---

## Step 5: Test Login API

- **Endpoint:** `/api/auth/login`  · **Method:** `POST` · **Auth:** none

**Request body:**
```json
{ "email": "admin@ams.com", "password": "Admin@12345" }
```
**Expected response (200):** `success: true`, `data.accessToken`, `data.refreshToken`, `data.user` (no password), `data.employee`.

**PowerShell:**
```powershell
$base="http://localhost:5000/api"; $H=@{"Content-Type"="application/json"}
$login = Invoke-RestMethod "$base/auth/login" -Method POST -Headers $H -Body '{"email":"admin@ams.com","password":"Admin@12345"}'
$tok = $login.data.accessToken
$AH = @{ "Content-Type"="application/json"; "Authorization"="Bearer $tok" }
$login.data.user
```
**DB verification:** refresh token gets stored:
```sql
SELECT email, role, LEFT("refreshToken",20) AS token_start FROM users WHERE email='admin@ams.com';
```
**Edge cases:**
- Wrong password → `401 "Invalid email or password."`
- Unknown email → **same** `401` (anti-enumeration — must NOT say "user not found")
- Missing email → `422 "Validation failed — email: ..."`

## Step 6: Test Get Me / Auth guard

- **Endpoint:** `/api/auth/me` · **Method:** `GET` · **Auth:** Bearer

```powershell
Invoke-RestMethod "$base/auth/me" -Headers $AH
```
**Expected (200):** your user + linked employee.
**Edge cases:**
- No `Authorization` header → `401 "No token provided..."`
- `Authorization: Bearer garbage` → `401 "Invalid access token..."`

## Step 7: Test Register API (admin creates manager)

- **Endpoint:** `/api/auth/register` · **Method:** `POST` · **Auth:** admin only

**Body:**
```json
{ "name":"John Manager", "email":"mgr1@ams.com", "password":"Manager@123", "role":"manager", "designation":"Project Manager" }
```
**Expected (201):** `data.user` (role manager) + `data.employee`. Save `data.employee.id` as **managerId**.
```powershell
$mgr = Invoke-RestMethod "$base/auth/register" -Method POST -Headers $AH -Body '{"name":"John Manager","email":"mgr1@ams.com","password":"Manager@123","role":"manager","designation":"Project Manager"}'
$managerId = $mgr.data.employee.id
```
**DB verification (1 user + 1 employee created in one transaction):**
```sql
SELECT u.email, u.role, e.name, e.designation
FROM users u JOIN employees e ON e."userId"=u.id WHERE u.email='mgr1@ams.com';
```
**Edge cases:**
- Duplicate email → `409 "An account with this email already exists."`
- `password` < 8 chars → `422`
- A **manager** token calling register → `403` (admin-only)
- `role:"superuser"` → `422 "Invalid role"`

## Step 8: Test Employee Create API

- **Endpoint:** `/api/employees` · **Method:** `POST` · **Auth:** admin only

**Body:**
```json
{ "name":"Jane Emp", "email":"jane@ams.com", "password":"Jane@1234", "role":"employee", "designation":"Engineer", "department":"Engineering" }
```
**Expected (201):** employee object with linked `user`. Save `data.id` as **empId**.
```powershell
$emp = Invoke-RestMethod "$base/employees" -Method POST -Headers $AH -Body '{"name":"Jane Emp","email":"jane@ams.com","password":"Jane@1234","role":"employee","designation":"Engineer","department":"Engineering"}'
$empId = $emp.data.id
```
**DB verification:**
```sql
SELECT name, "companyEmail", status, department FROM employees WHERE "companyEmail"='jane@ams.com';
```
**Redis verification (cache invalidated on create):**
```powershell
& "C:\Program Files\Memurai\memurai-cli.exe" KEYS "emp:list:*"   # should be empty right after a create
```
**Edge cases:** duplicate email → `409`; missing name → `422`; non-admin → `403`.

## Step 9: Test Employee List — Pagination / Search / Filter

- **Endpoint:** `/api/employees` · **Method:** `GET` · **Auth:** any logged-in

**Query params:** `page`, `limit` (1–100), `search` (name/email/designation), `status`, `department`, `sort` (`name|designation|status|createdAt|joiningDate`), `order` (`ASC|DESC`).

```powershell
Invoke-RestMethod "$base/employees?page=1&limit=10" -Headers $AH
Invoke-RestMethod "$base/employees?search=jane" -Headers $AH
Invoke-RestMethod "$base/employees?status=active&sort=name&order=ASC" -Headers $AH
```
**Expected (200):** `data` array + `pagination { page, limit, totalItems, totalPages, hasNextPage, hasPrevPage }`.

**Redis verification (this is the assignment's required cache):**
```powershell
$cli="C:\Program Files\Memurai\memurai-cli.exe"
Invoke-RestMethod "$base/employees?page=1&limit=10" -Headers $AH | Out-Null   # 1st call → DB + cache
& $cli KEYS "emp:list:*"                # key now present
& $cli TTL "emp:list:1:10::::createdAt:DESC"   # ~3600, counting down
```
Call the same URL again → served from cache (in the running server's console you'll see `Employee list served from cache` at debug level).
**Edge cases:** `limit=500` → capped to 100; `page=abc` → `422`; `status=wrong` → `422`.

## Step 10: Test Employee Update (+ ownership rule)

- **Endpoint:** `/api/employees/:id` · **Method:** `PUT` · **Auth:** admin, manager, or the employee themselves

**Body (any subset):**
```json
{ "designation":"Senior Engineer", "mobileNumber":"+91-9876543210" }
```
**Expected (200):** updated employee.
**DB verification:**
```sql
SELECT designation, "mobileNumber" FROM employees WHERE id='<empId>';
```
**Edge cases (the important ones):**
- Employee Jane logs in and updates **her own** record → allowed.
- Employee Jane tries to update **someone else's** id → `403 "You are not permitted to update another employee's profile."`
- Employee tries to set `status` on herself → silently dropped (only admin/manager can change status).

## Step 11: Test Manager Hierarchy — Assign

- **Endpoint:** `/api/hierarchies` · **Method:** `POST` · **Auth:** admin, manager

**Body:**
```json
{ "employeeId":"<empId>", "managerId":"<managerId>", "levelName":"Team Lead" }
```
**Expected (201):** hierarchy row with embedded `employee` + `manager`.
```powershell
$body = "{`"employeeId`":`"$empId`",`"managerId`":`"$managerId`",`"levelName`":`"Team Lead`"}"
Invoke-RestMethod "$base/hierarchies" -Method POST -Headers $AH -Body $body
```
**DB verification:**
```sql
SELECT "employeeId","managerId","levelName","isActive" FROM employee_hierarchies WHERE "employeeId"='<empId>';
```
**Edge cases:**
- Assign **second** manager at level `"Team Lead"` for same employee → `409` (one active manager per level; enforced by partial unique index).
- Add a level `"Project Manager"` for same employee → allowed (multi-level).
- `employeeId == managerId` → `400 "An employee cannot be their own manager."`

## Step 12: Test Hierarchy — Fetch employee managers & manager team

- **Employee's managers:** `GET /api/hierarchies/employee/:employeeId`
- **Manager's team:** `GET /api/hierarchies/manager/:managerId/team`

```powershell
Invoke-RestMethod "$base/hierarchies/employee/$empId" -Headers $AH
Invoke-RestMethod "$base/hierarchies/manager/$managerId/team" -Headers $AH
```
**Expected:** first returns `{ employee, managers:[...] }`; second returns `{ manager, team:[...] }` containing Jane.

## Step 13: Test Hierarchy — Update & Deactivate

- **Update:** `PUT /api/hierarchies/:id` body `{ "levelName":"Project Manager" }` or `{ "managerId":"<otherId>" }` → old row set `isActive=false`, new active row created (audit trail).
- **Deactivate:** `DELETE /api/hierarchies/:id` → sets `isActive=false`, not a hard delete.

**DB verification (history preserved):**
```sql
SELECT "levelName","isActive","updatedAt" FROM employee_hierarchies WHERE "employeeId"='<empId>' ORDER BY "createdAt";
```
You should see deactivated old rows + one active new row.

## Step 14: Test Project Create / List / Update

- **Create:** `POST /api/projects` (admin, manager)
```json
{ "name":"Apollo", "description":"rebuild", "status":"active", "startDate":"2026-06-01", "endDate":"2026-12-31" }
```
Save `data.id` as **projId**.
- **List:** `GET /api/projects?page=1&limit=10&search=apo&status=active`
- **Update:** `PUT /api/projects/:id` body `{ "status":"on_hold" }`

**DB verification:**
```sql
SELECT name, status, "createdBy" FROM projects WHERE name='Apollo';
```
**Redis verification:**
```powershell
& $cli KEYS "proj:*"   # proj:list:* appears after a GET list; cleared after create/update
```
**Edge cases:** `status:"weird"` → `422`; `endDate` before `startDate` → `422` (model validator `isAfterStartDate`); employee role creating project → `403`.

## Step 15: Test Project — Assign / List / Remove Members

- **Assign:** `POST /api/projects/:id/members` body `{ "employeeId":"<empId>", "roleOnProject":"Developer" }`
- **List members:** `GET /api/projects/:id/members`
- **Remove:** `DELETE /api/projects/:id/members/:employeeId` (sets `isActive=false`)

**DB verification:**
```sql
SELECT "employeeId","roleOnProject","isActive" FROM employee_projects WHERE "projectId"='<projId>';
```
**Edge cases:** assigning the **same** employee twice → `409 "already actively assigned"`; assigning to a non-existent project → `404`.

## Step 16: Test Task Create (Socket Scenario 1)

- **Endpoint:** `/api/tasks` · **Method:** `POST` · **Auth:** admin, manager

**Body:**
```json
{ "title":"Build login API", "description":"JWT auth", "priority":"high", "dueDate":"2026-07-01", "projectId":"<projId>", "assignedTo":"<empId>" }
```
**Expected (201):** task with `status:"todo"`, embedded project/assignee/assigner. Save `data.id` as **taskId**.
**DB verification:**
```sql
SELECT title, status, priority, "assignedTo","assignedBy","projectId" FROM tasks WHERE title='Build login API';
```
**Socket effect:** if Jane is connected via socket, she receives event `task:assigned` (see Step 22).
**Edge cases:** bad `projectId` UUID → `422`; non-existent project → `404`; employee role creating task → `403`.

## Step 17: Test Task Update (field restrictions by role)

- **Endpoint:** `/api/tasks/:id` · **Method:** `PUT` · **Auth:** all roles (service restricts fields)

| Role | Allowed fields |
|---|---|
| employee | `description` only (own task) |
| manager | `title, description, priority, dueDate, assignedTo` (own/team tasks) |
| admin | all + `assignedBy, projectId` |

**Edge cases:**
- Employee Jane updates `description` on her task → 200.
- Employee Jane sends `{ "priority":"low" }` → field ignored; if **only** that field sent → `400 "No valid fields provided for update."`
- Employee updates a task **not** hers → `403 "You can only update your own tasks."`

## Step 18: Test Task Status Update (Socket Scenario 2)

- **Endpoint:** `/api/tasks/:id/status` · **Method:** `PATCH` · **Auth:** all (ownership enforced)

**Body:**
```json
{ "status":"in_progress" }
```
**Expected (200):** task with new status.
**DB verification — `completedAt` auto-stamp:**
```sql
-- set to completed:
-- PATCH {"status":"completed"} then:
SELECT status, "completedAt" FROM tasks WHERE id='<taskId>';   -- completedAt now has a timestamp
-- move back to in_progress → completedAt becomes NULL again
```
**Socket effect:** when Jane (employee) changes status, **all her hierarchy managers** receive `task:updated` (see Step 22).
**Edge case:** `status:"done"` (not in enum) → `422`.

## Step 19: Test Task Listing & Filtering (role-scoped)

- **Endpoint:** `/api/tasks` · **Method:** `GET`
- **Filters:** `status`, `priority`, `projectId`, `assignedTo` (admin/manager only), `search` (title), `dueDate` (returns tasks due ≤ date), `page`, `limit`, `sort`, `order`.

```powershell
Invoke-RestMethod "$base/tasks?status=in_progress&priority=high" -Headers $AH
```
**Role scoping (verify by logging in as each role):**
- admin → sees all tasks
- manager → tasks they assigned + tasks of their direct reports
- employee → only tasks assigned to them

## Step 20: Test Employee-specific & Manager-specific tasks

- `GET /api/tasks/employee/:employeeId` — admin/manager any; employee only their own id (else `403`).
- `GET /api/tasks/manager/:managerId` — admin any; manager only their own id (else `403`).

## Step 21: Redis Caching — full verification

```powershell
$cli="C:\Program Files\Memurai\memurai-cli.exe"
& $cli FLUSHALL                                   # clear cache
Invoke-RestMethod "$base/employees?page=1&limit=10" -Headers $AH | Out-Null
& $cli KEYS "emp:list:*"                           # key now exists  → caching works
& $cli GET "emp:list:1:10::::createdAt:DESC"       # raw cached JSON
& $cli TTL "emp:list:1:10::::createdAt:DESC"       # ~3600 → TTL set
# Now mutate and confirm invalidation:
Invoke-RestMethod "$base/employees" -Method POST -Headers $AH -Body '{"name":"Cache Test","email":"cache@ams.com","password":"Cache@123"}' | Out-Null
& $cli KEYS "emp:list:*"                           # empty again → invalidation works
```
**What to confirm:** key appears on read, disappears on create/update/delete. Same pattern for `proj:*`.

## Step 22: Socket.IO — real-time notifications

The socket is **authenticated** — you connect with a JWT access token, and the
server derives your identity (and personal room) from the verified token. No
client-supplied userId. Connections without a valid token are rejected.

Create a tiny client. Save as `socket-test.js` in the backend folder:
```js
// socket-test.js  — run:  node socket-test.js <ACCESS_TOKEN>
const { io } = require("socket.io-client");
const token = process.argv[2];
const socket = io("http://localhost:5000", { auth: { token } });
socket.on("connect", () => console.log("connected & authenticated", socket.id));
socket.on("connect_error", (e) => console.log("REJECTED:", e.message));
socket.on("task:assigned", (d) => console.log("TASK ASSIGNED >>>", JSON.stringify(d, null, 2)));
socket.on("task:updated",  (d) => console.log("TASK UPDATED  >>>", JSON.stringify(d, null, 2)));
```
Install the client lib once: `npm install socket.io-client`

**Scenario 1 (assignment):**
1. Log in as Jane (Step 23) and copy her `accessToken`.
2. Run `node socket-test.js <jane-access-token>` → shows `connected & authenticated`.
3. In another window, as admin/manager, create a task assigned to Jane (Step 16).
4. The socket window prints **TASK ASSIGNED >>>** with task info. ✅

**Scenario 2 (update → managers):**
1. Log in as the manager, copy the `accessToken`, run `node socket-test.js <manager-access-token>`.
2. Log in as Jane, PATCH her task status (Step 18).
3. Manager's socket window prints **TASK UPDATED >>>**. ✅ (Every active hierarchy manager receives it.)

**Auth edge case:** run `node socket-test.js badtoken` → prints **REJECTED: Authentication failed...** (proves the socket now rejects unauthenticated clients).

## Step 23: Role-Based Access Control — matrix to verify

Log in as each role and confirm:

| Action | admin | manager | employee |
|---|---|---|---|
| Register / create employee | ✅ | ❌ 403 | ❌ 403 |
| Delete employee | ✅ | ❌ 403 | ❌ 403 |
| Create/assign hierarchy | ✅ | ✅ | ❌ 403 |
| Create project | ✅ | ✅ | ❌ 403 |
| Delete project | ✅ | ❌ 403 | ❌ 403 |
| Create task | ✅ | ✅ | ❌ 403 |
| Update own task description | ✅ | ✅ | ✅ |
| Update someone else's task | ✅ | team only | ❌ 403 |
| Delete task | ✅ | own assigned | ❌ 403 |

To log in as Jane:
```powershell
$jl = Invoke-RestMethod "$base/auth/login" -Method POST -Headers $H -Body '{"email":"jane@ams.com","password":"Jane@1234"}'
$JH = @{ "Content-Type"="application/json"; "Authorization"="Bearer $($jl.data.accessToken)" }
# now try a forbidden action, expect 403:
try { Invoke-RestMethod "$base/employees" -Method POST -Headers $JH -Body '{"name":"x","email":"x@x.com","password":"xxxxxxxx"}' } catch { $_.Exception.Response.StatusCode.value__ }  # 403
```

## Step 24: Validation testing (express-validator)

Send deliberately bad input, expect `422` with a `Validation failed — ...` message:
- Login with `email:"notanemail"` → 422
- Register with `password:"123"` → 422 (min 8)
- Create task with `projectId:"123"` (not a UUID) → 422
- Employee list `?limit=999` → capped (not error); `?page=0` → 422
- Task status `?status=foo` → 422

## Step 25: Error handling testing

- **404 route:** `GET http://localhost:5000/api/nope` → `404 "Route GET /api/nope not found."`
- **404 resource:** `GET /api/employees/00000000-0000-0000-0000-000000000000` → `404 "Employee not found."`
- **401:** call any protected route with no token → 401.
- **409:** duplicate email on register → 409.
- **Dev vs prod shape:** with `NODE_ENV=development` errors include `stack`; set `NODE_ENV=production` and confirm stack is hidden and 500s show the generic message.

---

## Soft-delete verification (paranoid)

`users`, `employees`, `projects`, `tasks` use soft-delete. After a DELETE, the row still exists with `deletedAt` set and is hidden from normal queries:
```sql
SELECT id, "deletedAt" FROM tasks WHERE "deletedAt" IS NOT NULL;     -- soft-deleted tasks
SELECT id, "isActive" FROM employee_hierarchies WHERE "isActive"=false;  -- deactivated links
```

## Quick full regression (one shot)

The repo was verified with a 14-check script that exercises login → register → employee → hierarchy → project → task → status → filter → RBAC → cache. To re-run that flow manually, follow Steps 5–21 in order.

---

## Final checklist before submission

- [ ] `npm install` works on a clean clone
- [ ] `npm run db:create && npm run db:migrate && npm run db:seed` succeeds
- [ ] Server boots: Postgres + Redis + Socket.IO all log "connected/initialised"
- [ ] `/health` returns 200
- [ ] Login returns access + refresh tokens; password never appears in any response
- [ ] All 6 tables + SequelizeMeta exist; admin row seeded
- [ ] Employee CRUD works; list has pagination/search/filter
- [ ] Redis: `emp:list:*` key appears on read, clears on write (TTL ~3600)
- [ ] Hierarchy: multi-level assign, one-active-per-level enforced, team fetch works
- [ ] Project CRUD + member assign/remove works
- [ ] Task create/update/status/filter works; `completedAt` auto-stamps
- [ ] Socket Scenario 1 (assign → employee) fires
- [ ] Socket Scenario 2 (update → managers) fires
- [ ] RBAC matrix (Step 23) all correct — 403s where expected
- [ ] Validation returns 422 on bad input
- [ ] 404 / 401 / 409 errors return the standard error shape
- [ ] `.env` is filled (DB password quoted), secrets not the placeholder values
- [ ] `AMS.postman_collection.json` imports and runs
- [ ] README updated (remove the `queues/` reference or implement BullMQ)

### Known gaps to mention if asked (from the audit)
1. ✅ FIXED — Socket.IO now authenticates the JWT on the handshake; userId comes from the verified token.
2. ✅ FIXED — Access token TTL reduced to 15m (refresh token stays 30d, revocable).
3. BullMQ is a dependency but unused; README references a non-existent `queues/` folder.
4. Manager task scoping is one level deep (direct reports only), though a recursive CTE helper exists.
