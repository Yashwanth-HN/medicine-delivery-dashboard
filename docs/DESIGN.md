# MediDash: Problem, Flows and Design

This document covers Parts A, B and C of the assessment. Part D is the code in this repository; Part E is in [TESTING.md](TESTING.md).

---

## Part A: Problem understanding

### What is a medicine delivery application?

It is a service where people order medicines online (from an app or website, often by uploading a prescription) and a pharmacy packs and delivers them to their door. There are four kinds of users:

| User | What they need |
|---|---|
| **Patients / customers** | Order medicines, upload prescriptions, track delivery. |
| **Pharmacists** | Check prescriptions, confirm stock, pack orders. |
| **Delivery staff** | Know which orders to pick up, where to go, and mark them delivered. |
| **Admins / operations staff** | See the whole business: who the customers are, which orders are stuck, how many were delivered, and follow up when something goes wrong. |

This project is the internal tool for the last group (plus pharmacists answering customer calls).

### Why does the business need an internal dashboard?

Without one, staff answer questions like *"Where is my order?"* or *"How many orders are still pending today?"* by digging through spreadsheets or raw database tables. That is slow and error-prone, and in healthcare a late delivery can mean a patient misses a dose.

With the dashboard, staff should be able to:

1. **Sign in securely.** Customer data is health-related and must not be public.
2. **See the state of the business at a glance**: total, pending and delivered orders, and number of customers.
3. **Find a customer in seconds** by name or phone number (the two things a caller gives you).
4. **Narrow the list**: only customers with pending orders, orders from last week, customers in one city.
5. **Open a customer** and see their contact details and full order history, including what was in each order and whether it needed a prescription.

### Key terms in simple words

- **Customer**: a person who buys medicines from us. We store their name, phone, email, address and city.
- **Order**: one purchase by a customer, made up of one or more medicines (order items), with a total amount and a payment method.
- **Order status**: where the order is in its life:
  - **Pending**: placed but not yet delivered (being packed or on the way). *Needs action.*
  - **Delivered**: reached the customer. *Done.*
  - **Cancelled**: will not be delivered (customer cancelled, out of stock, prescription rejected).
- **Summary metrics**: a few headline numbers computed from all orders and customers, so staff don't have to count: **Total Orders**, **Pending Orders**, **Delivered Orders**, **Total Customers**.

### What should the dashboard show so staff can act quickly?

- **Pending orders, highlighted.** That number is the to-do list. The Pending card is tinted amber with "Needs action", and clicking it jumps straight to customers with pending orders.
- **A search box that accepts a name *or* a phone number**, including partial and formatted numbers like `98765 43`.
- **Tabs with counts** (All 60 · Pending 15 · Delivered 57 · Cancelled 17), so you know before clicking whether a tab is empty.
- **Last order date and status on every row**, so most questions are answered without opening the customer.
- **One click to full details** (call/email links, spend, order history with items) in a side panel that keeps your place in the list.
- **Clear empty, loading and error states**, so "no results" is never confused with "still loading" or "server down".

---

## Part B: System and flow understanding

### Flow 1: Login to Dashboard

1. Staff opens the app. The app asks the server *"who am I?"* (`GET /api/auth/me`). With no valid session cookie, they are sent to **/login**.
2. They type email and password and press **Sign in**.
3. **Client-side validation** (same rules as the server, from `shared/validation.js`): both fields required, email format. Errors show under each field, and focus moves to the first bad field. Nothing is sent yet.
4. The form sends `POST /api/auth/login`.
5. **Server validation** repeats the checks (never trust the client), then looks up the user by email (case-insensitive) and compares the password with the bcrypt hash.
6. **Failure** → `401 Incorrect email or password.` (the same message whether the email or the password was wrong). The form shows a red banner, clears the password and focuses it.
7. **Success** → the server signs a JWT (8-hour expiry) and sets it as an **httpOnly, SameSite=Lax cookie**. It returns `{ user }`.
8. The app stores the user in React context and redirects to **/dashboard** (or the page they originally tried to open).
9. The dashboard fires three requests in parallel: `GET /api/dashboard/summary`, `GET /api/customers?page=1…`, `GET /api/customers/cities`. Skeletons show while they load.
10. The **4 summary cards** and the **customers list** (with tab counts) render.

