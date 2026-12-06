---
trigger: always_on
description: Baseline engineering and scope rules for backend development in Jamia Academy.
---

# Backend Development Rules

All active development in this repository takes place inside `backend/`.

## Engineering Standards

- **English Only in Repo**: All code, comments, docstrings, filenames, commits, and documentation in the repo must be in English.
- **No Secret Leakage**: Never hardcode API keys, database credentials, or tokens. Use environment variables and keep `.env` files out of version control.
- **Clean & Modular Code**: Keep functions small and focused, avoid duplicated logic, and use clear error handling.
- **Verify Changes**: After making code changes, run relevant tests, linters, or build checks before reporting completion.
- **Ask When Ambiguous**: Clarify requirements (stack, database, auth, API contracts) before making large architectural assumptions.
