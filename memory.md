# Jamia Academy - Project Memory

Long-term architecture and decision memory. Read together with `state.md` before starting work.

## 1. Project Overview

- **Project**: Jamia Academy certificate verification, issuance, and administrative management system.
- **Frontend (`frontend/`)**: React 19 + Vite 6 public site, certificate render/export experience, and `/admin` panel. Treated as locked by workspace rules unless the user explicitly grants scoped edits.
- **Backend (`backend/`)**: Node.js 20.19+ Express 4 feature-based API on MongoDB Atlas (`jamia_academy`).
- **Agent system (`.agents/`)**: Shared rules, skills, and deterministic guardrails for all agents.

## 2. Current Backend Architecture

- **Stack**: Node.js ES modules, Express 4, Mongoose 9, Zod 4, Pino, Helmet, express-rate-limit, jsonwebtoken, optional Sentry, optional RFC 6238 TOTP.
- **Layout**: `src/bootstrap/` (app, server, module registration), `src/config/` (env, database, CORS, Sentry), `src/features/certificate/` (models, repositories, services, routes, validators, tests), `src/shared/` (middleware, errors, logger, rate-limit store).
- **Public APIs**: `/api/v1/certificates/verify`, `/api/v1/certificates/courses`, `/api/v1/certificates/token/:token`, `/api/v1/certificates/number/:certificateNo`, health routes, and root status.
- **Admin APIs**: `/api/v1/admin` with JWT auth, optional TOTP (`ADMIN_TOTP_SECRET`), login rate limiting, and strict allowlisted-origin CORS. Routes cover auth config/login, audit logs, courses, students, settings, and certificate issue/list/get/revoke.
- **Database collections**: `courses`, `certificate_students`, `certificates`, `certificateCounters`, `instituteSettings`, `audit_logs`, `rate_limit_hits`, plus legacy read-only `students`.
- **Models**: `autoIndex: false`. Use additive `npm run db:sync-indexes` (calls `createIndexes()`) so existing indexes are never dropped.
- **Canonical verification**: `certificate_students` + `certificates` first. Legacy `students` fallback returns `CERTIFICATE_NOT_ISSUED` when no issued certificate exists. Canonical lookup failures return safe `503 DB_UNAVAILABLE`.
- **Snapshots**: Issued/revoked certificates store student/course snapshots, so public lookup remains stable if master data changes.
- **Unique and delete guards**: Duplicate issued certificate per student+course blocked by partial unique index and service check (`409 CERTIFICATE_ALREADY_ISSUED`). Student/course delete blocked when certificates exist (`409 STUDENT_HAS_CERTIFICATES` / `COURSE_HAS_CERTIFICATES`).
- **Audit logs**: Append-only `audit_logs` records admin, role, action, entity type/id, before/after values, IP address, user agent, and timestamp.

## 3. Frontend Architecture

- **Routes**: Public marketing pages, `/certificate` (form and `?token=` flow), `/certificate/success?certificateNo=...` shareable success page, and `/admin` login/dashboard.
- **Certificate experience**: Dynamic SVG template with QR, PNG/JPG/SVG/PDF/WEBP export, print and download actions, and revoked red watermark/banner with download/print blocked.
- **Admin panel**: Modular tabs/hooks/components with server pagination/search, course/student/settings CRUD, certificate issue/revoke, and audit logs tab.
- **Security and ops**: CSP/security headers in `frontend/vercel.json` and Vite config, global no-store via API, optional Sentry browser capture, PWA build, Vitest tests.
- **Tests**: Vitest 4 with jsdom and Testing Library; setup overrides broken Node localStorage behavior in the test environment.

## 4. Operational Tooling

