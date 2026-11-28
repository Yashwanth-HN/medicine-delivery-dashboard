# Part E: Self-testing

## How to run the tests

```bash
npm test          # from the repo root (runs server/tests with node:test)
```

**37 automated tests, all passing.** Each test file builds a fresh **in-memory SQLite database** and talks to the real Express app over HTTP (supertest), so the tests cover validation, SQL and HTTP status codes together, without mocks.

| File | What it covers |
|---|---|
| `server/tests/validation.test.js` | The shared signup/login rules used by both the browser and the API |
| `server/tests/auth.test.js` | Signup, login, logout, sessions and protected routes |
| `server/tests/dashboard.test.js` | Summary cards, search, tabs, filters, pagination and customer details |

## Edge cases and where they are tested

### Signup validation
| Case | Expected | Test |
|---|---|---|
| All fields empty | `400`, one message per field (name, email, password) | `auth` › *signup with empty fields* · `validation` › *reports every empty field* |
| Whitespace-only / missing fields | Treated as empty | `validation` › *treats whitespace-only…* |
| Name too short / too long / contains digits | Specific message | `validation` › *rejects invalid names* |
| Accented and hyphenated names (`José Müller`, `Mary-Jane O'Neil`) | Accepted | same |
| Malformed emails (`a@b`, `two@@x.com`, `sp ace@x.com`…) | "Enter a valid email address." | `validation` › *rejects malformed emails* |
| Weak password (`password`) | `400`, message lists exactly which rules are missing | `validation` › *lists exactly which…* · `auth` › *weak password* |
| Password > 72 chars (bcrypt limit) | Rejected | `validation` › *longer than bcrypt can hash* |
| Confirm password empty / mismatched | Field error (client form) | `validation` › *checks the confirm field…* |
| **Duplicate email**, including different letter case | `409` + field error on email | `auth` › *duplicate email (any letter case)* |
| Password stored hashed, cookie is httpOnly + SameSite | Verified | `auth` › *signup creates a user…* |

### Login error handling
| Case | Expected | Test |
|---|---|---|
| **Empty login** | `400` with "Email is required." / "Password is required." | `auth` › *empty login* |
| **Wrong password** | `401` "Incorrect email or password.", no cookie set | `auth` › *wrong password and unknown email…* |
| Unknown email | Same `401` message as wrong password (no account enumeration) | same |
| Email with spaces / capitals | Still logs in | `auth` › *email is case-insensitive* |
| Malformed JSON body | `400`, not `500` | `auth` › *malformed JSON* |
| No / tampered / expired token on a protected route | `401` | `auth` › *protected routes reject…* |
| Logout | Session cleared, `/me` returns `401` | `auth` › *logout clears the session* |

### Search, tabs, filters
| Case | Expected | Test |
|---|---|---|
| **Search with no results** | Empty list, `total: 0`, all tab counts `0`; UI shows "No customers match …" + Clear button | `dashboard` › *search with no results* |
| Name search, any letter case | Matches | `dashboard` › *search matches name…* |
| Phone search with spaces (`98765 432`) | Matches by digits | same |
| `%` or `_` typed in search | Treated literally, not as SQL wildcards | `dashboard` › *LIKE wildcards…* |
| **Tab with no data** (no cancelled orders) | Empty list; tab count shows `0`; UI shows a tab-specific empty message | `dashboard` › *a tab with no data…* |
| Date range, single day | Inclusive of the whole "to" day (an order at 23:30 counts) | `dashboard` › *date filter is inclusive…* |
| Date range combined with a tab | Both applied; tab counts respect the dates | same |
| City filter + sort by most orders | Correct order | `dashboard` › *city filter and sort…* |
| Page beyond the last page | Empty list, no error | `dashboard` › *pagination…* |
| Invalid filters (`status=lost`, `2026-13-01`, from > to, `page=0`, `pageSize=1000`, unknown sort) | `400` with field errors | `dashboard` › *invalid filters are rejected* |

### Customers and summary
| Case | Expected | Test |
|---|---|---|
| **Customer with zero orders** | Listed with `0` orders and "No orders yet"; details show an empty history and zeroed stats | `dashboard` › *customer with zero orders is listed…* and *…has empty history…* |
| **Customer with many orders (40)** | All returned, newest first; stats add up | `dashboard` › *customer with many orders* |
| Details with items + prescription flag | Items grouped under the right order; Rx flag is a boolean | `dashboard` › *customer details include…* |
| Unknown id / non-numeric id | `404` / `400` | `dashboard` › *unknown or invalid customer id* |
| Summary cards | Correct counts by status | `dashboard` › *summary cards count…* |
| **Empty database** | Cards show `0`, never `null` | `dashboard` › *summary on an empty database…* |

## Layout on small phones and large laptops

Checked by a Playwright script (driving installed Chrome) that signs in and walks through the app at **360 × 780 (small phone)**, **820 × 1000 (tablet)** and **1440 × 900 (laptop)**. At each size it:

- shows signup validation errors, a failed login and a successful demo login;
- loads the dashboard, runs a search with no results, then clears it;
- switches to the Pending tab;
- opens the customer with 42 orders and expands an order, then the customer with zero orders;
- on phones, opens the navigation drawer and the Filters panel;
- **asserts there is no horizontal page overflow** (`scrollWidth ≤ innerWidth`) and **no JavaScript errors**.

Result: no overflow or page errors at any size. The only console messages are the expected `401`s (the session check before login, and the deliberate wrong-password attempt).

What was checked visually in the screenshots:

| Concern | Phone | Laptop |
|---|---|---|
| Summary cards | 2 × 2, numbers and hints fully visible | 4 in a row |
| Tabs | Scroll sideways; counts visible | Segmented control, all visible |
| Customer list | Cards; long text truncates with "…", chevron always visible | Table with all 5 columns, no clipping |
| Filters | Behind a Filters button (with active count); 2-column grid | Inline row with Reset |
| Details panel | Full screen, close button always visible, history scrolls inside the panel | Side panel over a dimmed list |
| Navigation | Hamburger → drawer (Esc / backdrop / ✕ close it) | Fixed sidebar |
| Auth pages | Single column form | Brand panel + form |

Bug found and fixed by this check: below 380px the Filters button hides its text label, which left it with **no accessible name**. It now has an `aria-label` that includes the active filter count.

## Quick manual checklist for a reviewer
- Type a name quickly: the list updates once, about 300 ms after you stop typing.
- Pick a tab and a city, open a customer, then refresh: the same view and panel come back (state lives in the URL). The browser back button closes the panel.
- Open `/dashboard` in a private window: you're sent to `/login`, then back to the dashboard after signing in.
- Stop the API while the app is open and click a tab: you get "Cannot reach the server…" with a Retry button, not a blank screen.
