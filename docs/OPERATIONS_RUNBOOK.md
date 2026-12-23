# Jamia Academy Operations Runbook

This runbook covers production maintenance for the Jamia Academy backend API and frontend deployment. Commands assume the current working directory is `backend/` unless stated otherwise.

## Safety Rules

- Backups, restore verification, audits, setup checks, migration dry runs, identity backfill dry runs, and deployment verification are read-only or additive and safe by default.
- Never run `DELETE`, `DROP`, `TRUNCATE`, database reset, or collection drop commands without explicit owner approval.
- Restore never deletes documents. It verifies checksums in dry-run mode by default and only inserts or replaces by `_id` when `--apply` is passed.
- Keep `.env` files, MongoDB credentials, admin password hashes, JWT secrets, TOTP secrets, Sentry DSNs, and backups outside source control.
- Store production backups outside the repository, preferably in encrypted storage with restricted access.
- Use the exact allowlisted origins in `FRONTEND_ORIGIN`; never enable wildcard credentials.

## Environment Checklist

### Backend production variables

| Variable | Requirement |
|---|---|
| `NODE_ENV` | `production` |
| `MONGODB_URI` | MongoDB Atlas URI for `jamia_academy` |
| `FRONTEND_ORIGIN` | Comma-separated production origins, no trailing slashes |
| `ADMIN_USERNAME` | Admin username |
| `ADMIN_PASSWORD_HASH` | `scrypt$<saltBase64url>$<hashBase64url>` hash |
| `ADMIN_JWT_SECRET` | Random secret of at least 32 characters |
| `ADMIN_TOTP_SECRET` | Optional base32 TOTP secret; enables two-factor admin login |
| `SENTRY_DSN` | Optional HTTP(S) Sentry DSN |
| `SENTRY_ENVIRONMENT` | Optional Sentry environment, usually `production` |
| `SENTRY_TRACES_SAMPLE_RATE` | Optional `0` to `1`, normally `0` |
| `VERIFY_BASE_URL` | Optional default target for deployment verification |

### Frontend production variables

| Variable | Requirement |
|---|---|
| `VITE_API_BASE_URL` | Production backend URL without trailing slash |
| `VITE_SERVICE_ID`, `VITE_TEMPLATE_ID`, `VITE_PUBLIC_KEY` | Optional EmailJS contact form configuration |
| `VITE_SENTRY_DSN` | Optional Sentry browser DSN |
| `VITE_SENTRY_ENVIRONMENT` | Optional Sentry environment, usually `production` |
| `VITE_SENTRY_TRACES_SAMPLE_RATE` | Optional `0` to `1`, normally `0` |

`VITE_` variables are public in the compiled bundle. Never put backend secrets there.

## Admin Authentication and TOTP

Generate a new password hash:

```bash
node -e "const {scryptSync,randomBytes}=require('node:crypto');const salt=randomBytes(16);console.log('scrypt$'+salt.toString('base64url')+'$'+scryptSync('REPLACE_WITH_PASSWORD',salt,64).toString('base64url'))"
```

Generate a JWT secret:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Generate a base32 TOTP secret suitable for authenticator apps:

```bash
node -e "const {randomBytes}=require('node:crypto');const b=randomBytes(20);let bits='';for(const x of b)bits+=x.toString(2).padStart(8,'0');let s='';const a='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';for(let i=0;i<bits.length;i+=5)s+=a[parseInt(bits.slice(i,i+5).padEnd(5,'0'),2)];console.log(s)"
```

Add the secret to `ADMIN_TOTP_SECRET` in the backend environment and add it to the admin authenticator app. The backend uses RFC 6238 TOTP: SHA-1, six digits, 30-second period, and one step of clock tolerance in either direction. `GET /api/v1/admin/auth/config` returns `{ "totpRequired": true }` when enabled. Test login immediately after configuration. If the configured secret is invalid, admin login fails safely with `503 ADMIN_AUTH_NOT_CONFIGURED`.

## Routine Verification

### Backend and frontend checks

```bash
cd backend
npm run lint
npm run format:check
npm test

cd ../frontend
npm run lint
npm test
npm run build
npm audit
```

