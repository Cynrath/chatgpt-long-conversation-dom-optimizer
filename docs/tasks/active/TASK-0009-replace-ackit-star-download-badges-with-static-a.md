---
id: "TASK-0009"
title: "Replace ACKit star/download badges with static ACKit Agent Context Kit badge"
status: active
schemaVersion: 2
dependencies:
  []
createdAt: "2026-12-22"
completedAt: null
---

## Purpose

Owner request: in README.md, replace the star badge area with something like "ACKit Agent Context Kit" and remove the star and download counts. ACKit itself stays (badges restored in TASK-0008 stay as text, workflow untouched); only the live counter badges go: the GitHub-stars social badge (`img.shields.io/github/stars/...`) and the npm-downloads badge (`img.shields.io/npm/dt/...`). They are replaced by one static shields.io badge with the text "ACKit — Agent Context Kit" linking to the ACKit repository — same visual row as the Version/License/Tampermonkey badges, no live counts.

## Scope

- README.md badge row: delete the GitHub-stars badge and the npm-downloads badge; add a single static badge `ACKit — Agent Context Kit` (shields.io static badge, no endpoint) linking to `https://github.com/Cynrath/agent-context-kit`.

## Out of scope

- Any ACKit workflow, task-system, gate, or skill changes (ACKit stays).
- Version/License/Tampermonkey badges and all other README content.
- Any userscript, test, workflow, or config changes.

## Affected files

- `README.md`
- `docs/tasks/active/TASK-0009-*.md` (this task)

## Required tests

- Grep README.md for `github/stars` and `npm/dt` — expect no matches; grep for `Agent Context Kit` badge — expect exactly one static badge line.
- `node --check chatgpt-long-conversation-dom-optimizer.user.js` (source untouched), `ackit doctor`, `ackit task doctor`, `ackit scan --ci`, `git diff --check` — exit 0. Playwright not installed or used locally (AGENTS.md policy).

## Acceptance criteria

- [x] AC-001 README.md badge row contains no star/download counter badges; a single static "ACKit — Agent Context Kit" badge links to the ACKit repository; all other badges unchanged.
- [~] AC-002 Gates and grep checks pass; committed/pushed to `main` (owner-authorized in session); task completed/archived with evidence.

## Test steps

1. Grep README.md for `github/stars|npm/dt` — expect no matches; grep `Agent_Context_Kit` — expect one static badge.
2. `node --check` + `ackit doctor && ackit task doctor && ackit scan --ci && git diff --check` — expect exit 0.
3. Commit `docs: replace ACKit star/download badges with static Agent Context Kit badge`, push `origin main`, verify remote HEAD; complete/archive in follow-up docs commit.

## Risks

- None beyond docs drift: static badge text is hard-coded ("ACKit — Agent Context Kit"), matching the other static badges in the row.

## Rollback plan

Focused commit revert.

## Completion notes

(placeholder)
