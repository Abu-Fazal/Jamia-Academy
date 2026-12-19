# Jamia Academy - Live Project State

Current execution state and task handoff log. Every agent and subagent must read this file first and update it after completing a work chunk.

## Current Snapshot

- **Active Phase**: Phase 2 - Production Certificate Migration (Chunk 2 Done)
- **Current Focus**: Chunk 2 service layer complete: atomic counter-based certificate numbering, UTC course end date calculation from duration, secure verify token generation, and issue service storing course/student snapshots with duplicate-key retries. Legacy `Student` model and existing read-only `/api/v1/certificates/verify` flow remain untouched.
- **Blocked / Waiting On**: Nothing for Chunk 2. Chunk 3 (admin API endpoints) awaits user go-ahead.
- **Next Exact Step**: Implement Chunk 3: production routes/controllers for admin course, student, settings, issue/revoke operations and public token lookup, wired to Chunk 1 validators and Chunk 2 services.

## Small-Chunk Roadmap

| Chunk ID | Task | Status | Notes |
|---|---|---|---|
| C0-1 | Initialize Antigravity root & `.agents/` structure | DONE | `AGENTS.md`, `.agents/rules/`, `.agents/hooks.json` |
| C0-2 | Setup cross-agent sharing (`CLAUDE.md`, `GEMINI.md`, Qoder, Cline, Codex) | DONE | Shared rules and hook adapters configured |
| C0-3 | Implement full 7-point + critical deterministic guardrails | DONE | Git, DB, create/delete, `.env`, boundary, anti-bypass, anti-loop verified |
| C1-1 | Backend scaffold, `vercel.json`, ESLint/Prettier & `src/config/` | DONE | 9 files created (`README.md` skipped), 219 packages installed, lint/format/config imports verified |
| C1-2 | `src/shared/` utilities, logger, error classes & middleware | DONE | 7 files created (`http-status`, `app-error`, `async-handler`, `logger`, `rate-limit`, `not-found`, `error`) |
| C1-3 | `src/features/certificate/` (model, utils, validator, repo, service, controller, routes) | DONE | 9 files created; strictly read-only MongoDB queries, Zod strict validation, exact normalized match |
| C1-4 | `src/bootstrap/` (`app.js`, `server.js`, `register-modules.js`) & `src/index.js` | DONE | Express app, `GET /api/health`, `trust proxy`, Helmet, CORS, `10kb` JSON limit, Vercel default export |
| C1-5 | Unit & integration tests (`features/certificate/tests/` & `tests/`) | DONE | 4 test files; 19/19 active tests pass, 1 live-DB test skipped (`TEST_MONGODB_URI` unset) |
| C1-6 | Frontend `/certificate` integration review | DONE | Frontend now calls `POST /api/v1/certificates/verify`; live and local flows verified |
| P2-1 | Production certificate schema: models, indexes, validators, tests | DONE | 5 models, 4 validator/utility files, 2 test files; legacy `Student` untouched |
| P2-2 | Certificate numbering, UTC end date, verify token, issue service snapshots | DONE | Counter repository, date/number/token services, issue service with retries; 24 new tests added |

## Recent Agent Work Reports