Signup works the same way, with `POST /api/auth/signup` adding name and password-strength rules and a duplicate-email check (`409`).

```mermaid
sequenceDiagram
    actor S as Staff
    participant UI as React app
    participant API as Express API
    participant DB as SQLite

    S->>UI: Open /dashboard
    UI->>API: GET /api/auth/me
    API-->>UI: 401 (no cookie)
    UI-->>S: Redirect to /login
    S->>UI: Enter email + password, Sign in
    UI->>UI: validateLogin() (shared rules)
    alt invalid input
        UI-->>S: Inline field errors, no request sent
    else valid
        UI->>API: POST /api/auth/login {email, password}
        API->>API: validateLogin() again
        API->>DB: SELECT user WHERE email = ?
        DB-->>API: user row (or none)
        API->>API: bcrypt.compare(password, hash)
        alt wrong email or password
            API-->>UI: 401 "Incorrect email or password."
            UI-->>S: Error banner, password cleared
        else correct
            API-->>UI: 200 {user} + Set-Cookie: medidash_token (httpOnly JWT)
            UI-->>S: Redirect to /dashboard
            par load dashboard
                UI->>API: GET /api/dashboard/summary
                API->>DB: COUNT orders by status, COUNT customers
            and
                UI->>API: GET /api/customers?page=1&pageSize=10
                API->>DB: customers + order stats + tab counts
            and
                UI->>API: GET /api/customers/cities
            end
            API-->>UI: JSON
            UI-->>S: 4 summary cards + customers list
        end
    end
```

### Flow 2: Search, Filter and Customer Details

1. Staff types in the search box, e.g. `rao` or `98765`. The input updates instantly; the request waits until **300 ms after typing stops** (debounce), so typing "rahul" sends one request, not five.
2. The search term, tab, filters and page are written to the **URL** (`/dashboard?q=rao&status=pending&city=Pune`). Refresh, back/forward and shared links all reproduce the same view.
3. Staff sets filters (**ordered from/to dates, city, sort**). Each change resets to page 1 and refetches.
4. Staff switches **tabs** (All / Pending / Delivered / Cancelled). The tab is just another filter (`status=`).
5. `GET /api/customers?search=…&status=…&from=…&to=…&city=…&sort=…&page=…` runs one filtered query, a count query for pagination and one query for the **tab counts**. Older in-flight requests are aborted, so a slow old response can never overwrite a newer one.
6. The list updates (the old rows stay dimmed while loading instead of flashing empty). If nothing matches, an empty state explains why and offers "Clear search and filters".
7. Staff clicks a customer. `?customer=42` is **pushed** onto the history, the details panel slides in, and `GET /api/customers/42` loads the profile, stats and order history with items.
8. Escape, the ✕, the backdrop or the phone's back button closes the panel, back to the exact same list.

```mermaid
sequenceDiagram
    actor S as Staff
    participant UI as React app
    participant URL as URL (search params)
    participant API as Express API
    participant DB as SQLite

    S->>UI: Type "rao" in search
    UI->>UI: wait 300 ms (debounce)
    UI->>URL: ?q=rao
    S->>UI: Pick city = Pune, tab = Pending
    UI->>URL: ?q=rao&city=Pune&status=pending (page reset to 1)
    URL->>UI: params changed
    UI->>API: GET /api/customers?search=rao&city=Pune&status=pending&page=1
    Note over UI,API: previous request (if any) is aborted
    API->>API: parseCustomerQuery() validates every param
    API->>DB: SELECT customers WHERE name/phone LIKE AND city = AND EXISTS(order with status)
    API->>DB: COUNT(*) for pagination + tab counts
    DB-->>API: rows
    API-->>UI: {customers, pagination, tabCounts}
    alt no rows
        UI-->>S: "No customers match 'rao'" + Clear button
    else rows
        UI-->>S: Updated list + tab counts
        S->>UI: Click "Asha Rao"
        UI->>URL: push ?…&customer=12
        UI->>API: GET /api/customers/12
        API->>DB: customer, orders, order_items
        API-->>UI: {customer, stats, orders[items]}
        UI-->>S: Details panel: profile, stats, order history
        S->>UI: Back button / Esc
        UI->>URL: back to list URL, panel closes
    end
```

