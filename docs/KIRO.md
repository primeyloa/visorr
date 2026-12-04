# How Kiro was used

Visorr was planned, built and tested with Kiro and Kiro Crew. The product owner set the goals. Agents did the work.

## Tools

| Tool | Job in this project |
|---|---|
| Kiro agent | Wrote the code, migrations and tests. Ran type check, lint, build and tests. Used git and the GitHub CLI. |
| Kiro Crew | Ran the work as a team (below). |

## Kiro Crew roles

- **Conductor chat:** planned the work and wrote a short brief per task.
- **Builder chats:** one per pull request, each in its own git worktree.
- **Tester chats:** a different chat tested each pull request. The tester never wrote the code. Each gave a verdict and a list of fixes.
- **Memory and lessons:** kept stack facts, decisions and rules between sessions.
- **Skills:** reusable guides for worktrees, browser checks and deploys.
- **Browser tool:** checked the live site and took screenshots.

## Files in `.kiro/`

| File | What it holds |
|---|---|
| `steering/product.md` | What Visorr is and the design rules |
| `steering/tech.md` | Stack, secrets, data access and check rules |
| `steering/workflow.md` | Brief, build, test, merge, deploy steps |
| `specs/taste-monster/` | Requirements, design and tasks for the Taste Monster |
| `hooks/secret-guard.kiro.hook` | Checks edited files for secrets and swap files |

The steering, spec and hook files were written to record rules and requirements the agents were already working to. They were added to the repo late in the build, near the deadline.

## Not used

Property-based tests, Kiro powers, custom MCP servers and custom agents are not part of this repo.

## Bugs the separate tester caught

- `ilike` on usernames treated `_` as a wildcard in the follow route. Fixed with `.eq` on a lower-cased value.
- A genre name repeated in different letter case ("Pop-pop").
- Several "not found" errors that all looked the same.
- A stray editor swap file nearly committed. Now blocked by the hook and the checklist.