| Command | Purpose |
|---|---|
| `npm run db:sync-indexes` | Additive index creation across all certificate models |
| `npm run db:check-setup` | Admin auth, database, indexes, settings, legacy collection check |
| `npm run db:audit-data` | Read-only data integrity audit |
| `npm run db:backup -- [--output <dir>] [--apply]` | Dry-run count summary by default; `--apply` writes JSONL.gz + SHA-256 manifest |
| `npm run db:restore -- --input <dir> [--apply] [--overwrite]` | Verify by default; `--apply` inserts missing, `--overwrite` replaces by `_id`, never deletes |
| `npm run db:migrate-legacy-students [-- --apply]` | Legacy students migration, dry-run default |
| `npm run db:backfill-identity [-- --apply]` | Indexed identity-key backfill, dry-run default |
| `npm run db:import-certificates -- --file <csv> [--apply]` | Semantic CSV import, transactional apply |
| `npm run verify:deployment -- --url <url> [--origin <origin>]` | Live deployment endpoint and header checks |

Operational procedures: `docs/OPERATIONS_RUNBOOK.md`. CI: `.github/workflows/ci.yml`.

## 5. Non-Negotiable Constraints

1. **Git/GitHub**: Only read-only git commands (`status`, `log`, `diff`, `show`, `branch` list). All mutating git/GitHub commands are user-only.
2. **Frontend Lock**: No writes, edits, creations, or deletions inside `frontend/` without explicit user approval; inspect only when requested.
3. **Database Safety**: Never run `DELETE`, `DROP`, `TRUNCATE`, `ALTER`, reset, or collection drop commands without explicit user instruction. Additive index sync, backfill, migration, and backup/restore dry runs are safe when scoped.
4. **File/Folder Gate**: Ask before deleting files/folders or creating unapproved files/folders.
5. **Workspace Boundary**: Stay inside `jamia academy`; ask before accessing outside paths.
6. **Secrets**: Never read, expose, print, hardcode, or commit `.env` files, credentials, keys, or tokens.
7. **Plan First**: Share a small-chunk plan and wait for approval before executing unless the user has given a blanket directive for the current scope.
8. **Language**: Reply to the user in crisp Hinglish. Keep repository code, comments, filenames, and docs in English.

## 6. Key Decisions (Current)

| Date | Decision | Status |
|---|---|---|
| 2026-12-12 | Removed legacy phone field; verification uses full name, father name, and course name only. Matching ignores case and missing/extra spaces. | Active |
| 2026-12-12 | Backend aligns to real legacy `students` shape `{ NAME, "FATHER/GUARDIAN", COURSE }`; maps to API fields without mutating legacy collection. | Active |
| 2026-12-17 | Dynamic SVG certificate template, download formats, and A4 landscape print. | Active |
| 2026-12-20 | Production certificate schema, atomic counters, snapshots, token lookup, admin CRUD, legacy migration, and bulk import added. | Active |
| 2026-12-22 | Audit hardening: canonical-first verification, revoked watermark/block, delete/duplicate guards, audit logs, identity lookup/backfill, rollback-safe numbering/import, pagination/search, shareable success URL, persistent rate-limit store, no-store, CSP. | Active |
| 2026-12-23 | Security/ops hardening: optional TOTP 2FA, optional Sentry backend/frontend, request IDs, liveness/readiness, backup/restore/audit/data verification CLIs, deployment verification, CI workflow, Vitest frontend suite, updated docs. | Active |
| 2026-12-23 | Mongoose `sanitizeFilter` pitfall: trusted `$` operators must be wrapped on the inner operator object (for example `{ sequence: mongoose.trusted({ $lt: 0 }) }`), not on the outer filter. | Active |
| 2026-12-23 | Audit classifies orphan course references as warnings because certificates retain complete snapshots and verification/downloads remain valid. Other integrity failures are errors. | Active |
| 2026-12-23 | Frontend dependency override `glob@^15.0.10` removes remaining audit advisories; full `npm audit` reports 0 vulnerabilities. | Active |

## 7. Known External Blockers

- Live interactive `/admin` issue/revoke E2E needs the user's admin password (and TOTP code if configured).
- Real bulk CSV import awaits actual CSV data.
- External Sentry/TOTP secrets must be configured in deployment environment.
- Production deploy/commit/push remains user-owned.