### What the system must handle before a user can log in

| Area | What we handle |
|---|---|
| **Input validation (client + server)** | Required fields; trimmed, lower-cased email with a format check; name 2–60 letters (Unicode, spaces, `.'-`); password ≥ 8 chars with upper, lower, number and symbol (≤ 72, bcrypt's limit); confirm password must match. The server re-validates everything. |
| **Duplicate accounts** | Email is `UNIQUE COLLATE NOCASE` in the DB; signup returns `409` with a field error. A race between two signups is caught by the constraint too. |
| **Credential checking** | bcrypt hashes (cost 10). Unknown email and wrong password give the **same** message and take the same time (we compare against a dummy hash), so attackers can't discover which emails exist. |
| **Brute force** | Login/signup are rate-limited to 20 **failed** attempts per 15 minutes per IP (`429` after that). |
| **Session** | JWT in an **httpOnly** cookie (JavaScript can't read it, so XSS can't steal it), `SameSite=Lax` (blocks cross-site POSTs), `Secure` in production, 8-hour expiry. Expired or tampered tokens get `401` and the cookie is cleared. |
| **Route protection** | The server protects every `/api/*` route except auth. The client's `RequireAuth` redirects to `/login` and returns to the original page afterwards. Signed-in users visiting `/login` go straight to the dashboard. Any `401` mid-session signs the UI out. |
| **Error messages** | Field-level messages under inputs, a banner for request-level errors, a friendly message if the server is unreachable, and `400` (not `500`) for malformed JSON. |
| **UX guards** | Submit button disabled while a request is in flight (no double submits), focus moves to the first invalid field, password show/hide toggle, live password checklist. |

---

## Part C: Design and architecture

### Stack and why

| Layer | Choice | Why |
|---|---|---|
| Frontend | **React 19 + Vite** | Component model fits a dashboard (cards, tabs, list, drawer); Vite gives instant dev reloads and a small production build. |
| Routing | **React Router 7** | Protected routes and URL search params as the single source of list state. |
| CSS | **Tailwind CSS v4** | Utility classes make responsive variants (`sm:`, `md:`, `lg:`) explicit right where the layout is defined; no separate stylesheet to keep in sync. |
| Icons | **lucide-react** | Consistent, tree-shaken SVG icons. |
| Backend | **Node.js + Express 5** | Same language as the frontend, so validation rules are **shared** (`shared/validation.js`). Express 5 forwards async errors automatically. |
| Database | **SQLite** via Node's built-in `node:sqlite` | Real SQL (joins, constraints, indexes, transactions) with **zero setup**: no DB server, no native build step. The data is relational (users, customers → orders → items), so SQL fits better than a document store. |
| Auth | **bcryptjs + jsonwebtoken** in an httpOnly cookie | Standard, well-understood, stateless. |
| Tests | **node:test + supertest** | Built into Node; supertest exercises the real HTTP layer against an in-memory DB. |

### UI/UX approach

- **Look**: calm healthcare palette, teal as the brand/action colour on slate neutrals, white cards with soft borders, and the Inter typeface. Status colours are consistent everywhere: **amber = pending**, **emerald = delivered**, **rose = cancelled**, **violet = prescription (Rx)**.
- **Layout (laptop)**: fixed left sidebar (navigation + signed-in user + sign out). The main column holds a greeting, the 4 summary cards in one row, then the **Customers** panel: title + tabs, search + filters, table, pagination. Customer details open in a **right slide-over panel**, so the list stays in view behind it.
- **Components**: `SummaryCards`, `StatusTabs`, `CustomerToolbar`, `CustomerList` (table/cards), `Pagination`, `CustomerDrawer`, `StatusBadge`, plus auth `TextField` / `PasswordField` / `PasswordChecklist`.
- **Details that make it feel finished**: skeleton loaders, dimmed-while-refreshing lists, empty states with a next step, retry buttons on errors, a one-click demo login, keyboard support (Esc closes panels, focus returns to where you were), visible focus rings, and ARIA roles for tabs, dialogs and status.
- **Auth screens**: split layout with a teal brand panel on laptops; just the form on phones.

### Responsive design

| Element | Phone (< 640px) | Tablet (640–1023px) | Laptop (≥ 1024px) |
|---|---|---|---|
| Sidebar | Slide-in **drawer** from a hamburger in a sticky top bar | Drawer | **Fixed** 256px sidebar |
| Summary cards | Compact **2 × 2** grid | 2 × 2 | **4 in a row** |
| Tabs | Underlined tabs that **scroll sideways** | Segmented control | Segmented control |
| Filters | Folded behind a **Filters** button (shows active count), 2-column grid | Inline row (≥ 768px) | Inline row |
| Customers list | **Card per customer** (name, orders, phone, city, last status) | **Table** (scrolls horizontally if tight) | Table |
| Pagination | Prev / "Page x of y" / Next | Numbered pages | Numbered pages |
| Customer details | **Full-screen** panel | 32rem side panel | 32rem side panel |

Checked at 360px, 820px and 1440px with an automated script that also asserts **no horizontal page overflow** (see TESTING.md).

### Data model

```mermaid
erDiagram
    USERS {
        int id PK
        text name
        text email UK "case-insensitive"
        text password_hash "bcrypt"
        text created_at
    }
    CUSTOMERS ||--o{ ORDERS : places
    ORDERS ||--|{ ORDER_ITEMS : contains
    CUSTOMERS {
        int id PK
        text name
        text phone UK "10 digits"
        text email
        text address
        text city
        text created_at
    }
    ORDERS {
        int id PK
        text order_number UK "MD-10001"
        int customer_id FK
        text status "pending | delivered | cancelled"
        text payment_method "cod | upi | card"
        int total_paise
        text created_at
        text delivered_at "nullable"
    }
    ORDER_ITEMS {
        int id PK
        int order_id FK
        text medicine_name
        int quantity
        int unit_price_paise
        int requires_prescription "0/1"
    }
```

- **users** are staff who sign in to the dashboard. **customers** are the people who buy medicines. They are deliberately separate tables: different people, different data, different security needs.
- One customer has **0..many** orders; one order has **1..many** items. Foreign keys are enforced (`PRAGMA foreign_keys = ON`), with `ON DELETE CASCADE`.
- `CHECK` constraints keep `status`, `payment_method`, quantities and amounts valid at the database level.
- **Money is stored in integer paise** (₹1 = 100 paise) to avoid floating-point rounding. **Timestamps are ISO-8601 UTC text**, which sorts correctly as text.
- Indexes: `orders(customer_id, created_at)` (per-customer stats and last order), `orders(status)` (summary cards), `order_items(order_id)`, `customers(name)`.

### API endpoints

All responses are JSON. Errors are `{ message, fieldErrors? }`.

| Method & path | Auth | Purpose | Responses |
|---|---|---|---|
| `POST /api/auth/signup` | – | `{name, email, password}` → create staff user, start session | `201 {user}` · `400` field errors · `409` duplicate email · `429` rate-limited |
| `POST /api/auth/login` | – | `{email, password}` → start session | `200 {user}` · `400` · `401` · `429` |
| `POST /api/auth/logout` | – | Clear the session cookie | `204` |
| `GET /api/auth/me` | ✔ | Who is signed in (used on app load) | `200 {user}` · `401` |
| `GET /api/dashboard/summary` | ✔ | The 4 card numbers (+ cancelled) | `200 {totalOrders, pendingOrders, deliveredOrders, cancelledOrders, totalCustomers}` |
| `GET /api/customers` | ✔ | List with `search`, `status` (all/pending/delivered/cancelled), `from`, `to` (YYYY-MM-DD, inclusive), `city`, `sort` (recent/name/orders), `page`, `pageSize` (≤ 100) | `200 {customers[], pagination, tabCounts}` · `400` invalid filters |
| `GET /api/customers/cities` | ✔ | Distinct cities for the filter dropdown | `200 {cities[]}` |
| `GET /api/customers/:id` | ✔ | Profile, stats and order history with items | `200 {customer, stats, orders[]}` · `400` · `404` |

**List semantics.** A status tab shows customers with **at least one** order in that status. Date filters apply to order dates, so with dates set, a customer shows up only if they ordered in that range (customers with zero orders then drop out, which is intended). Search matches the name, and the phone digits when the term contains digits; `%` and `_` are escaped so they match literally. `tabCounts` uses the same search/city/date filters as the list, so the numbers on the tabs always match what you'd get by clicking them.

### Auth and session

- Passwords are hashed with **bcrypt** (cost 10); plain passwords are never stored or logged.
- On login/signup the server signs a **JWT** (`sub`, `name`, `email`, 8h expiry, HS256 with `JWT_SECRET`) and sets it as an **httpOnly, SameSite=Lax** cookie (`Secure` in production).
- `requireAuth` middleware verifies the cookie on every protected route. The React app never touches the token; it learns who is signed in from `/api/auth/me`.
- In development, Vite proxies `/api` to Express, so the browser sees a single origin and needs no CORS. In production, Express serves the built React app itself (also a single origin).

### How the 4 summary cards are computed

One aggregate query over `orders` plus one count over `customers`:

```sql
SELECT COUNT(*)                                AS totalOrders,
       COALESCE(SUM(status = 'pending'),   0)  AS pendingOrders,
       COALESCE(SUM(status = 'delivered'), 0)  AS deliveredOrders,
       COALESCE(SUM(status = 'cancelled'), 0)  AS cancelledOrders
  FROM orders;
SELECT COUNT(*) AS totalCustomers FROM customers;
```

`COALESCE` makes an empty database return `0` instead of `null`. The cards also show a derived hint (cancelled count, "needs action", delivery rate %), computed in the browser from the same numbers.

### How the backend connects to the database

`server/src/db.js` opens one `DatabaseSync` connection (Node's built-in SQLite driver) at startup, turns on foreign keys and WAL mode, and runs `CREATE TABLE IF NOT EXISTS …`. The connection is passed into `createApp({ db })`, so tests inject an **in-memory** database instead of the file. Queries use **prepared statements with bound parameters**, so user input is never concatenated into SQL. The only dynamic SQL parts are whitelisted values (sort column, status names). On first start an empty database is seeded with deterministic demo data; `npm run seed` resets it.

### Trade-offs

| Choice | Benefit | Cost / what I'd change at scale |
|---|---|---|
| **SQLite** | No install, one file, real SQL and constraints; perfect for a demo and for tests (`:memory:`). | Single writer, file on one machine. For production I'd move to **PostgreSQL**. The SQL is standard, so the queries port almost unchanged. |
| **`node:sqlite` (built-in)** | No native compile step on Windows/macOS/Linux. | Needs **Node ≥ 22.13** and is still marked experimental (we silence the warning). `better-sqlite3` is the mature alternative. |
| **Synchronous DB calls** | Simple code, and SQLite is very fast at this size. | Blocks the event loop during a query; fine for small data, not for heavy concurrent load (Postgres plus an async driver fixes this). |
| **JWT in httpOnly cookie** | Stateless, XSS can't read it, no token handling in React. | Can't revoke a single token before it expires (8h). A sessions table or short-lived token plus refresh token would fix that. Cookie auth also needs CSRF thought: SameSite=Lax plus JSON-only APIs covers this setup. |
| **Denormalised `orders.total_paise`** | Fast totals without summing items. | Must be kept in sync when orders are edited (no editing exists yet). |
| **Tab = "has at least one order with this status"** | Matches how staff think ("who has something pending?"). | A customer can appear in several tabs; that's intended, and the counts make it visible. |
| **Order history returns all orders** | Simple; 42 orders is instant. | For customers with hundreds of orders, I'd paginate the history. |
| **Dates filtered in UTC** | Simple and consistent with storage. | An order placed at 01:00 IST falls on the previous UTC day. A production version would take the staff member's timezone into account. |
| **Shared validation module** | Client and server can't drift apart. | Needs a Vite `fs.allow` setting to import from outside `client/`. |
| **Client-side state in the URL** | Refresh, back button and links all just work. | Slightly more code than local `useState`. |
| **No global state or data library** | Small, readable code (`useApi` hook with abort). | No caching between views. With more pages I'd add TanStack Query. |
