# Jamia Academy

Production certificate verification, issuance, and administrative management system for Jamia Academy, Jamia Nagar, Delhi.

The repository is split into two deployable applications:

- `frontend/` - React and Vite public website, certificate verification experience, certificate rendering/export, and admin panel UI.
- `backend/` - Express API on MongoDB Atlas for public verification, certificate issuance and revocation, master data management, audit logging, and operational maintenance.

Operational procedures live in [docs/OPERATIONS_RUNBOOK.md](docs/OPERATIONS_RUNBOOK.md).

## Current Capabilities

### Public certificate verification

- Form verification by full name, father name, and course name. Validation normalization keeps existing extra-space, missing-space, and uppercase/lowercase behavior.
- Canonical lookup order: `certificate_students` + `certificates` first, with legacy `students` collection fallback only for "record found, certificate not issued" messaging.
- Issued certificate verification renders the dynamic certificate with QR code, metadata, download, print, and "Check Another Certificate" actions.
- Revoked certificates show a red `REVOKED` watermark and banner and block print and download.
- Token links (`/certificate?token=...`) and shareable server-backed success links (`/certificate/success?certificateNo=...`) rehydrate certificate data from the API.
- Certificate export supports PNG, JPG, SVG, PDF, and WEBP, plus A4 landscape printing.
- Legacy student records without an issued certificate return a clear `CERTIFICATE_NOT_ISSUED` state instead of a blank printable certificate.

### Admin panel

- `/admin` login with JWT session handling and optional TOTP two-factor authentication.
- Course master, certificate student, and institute settings CRUD.
- Certificate issue, list, preview, download, print, and revoke workflows.
- Server-side pagination and search for certificates, students, courses, and audit logs.
- Delete guards return `409` when certificates exist for a student or course.
- Duplicate issued certificates for the same student and course are blocked by a service guard and unique partial index.
- Append-only audit log records admin, role, action, entity, before/after values, IP address, user agent, and timestamp.

### Backend reliability and operations

- Persistent Mongo-backed rate-limit store with in-memory fallback.
- Request ID propagation, structured Pino logging, Sentry error capture when configured, liveness/readiness health checks, and graceful shutdown.
- Global `Cache-Control: no-store` for API responses.
- Helmet security headers and CSP, strict CORS allowlists for public and admin API routes, 10 KB JSON body limit, Zod validation, and Mongoose `sanitizeFilter`.
- JSONL.gz backup and restore CLIs with SHA-256 manifest verification. Backup defaults to dry-run. Restore defaults to verification only, never deletes documents, and only overwrites by `_id` when explicitly requested.
- Read-only data integrity audit, additive index sync, legacy student migration, identity-key backfill, and semantic bulk CSV import CLIs.
- Deployment verification CLI for rendering status, health, security headers, public courses, and admin status.
- Frontend PWA and Vercel security headers/CSP, optional Sentry browser error tracking, and Vitest test suite.

## Architecture

```text
Browser (React + Vite + PWA + Vercel)
  |  HTTPS JSON
  v
Express API (Node.js + Vercel Serverless)
  |  Public routes: /api/v1/certificates
  |  Admin routes:  /api/v1/admin (JWT + optional TOTP)
  v
MongoDB Atlas (jamia_academy)
  - courses
  - certificate_students
  - certificates
  - certificateCounters
  - instituteSettings
  - audit_logs
  - rate_limit_hits
  - students (legacy read-only fallback)
```

Certificate numbers use `{prefix}{courseCode}/{YY}{6-digit sequence}` (for example `JAADFA/26102301`) with an atomic counter per course code and year. Issued/revoked certificates keep student and course snapshots, so public verification does not depend on current master-data values.

## Tech Stack

| Layer | Stack |
|---|---|
| Public frontend | React 19, React Router 7, Vite 6, Tailwind CSS 4, Motion, GSAP, Lenis |
| Certificate export | Custom SVG template, QRCode, jsPDF, html2canvas |
| Frontend quality | ESLint 9, Vitest 4, Testing Library, jsdom |
| Backend runtime | Node.js >= 20.19.0, Express 4, ES modules |
| Database | MongoDB Atlas, Mongoose 9 |
| Validation and security | Zod 4, Helmet, CORS allowlists, express-rate-limit, jsonwebtoken, scrypt, TOTP, optional Sentry |
| Logging | Pino and pino-http |
| Deployment | Vercel backend and frontend projects, MongoDB Atlas |
| CI | GitHub Actions workflow in `.github/workflows/ci.yml` |

