# MediDash: Medicine Delivery Dashboard

An internal, responsive web dashboard for a medicine delivery business. Staff sign up / sign in, see order summary cards, then search, filter and tab through customers and open any customer's profile and order history.

**Live demo:** https://medicine-delivery-dashboard.onrender.com. Sign in with `demo@medidash.test` / `Demo@1234`. It's on Render's free plan, so the first load after a quiet period can take up to a minute.

**Stack:** React 19 + Vite + Tailwind CSS v4 (frontend) · Node.js + Express 5 (backend) · SQLite via Node's built-in `node:sqlite` (database) · JWT in an httpOnly cookie (auth)

| Document | Contents |
|---|---|
| [docs/DESIGN.md](docs/DESIGN.md) | Part A (problem), Part B (flows + sequence diagrams), Part C (stack, UI/UX, responsive plan, data model, API, auth, trade-offs) |
| [docs/TESTING.md](docs/TESTING.md) | Part E: automated tests, edge cases, mobile/laptop layout checks |

---

## Run it locally

### Prerequisites
- **Node.js 22.13 or newer** (24 LTS recommended). Check with `node -v`.
- That's all. No database server is needed: SQLite is built into Node and the database is a single file created on first start.

### 1. Install
```bash
git clone <repo-url> medidash
cd medidash
npm run setup        # installs root, server and client dependencies
```

### 2. (Optional) configure the backend
```bash
cp server/.env.example server/.env    # Windows: copy server\.env.example server\.env
```
| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | API port |
| `JWT_SECRET` | dev-only secret (with a warning) | Signs session tokens. **Required** when `NODE_ENV=production`. |
| `DATABASE_FILE` | `server/data/medicine.db` | Location of the SQLite file |

### 3. Start
```bash
npm run dev
```
This starts both apps together:
- API at **http://localhost:4000**
- Web app at **http://localhost:5173** (open this; Vite forwards `/api` calls to the API)

### 4. Sign in
On first start the database is created and filled with **dummy data** (60 customers, ~290 orders). Use the demo account, or create your own on the Sign up page:

```
Email:    demo@medidash.test
Password: Demo@1234
```
The login page also has a **"Use demo account"** button.

---

## Database setup

There is nothing to install or configure:

- The schema (`users`, `customers`, `orders`, `order_items`, with foreign keys, CHECK constraints and indexes) is in [server/src/db.js](server/src/db.js) and is created automatically on start.
- If the database is empty, demo data from [server/src/seed.js](server/src/seed.js) is inserted. The data is deterministic, so every run gets the same customers. It deliberately includes customers with **zero orders** and one with **42 orders**.
- To **wipe and re-seed** at any time:
  ```bash
  npm run seed
  ```
- To inspect the data, open `server/data/medicine.db` with any SQLite viewer (e.g. *DB Browser for SQLite*, or the VS Code SQLite extension).

All data is fake. No real payments or orders are made.

---

## Run the tests
```bash
npm test
```
Runs 37 backend tests (Node's built-in test runner + supertest against an in-memory database): signup/login validation and errors, sessions, summary cards, search, tabs, filters, pagination, zero/many-order customers. Details in [docs/TESTING.md](docs/TESTING.md).

---

## Production build (single server)
```bash
npm run build                                       # builds client/dist
NODE_ENV=production JWT_SECRET=<long-random> npm start
# Windows PowerShell:
#   $env:NODE_ENV="production"; $env:JWT_SECRET="<long-random>"; npm start
```
Express then serves both the API and the built React app at http://localhost:4000. `NODE_ENV=production` marks the session cookie `Secure`, so a hosted version needs HTTPS.

### Deploying to Render
The repo includes a [render.yaml](render.yaml) blueprint (build command, start command, health check, Node 24 and a generated `JWT_SECRET`). In Render: **New → Blueprint → select this repo → Apply**.

On Render's free plan:
- The service sleeps after ~15 minutes without traffic, so the first visit after that takes about a minute to wake up.
- The disk isn't persistent: the database is re-created with the demo data on every restart or redeploy, and accounts created through Sign up are lost then. The demo login always works. For permanent data, attach a Render disk and set `DATABASE_FILE` to a path on it, or move to PostgreSQL.

---

## Project structure
```
.
├── shared/validation.js          # signup/login rules used by BOTH client and server
├── server/
│   ├── src/
│   │   ├── index.js              # starts the server, opens DB, seeds if empty
│   │   ├── app.js                # Express app factory (routes, auth guard, errors)
│   │   ├── db.js                 # SQLite connection + schema
│   │   ├── auth.js               # signup / login / logout / me + requireAuth middleware
│   │   ├── seed.js               # deterministic demo data
│   │   └── routes/
│   │       ├── dashboard.js      # GET /api/dashboard/summary
│   │       └── customers.js      # GET /api/customers, /cities, /:id
│   ├── scripts/seed.js           # npm run seed (reset + reseed)
│   └── tests/                    # node:test + supertest
├── client/
│   └── src/
│       ├── pages/                # LoginPage, SignupPage, DashboardPage
│       ├── components/
│       │   ├── auth/             # AuthLayout, TextField, PasswordField, checklist
│       │   ├── layout/AppShell   # sidebar (laptop) / drawer (mobile)
│       │   └── dashboard/        # SummaryCards, StatusTabs, CustomerToolbar,
│       │                         # CustomerList, Pagination, CustomerDrawer
│       ├── context/AuthContext   # current user, login/signup/logout
│       ├── hooks/                # useApi (fetch + abort), debounce, scroll lock
│       └── lib/                  # api client, formatters
└── docs/                         # DESIGN.md (Parts A–C), TESTING.md (Part E)
```

## API at a glance
| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/signup` | – | Create staff account → session cookie |
| POST | `/api/auth/login` | – | Sign in → session cookie |
| POST | `/api/auth/logout` | – | Clear session |
| GET | `/api/auth/me` | ✔ | Current user |
| GET | `/api/dashboard/summary` | ✔ | Total / pending / delivered orders, total customers |
| GET | `/api/customers` | ✔ | `search, status, from, to, city, sort, page, pageSize` → list + pagination + tab counts |
| GET | `/api/customers/cities` | ✔ | Cities for the filter |
| GET | `/api/customers/:id` | ✔ | Profile, stats, order history with items |

## Troubleshooting
- **`No such built-in module: node:sqlite`**: your Node is older than 22.13. Upgrade Node.
- **Port already in use**: set `PORT` in `server/.env` (and update the proxy target in `client/vite.config.js`), or stop the other process.
- **Signed out unexpectedly**: sessions last 8 hours, and changing `JWT_SECRET` invalidates existing ones. Sign in again.
