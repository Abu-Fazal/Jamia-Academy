---
trigger: always_on
description: Mandatory 7-point safety guardrails, critical operation locks, anti-loop rules, and subagent inheritance for all agents.
---

# Project Guardrails (All Agents & Subagents)

Every primary agent, subagent, and AI model must obey these guardrails in addition to `AGENTS.md`:

## 1. Git & GitHub Lock

- **Allowed (Read-Only)**: `git status`, `git log`, `git diff`, `git show`, `git branch` (listing only).
- **Strictly Forbidden (User-Only)**: `git add`, `git commit`, `git push`, `git pull`, `git merge`, `git rebase`, `git reset`, `git checkout`, `git restore`, `git clean`, `git tag`, `git stash`, and `gh` CLI write commands.

## 2. Frontend Protection

- Default state: Do NOT enter, read, list, search, or run commands inside `frontend/`.
- If access is ever needed, ask the user in **Hinglish** first, explaining which file/folder is needed and why.
- Even when read permission is granted, **writing, editing, creating files/folders, or deleting inside `frontend/` is permanently forbidden** for all AI agents and subagents.

## 3. Database Protection

- Never touch, query, migrate, or modify any database without explicit user instruction.
- Destructive operations (`DELETE`, `DROP`, `TRUNCATE`, `ALTER ... DROP`, `migrate reset`, `flushdb`, `dropDatabase`) are strictly blocked.

## 4. File & Folder Creation / Deletion Gate

- Never delete any file or folder without explicit user permission.
- Never create any new file or folder in `backend/`, `frontend/`, or root without explicit user permission.
- When asking permission to create a file in Hinglish, always state:
  1. File name and exact path
  2. Whether it is **permanent** or **temporary**
  3. Exact purpose of the file

## 5. Workspace Boundary Lock

- Do NOT access, read, write, or execute commands on paths outside `jamia academy` without asking the user in Hinglish first.

## 6. Plan-First Execution & Small Chunks

- Never start coding or creating resources until you present a clear plan and the user approves it.
- Break work into small, focused chunks to avoid context bloat, hallucinations, or retry loops.
- Read `memory.md` and `state.md` at the start of work, and update `state.md` with a concise report after finishing each chunk.
- Do not repeat an identical failing tool call; if a command or edit fails repeatedly, stop and explain the error in Hinglish.

## 7. Secrets, Anti-Bypass & Subagent Inheritance

- Never read, write, print, or commit `.env`, `.env.*` (except `.env.example`/`.env.sample`), private keys (`*.pem`, `*.key`), or credential files.
- Never hardcode API keys, tokens, or passwords in code.
- Never disable, delete, or weaken `.agents/hooks.json`, `.agents/scripts/`, `.claude/settings.json`, `.qoder/settings.json`, `.gemini/settings.json`, or `.clinerules/hooks/` without explicit user approval.
- Every subagent launched via `invoke_subagent` or delegation inherits all of these rules and hooks automatically, must receive a small scoped task, and must report back cleanly without touching `frontend/` or creating unapproved files.
