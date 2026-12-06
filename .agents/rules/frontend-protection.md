---
trigger: always_on
description: Protect the completed frontend directory from any unauthorized read, write, or command execution.
---

# Frontend Protection Rule

The `frontend/` directory in `jamia academy` is already complete and must remain untouched.

## Mandatory Restrictions

- Do NOT read, list, search, edit, create, or delete any file or folder inside `frontend/`.
- Do NOT run terminal commands targeting `frontend/` (including builds, linters, installs, or scripts).
- Do NOT inspect `frontend/` automatically to infer API shapes or schemas.

## Permission Protocol

If any backend task genuinely requires checking something inside `frontend/`:

1. Stop before accessing `frontend/`.
2. Ask the user for permission in **Hinglish** in the chat.
3. Clearly state which file or folder you want to check and why.
4. Proceed only after the user explicitly approves.