### Read-only database checks

```bash
cd backend
npm run db:check-setup
npm run db:audit-data
```

Expected audit behavior:

- Any duplicate certificate number, duplicate token, duplicate issued certificate pair, orphan student reference, pending identity key, or negative counter fails the audit with exit code 1.
- Missing course master references are reported as a warning when certificate snapshots remain intact. Public verification and downloads remain valid because certificates store snapshots. Review warnings and restore or recreate course master data only with owner approval.

### Live deployment verification

```bash
cd backend
npm run verify:deployment -- --url https://<backend-host> --origin https://<allowed-frontend-origin>
```

The CLI checks root status, liveness, readiness, public courses, admin status, and required security headers. Public certificate routes require an allowlisted `Origin` header, so the CLI sends the first `FRONTEND_ORIGIN` entry from `.env` by default, or the explicit `--origin`/`VERIFY_ORIGIN` value. It exits non-zero if any required check fails.

## Release Procedure

1. Confirm the desired commit is present and CI is green.
2. Run local backend and frontend lint, format, tests, and production build.
3. Take a production backup to storage outside the repository:

   ```bash
   cd backend
   npm run db:backup
   npm run db:backup -- --output <external-backup-directory> --apply
   ```

4. Verify the new backup without writes:

   ```bash
   npm run db:restore -- --input <external-backup-directory>
   ```

5. Run additive index sync and setup checks:

   ```bash
   npm run db:sync-indexes
   npm run db:check-setup
   npm run db:audit-data
   ```

6. Deploy the backend Vercel project first. Confirm the new backend is ready.
7. Deploy the frontend Vercel project. Confirm the build uses the production `VITE_API_BASE_URL`.
8. Run `npm run verify:deployment -- --url <production-backend-url> --origin <production-frontend-origin>`.
9. Smoke test public verification, token lookup, certificate download/print, revoked watermark/block, and admin login.

## Backup and Restore

### Backup

Default mode is a read-only dry run that lists collections and document counts.

```bash
cd backend
npm run db:backup
npm run db:backup -- --output D:\backups\jamia-2026-12-23 --apply
```

Apply mode writes:

- `manifest.json` with collection metadata, document counts, and SHA-256 checksums.
- `NNNN.jsonl.gz` files using MongoDB Extended JSON so ObjectIds and dates restore accurately.

Backup all collections returned by the database, including `audit_logs`, `certificate_students`, `certificateCounters`, `certificates`, `courses`, `instituteSettings`, `rate_limit_hits`, and legacy `students`.

Suggested retention: daily for 14 days, weekly for 8 weeks, and one encrypted copy before every data migration or bulk import.

### Restore verification

```bash
npm run db:restore -- --input D:\backups\jamia-2026-12-23
```

This validates the manifest, checksums, and every archived document without writing to the database.

### Restore apply

```bash
npm run db:restore -- --input D:\backups\jamia-2026-12-23 --apply
```

- Documents absent from the database are inserted.
- Existing documents with the same `_id` are skipped unless `--overwrite` is also supplied.
- With `--overwrite`, existing documents are replaced by `_id` using the archived document.
- Collections and documents are never deleted.

For a destructive clean restore, use MongoDB Atlas backup/restore tooling only with explicit owner approval and after verifying the target database name.

## Data Maintenance Procedures

### Index sync

```bash
npm run db:sync-indexes
```

Uses `createIndexes()` for all certificate models and never drops or mutates existing indexes. Run `npm run db:check-setup` afterwards.

### Legacy student migration

```bash
npm run db:migrate-legacy-students
npm run db:migrate-legacy-students -- --apply
```

Dry run is default. Apply mode creates only valid, non-duplicate `certificate_students` records and never modifies or deletes legacy `students`.

### Identity key backfill

```bash
npm run db:backfill-identity
npm run db:backfill-identity -- --apply
```

Dry run is default. Apply mode updates `identityFullName` and `identityFatherName` on certificate students that are missing them. Run `npm run db:audit-data` afterwards.

### Bulk certificate import

