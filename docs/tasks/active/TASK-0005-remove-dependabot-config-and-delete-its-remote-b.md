---
id: "TASK-0005"
title: "Remove Dependabot config and delete its remote branches"
status: active
schemaVersion: 2
dependencies:
  []
createdAt: "2026-12-22"
completedAt: null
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

- [~] AC-001 `.github/dependabot.yml` removed and pushed to `main`.
- [ ] AC-002 Both Dependabot remote branches deleted; only `main` remains on origin.
- [ ] AC-003 ACKit gates pass; task completed/archived with evidence and pushed.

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

(placeholder)