### 2026-12-19 - Certificate Numbering, Dates, Tokens & Issue Service (Chunk 2)
- **Constants**: Added `CERTIFICATE_SEQUENCE_WIDTH` (6), `CERTIFICATE_SEQUENCE_MAX` (999999), and `INSTITUTE_SETTINGS_KEY` (`institute`); `InstituteSettings` default key now uses the shared constant.
- **Numbering**: Certificate number format is `{prefix}{courseCode}/{YY}{6-digit sequence}` (for example `JAADFA/26102301`), with the year taken from the UTC issue date. The counter document key is `{COURSE_CODE}-{YY}` and is incremented atomically via `findOneAndUpdate` with `$inc` and `upsert: true`, retrying duplicate-key upsert races. Invalid prefix/code/date configuration and exhausted or invalid sequences return safe `503` errors.
- **UTC Dates**: `addMonthsUtc` adds whole months in UTC and clamps month-end dates to the target month's last day (for example Jan 31 + 1 month = Feb 28, leap year = Feb 29). The date service normalizes date-only UTC values, computes `courseEndDate` from `courseStartDate` plus `course.durationMonths`, defaults issue date to UTC today when omitted, and rejects issue dates before the course end date.
- **Verify Token**: Uses `randomBytes(24).toString("base64url")` to produce URL-safe 32-character tokens matching `VERIFY_TOKEN_PATTERN`, designed for the planned `https://www.jamiaacademy.in/certificate?token=<verifyToken>` lookup.
- **Issue Service**: Loads `CertificateStudent`, active `Course`, and `InstituteSettings`; rejects missing/incomplete records with safe domain errors; stores course name, duration, skills, registration number, dates, grade, certificate number, token, and `issued` status on the `Certificate`. Retries with a fresh number and token on duplicate-key conflicts, and maps Mongoose validation/cast failures safely.
- **Repositories**: Added lean read repositories for course, student, settings, and counter, plus `createCertificate` on the existing certificate repository. Legacy verification queries and response contract are unchanged.
- **Tests**: Added `certificate-date.service.test.js`, `certificate-number-token.service.test.js`, `certificate-repositories.test.js`, and `certificate-issue.service.test.js`. `npm test` passes with 66 passed, 0 failed, 1 live-DB test skipped. `npm run lint` is clean and targeted Prettier check passes on all new/changed files.
- **Next**: Chunk 3 API layer for admin CRUD, issue/revoke, and public token lookup routes.

### 2026-12-19 - Production Certificate Schema (Chunk 1)
- **Models**: Added `Course` (`courses`), `CertificateStudent` (`certificate_students`), `Certificate` (`certificates`), `CertificateCounter` (`certificateCounters`), and `InstituteSettings` (`instituteSettings`) under `backend/src/features/certificate/models/`. Legacy `Student` model and `students` collection remain untouched for current verification.
- **Indexes**: Unique course `code`, case-insensitive unique course `name`, certificate identity lookup index, unique partial indexes on `certificateNo` and `verifyToken` for optional pending drafts, certificate query indexes, and unique institute settings key. Models keep `autoIndex: false`, so indexes must be synced during migration or deployment.
- **Certificate rules**: Issued and revoked certificates require certificate number, course snapshots, non-empty skills snapshot, grade, start/end/issue dates, and verify token. Revoked status also requires `revokedAt`. Date order is enforced (`courseEndDate > courseStartDate`, `issueDate >= courseEndDate`). `pending_info` drafts may omit issued-only fields.
- **Validation**: Added strict Zod create/update validators for courses and students, plus issue, revoke, and public token validators for certificates. All reject unknown keys and operator-style keys; issue input cannot supply derived fields such as certificate number, snapshots, or end date. Dates use UTC date-only parsing.
- **Tests**: Added `certificate.models.test.js` and `certificate.validation.test.js`. `npm test` passes with 42 passed, 0 failed, 1 live-DB test skipped. `npm run lint` and targeted Prettier check pass.
- **Next**: Chunk 2 service layer for atomic certificate number generation, date calculation, token generation, and snapshot issuing.

### 2026-12-17 - Certificate Download Feature Added And Issue Date Removed
- **Certificate Template**: Added a single native SVG template (`frontend/src/features/certificate/utils/certificateTemplate.js`) used by every export format. It embeds the Jamia Academy logo, Poppins fonts, a large centered `JAMIA ACADEMY` watermark at low opacity rotated behind the content, the student name and course message, and the footer line with website and verification text.
- **Issue Date**: Removed the `Issued on` line and all issue-date generation from the template and export utility, as requested. No date is shown on the certificate.
- **SVG Centering And Background**: Updated only the SVG root in `certificateTemplate.js` to `width="100%" height="100%"`, `preserveAspectRatio="xMidYMid meet"`, and a `#FBF7EC` background. Standalone SVG now scales and centers in the viewport with no white side area.
- **Export Utility**: Added `certificateExport.js` supporting PNG (default), JPG, SVG, PDF via lazy-loaded `jspdf`, and WEBP. Raster formats render at 2x from the same SVG so design is identical across formats. File names are `STUDENT-NAME-CERTIFICATE.<ext>`.
- **Download UI**: Added `DownloadCertificateModal.jsx` with format radio options, default PNG selection, filename preview, loading state, error handling, focus trap, Escape close, and body scroll lock.
- **Success Page**: Replaced the old `Verify Another Certificate` primary button with `Download Certificate`, removed the `Go Back` button, and placed `Verify Another Certificate` next to `Home` below the download button. Resolved the unused navigation callback.
- **Verified**: Browser export test generated PNG, JPG, SVG, PDF, and WEBP. Raster files were 2400x1696 with cream full-bleed corners and no white bars, SVG parsed without errors with centered responsive root, and PDF had a valid `%PDF-1.3` header. An iframe SVG document test confirmed centered output in a different aspect ratio. Frontend build passes and targeted ESLint is clean; `SuccessPage.jsx` only reports the known repo-wide `motion` JSX false positive.

