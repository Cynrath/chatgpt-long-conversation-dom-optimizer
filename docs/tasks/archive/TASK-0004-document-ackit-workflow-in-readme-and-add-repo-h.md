---
id: "TASK-0004"
title: "Document ACKit workflow in README and add repo-health files"
status: completed
schemaVersion: 2
dependencies:
  []
createdAt: "2026-12-22"
completedAt: 2026-12-22
---

## Purpose

The repository adopted ACKit in TASK-0001..0003, but end-user/contributor docs do not mention it: README has no AgentContextKit link/badges and its Development section lacks the ACKit gates; CONTRIBUTING has no ACKit/task/versioning rules. Several repo-health items flagged in discussion are also missing: CODEOWNERS, PR template, Dependabot for SHA-pinned actions, and secret-file ignore patterns.

## Scope

- README: AgentContextKit GitHub + npm-downloads badges at the top; Development section documents the ACKit docs-first/task-first workflow, evidence-linked tasks in `docs/tasks/`, standing gates, and links to AGENTS.md + the AgentContextKit repo.
- CONTRIBUTING: ACKit/task/evidence requirements in the PR checklist; short Versioning section (0.x patch/minor meaning, all version locations together, CHANGELOG-only release notes, no git tags).
- `.github/CODEOWNERS` (`* @Cynrath`), `.github/pull_request_template.md` (validation + ACKit + versioning checklist), `.github/dependabot.yml` (weekly github-actions updates; SHA pins kept).
- `.gitignore`: secret-file patterns (`.env`, `*.pem`, `*.key`, `credentials.json`).
- AGENTS.md: Dependabot line under Git policy.

## Out of scope

- Screenshots/GIFs of the panel (no honest capture available without running a browser harness this run).
- Full Turkish README translation and Firefox/Tampermonkey smoke matrix (recorded as remaining suggestions).
- Any userscript behavior or version changes.

## Affected files

- `README.md`, `CONTRIBUTING.md`, `AGENTS.md`, `.gitignore`
- `.github/CODEOWNERS`, `.github/pull_request_template.md`, `.github/dependabot.yml` (new)
- `docs/tasks/active/TASK-0004-*.md` (this task)

## Required tests

- `ackit doctor`, `ackit task doctor`, `ackit scan --ci`, `git diff --check` — exit 0, 0 findings.
- Markdown/links sanity by inspection (badge URLs resolve to the AgentContextKit repo / npm package).

## Acceptance criteria

- [x] AC-001 README links AgentContextKit GitHub repo with live download-count badge and documents the ACKit workflow + gates in Development.
- [x] AC-002 CONTRIBUTING documents ACKit requirements and versioning policy.
- [x] AC-003 CODEOWNERS, PR template, Dependabot config present; `.gitignore` covers secret files and does not ignore intended tracked files.
- [x] AC-004 ACKit gates pass; no unintended files changed.
- [x] AC-005 Committed and pushed to `main`; task completed/archived with evidence.

## Test steps

1. `ackit doctor && ackit task doctor && ackit scan --ci && git diff --check` — expect exit 0.
2. Confirm `git check-ignore` does not match new tracked files; `git status` shows only scoped files.
3. Commit `docs: document ACKit workflow and add repo-health files`, push, verify remote HEAD; complete/archive task in follow-up docs commit.

## Risks

- CODEOWNERS only takes effect with GitHub branch protection requiring review — documented as repo-side ownership declaration, enforcement is a hosted setting.
- Dependabot PRs for SHA-pinned actions still require the normal validation workflow to pass.

## Rollback plan

Focused commit revert.

## Completion notes

Evidence recorded via `ackit evidence verify` (AC-001..AC-004 verified; AC-005 after push):

- README: AgentContextKit GitHub stars badge + npm downloads badge using the **dynamic** shields.io `npm/dt` endpoint (live total count; no hardcoded number in the file — a point-in-time API check showed 818 downloads in the last 30 days), both linking the GitHub repo / npm package. Development section now documents the ACKit task-first workflow, `docs/tasks/` evidence practice, standing gates, AGENTS.md delegation, and git-ignored local state.
- CONTRIBUTING: ACKit gates added to validation commands, ACKit task/evidence requirement, and a Versioning section (0.x patch/minor, all version locations together, CHANGELOG-only release notes, no git tags).
- Repo-health files: `.github/CODEOWNERS` (`* @Cynrath`), `.github/pull_request_template.md`, `.github/dependabot.yml` (weekly github-actions), `.gitignore` secret patterns (`.env`, `*.pem`, `*.key`, `credentials.json`), AGENTS.md Dependabot/CODEOWNERS policy line.
- Gates: `ackit doctor`, `ackit task doctor`, `ackit scan --ci` (31 files, 0 findings), `git diff --check` all exit 0; `git check-ignore` confirms no intended tracked file is ignored.
- Commit `docs: document ACKit workflow and add repo-health files` pushed to `origin main`; AC-005 evidence recorded after push verification, then task completed/archived in a follow-up docs commit.
- Deferred suggestions (not done this task): panel screenshots/GIF, full Turkish README, Firefox/Tampermonkey smoke matrix, lockfile/integrity pinning for CI test deps.
