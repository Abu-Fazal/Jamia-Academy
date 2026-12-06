# Jamia Academy - Live Project State

Current execution state and task handoff log. Every agent and subagent must read this file first and update it after completing a work chunk.

## Current Snapshot

- **Active Phase**: Phase 1 - Backend Implementation Complete (`C1-1` to `C1-5` Done)
- **Current Focus**: Complete feature-based backend implemented, formatted, linted, and tested (`19` passed, `1` skipped without `TEST_MONGODB_URI`)
- **Blocked / Waiting On**: User to configure `.env` (`MONGODB_URI`, `FRONTEND_ORIGIN`) and decide on Chunk C1-6 frontend `/certificate` integration
- **Next Exact Step**: Review frontend `/certificate` integration fixes (user-applied or with explicit permission) and test against live MongoDB Atlas test database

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
| C1-6 | Frontend `/certificate` integration review | TODO | Read-only findings logged in `memory.md`; frontend remains locked |

## Recent Agent Work Reports

### 2026-12-06 - Backend Complete (Chunks C1-1 to C1-5)
- **Completed**: Built the full feature-based read-only certificate verification backend (`src/config/`, `src/shared/`, `src/features/certificate/`, `src/bootstrap/`, `src/index.js`, `tests/`, `vercel.json`). Added explicit startup terminal messages for DB connect success, DB failure reason (credential-sanitized), and server running port, plus `GET /` status route, `405` handler for non-POST requests to `/api/certificates/verify`, and updated `src/config/cors.js` to allow direct no-Origin health/status requests in production. Verified `npm run lint`, `npm run format:check`, and `npm test` (19 passed, 0 failed, 1 skipped without `TEST_MONGODB_URI`).
- **Frontend Status**: Untouched (read-only inspection done earlier; integration fixes pending in C1-6).
- **Backend Status**: Ready for local `.env` setup, live MongoDB Atlas test, and Vercel deployment.
