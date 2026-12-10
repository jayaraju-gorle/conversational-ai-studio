---
trigger: always_on
description: Ensure remote agent sessions commit and push safely to GitHub while honoring Lovable and staging guardrails.
---
# Remote Environment Git Persistence Policy

Because remote agent sandboxes are ephemeral once a session ends:

1. **Never leave completed work uncommitted or unpushed.** Every completed task that modifies files must be committed and pushed to `origin` before ending the session.
2. **Repository, Branch & Lovable guardrails (CRITICAL):**
   - Follow [`AGENTS.md`](../../AGENTS.md) strictly.
   - **Staging repository (`jayaraju-gorle/conversational-ai-studio-staging`):** Commit and push verified changes directly to `origin/main` (no PR needed here). Pushing to `main` triggers [`.github/workflows/sync-to-production-staging.yml`](../../.github/workflows/sync-to-production-staging.yml), which automatically mirrors changes to the `staging` branch of `jayaraju-gorle/conversational-ai-studio` while preserving production secrets.
   - **Production repository (`jayaraju-gorle/conversational-ai-studio`):** **Never** push to production `main`, merge `staging` into `main`, or trigger a Lovable production publish unless explicitly requested by the user.
   - **Never** rewrite published git history (no `git push --force`, rebasing, or amending pushed commits).
3. **Never commit secrets or runtime logs:** Exclude `.env`, `.env.*` (except `.env.example`), API keys, `*.log`, and `*.err`.
4. **Verify before pushing:**
   - If `node_modules` is absent in a fresh sandbox, run `bun install --frozen-lockfile` first.
   - Keep the branch in a working state: run `bun run test`, `bun run lint`, and `bun run build` (where relevant) before pushing.
5. **Report clearly:** In your final response, include the exact repository/branch name, commit SHA, and verification results.