```bash
npm run db:import-certificates -- --file <path-to.csv>
npm run db:import-certificates -- --file <path-to.csv> --apply
```

Required CSV columns: `fullName`, `fatherName`, `courseName`, `courseStartDate`. Optional columns: `skills`, `durationMonths`, `courseEndDate`, `issueDate`, `grade`. Use `|` or `;` separators for skills. Dates must be `YYYY-MM-DD`. The course master must already contain the course. Apply mode runs in a MongoDB transaction and rolls back on any failure.

### Backup after migrations

After any successful migration, import, or repair, create a fresh backup with `--apply` and verify it with restore dry-run.

## Deployment and Rollback

### Vercel layout

- Backend project root: `backend`. Uses `backend/vercel.json`.
- Frontend project root: `frontend`. Build command `npm run build`, output directory `dist`.
- Frontend routing rewrites all paths to `index.html` for React Router.
- Frontend headers in `frontend/vercel.json` and Vite configuration apply CSP and security headers, including Google Maps frame origins used by the contact page.

### Rollback

- Application code: promote the previous known-good Vercel deployment for the affected project.
- Backend environment changes: restore previous environment values and redeploy the backend.
- Database changes: do not run destructive rollback commands. Use restore dry-run and, if required, additive `--apply` restore or `--overwrite` for specific collections with owner approval.

## Monitoring and Alerting

- Configure uptime monitoring against `GET /api/health/live` and `GET /api/health/ready`. Readiness returns `503` when MongoDB is unavailable.
- Enable Sentry on both backend and frontend when DSNs are available. Server error responses include a request ID; correlate with logs using the same request ID.
- Review admin audit logs periodically for unexpected issue, revoke, delete attempt, settings, or course/student changes.
- Monitor MongoDB Atlas storage, backup status, connection limits, and slow queries.
- Monitor the rate-limit collections and verify TTL index health through `npm run db:check-setup`.

## Incident Procedures

### Database unavailable

1. Check MongoDB Atlas status, network access list, and credentials.
2. Check `GET /api/health/ready`; expect `503` with safe status payload.
3. Review backend logs and Sentry events using request IDs.
4. Verification calls return safe `503 DB_UNAVAILABLE`; do not fall back to legacy data or expose internal errors.

### Suspicious admin activity

1. Review `audit_logs` in the admin panel or through `GET /api/v1/admin/audit-logs` with filters.
2. Rotate `ADMIN_PASSWORD_HASH`, `ADMIN_JWT_SECRET`, and `ADMIN_TOTP_SECRET` if compromise is suspected. Rotating JWT secret invalidates all existing admin sessions.
3. Redeploy the backend and verify admin login attempts and audit entries.
4. Revoke affected certificates only after verifying the issue with the institute.

### Revoked certificate misuse

1. Confirm certificate status in admin or through public token/number lookup.
2. Confirm the public page shows the red `REVOKED` watermark/banner and download/print are blocked.
3. Keep the revoked record; do not delete it. Public verification must continue to show revoked status.

### Failed migration or import

1. Stop further writes to affected records.
2. Review CLI output and failure rows. Bulk import apply mode uses a transaction and reports rollback state.
3. Use `npm run db:audit-data` to inspect integrity before any repair.
4. Restore from verified backup only when necessary, using dry-run first and additive apply mode.

### Frontend CSP or contact map issue

1. Check browser console and CSP violation report.
2. Confirm `frontend/vercel.json` and `frontend/vite.config.js` include required origins, including `frame-src` for Google Maps.
3. Rebuild and redeploy the frontend after header changes.

## Regular Maintenance Schedule

| Frequency | Task |
|---|---|
| Daily | Automated backup apply to external encrypted storage; monitor liveness/readiness |
| Weekly | Restore dry-run on the latest backup; review `db:audit-data` output and Sentry errors |
| Monthly | Review admin audit logs, dependency audits, and MongoDB Atlas capacity |
| Before every release | Full local checks, backup, restore verification, index sync, setup check, deployment verification |
| After every migration/import | Data audit, backup apply, restore dry-run |