### 2026-12-17 - Certificate Not Found Page Message Updated
- **Backend**: `CERTIFICATE_MESSAGES.NOT_FOUND` now returns `Record Not Found! Please verify your details and try again, or contact Jamia Academy for further assistance.` This removes the old two-sentence message from the API response.
- **Frontend**: `NotFoundPage.jsx` eyebrow label changed from `No Matching Record` to `Verification Unsuccessful`, and its fallback body now uses the same new message. `CertificateCard.jsx` not-found fallback was aligned to the same text.
- **Docs**: README `404` example message updated.
- **Scope**: Content only. No animation, state, storage, navigation, or layout logic changed.
- **Verified**: Old message text has zero remaining matches. Backend lint and tests plus frontend build are checked below.

### 2026-12-17 - Certificate Success Page Message Highlight
- **File**: `frontend/src/features/certificate/components/states/SuccessPage.jsx` only.
- **Heading**: Split into two lines. `Congratulations!` now uses an amber-to-teal gradient text, and the full student name sits on its own shaded rounded block so first and last name no longer split around the greeting.
- **Message**: Now reads `{fullName} has successfully completed {COURSE} course from Jamia Academy.` with the course name forced uppercase and highlighted in amber.
- **Scope**: Content and color only. No changes to animation, state, storage, navigation, or layout logic.
- **Verified**: `npm run build` passes. Targeted ESLint shows only the known repo-wide `motion` JSX false positive.

### 2026-12-12 - Home Hero Video Removed
- **Removed**: Deleted the video slide from `frontend/src/features/home/data/hero.data.js` and removed the `video.webm` and `mobileVideo.webm` imports.
- **Components**: `HeroSlide.jsx` now renders images only, the `onVideoEnded` prop was removed from `Hero.jsx`, and `useHeroSlider.js` no longer has video-specific pause and timer logic.
- **Assets**: Deleted `frontend/src/assets/images/home/hero/video.webm` and `mobileVideo.webm` after confirming zero references.
- **Result**: The home hero now shows four image slides only, on both desktop and mobile, with normal autoplay.
- **Verified**: `npm run build` passes, `dist/` contains no `.webm` files, and no video-related identifiers remain in `frontend/src`.

### 2026-12-12 - Phone Field Removed End To End
- **Frontend**: Removed the phone field, its validation messages, and the `FiPhone` import from `certificate.data.js`. Removed the phone validator, phone pattern, and phone sanitize branch from `certificate/utils/validation.js`. Form rendering is data-driven, so no component change was needed.
- **Backend**: Removed `phone` from the Zod schema, `PHONE_PATTERN`, `normalizePhone`, the service identity check, repository projection, Mongoose `studentSchema`, logger redaction, and all related tests.
- **Matching Rules**: Full name, father name, and course name matching now ignores letter case and all extra or missing spaces. `normalizeIdentityKey` lowercases text and strips every whitespace character, and the repository regex joins every character with `\s*`, so `Rahul Kumar`, `rahul kumar`, `RAHULKUMAR`, and `rahul   kumar` all resolve to the same student.
- **Real Database Schema**: The production collection uses `NAME`, `FATHER/GUARDIAN`, and `COURSE` (single uppercase string), not `fullName`, `fatherName`, or `courses`. The Mongoose model and repository were rewritten to the real fields, and the repository maps them to the API response shape. This was the main reason live verification never matched before.
- **Course Dropdown**: Replaced the generic course list with all `30` distinct uppercase `COURSE` values from the database, so every dropdown choice can verify. Payload strings are uppercased before sending, and text inputs render uppercase.
- **Validation Characters**: Name pattern now allows `/` (one real guardian name uses it) and course pattern allows `+` and `/` so values like `C & C++` pass validation.
- **API Contract**: `POST /api/v1/certificates/verify` now accepts only `fullName`, `fatherName`, and `courseName`. Because the schema is strict, any request that still sends `phone` returns `400`.
- **Docs**: Updated README API body and validation notes, plus `memory.md` document shape and decision log.
- **Database**: No writes or migrations. The backend simply stops reading and projecting a phone field.
- **Scope**: Certificate module only. Contact page phone field and footer institute phone numbers were intentionally left unchanged.
- **Verified**: `npm test` passes with `22` passed, `0` failed, `1` skipped without `TEST_MONGODB_URI`. `npm run lint` is clean. `npm run build` in `frontend/` passes. A read-only route-level test against the real database passed for all `30` distinct courses using lowercase input with missing and extra spaces.

