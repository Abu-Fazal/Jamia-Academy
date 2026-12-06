# Shared AI Agent Setup (`.agents/`)

This directory holds the shared rules, skills, and deterministic guardrails for `jamia academy`.

## Directory Layout

- `rules/` - Always-on rules (`guardrails.md`, `frontend-protection.md`, `backend-workflow.md`, `response-style.md`).
- `scripts/frontend-guard.js` - Frontend lock (default deny; permanent write/create/delete lock).
- `scripts/command-guard.js` - Critical guardrails (Git/GitHub, DB safety, create/delete gate, workspace boundary, secrets, dangerous shell, anti-bypass, anti-loop).
- `scripts/pre-tool-guard.js` - Unified PreToolUse entry point running `frontend-guard.js` + `command-guard.js`.
- `scripts/lifecycle-guard.js` - Antigravity `PostToolUse` and `Stop` hook for anti-loop tracking and `state.md` enforcement.
- `hooks.json` - Antigravity lifecycle hook configuration.
- `skills/` - Shared workspace skills (compatible with Antigravity and Codex).

## Cross-Agent Sharing Map

| Agent / Tool | Rules Source | Guardrail Enforcement |
| --- | --- | --- |
| Antigravity | `AGENTS.md` + `.agents/rules/*.md` | `.agents/hooks.json` -> `pre-tool-guard.js` + `lifecycle-guard.js` |
| Claude Code | `CLAUDE.md` (`@AGENTS.md`) | `.claude/settings.json` -> `permissions.deny` + `pre-tool-guard.js` |
| Qoder | `AGENTS.md` | `.qoder/settings.json` -> `pre-tool-guard.js` |
| Cline | `AGENTS.md` | `.clinerules/hooks/PreToolUse` -> `pre-tool-guard.js` |
| Gemini CLI / AI Studio | `GEMINI.md` (`@AGENTS.md`) | `.gemini/settings.json` -> `pre-tool-guard.js` |
| Codex | `AGENTS.md` + `.agents/skills/` | `AGENTS.md` instructions + Codex sandbox |
