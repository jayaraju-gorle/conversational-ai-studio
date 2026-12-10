---
trigger: always_on
description: Ensure remote agent sessions commit and push safely to GitHub while honoring Lovable and staging guardrails.
---
# Remote Environment Git Persistence Policy

Because remote agent sandboxes are ephemeral once a session ends:

1. **Never leave completed work uncommitted or unpushed.** Every completed task that modifies files must be committed and pushed to `origin` before ending the session.
2. **Branch & Lovable guardrails (CRITICAL):**
   - Follow [`AGENTS.md`](../../AGENTS.md) strictly.
   - Work on a dedicated feature branch (e.g. `agent/<short-topic>`) or `staging` as instructed.
   - **Never** push to the `production` remote, promote to production `main`, or trigger a Lovable production publish unless explicitly requested by the user.
   - **Never** rewrite published git history (no `git push --force`, rebasing, or amending pushed commits).
3. **Never commit secrets or runtime logs:** Exclude `.env`, `.env.*` (except `.env.example`), API keys, `*.log`, and `*.err`.
4. **Verify before pushing:** Keep the branch in a working state (`bun run lint`, `bunx vitest run`, and build checks where relevant).
5. **Report clearly:** In your final response, include the exact branch name, commit SHA, and PR URL (if opened).
