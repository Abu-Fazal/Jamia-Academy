---
trigger: always_on
description: Protect the completed frontend directory from any unauthorized read and permanently forbid any write, create, or delete by any agent or subagent.
---

# Frontend Protection Rule

The `frontend/` directory in `jamia academy` is already complete and must remain untouched by all AI agents, models, and subagents.

## Mandatory Restrictions

- **Blocked by Default**: Do NOT read, list, search, edit, create, delete, or run terminal commands targeting `frontend/`.
- **Read-Only After Permission**: Only if the user explicitly grants permission in Hinglish for a specific task may an agent read inside `frontend/` to inspect and report back.
- **Permanent Write Lock**: Writing, editing, creating files/folders, or deleting inside `frontend/` is **permanently forbidden** for all AI agents and subagents.
- **Subagent Lock**: Never delegate `frontend/` inspection or edits to any subagent without explicit user permission.

## Permission Protocol

If any backend task genuinely requires checking something inside `frontend/`:

1. Stop before accessing `frontend/`.
2. Ask the user for permission in **Hinglish** in the chat.
3. Clearly state which exact file or folder you want to read and why.
4. Proceed with read-only inspection only after the user explicitly approves.