## Repository Layout

```text
.
|-- backend/
|   |-- scripts/                  # Maintenance, migration, backup, audit, deployment CLIs
|   |-- src/
|   |   |-- bootstrap/            # Express app, server, module registration
|   |   |-- config/               # Environment, database, CORS, Sentry
|   |   |-- features/certificate/ # Models, repositories, services, routes, validators, tests
|   |   `-- shared/               # Middleware, errors, logger, rate-limit store
|   |-- tests/                    # Integration and test setup
|   |-- .env.example
|   `-- package.json
|-- frontend/
|   |-- src/
|   |   |-- app/                  # Router, providers, error boundary, smooth scroll
|   |   |-- features/             # Admin, certificate, courses, about, contact, home, gallery
|   |   |-- pages/                # Route-level components
|   |   |-- shared/               # Shared components, hooks, SEO, utilities
|   |   |-- config/               # Frontend integrations such as optional Sentry
|   |   `-- test/                 # Vitest setup
|   |-- .env.example
|   `-- package.json
|-- docs/
|   `-- OPERATIONS_RUNBOOK.md
|-- .github/workflows/ci.yml
|-- AGENTS.md
|-- memory.md
|-- state.md
`-- README.md
```

## Local Setup

### Prerequisites

- Node.js 20.19 or newer (Node 22 recommended for CI parity)
- npm
- MongoDB Atlas connection string

### Backend

```bash
cd backend
npm install
cp .env.example .env
```

Fill `backend/.env` from `.env.example`. Do not commit `.env`.

Minimum local values:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/jamia_academy?retryWrites=true&w=majority
FRONTEND_ORIGIN=http://localhost:5173,http://localhost:5174
```

Admin routes require:

```env
ADMIN_USERNAME=<admin-username>
ADMIN_PASSWORD_HASH=scrypt$<salt-base64url>$<hash-base64url>
ADMIN_JWT_SECRET=<random-secret-at-least-32-characters>
```

Optional variables:

- `ADMIN_TOTP_SECRET`: base32 secret for six-digit TOTP login codes.
- `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `SENTRY_TRACES_SAMPLE_RATE`: backend error tracking.
- `VERIFY_BASE_URL`: default target for the deployment verification CLI.

Start the backend:

```bash
npm run dev
```

Health check: `http://localhost:5000/api/health`.

### Frontend

```bash
cd frontend
npm install
cp .env.example .env
```

Set `VITE_API_BASE_URL` (for example `http://localhost:5000`) and optionally EmailJS variables used by the contact form:

```env
VITE_API_BASE_URL=http://localhost:5000
VITE_SERVICE_ID=your_emailjs_service_id
VITE_TEMPLATE_ID=your_emailjs_template_id
VITE_PUBLIC_KEY=your_emailjs_public_key
```

Optional Sentry browser tracking:

```env
VITE_SENTRY_DSN=
VITE_SENTRY_ENVIRONMENT=development
VITE_SENTRY_TRACES_SAMPLE_RATE=0
```

Start the frontend:

```bash
npm run dev
```

Open `http://localhost:5173`. Public verification is at `/certificate`; admin login is at `/admin`.

## Environment Variables

### Backend

| Variable | Required | Notes |
|---|---|---|
| `NODE_ENV` | No | `development`, `test`, or `production`; default `development` |
| `PORT` | No | Local server port; default `5000` |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string for `jamia_academy` |
| `FRONTEND_ORIGIN` | Recommended | Comma-separated allowed browser origins; defaults include localhost and Jamia Academy domains |
| `ADMIN_USERNAME` | Admin routes | Admin login username |
| `ADMIN_PASSWORD_HASH` | Admin routes | `scrypt$<saltBase64url>$<hashBase64url>` format |
| `ADMIN_JWT_SECRET` | Admin routes | At least 32 characters |
| `ADMIN_TOTP_SECRET` | Optional | Base32 secret; enables the authenticator code requirement |
| `SENTRY_DSN` | Optional | HTTP(S) Sentry DSN; error reporting is disabled when empty |
| `SENTRY_ENVIRONMENT` | Optional | Sentry environment label |
| `SENTRY_TRACES_SAMPLE_RATE` | Optional | Number from `0` to `1`; default `0` |
| `VERIFY_BASE_URL` | Optional | Default API URL for `npm run verify:deployment` |
| `VERIFY_ORIGIN` | Optional | Allowed browser origin sent by deployment verification; defaults to first `FRONTEND_ORIGIN` entry |

