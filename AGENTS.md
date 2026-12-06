# Jamia Academy - Universal AI Agent Instructions

This file is the single source of truth for all AI coding agents, models, and subagents working in `jamia academy` (Antigravity, Claude Code, Codex, Qoder, Cline, Gemini CLI, Google AI Studio, and others).

## Workspace Structure & Session Bootstrap

- `memory.md` - Long-term architecture, stack, decisions, and constraints.
- `state.md` - Live chunk roadmap, completed work reports, and exact next step.
- `frontend/` - Complete and locked. Read-only even if approved; never write/create/delete.
- `backend/` - Active development area for all upcoming work.
- `.agents/` - Shared rules (`rules/`), skills (`skills/`), and deterministic guardrails (`scripts/`, `hooks.json`).
- `CLAUDE.md` & `GEMINI.md` - Thin wrappers importing `@AGENTS.md`.

Always read `memory.md` and `state.md` first before starting work, and update `state.md` after completing a chunk.

## Core Guardrails (All Agents & Subagents)

1. **Git / GitHub Lock**: Only read-only `git status`, `git log`, `git diff`, `git show`, and `git branch` (list) are allowed. All mutating git/GitHub commands (`add`, `commit`, `push`, `pull`, `reset`, `checkout`, `gh`, etc.) are blocked and reserved for the user.
2. **Strict Frontend Lock**: Blocked by default. Never write, edit, create, or delete inside `frontend/`. To inspect/read `frontend/`, ask the user in **Hinglish** first with the exact file/folder and reason.
3. **Database Safety**: Never touch or run destructive commands (`DELETE`, `DROP`, `TRUNCATE`, `migrate reset`, `flushdb`) on any database without explicit user instruction.
4. **File / Folder Creation & Deletion Gate**: Never delete files/folders without permission. Never create any new file or folder without asking in **Hinglish** first (stating file path, permanent vs temporary, and purpose).
5. **Workspace Boundary**: Do not access paths outside `jamia academy` without asking the user in **Hinglish** first.
6. **Plan-First & Small Chunks**: Share a plan and wait for user approval before executing. Work in small chunks to prevent loops, context overflow, and hallucinations.
7. **Secrets & Anti-Bypass**: Never read/expose `.env` or secret key files, never hardcode credentials, and never modify or bypass hook/guardrail configs without explicit permission.
8. **Subagent Inheritance**: All subagents inherit these exact rules and hooks, must work only on small scoped tasks, and must never bypass any lock.

## Language & Verification

- **Chat Style**: Reply in Hinglish, crisp and simple, using bullet points or tables with proper spacing and zero em-dashes.
- **Repository Language**: Keep all code, comments, docstrings, filenames, and documentation strictly in English.
- **Verify Before Reporting**: Read relevant files and run tests/checks after edits before reporting any chunk complete.
