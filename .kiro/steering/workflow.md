---
inclusion: always
---

# Workflow

1. One short written brief per task: goal, files owned, what to verify, when to stop.
2. One pull request per task, built in its own git worktree. Never push to `main`; push the feature branch by name.
3. A separate tester (a different chat) checks each pull request. The tester never wrote the code. The report gives a verdict (PASS, PASS WITH BLOCKS, FAIL), must-fix items and should-fix items.
4. Fix the must-fix items first, then merge by squash after checks pass.
5. After a merge, deploy `main` to Vercel from a clean worktree and check the live site: page status codes, security headers, signed-out API calls return 401, unknown pages return 404.
6. Remove worktrees when done.

Reports and briefs live in `briefs/` in the Kiro Crew workspace, not in this repo.
