# Dashboard Avian (Next.js)

Agent-focused project summary for fast codebase onboarding.

## What this project is

This is a **Next.js 14 dashboard app** migrated from legacy HTML. It currently implements only selected modules from the original dashboard:

1. **Produksi**
   - Hasil Produksi
   - Performa Mesin
2. **Back Order**

Other top-nav modules (QC, Maintenance, Engineering) are currently placeholder/disabled UI.

## Stack

- Next.js 14 (`app` router)
- React 18
- Tailwind CSS
- JavaScript-first feature code

## Runtime + build behavior

- `next.config.js` currently sets:
  - `reactStrictMode: true`
  - `eslint.ignoreDuringBuilds: true`
  - `typescript.ignoreBuildErrors: true`

This means production build is permissive for lint/type issues.

## Auth model

- Login (`/login`, `POST /api/login`) first needs a username from the SQLite `users` table. The user `admin` is then checked against `ADMIN_PASSWORD`; every other user (including other admins) is checked by the external login API (`lib/server/checkLogin.mjs`), which receives the password encrypted with `CIPHER_KEY`. If that API fails, login returns `502`.
- `users` table: `username` (text, case-insensitive), `isAdmin` (0/1), `permissions` (JSON array text). It is created on first use, with an `admin` user if empty.
- Permissions are `<submenu>:<factory>`: `produksi:IPW`, `produksi:IPC`, `backorder:IPW`, `backorder:IPC`. The "All" factory view needs both factories. Admins can see everything.
- Cookie `auth_session` is an HMAC-signed copy of `username`, `isAdmin` and `permissions`, valid for 7 days. Permission changes and user deletion therefore apply at the next login.
- Data APIs check the cookie with `requireAccess` (401/403). Every new data route must call it, because the middleware skips `/api`.
- Admin APIs use `requireAdmin`, which checks `isAdmin` in the database on every request.
- Middleware sends logged-out users to `/login?next=...` and non-admins away from `/admin`.

### Required env vars

Create `.env.local` (or `.env`):

```env
ADMIN_PASSWORD=your-password-here
AUTH_SECRET=long-random-value
LOGIN_URL=https://example.com/api/v1/check-login
API_KEY=your-api-key
CIPHER_KEY=base64-of-32-bytes
```

Login returns `500` if `AUTH_SECRET` is missing, or `ADMIN_PASSWORD` when logging in as `admin`. The other three are only needed for non-`admin` logins, which return `502` without them. Generate `AUTH_SECRET` with `openssl rand -hex 32`; changing it logs everyone out. Optional `DB_PATH` sets the database file (default `data/dashboard.sqlite`).

## Main routes

- `/` → dashboard shell (`app/page.js`)
  - renders header + active feature panel
  - active tab managed client-side
- `/login` → sign-in page
- `/admin/users` → user management (admins only)
- `/api/login`, `/api/logout` → set and clear the auth cookie
- `/api/admin/users` → user management API

## Feature architecture

The app uses a simple feature-oriented split:

- `app/` → route entrypoints + layout
- `components/dashboard/` → shared shell UI (`HeaderNav`)
- `features/hasil-produksi/` → production dashboard module
- `features/backorder/` → backorder dashboard module
- `features/admin/` → user management
- `lib/auth/` → permission rules and session cookie (shared by server, middleware and client)
- `lib/server/` → backend API clients, user database, API authorization
- `lib/data/` → in-memory mock data + derivation helpers

## Key files (high signal)

- `app/page.js`
  - reads the session cookie and renders `DashboardShell`

- `components/dashboard/DashboardShell.js`
  - Top-level tab state (`hasil_produksi`, `performa_mesin`, `backorder`)
  - switches between `HasilProduksiPage` and `BackorderPage`

- `components/dashboard/HeaderNav.js`
  - main nav, produksi submenu, backorder tab
  - non-converted modules are disabled buttons

- `features/hasil-produksi/HasilProduksiPage.js`
  - period filters: daily/weekly/monthly/yearly
  - factory filters: wotan/cirebon/all
  - mode switch: hasil produksi vs performa mesin
  - metric cards, production tables, machine group details

- `features/backorder/BackorderPage.js`
  - plant/line/velocity/search filters
  - top-10 BO table
  - grouped detail views + recommendation/operational widgets

- `lib/data/hasilProduksi.js`
  - generated/simulated production + machine datasets
  - exports:
    - `periodLabel`, `periodDescription`
    - `getHasilProduksiMetrics(factory, period)`
    - `getMachineData(factory, period)`
    - `getHarianProduksiData(factory, period)`

- `lib/data/backorder.js`
  - static `backOrderData` records used by Back Order page

- `middleware.js`
  - auth guard for all non-static/non-api pages

- `lib/server/users.mjs`
  - SQLite access (`better-sqlite3`), first-admin creation, last-admin protection

- `app/api/login/route.js`
  - validates username against SQLite, then the password (`ADMIN_PASSWORD` for `admin`, login API for others)
  - sets signed auth cookie

## Data status

- Dashboard data is **mock/demo data** in `lib/data/*`.
- No production backend integration yet.
- UI already separated from data functions, so replacing mock data with API calls should be straightforward.

## Design system notes

- Visual style is carried from legacy dashboard.
- Tailwind tokens/theme are defined in `tailwind.config.js`.
- Material Symbols font is imported at the top of `app/globals.css`, before Tailwind, so Tailwind size classes apply to icons.

## Local development

Install and run:

```bash
npm install
npm run dev
```

Open http://localhost:3000

Production build/run:

```bash
npm run build
npm run start
```

## Docker

Copy `.env.example` to `.env` and set `ADMIN_PASSWORD`, `AUTH_SECRET`, `BASE_URL`, `API_KEY`, `LOGIN_URL`, and `CIPHER_KEY` to the appropriate values. The API settings are needed for live production and backorder data; they are passed at runtime and are not baked into the image. Optional backend timeout, retry, and cache settings are listed in `.env.example`.

Build and start the application:

```bash
docker compose up --build -d
```

Open http://localhost:3000 on the computer running Docker. `0.0.0.0` is a listening address, not the address to use in your browser: using http://0.0.0.0:3000 can cause a login redirect loop because the browser rejects the secure session cookie. Stop the application with `docker compose down`. Users are stored in the `dashboard-data` volume; `docker compose down -v` deletes them. If the backend runs on the host, `localhost` in `BASE_URL` points to the container, not the host; use a hostname reachable from the container instead.

Production authentication cookies are marked `Secure`. For access from other machines, serve the application over HTTPS using a reverse proxy; plain HTTP will not retain the login cookie in normal browsers.

## Scripts

- `npm run dev`
- `npm run build`
- `npm run start`
- `npm run lint`

## Known limitations

- Only Produksi + Back Order modules are converted.
- Passwords are checked by an external login API, except for `admin`, which uses one password from the environment.
- Some TypeScript scaffolding files exist, but current feature implementation is JS-centric.

## Suggested next improvements

1. Replace mock data with API integration layer.
2. Harden auth (rate limiting, audit).
3. Enable stricter CI by removing build-time lint/type ignores.
4. Convert shared models/data helpers to TypeScript for safer refactors.
