# Jamia Academy - Project Memory

Long-term architectural memory for all AI agents, models, and subagents working in `jamia academy`.
Read this file together with `state.md` before starting any task.

## 1. Project Overview

- **Project Name**: Jamia Academy
- **Frontend (`frontend/`)**: Complete and locked. Never write, edit, create, or delete anything here. Reading is blocked by default and allowed only after explicit user approval in Hinglish.
- **Backend (`backend/`)**: Empty at setup; will be designed and built in small, approved chunks.
- **Shared Agent System (`.agents/`)**: Cross-agent rules, skills, and deterministic hooks shared by Antigravity, Claude Code, Codex, Qoder, Cline, and Gemini CLI.

## 2. Backend Tech Stack & Architecture

- **Runtime / Language**: Node.js (Latest LTS), JavaScript ES Modules (`"type": "module"`), npm
- **Framework & Layout**: Feature-based Express.js (`src/bootstrap/`, `src/config/`, `src/features/certificate/`, `src/shared/`, `src/index.js`, `tests/`) + `backend/vercel.json`
- **Database**: MongoDB Atlas (`jamia_academy` database, `students` collection) with Mongoose and serverless connection reuse
- **Validation & Security**: Zod, Helmet, CORS (`config/cors.js`), `express-rate-limit`, `dotenv`, `app.set('trust proxy', 1)`, `10kb` JSON payload cap, NoSQL operator key protection, Vercel Firewall rate-limit recommended in production
- **Logging & Errors**: `pino` + `pino-http` (`shared/utils/logger.js`) with strict PII/header redaction + `shared/middleware/error.middleware.js` + `not-found.middleware.js`
- **API Scope (Strict)**: Only `POST /api/v1/certificates/verify` and minimal `GET /api/health` (no auth, admin, CRUD, PDF, Redis, import/export, or data conversion)
- **Database Access Mode**: Strictly read-only queries (`certificate.repository.js`) against pre-populated `jamia_academy.students` (no scripts, no migrations, no Excel/JSON conversion, no student writes)
- **Testing & Quality**: `node:test`, `supertest`, MongoDB test database (`tests/setup/test-database.js`, `features/certificate/tests/`, `tests/integration/`), ESLint + Prettier (backend only)
- **Deployment**: Separate Vercel project with `backend/` as Root Directory (`backend/vercel.json` at backend root)

## 3. Non-Negotiable Constraints

1. **Git / GitHub**: Agents can run read-only `git status`, `git log`, `git diff`, `git branch` (list), `git show`. All mutating git/GitHub commands (`add`, `commit`, `push`, `pull`, `reset`, `checkout`, `gh`, etc.) are strictly user-only.
2. **Frontend Lock**: Blocked by default. Write/create/delete is permanently forbidden. Read-only access requires explicit Hinglish permission from the user first.
3. **Database Safety**: Never touch or run destructive operations (`DELETE`, `DROP`, `TRUNCATE`, `ALTER`, reset) without explicit user instruction.
4. **File & Folder Creation / Deletion**: No deletions without permission. No new files or folders without permission (state file name, permanent vs temporary, and purpose in Hinglish first).
5. **Workspace Boundary**: Stay strictly inside `jamia academy`. Ask in Hinglish before accessing anything outside.
6. **Plan-First Execution**: Share a small-chunk plan and get user approval before executing any implementation.
7. **Secrets Protection**: Never read, print, hardcode, or commit `.env`, keys, tokens, or credential files.

## 4. Key Decisions Log

| Date | Decision | Status |
|---|---|---|
| 2026-12-06 | Initialized cross-agent rules (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`) and `.agents/` guardrails | Active |
| 2026-12-06 | Created `memory.md` and `state.md` for small-chunk, anti-hallucination handoffs | Active |
| 2026-12-06 | Locked backend stack (Node/Express/Mongoose/Zod/Pino/Vercel) + 6 production safeguards; removed redundant `src/index.js` | Active |
| 2026-12-06 | Final scope locked: strictly read-only certificate verification on pre-populated MongoDB; removed `scripts/` and all import/conversion features | Active |
| 2026-12-06 | Locked feature-based backend folder structure (`bootstrap/`, `config/`, `features/certificate/`, `shared/`, `tests/`) | Active |
| 2026-12-06 | Completed Chunk C1-1 & inspected `frontend/src/features/certificate/` (read-only): form sends `fullName`, `fatherName`, `phone`, `courseName`; noted frontend bugs in `certificate.data.js` (`Phone` key vs `phoneNumber`/`phone`, `type: "email"`, `required: true`) and missing `handleCertificateVerification` import in `CertificateCard.jsx` | Active |
| 2026-12-06 | Confirmed MongoDB Atlas `jamia_academy.students` document shape: exactly `{ _id, NAME, "FATHER/GUARDIAN", COURSE }`. All three value fields are uppercase strings, and `COURSE` is a single course name, not an array. No phone, normalized, or completedAt fields exist. | Active |
| 2026-12-12 | Removed the phone field completely from the certificate flow: frontend form, validation, API schema, service matching, repository projection, Mongoose model, logger redaction, tests, and docs. Verification now uses full name, father name, and course name only. No database writes were performed. | Active |
| 2026-12-12 | Matching is case-insensitive and space-insensitive for full name, father name, and course name. `normalizeIdentityKey` lowercases and strips all whitespace, and the repository regex joins every character with `\s*`, so missing or extra spaces and any letter case still verify. | Active |
| 2026-12-12 | Backend model and repository aligned to the real production schema `{ NAME, "FATHER/GUARDIAN", COURSE }`. Repository maps `NAME` to `fullName`, `FATHER/GUARDIAN` to `fatherName`, and `COURSE` to a single-course array. Frontend course dropdown now lists all 30 distinct uppercase `COURSE` values, and the payload is uppercased before sending. | Active |
| 2026-12-12 | Home hero is images-only. Removed the video slide, video rendering branch, video timer logic, and both `video.webm` and `mobileVideo.webm` assets. Four image slides remain with autoplay. | Active |
| 2026-12-17 | Certificate success page shows `Congratulations!` as a gradient headline with the full student name on its own shaded block, and the body reads `{Name} has successfully completed {COURSE} course from Jamia Academy.` | Active |
| 2026-12-17 | Certificate not-found message is now `Record Not Found! Please verify your details and try again, or contact Jamia Academy for further assistance.` The old `No Matching Record` eyebrow was replaced with `Verification Unsuccessful`. | Active |
| 2026-12-12 | CORS stays strict on the verification API (`Origin` required and allowlisted); status and health routes bypass CORS so direct checks return `200` | Active |
| 2026-12-12 | Public verification route locked to `POST /api/v1/certificates/verify`; all docs and messages aligned to v1 | Active |
| 2026-12-20 | Bulk certificate import added as CSV dry-run/apply CLI (
pm run db:import-certificates): strict student/course matching, auto student creation on apply, duration/skills overrides, auto end date and issue date defaults, grade default S, generated registrationNo/certificateNo/verifyToken, and idempotent duplicate skipping. | Active |
