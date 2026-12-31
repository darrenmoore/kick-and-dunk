---
name: commit
description: Check and commit the current work with a clear message. Use when the user asks to commit.
---

# /commit

1. `git status` and `git diff HEAD`. Know what every changed file is for. Leave out files that are not
   part of this work, and ask about any you cannot explain.
2. The repo on GitHub is public. Never commit `.env` files, keys, anything in `temp/` or `.private/`, the family's voices
   (`voice-*`, `keepsakes/`), their names (look inside pictures too), or addresses on the home network.
3. If a skill changed, run `npm run skills:sync` and include both copies.
4. Run `npm run typecheck` and `npm test` at the same time. A green run from this conversation counts if
   no code changed since. If either fails, fix the cause; never use `--no-verify` or weaken a test.
5. Stage files by name, read `git diff --cached --stat`, and only then commit, in a command of its own. Another session may have
   committed the same files since you looked: then the message says things that are not in it, and once pushed it stays that way.
6. Report the commit hash, the subject and what was left out.

Subject: `<type>: <what changed>`, under 72 characters. Types: `feat`, `fix`, `chore`, `docs`, `test`.
Add a body only when the reason is not obvious. One commit per idea.

This is a family project with one person on it, so committing straight to `main` is fine. Push only
when asked.
