---
id: "TASK-0005"
title: "Remove Dependabot config and delete its remote branches"
status: completed
schemaVersion: 2
dependencies:
  []
createdAt: "2026-12-22"
completedAt: 2026-12-22
---

## Purpose

The Dependabot config added in TASK-0004 immediately created remote branches (`dependabot/github_actions/actions/checkout-7.0.1`, `dependabot/github_actions/actions/setup-node-7.2.0`). The repo owner does not want Dependabot or its side branches; remove the config and delete those remote branches. SHA-pinned actions stay as they are.

## Scope

- Delete `.github/dependabot.yml` and commit/push the removal to `main`.
- Delete remote branches `dependabot/github_actions/actions/checkout-7.0.1` and `dependabot/github_actions/actions/setup-node-7.2.0` via `git push origin --delete`; prune stale remote-tracking refs locally.
- Verify `git ls-remote --heads origin` shows only `main`.

## Out of scope

- Changing the SHA-pinned actions in `.github/workflows/validate.yml`.
- Closing/reopening any GitHub PRs beyond what branch deletion does automatically.

## Affected files

- `.github/dependabot.yml` (deleted)
- `docs/tasks/active/TASK-0005-*.md` (this task)
- Remote branches only (no other files)

## Required tests

- `ackit doctor`, `ackit task doctor`, `ackit scan --ci`, `git diff --check` — exit 0.
- `git ls-remote --heads origin` shows only `refs/heads/main`.

## Acceptance criteria

- [x] AC-001 `.github/dependabot.yml` removed and pushed to `main`.
- [x] AC-002 Both Dependabot remote branches deleted; only `main` remains on origin.
- [x] AC-003 ACKit gates pass; task completed/archived with evidence and pushed.

## Test steps

1. Remove config, run ACKit gates — expect exit 0.
2. Commit `chore: remove dependabot config`, push, delete remote branches, prune, verify `ls-remote` shows only `main`.
3. Complete/archive task with evidence; follow-up docs commit and push.

## Risks

- Deleting a branch with an open PR closes that PR on GitHub (intended here).
- Dependabot may recreate branches only if a config is re-added; removal from `main` stops future runs after the push lands.

## Rollback plan

Re-add `.github/dependabot.yml` in a new commit if Dependabot is wanted again.

## Completion notes

Evidence recorded via `ackit evidence verify` (AC-001..AC-003 verified):

- `.github/dependabot.yml` deleted (path verified before removal); `ackit doctor`, `ackit task doctor`, `ackit scan --ci` (0 findings), and `git diff --check` all exited 0 before the removal commit.
- Commit `9a4d00e chore: remove dependabot config` pushed to `origin main`; `ls-remote` main matched local HEAD.
- Remote branches deleted with `git push origin --delete` (checkout-7.0.1 and setup-node-7.2.0), `git fetch --prune` cleaned stale remote-tracking refs, and `git ls-remote --heads origin` confirms only `refs/heads/main` remains. SHA-pinned actions in `validate.yml` unchanged.
- Task completed/archived with evidence in the follow-up docs commit, pushed to `main`.
