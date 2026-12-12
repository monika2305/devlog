# 🐞 DevLog

**DevLog is a zero-config bug tracker for student and small dev teams.** It keeps the focus of a developer tool and the simplicity of a to-do board, and adds bug-specific fields, a strict status workflow, an activity history and duplicate detection.

Small teams often track bugs in WhatsApp chats and spreadsheets. Bugs get lost, the same bug is reported three times, nobody knows who owns what, and there is no record of what happened. DevLog gives the team one place to report, assign and close issues. You sign up, create a project, add teammates and start reporting, with nothing to configure.

> Built with the MERN stack (MongoDB, Express, React, Node.js) for the Frigga Cloud Software Developer Intern technical task.

---

## Contents
1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Architecture](#architecture)
4. [Setup and installation](#setup-and-installation)
5. [Running the app](#running-the-app)
6. [Screenshots](#screenshots)
7. [AI development experience with Code0](#ai-development-experience-with-code0)
8. [Testing](#testing)
9. [API reference](#api-reference)
10. [Design decisions](#design-decisions)
11. [Known limitations](#known-limitations)

---

## Features

### Insights: three flagship features

#### 🔍 Duplicate Detective
Finds bug reports that describe the same problem, so the team fixes each bug once.
- **Project-wide scan** compares every pair of unfinished issues and lists suspected duplicates, best match first, with a **similarity score ring** and the **shared keywords as evidence** ("Both mention: login, button").
- **Side-by-side cards** (original report vs possible duplicate) with one-click actions: **Link as duplicate**, **Swap original**, or **Not a duplicate** (remembered, so the pair is never suggested again).
- **Linked groups** show each original with its duplicates; any link can be undone.
- On an issue page: a "Duplicate of #…" banner, a "N duplicate reports linked" list on the original, and a **Mark duplicate** picker that shows Duplicate Detective's suggestions first.
- The same engine also warns you **while you type** a new bug's title.

#### 🕰 Time Machine
Rewinds any issue to show exactly what it looked like at every moment.
- Pick an issue, then **drag the slider**, click a point on the timeline, or press **Replay** to watch its history play back. Keyboard: ← → to step, Space to play or pause.
- A **snapshot card** shows the full state at that moment (status, resolution, priority, assignee, due date, labels, duplicate link, number of comments), with the fields that changed in that step highlighted.
- **Time in each status:** a bar and breakdown of how long the issue spent open, in progress, resolved and so on.
- Open it from any issue with the **Time Machine** button.

#### 💓 Team Pulse
Shows who is working on what, who is overloaded, and who has room for the next bug.
- **A card per developer:** unfinished, in progress, overdue and urgent issues, fixes this week, average fix time, actions this week, and what they are working on now.
- **Load gauge:** each unfinished issue adds to a load score (critical 3, high 2, medium 1, low 0.5), giving **Light / Balanced / Overloaded**.
- **"Best person for the next bug"** suggestion (lowest load, then fewest overdue, then fastest fixer), plus a warning when someone is overloaded.
- The bug form's **Suggest** button uses Team Pulse to pick the assignee for you.

### Accounts
- Register (with password confirmation and a strength meter), log in and log out with JWT authentication.
- Show/hide password toggle.
- **Remember me:** unticked (the default), you must log in again each time you open the app in a new browser session; a refresh in the same tab keeps you logged in. Ticked, you stay logged in on that device until you log out.
- An expired or invalid session sends you back to the login page.

### Projects and teams
- Create a project. The creator becomes its **owner**.
- The owner adds teammates by email and can remove them. A removed member's unfinished issues are unassigned automatically.
- People outside a project cannot see anything in it.

### Bug reports
- Each issue has a title, description, **steps to reproduce**, **expected vs actual behaviour**, **environment**, priority (low, medium, high or critical), assignee and a **linked PR or commit URL**.
- Only project members can be assigned.
- Only the person who reported an issue, or the project owner, can delete it.

### Status workflow
Issues can only move along valid paths:

```
open ──► in-progress ──► resolved ──► closed
            │   ▲            │           │
            ▼   │            ▼           │
           open └──── in-progress        │
            ▲                            │
            └────────────────────────────┘  (reopen)
```

| From | Allowed next status |
|---|---|
| open | in-progress |
| in-progress | resolved, open |
| resolved | closed, in-progress (reopen) |
| closed | open (reopen) |

- An invalid jump, such as open → closed, is rejected with a clear message.
- The issue page shows a **workflow stepper** (Open → In progress → Resolved → Closed) and only offers the valid next actions, such as "Start progress", "Resolve", "Stop progress" or "Reopen".
- Resolving an issue requires a **resolution**: fixed, can't reproduce, duplicate or won't fix. Reopening clears it.

### Duplicate detection
While you type a new issue's title, DevLog checks the project's open issues and warns you about likely duplicates, showing their status and assignee. It catches reports such as these as the same bug:

- "Login button not responding"
- "Unable to log in"
- "Login functionality broken"

Each match shows a similarity percentage, its status and its assignee in a collapsible "Possible duplicates" panel. The warning never blocks you: if it is a different bug, you can still create it. See [Design decisions](#design-decisions) for how it works.

### Finding issues
- **Status tabs with counts** (All, Open, In progress, Resolved, Closed).
- Filter by priority and assignee (including "Me" and "Unassigned"), and search titles.
- Click the Priority, Created or Updated column headers to sort.
- Pagination. Filters are kept in the URL, so a filtered view can be bookmarked or shared.

### Collaboration and history
- Comments on every issue.
- An **activity timeline** records who created the issue and who changed its status, assignee or priority, and when.

### Dashboard
- **KPI cards:** total issues, overdue, high priority (with the critical count), unassigned, completion rate and **average time to resolve**. Each card links to the matching filtered issue list.
- **Status distribution** donut chart (plain SVG, no chart library).
- **Workload:** unfinished issues per teammate and per priority.
- **Attention required:** flags urgent issues nobody owns, critical issues not started, and unfinished issues with no update for 3+ days.
- **Recent activity** feed across the whole project.

### Kanban board
- Columns for Open, In progress, Resolved and Closed, with drag-and-drop.
- **Drag-and-drop follows the workflow:** while you drag, allowed columns are highlighted and blocked ones are greyed out with "Not allowed from Open". Dropping on a blocked column is refused with a message. Dropping on Resolved asks how it was resolved. The server enforces the same rules.
- Filter cards, show only your issues, and use each card's "⋯" menu as a keyboard-friendly alternative to dragging.

### Due dates and labels
- Optional **due date** on each issue. Unfinished late issues show a red "Overdue 2d" badge, issues due today or tomorrow show an amber badge, and overdue issues appear first in "Attention required".
- **Labels:** Frontend, Backend, UI, Database, Security and Performance, shown as coloured tags.
- Filter by label, toggle "Overdue", and sort by due date (issues without a date last).

### Quick actions
- A "⋯" menu on every issue row and board card changes status, priority or assignee without opening the issue. It only offers moves the workflow allows, and "Resolve" asks for a resolution.

### Notifications
- A bell in the top bar with an unread count, refreshed every 30 seconds.
- You are notified when someone **assigns you** an issue, **comments** on an issue you reported or are assigned to, or **changes the status** of one. You are never notified about your own actions.
- All and Unread tabs, mark one or all as read, and click to open the issue.

### Command palette
- Press **Ctrl+K** (⌘K on Mac) anywhere to search issues and projects, jump to pages (dashboard, issues, board, analytics), create a bug, see your issues or overdue issues, or switch theme.
- Fully keyboard-driven: ↑ ↓ to move, Enter to open, Esc to close.

### Analytics
- **Bug trend:** reported vs resolved per week for the last 8 weeks (plain SVG line chart).
- Average time to resolve **by priority**, issues by label, and a **team contribution** table (reported, resolved and comments per member).
- Weekly change and net backlog change.

### CSV export
- **Export CSV** on the issues page downloads exactly the list you are looking at (current filters applied), ready for Excel or Google Sheets. Cells that look like formulas are escaped to prevent CSV injection.

### Dark and light mode
- Sun/moon toggle in the top bar. It follows your system setting by default, remembers your choice, and applies it before the page draws, so there is no flash of the wrong theme.

### Interface
- Sidebar navigation with the current project's Dashboard, Issues, Board, Analytics, Report a bug and Members pages, plus a top bar with search, theme toggle and notifications.
- Two-column bug report form: writing on the left, properties (priority, assignee, environment, linked PR) on the right.
- Activity timeline with an icon for each kind of event on a connected line.
- Responsive layout for smaller screens.

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, React Router 6, Axios |
| Backend | Node.js, Express 4 |
| Database | MongoDB with Mongoose 8 |
| Auth | JSON Web Tokens, bcryptjs |
| Validation | express-validator on the server, matching checks on the client |
| Security | Helmet, CORS, rate limiting on auth routes |
| Testing | Jest, Supertest |
| Tools | VS Code, Code0, Git and GitHub, Postman, MongoDB Compass |

---

## Architecture

```mermaid
flowchart LR
  subgraph Client [React client - Vite]
    Pages --> Hooks --> API[api/ - Axios + JWT interceptor]
    Pages --> Ctx[AuthContext]
  end
  API -- "/api (JSON)" --> Routes
  subgraph Server [Express API]
    Routes --> Auth[auth middleware: verify JWT]
    Auth --> Access[access middleware: project membership]
    Access --> Validate[validators: express-validator]
    Validate --> Controllers
    Controllers --> Models[Mongoose models]
    Controllers -. errors .-> EH[central error handler]
  end
  Models --> DB[(MongoDB)]
```

Every request goes through the same pipeline: **authenticate → check membership → validate → controller**. Errors from any step end up in one central handler, so every error response has the same shape.

### Folder structure
```
devlog/
├── server/
│   ├── src/
│   │   ├── config/        env.js, db.js
│   │   ├── models/        User, Project, Issue (comments and activity embedded)
│   │   ├── controllers/   auth, project, issue, stats
│   │   ├── routes/        auth, project, issue routes
│   │   ├── middleware/    auth (JWT), access (membership), validate, errorHandler
│   │   ├── validators/    express-validator rules
│   │   ├── utils/         ApiError, asyncHandler, statusFlow, duplicate
│   │   ├── app.js         builds the Express app (used by tests)
│   │   ├── server.js      connects to MongoDB and starts listening
│   │   └── seed.js        demo data
│   └── tests/             unit and API tests
├── client/
│   └── src/
│       ├── api/           Axios instance and all API calls
│       ├── context/       AuthContext (session), ProjectContext (current project for the sidebar)
│       ├── hooks/         useIssues, useProject, useDebounce
│       ├── pages/         Auth, Projects, Dashboard, Issues, NewIssue, IssueDetail, Members
│       ├── components/    AppShell, IssueForm, DuplicateWarning, WorkflowStepper, DonutChart, Timeline, Icon, ...
│       └── utils/         labels, validation, formatting, error helpers
└── docs/screenshots/
```

### Data model
| Collection | Key fields |
|---|---|
| **User** | name, email (unique), password (bcrypt hash, never returned) |
| **Project** | name, description, owner → User, members → [User] |
| **Issue** | project → Project, title, bug fields, priority, status, resolution, resolvedAt, dueDate, labels[], assignee → User, createdBy → User, **comments[]**, **activity[]** |
| **Notification** | user → User, actor → User, type (assigned, comment, status), project, issue, issueTitle, detail, read |

Indexes: `Project.members`; on Issue `{project, status}`, `{project, priority}`, `{project, assignee}`, `{project, createdAt}`, `{project, dueDate}` and `{project, labels}`; on Notification `{user, createdAt}` and `{user, read}`. They match the most common queries.

Notifications are a separate collection (unlike comments) because they are read per **user**, for the bell, not per issue.

---

## Setup and installation

### Prerequisites
- **Node.js 20 or newer** and npm
- **MongoDB**: a local install (Community Server) or a free MongoDB Atlas cluster
- **Git**

### Steps
1. Clone the repository:
   ```bash
   git clone https://github.com/monika2305/devlog.git
   cd devlog
   ```
2. Install dependencies for the server and the client:
   ```bash
   npm run install:all
   ```
3. Create the server's environment file by copying the example:
   ```bash
   # Windows
   copy server\.env.example server\.env
   # macOS / Linux
   cp server/.env.example server/.env
   ```
4. Open `server/.env` and check the values:

   | Variable | Meaning | Default |
   |---|---|---|
   | `PORT` | API port | `5000` |
   | `MONGO_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/devlog` |
   | `JWT_SECRET` | Secret used to sign tokens. **Change it.** | — |
   | `JWT_EXPIRES_IN` | How long a login lasts | `7d` |
   | `CLIENT_ORIGIN` | Allowed frontend origin for CORS | `http://localhost:5173` |
   | `TEST_MONGO_URI` | Database used by the tests. It is wiped. | `mongodb://127.0.0.1:27017/devlog_test` |

5. Optional: load demo data. **This deletes existing DevLog data.**
   ```bash
   npm run seed
   ```
   Demo logins (password `Password123` for both):
   - `monika@devlog.dev`: project owner
   - `rahul@devlog.dev`: project member

---

## Running the app

Open **two terminals** in the `devlog` folder.

1. **Terminal 1: API**
   ```bash
   npm run server
   ```
   You should see `DevLog API running at http://localhost:5000`.
2. **Terminal 2: client**
   ```bash
   npm run client
   ```
3. Open **http://localhost:5173** in your browser.

In development, Vite forwards `/api` requests to the API on port 5000, so no CORS setup is needed locally.

### Try the main workflow
1. Log in as `monika@devlog.dev`, or register a new account.
2. Open **Campus Events App** and look at the dashboard.
3. Go to **Issues**, try the filters and search, then click **Report a bug**.
4. Type `Unable to log in` as the title and watch the duplicate warning appear.
5. Open an issue, move it through the workflow, add a comment and check the activity timeline.
6. Log in as `rahul@devlog.dev` in another browser to see the member's view: no owner controls, and delete only on his own issues.

---

## Screenshots

> _TODO (Monika): add your own screenshots to `docs/screenshots/` and keep the file names below._

| Dashboard | Issues list |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Issues](docs/screenshots/issues.png) |

| Duplicate warning | Issue detail with activity timeline |
|---|---|
| ![Duplicate warning](docs/screenshots/duplicate-warning.png) | ![Issue detail](docs/screenshots/issue-detail.png) |

Demo video: _TODO (Monika): add a Loom or YouTube link, if you record one._

---

## AI development experience with Code0

> _TODO (Monika): write this section yourself after doing each activity in Code0. Describe what actually happened, including any time Code0 was wrong and you had to correct it. For each activity, record: what you asked, how it helped, what you checked yourself, and the result._

### Setup
- Code0 (CodeZero) VS Code extension by Frigga Labs, version: _____
- AI provider used through Code0: _____
- Modes used: _____ (Normal / Auto / Planned)

### Activity 1: Understanding the codebase
- **Task:** _e.g. traced how `PATCH /api/issues/:id` goes from the route to the database using Code0's chat / Functions view._
- **How Code0 helped:**
- **What I verified myself:**
- **Outcome:**

### Activity 2: Planning a change (Planned mode)
- **Task:**
- **How Code0 helped:**
- **What I verified myself:**
- **Outcome:**

### Activity 3: Debugging
- **Task:**
- **How Code0 helped:**
- **What I verified myself:**
- **Outcome:**

### Activity 4: Refactoring
- **Task:**
- **How Code0 helped:**
- **What I verified myself:**
- **Outcome:**

### Activity 5: Testing
- **Task:**
- **How Code0 helped:**
- **What I verified myself:**
- **Outcome:**

### Reflection
_What worked well with Code0, what did not, and where you had to rely on your own judgement._

---

## Testing

The server has **unit tests** for the core logic and **API tests** that call every endpoint with Supertest against a real MongoDB test database.

```bash
cd server
npm run test:unit   # status workflow + duplicate detection (no database needed)
npm test            # everything, including API tests (needs MongoDB running)
```

The API tests use `TEST_MONGO_URI` (default `mongodb://127.0.0.1:27017/devlog_test`). The suite wipes that database before and after running, and refuses to run unless the database name contains "test".

### What is covered
| Area | Tests |
|---|---|
| Auth | register, password never returned, duplicate email (409), validation (422), login, wrong password (401), `/me` without or with a bad token (401) |
| Projects | creator becomes owner, list only own projects, add member, duplicate member (409), unknown email (404), member cannot add members (403), non-member gets 404, remove member, owner cannot be removed (422) |
| Issues | create with bug fields, validation (422), assignee must be a member, read with permissions, update with activity log, comments |
| Delete rule | creator can delete, owner can delete, other member gets 403 |
| Access control | a non-member gets 404 on **every** issue and project route, no token gets 401, a malformed id gets 404 rather than a crash |
| Status workflow | the full path is logged, an invalid jump gets 422, resolving needs a resolution, reopening clears it |
| Listing | filters, "unassigned", search, regex characters in search, priority sort, **totals that match the active filter**, invalid filter (422) |
| Duplicates | finds similar open issues in the same project only, ignores closed issues |
| Stats | counts by status and priority, open issues by assignee, average resolve time, KPIs, attention list, recent activity order, **no password hashes in the response** |
| Due dates and labels | stored and validated, changes logged, label and overdue filters, due-date sort with no-date issues last, resolved issues are not overdue, overdue issues in stats and attention |
| Board | grouped by status, non-members get 404 |
| CSV export | header row, applies filters, formula cells escaped |
| Notifications | assignment, comment and status notifications go to the right people and never to the actor, mark one / all as read, cannot touch someone else's, deleted issues remove their notifications |
| Search | only my projects' issues and projects, validation |
| Analytics | weekly trend, resolve time by priority, label counts, per-member contribution |
| Duplicate Detective | scan finds pairs with shared keywords and the older report as original, link and unlink, cannot link to itself / another project / a duplicate, "not a duplicate" hides the pair, deleting an original clears links |
| Team Pulse | per-member counts, load score and level, busiest first, assignee suggestion, load thresholds |
| Unit | every allowed and blocked status transition, the three "login" reports match each other, unrelated titles do not, typo tolerance, CSV quoting and formula escaping |

### Manual checks
> _TODO (Monika): tick these off as you test the UI yourself, and note any bug you find and fix._

- [ ] Register (try mismatched passwords), log in, refresh the page (still logged in), log out
- [ ] Create a project; add a member by email; try an unknown email; remove a member
- [ ] Report a bug and see the duplicate warning; create it anyway
- [ ] Filter, search, sort and paginate the issue list; use the browser back button
- [ ] Edit an issue; change priority and assignee from the sidebar
- [ ] Move an issue through every status; try resolving without a resolution
- [ ] Comment on an issue; check the activity timeline
- [ ] Board: drag a card to an allowed column, then to a blocked one (message appears), then to Resolved (asks for a resolution)
- [ ] Row "⋯" menu: change status, priority and assignee from the list
- [ ] Add a due date in the past and check the Overdue badge, filter and dashboard
- [ ] Add labels and filter by label
- [ ] Log in as rahul@devlog.dev in another browser, assign Monika an issue, and check her bell
- [ ] Press Ctrl+K, search "login", open a result with Enter
- [ ] Open Analytics; export CSV from the issues page and open it in Excel
- [ ] Switch dark/light mode and refresh (choice is remembered)
- [ ] Duplicate Detective: link the suggested login pair, then unlink it; mark a pair "Not a duplicate"
- [ ] Time Machine: open "Login button not responding", press Replay, drag the slider, use ← →
- [ ] Team Pulse: check the load gauges; on the bug form, click Suggest next to Assignee
- [ ] As a member, check you cannot delete someone else's issue or add members
- [ ] Stop the API while the app is open and check the error messages

---

## API reference

All endpoints except register and login need an `Authorization: Bearer <token>` header.

| Method | Endpoint | Purpose | Who |
|---|---|---|---|
| POST | `/api/auth/register` | Create an account | Anyone |
| POST | `/api/auth/login` | Log in, returns a JWT | Anyone |
| GET | `/api/auth/me` | Current user, used to restore the session | Logged in |
| GET | `/api/projects` | My projects, with open-issue counts | Logged in |
| POST | `/api/projects` | Create a project | Logged in |
| GET | `/api/projects/:id` | Project with members | Member |
| POST | `/api/projects/:id/members` | Add a member by email | Owner |
| DELETE | `/api/projects/:id/members/:userId` | Remove a member | Owner |
| GET | `/api/projects/:id/stats` | Dashboard numbers: counts, KPIs, attention list, recent activity (one `$facet` aggregation) | Member |
| GET | `/api/projects/:id/issues` | List issues: `status`, `priority`, `assignee` (id, `me`, `unassigned`), `label`, `overdue`, `search`, `sort` (newest, oldest, priority, updated, due), `page`, `limit` | Member |
| POST | `/api/projects/:id/issues` | Create an issue | Member |
| GET | `/api/projects/:id/issues/similar?title=` | Duplicate check | Member |
| GET | `/api/projects/:id/issues/export` | Filtered list as CSV (same filters as the list) | Member |
| GET | `/api/projects/:id/board` | Every issue grouped by status, for the Kanban board | Member |
| GET | `/api/projects/:id/analytics` | Weekly trend, resolve time by priority, labels, contribution | Member |
| GET | `/api/notifications?unread=true` | My latest notifications and unread count | Logged in |
| PATCH | `/api/notifications/:id/read` | Mark one as read (own notifications only) | Logged in |
| PATCH | `/api/notifications/read-all` | Mark all as read | Logged in |
| GET | `/api/search?q=` | Command palette search across my projects | Logged in |
| GET | `/api/projects/:id/duplicates` | Duplicate Detective scan: suspected pairs (score, shared keywords) and linked groups | Member |
| POST | `/api/issues/:id/duplicate` | Mark as duplicate of `{ originalId }` | Member |
| DELETE | `/api/issues/:id/duplicate` | Remove the duplicate link | Member |
| POST | `/api/issues/:id/not-duplicate` | Mark two issues as different bugs `{ otherId }` | Member |
| GET | `/api/projects/:id/pulse` | Team Pulse: per-member workload, load level, assignee suggestion | Member |
| GET | `/api/issues/:id` | Issue with comments, activity and permissions | Member |
| PATCH | `/api/issues/:id` | Update fields and status | Member |
| DELETE | `/api/issues/:id` | Delete an issue | Creator or owner |
| POST | `/api/issues/:id/comments` | Add a comment | Member |

### Errors
Every error has the same shape:
```json
{ "message": "Please fix the highlighted fields", "details": { "title": "Title must be 3-150 characters" } }
```

| Code | When |
|---|---|
| 400 | The request body is not valid JSON |
| 401 | No token, or the token is invalid or expired; wrong email or password |
| 403 | Logged in and a member, but not allowed (e.g. a member adding members, or deleting someone else's issue) |
| 404 | Not found, **or not a member of the project** |
| 409 | Email already registered; user already a member |
| 422 | Validation failed; invalid status change |
| 429 | Too many login or register attempts |
| 500 | Unexpected server error (details are logged, never sent to the client) |

---

## Design decisions

**Why are comments and activity embedded in the issue?**
They always belong to exactly one issue, are always shown together with it, and stay small. Embedding means one query loads the whole issue page instead of three. The trade-off is MongoDB's 16 MB document limit, which a small team's issue will never reach. If comments grew without bound, they would move to their own collection.

**Why do non-members get 404 instead of 403?**
A 403 would confirm that the project or issue exists. Returning 404 reveals nothing to someone who should not know about it.

**How is access checked on `/api/issues/:id` when the URL has no project id?**
The `loadIssue` middleware loads the issue, then its project, and checks that the user is a member of *that* project. It runs before every issue route, so no route can forget the check, and the tests confirm it for every route.

**Why a status workflow instead of free status changes?**
It stops impossible histories, such as an issue jumping from open straight to closed without anyone working on it, and it makes the activity log meaningful. The rules live in one small table (`server/src/utils/statusFlow.js`) shared by the API and its tests, and the API tells the UI which next steps are allowed.

**How does duplicate detection work, and why not a MongoDB text index?**
A text index matches whole words. "Unable to log in" contains the words "log" and "in", not "login", so it would never match "Login button not responding". DevLog instead:
1. Normalises titles: lowercase, strip punctuation, join common split words ("log in" → "login", "sign up" → "signup"), and drop filler and generic symptom words ("unable", "not", "broken", "working").
2. Scores each open issue with **keyword overlap** (shared keywords ÷ keywords in the shorter title) and **trigram similarity**, which catches typos such as "loging".
3. Combines them (`0.7 × overlap + 0.3 × trigram`) and shows the top 3 matches above 0.5.

Small teams have tens or hundreds of open issues, so comparing them in Node takes milliseconds and needs no extra service. The trade-off is that it matches words, not meaning: "Can't sign in" and "Authentication fails" would not match. AI embeddings would fix that, at the cost of an external service; that is listed as future work.

**How does the Time Machine rebuild the past without storing snapshots?**
Every change is already recorded in the issue's activity log as `{ type, from, to }`. The Time Machine starts from the issue as it is now and walks the log **backwards**, undoing one change at a time (`client/src/utils/timeMachine.js`). That gives the exact state after every event, and time spent in each status, with no extra data stored. This is the idea behind **event sourcing**.

**How does Duplicate Detective stay fast?**
The scan compares pairs of unfinished issues (n² comparisons) using the same keyword and trigram scoring as the live warning. It is capped at 300 unfinished issues per scan, which is far more than a small team has. Links always point at the original report, never at another duplicate, so groups stay one level deep and can't form cycles.

**How does Team Pulse decide who is overloaded?**
Each unfinished issue adds to a load score weighted by priority (critical 3, high 2, medium 1, low 0.5). Under 3 is Light, under 7 is Balanced, 7 or more is Overloaded. The weights and thresholds are in one place (`server/src/controllers/pulseController.js`) and covered by tests.

**How does login work (JWT flow)?**
1. The user logs in. The server checks the bcrypt hash and signs a JWT containing the user id.
2. The client stores the token in `sessionStorage`, or in `localStorage` if "Remember me" is ticked (`client/src/api/token.js`).
3. An Axios interceptor adds `Authorization: Bearer <token>` to every request.
4. The `requireAuth` middleware verifies the token and loads the user.
5. On a page refresh, the client calls `/api/auth/me` to restore the session.
6. If the API ever returns 401, the client clears the token and sends the user to the login page.

---

## Known limitations

- **No real-time updates.** The bell polls every 30 seconds; other pages need a refresh to show teammates' changes.
- **No email notifications** (in-app only), and no @mentions.
- **No file attachments** such as screenshots on issues.
- **Two roles only:** owner and member. There are no admins, viewers or custom permissions.
- **Members are added by email without an invitation**, and the person must already have an account.
- **Search covers issue titles only**, not descriptions or comments.
- **Duplicate detection matches words, not meaning** (see above).
- **The JWT is stored in browser storage** (`sessionStorage`, or `localStorage` with "Remember me"), which is simple but readable by any script on the page. An httpOnly cookie would be safer in production.
- **There is no way to log out of all devices** or revoke a token before it expires.
- **Board order is not saved:** cards are sorted by priority and last update; you cannot reorder cards inside a column.
- **Due dates are calendar days** without a time; "overdue" is judged in the browser's time zone.

### Future work
- Real-time updates with WebSockets
- Email notifications and @mentions
- AI embeddings for meaning-based duplicate detection
- GitHub integration to link commits automatically
- Deployment (Render for the API, Vercel for the client, MongoDB Atlas)