### 2026-12-12 - Strict CORS with Direct Status Access
- **Completed**: Kept `backend/src/config/cors.js` strict: requests without an `Origin` header are still rejected with `403`, and only allowlisted origins may call the verification API.
- **Scoped CORS**: Removed the global CORS middleware from `app.js` and mounted it only on `/api/v1/certificates` in `register-modules.js`. `GET /` and `GET /api/health` now bypass CORS entirely, so direct browser checks and uptime monitors get `200` without weakening API security.
- **Origin defaults**: Expanded the `FRONTEND_ORIGIN` default list in `backend/src/config/env.js` to cover `localhost` and `127.0.0.1` on ports `5173` and `5174`, plus the Vercel, `.in`, and `.com` domains. Removed a leftover debug `console.log` and fixed indentation.
- **Route alignment**: Updated the `405` message in `certificate.routes.js`, the route test name, root `memory.md`, and three README references from `/api/certificates/verify` to `/api/v1/certificates/verify`.
- **Tests added**: Integration coverage for no-Origin status and health checks, allowlisted origin on the verification API, blocked unknown origins, and blocked no-Origin verification requests.
- **Verified**: `npm test` passes with `23` passed, `0` failed, `1` skipped without `TEST_MONGODB_URI`. `npm run lint` is clean.
- **Deployment Note**: Production Vercel backend still runs the previous build until the user commits, pushes, and redeploys.

### 2026-12-08 - Certificate Course Dropdown Full-Screen Overlay
- **Completed**: Rewrote `frontend/src/features/certificate/components/SearchableDropdown.jsx` as a portal-based full-screen course picker. Added body scroll lock via existing `useLockBodyScroll` plus Lenis stop/start, independent list scrolling with `data-lenis-prevent`, focus management, Tab focus trap, Arrow key navigation, Enter selection, Escape and backdrop close, and focus restore to the trigger.
- **Themed scrollbar**: Applied the certificate palette to the course list (`#2A9D8F` to `#5CC9BD` thumb gradient, `#F4A261` hover fallback, thin width) so it matches the glass box and highlight colors instead of the default white scrollbar.
- **Motion**: Added `getCertOverlayVariants` and `getCertOverlayPanelVariants` in `frontend/src/features/certificate/motion/certificate.motion.js` with reduced-motion support.
- **Verified**: `npm run build` passes. Dev-server runtime checks confirmed full-viewport overlay, body lock/unlock, list scroll, search filter, mouse and keyboard selection, Escape close, and zero console errors. Targeted ESLint reports only the pre-existing repo-wide `motion` JSX false positive.
- **Frontend Status**: Only the two approved certificate files were modified; no other frontend files touched.

### 2026-12-06 - Backend Complete (Chunks C1-1 to C1-5)
- **Completed**: Built the full feature-based read-only certificate verification backend (`src/config/`, `src/shared/`, `src/features/certificate/`, `src/bootstrap/`, `src/index.js`, `tests/`, `vercel.json`). Added explicit startup terminal messages for DB connect success, DB failure reason (credential-sanitized), and server running port, plus `GET /` status route, `405` handler for non-POST requests to `/api/certificates/verify`, and updated `src/config/cors.js` to allow direct no-Origin health/status requests in production. Verified `npm run lint`, `npm run format:check`, and `npm test` (19 passed, 0 failed, 1 skipped without `TEST_MONGODB_URI`).
- **Frontend Status**: Untouched (read-only inspection done earlier; integration fixes pending in C1-6).
- **Backend Status**: Ready for local `.env` setup, live MongoDB Atlas test, and Vercel deployment.