### Frontend

| Variable | Required | Notes |
|---|---|---|
| `VITE_API_BASE_URL` | Yes | Backend base URL without trailing slash |
| `VITE_SERVICE_ID`, `VITE_TEMPLATE_ID`, `VITE_PUBLIC_KEY` | Contact form only | EmailJS public configuration |
| `VITE_SENTRY_DSN` | Optional | Sentry browser DSN; disabled when empty |
| `VITE_SENTRY_ENVIRONMENT` | Optional | Sentry environment label |
| `VITE_SENTRY_TRACES_SAMPLE_RATE` | Optional | Number from `0` to `1`; default `0` |

All `VITE_` values are compiled into the browser bundle. Never place secrets in frontend environment variables.

## API Overview

Base URL in production is the deployed backend project. All API responses use JSON and include `Cache-Control: no-store`.

### Public and status routes

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/` | API running status |
| `GET` | `/api/health` | API, database connection, latency, and uptime summary |
| `GET` | `/api/health/live` | Liveness probe with request ID |
| `GET` | `/api/health/ready` | Readiness probe; returns `503` when database is unavailable |
| `GET` | `/api/v1/admin` | Admin API base status (no authentication data) |
| `GET` | `/api/v1/admin/auth/config` | Public admin auth capability, currently `{ totpRequired }` |
| `GET` | `/api/v1/certificates/courses` | Public active course list for verification dropdown |
| `POST` | `/api/v1/certificates/verify` | Verify certificate by student identity and course |
| `GET` | `/api/v1/certificates/token/:token` | Public token certificate lookup |
| `GET` | `/api/v1/certificates/number/:certificateNo` | Public certificate number lookup for shareable success URLs |

`POST /api/v1/certificates/verify` body:

```json
{
  "fullName": "Student Full Name",
  "fatherName": "Father Full Name",
  "courseName": "Course Name"
}
```

The schema is strict and rejects unknown fields. Matching is case-insensitive and ignores missing or extra spaces. Issued and revoked certificates return public certificate DTOs without internal IDs, verify tokens, or revocation reasons. Authenticated verification requests require an allowlisted `Origin` header.

### Admin routes

Admin routes require `Authorization: Bearer <token>` except login and auth config.

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/v1/admin/auth/login` | Exchange username, password, optional `totp` for an 8-hour JWT |
| `GET` | `/api/v1/admin/audit-logs` | Paginated/searchable append-only audit logs |
| `GET`, `POST` | `/api/v1/admin/courses` | List or create courses |
| `GET`, `PATCH`, `DELETE` | `/api/v1/admin/courses/:id` | Read, update, or delete a course (blocked when certificates exist) |
| `GET`, `POST` | `/api/v1/admin/students` | List or create certificate students |
| `GET`, `PATCH`, `DELETE` | `/api/v1/admin/students/:id` | Read, update, or delete a student (blocked when certificates exist) |
| `GET`, `PUT` | `/api/v1/admin/settings` | Read or upsert institute settings |
| `GET`, `POST` | `/api/v1/admin/certificates` | List or issue certificates |
| `GET` | `/api/v1/admin/certificates/:id` | Read one certificate |
| `POST` | `/api/v1/admin/certificates/:id/revoke` | Revoke an issued certificate |

Important conflict codes include `CERTIFICATE_ALREADY_ISSUED`, `CERTIFICATE_ALREADY_REVOKED`, `CERTIFICATE_NOT_ISSUED`, `STUDENT_HAS_CERTIFICATES`, and `COURSE_HAS_CERTIFICATES`. Server errors expose a request ID and hide internal details.

## Scripts

### Backend

