# Jamia Academy - Live Project State

Current execution state and task handoff log. Every agent and subagent must read this file first and update it after completing a work chunk.

## Current Snapshot

- **Active Phase**: Phase 1 - Backend Architecture Locked; Ready for Chunked Implementation
- **Current Focus**: Stack and 6 production safeguards finalized in `memory.md`
- **Blocked / Waiting On**: User approval of Chunk C1-1 file list and package install before creating files in `backend/`
- **Next Exact Step**: Approve Chunk C1-1 (`backend/package.json`, `vercel.json`, `.env.example`, `.gitignore`, ESLint/Prettier, `README.md`, `src/config/*`)

## Small-Chunk Roadmap

| Chunk ID | Task | Status | Notes |
|---|---|---|---|
| C0-1 | Initialize Antigravity root & `.agents/` structure | DONE | `AGENTS.md`, `.agents/rules/`, `.agents/hooks.json` |
| C0-2 | Setup cross-agent sharing (`CLAUDE.md`, `GEMINI.md`, Qoder, Cline, Codex) | DONE | Shared rules and hook adapters configured |
| C0-3 | Implement full 7-point + critical deterministic guardrails | DONE | Git, DB, create/delete, `.env`, boundary, anti-bypass, anti-loop verified |
| C1-1 | Backend scaffold, `vercel.json`, ESLint/Prettier & `src/config/` | TODO | Awaiting file/install permission |
| C1-2 | `src/shared/` utilities, logger, error classes & middleware | TODO | `app-error.js`, `logger.js`, `http-status.js`, `error/not-found/rate-limit` |
| C1-3 | `src/features/certificate/` (model, utils, validator, repo, service, controller, routes) | TODO | Read-only MongoDB queries + `POST /api/certificates/verify` |
| C1-4 | `src/bootstrap/` (`app.js`, `server.js`, `register-modules.js`) & `src/index.js` | TODO | Express app, `GET /api/health`, `trust proxy`, `10kb` limit |
| C1-5 | Unit & integration tests (`features/certificate/tests/` & `tests/`) | TODO | `node:test` + Supertest + test DB setup |
| C1-6 | Frontend `/certificate` integration review | TODO | Read-only inspect `frontend/` only after Hinglish permission |

## Recent Agent Work Reports

### 2026-12-06 - Initial Setup & Guardrails
- **Completed**: Created cross-agent instruction wrappers (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`), modular rules under `.agents/rules/`, shared guardrail scripts under `.agents/scripts/`, and project memory/state trackers (`memory.md`, `state.md`).
- **Frontend Status**: Untouched and locked.
- **Backend Status**: Empty (`backend/`), ready for Phase 1 planning.