| Command | Purpose |
|---|---|
| `npm run dev` | Start API in watch mode |
| `npm start` | Start API normally |
| `npm test` | Run unit and integration tests with `NODE_ENV=test` |
| `npm run lint` | ESLint |
| `npm run format` / `npm run format:check` | Prettier write / check |
| `npm run db:sync-indexes` | Additive index creation for all certificate models |
| `npm run db:check-setup` | Check admin auth config, database, indexes, settings, and legacy collection |
| `npm run db:audit-data` | Read-only data integrity audit |
| `npm run db:backup -- [--output <dir>] [--apply]` | Dry-run by default; `--apply` writes JSONL.gz backup and SHA-256 manifest |
| `npm run db:restore -- --input <dir> [--apply] [--overwrite]` | Verify backup by default; `--apply` inserts missing documents; never deletes |
| `npm run db:migrate-legacy-students [-- --apply]` | Legacy `students` to `certificate_students` migration |
| `npm run db:backfill-identity [-- --apply]` | Backfill indexed identity keys on certificate students |
| `npm run db:import-certificates -- --file <csv> [--apply]` | Semantic bulk CSV import; transactional on apply |
| `npm run verify:deployment -- --url <api-base-url> [--origin <allowed-origin>]` | Verify live deployment endpoints and security headers; origin defaults to first `FRONTEND_ORIGIN` entry |

### Frontend

| Command | Purpose |
|---|---|
| `npm run dev` | Start Vite development server |
| `npm run build` | Production build with PWA assets |
| `npm run preview` | Preview production build |
| `npm run lint` | ESLint |
| `npm test` | Run Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |

## Data Model and Migration

Primary collections:

- `courses`: course master with unique code and case-insensitive unique name.
- `certificate_students`: canonical student identity with normalized names and indexed identity keys.
- `certificates`: issued or revoked certificate records with snapshots, verification token, and certificate number.
- `certificateCounters`: atomic per course/year sequence counters.
- `instituteSettings`: singleton settings document keyed by `institute`.
- `audit_logs`: append-only administrative action history.
- `rate_limit_hits`: TTL-backed persistent rate-limit counters.
- `students`: legacy read-only collection retained for fallback messaging.

Models use `autoIndex: false`. Run `npm run db:sync-indexes` during deployment or migration. Never drop existing indexes as part of an additive sync.

Legacy migration and identity backfill default to read-only dry runs. Review output before re-running with `--apply`. Bulk CSV import requires an existing matched course and supports UTF-8 BOM, CRLF/LF, quoted fields, and escaped quotes. Apply mode uses a MongoDB transaction with rollback on failure.

## Testing and Verification

Backend test suite uses `node:test` and `supertest` with forced `NODE_ENV=test` and no real database connection by default. The live database test is skipped unless `TEST_MONGODB_URI` is provided.

```bash
cd backend
npm run lint
npm run format:check
npm test
```

Frontend tests use Vitest, jsdom, Testing Library, and jest-dom. They cover validation normalization, certificate rendering/revoked blocking, CertificateCard verification flow, server-backed success page rehydration, admin API helpers, optional TOTP login UI, and audit log tab behavior.

```bash
cd frontend
npm run lint
npm test
npm run build
npm audit
```

## Deployment

The repository deploys as two Vercel projects from the same repository.

| Project | Root Directory | Build | Required Environment |
|---|---|---|---|
| Backend | `backend` | `backend/vercel.json` | `NODE_ENV=production`, `MONGODB_URI`, `FRONTEND_ORIGIN`, admin auth variables |
| Frontend | `frontend` | `npm run build` | `VITE_API_BASE_URL`, optional EmailJS and Sentry variables |

Deployment checklist:

1. Run backend and frontend checks locally.
2. Create a backup with `npm run db:backup -- --output <dir> --apply` (store outside the repository).
3. Run `npm run db:sync-indexes`, `npm run db:check-setup`, and `npm run db:audit-data`.
4. Deploy backend first, then frontend.
5. Run `npm run verify:deployment -- --url <production-api-url>`.

See [docs/OPERATIONS_RUNBOOK.md](docs/OPERATIONS_RUNBOOK.md) for backup, restore, incident response, TOTP setup, and rollback procedures.

## License

No license file is currently included in this repository. All rights reserved unless a license is added.
