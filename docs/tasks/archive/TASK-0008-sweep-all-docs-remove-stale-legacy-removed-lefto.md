---
id: "TASK-0008"
title: "Sweep all docs: remove stale legacy/removed leftovers and sync with v0.8.7 source"
status: completed
schemaVersion: 2
dependencies:
  []
createdAt: "2026-12-22"
completedAt: 2026-12-22
---

## Purpose

Owner request: update every document; remove old/unnecessary writing, including "legacy X" / "X was removed" leftovers; the agent decides what is deleted where (sub-agents and Context7 MCP allowed when needed). Verified against the v0.8.7 source first: the legacy conversation layout is still implemented (`DOM_MODE.legacy`, legacy selectors, turn hiding, CV) — so factual legacy-mode descriptions stay, reworded to present tense without "still/remains/previously/again" migration framing; pure removal/migration prose is deleted. Context7 (`/microsoft/playwright`) confirmed the docs' Playwright install syntax (`npm install playwright`, `npx playwright install chromium`) is current. Owner follow-ups during the sweep: ACKit stays (badges/workflow kept); Playwright must not be installed or used locally — recorded as a hard constraint in AGENTS.md, with README/CONTRIBUTING/PR-template validation lists aligned (browser tests run in CI only, `validate.yml` keeps its `playwright@1.56.1` pin). Archived task records and ACKit-managed `.agents/skills/` assets stay byte-untouched as historical evidence / managed assets (same decision as TASK-0007); CHANGELOG version sections stay as the release record per AGENTS.md policy, minus pure removed/migration trivia.

Sweep findings (source-verified):

- README.md: the "older manual copy with a different `@namespace`" paragraph (line 43) is migration prose for pre-repository installs; lines 9/16/26/53/67/69 frame live legacy-layout behaviour as leftover ("still", "remains", "previously saved"); line 23 omits the compact-block counts the panel shows (`reasoningStats` line appends `compactStats`).
- CHANGELOG.md: `[0.8.5]` heading has no date (git `31eb9a3`, 2026-12-12); `[0.8.6]` "Removed the fixed panel header text" and `[0.8.7]` "editable again … instead of being disabled" / "no longer overwrite" are removed-behaviour prose whose current-state meaning can be said directly; `[0.6.0]` v0.4.x storage-cleanup + namespace-docs lines and the `[0.5.0]` `### Removed` subsection (v0.4.x system already superseded by the v0.8.0 desired-state model) are pure historical trivia.
- CONTRIBUTING.md: line 25 duplicates the README ACKit paragraph; the Versioning paragraph duplicates AGENTS.md release policy at length.
- `.github/ISSUE_TEMPLATE/bug_report.yml`: version placeholder `0.7.0` is two releases stale (current `0.8.7`).
- Scanned, no change needed: AGENTS.md, SECURITY.md (`@grant none` verified), CLAUDE.md/GEMINI.md/copilot delegates (ACKit-managed), PR template, CODEOWNERS, feature-request template, `validate.yml` (SHA-pinned, matches docs), `.gitignore`, LICENSE.

## Scope

- README.md: ACKit badges and workflow text stay; delete the different-`@namespace` manual-copy paragraph; present-tense legacy-layout wording (intro, feature bullets, CV row, reasoning section); panel counts sentence gains compact counts; drop "previously saved CV preferences are retained" framing; local-validation block drops the Playwright install/test commands (CI-only browser tests).
- AGENTS.md: hard constraint — Playwright must not be installed or used locally (no `npm install playwright`, no `npx playwright install`, no local browser-test runs; CI only); Validation block drops the local Playwright/test commands; CI sentence updated.
- CHANGELOG.md: add the missing `[0.8.5] - 2026-12-12` date; reword `[0.8.7]`/`[0.8.6]` removal-framed lines to current-state statements; delete `[0.6.0]` v0.4.x/namespace trivia lines and the `[0.5.0]` `### Removed` subsection. All other version sections preserved as release history.
- CONTRIBUTING.md: shorten the ACKit line to point at AGENTS.md; trim the Versioning paragraph to the bump locations + CHANGELOG-only rule + AGENTS.md pointer; validation block drops local Playwright commands and the ACKit line notes browser tests are CI-only.
- `.github/ISSUE_TEMPLATE/bug_report.yml`: version placeholder `0.7.0` → `0.8.7`.
- `.github/pull_request_template.md`: `node --test` checklist item replaced with the no-local-Playwright item; `.gitignore` comment no longer describes a local Playwright setup.

## Out of scope

- Editing archived task records under `docs/tasks/archive/` (historical evidence) or ACKit-managed `.agents/skills/` files.
- Any userscript, test, workflow, or config changes — docs-only sweep; legacy mode remains implemented and documented.
- Deleting CHANGELOG version sections (release record per AGENTS.md) beyond the trivia lines above.

## Affected files

- `README.md`
- `CHANGELOG.md`
- `CONTRIBUTING.md`
- `AGENTS.md`
- `.github/ISSUE_TEMPLATE/bug_report.yml`
- `.github/pull_request_template.md`
- `.gitignore`
- `docs/tasks/active/TASK-0008-*.md` (this task)

## Required tests

- `node --check chatgpt-long-conversation-dom-optimizer.user.js` (source untouched; confirms no accidental source edit). Playwright: not installed or used locally (owner policy, recorded in AGENTS.md); browser tests run in CI only.
- `ackit doctor`, `ackit task doctor`, `ackit scan --ci`, `git diff --check` — exit 0.
- Grep active docs for removal/migration framing (`Removed`, `no longer`, `again`, `previously`, `still`, `remains`, `older manual`, `v0.4.x`) — no matches outside CHANGELOG historical version notes that remain by design and archived tasks.

## Acceptance criteria

- [x] AC-001 README.md describes only current v0.8.7 behaviour: ACKit badges/workflow kept, no different-`@namespace` migration paragraph, no still/remains/previously framing of live legacy-layout behaviour; panel-count sentence matches the panel (hidden turns, reasoning handled/open, compact counts).
- [x] AC-002 CHANGELOG.md: `[0.8.5]` dated 2026-12-12; `[0.8.7]`/`[0.8.6]` lines state current behaviour without removed/again/no-longer framing; `[0.6.0]` trivia lines and `[0.5.0]` `### Removed` subsection deleted; all other version sections intact.
- [x] AC-003 CONTRIBUTING.md ACKit/Versioning text trimmed without losing the bump-location list; bug-report version placeholder is `0.8.7`; AGENTS.md carries the no-local-Playwright hard constraint and README/CONTRIBUTING/PR-template/`.gitignore` validation text is aligned (browser tests CI-only).
- [x] AC-004 ACKit gates and grep checks pass; committed/pushed to `main` (owner-authorized); task completed/archived with evidence.

## Test steps

1. Grep active docs for removal/migration framing — expect no hits in README/CONTRIBUTING/AGENTS/SECURITY/templates; CHANGELOG hits only in preserved historical entries.
2. `node --check` — expect pass (source untouched). Playwright tests skipped per owner instruction.
3. `ackit doctor && ackit task doctor && ackit scan --ci && git diff --check` — expect exit 0.
4. Commit `docs: sweep all docs — drop legacy/removed leftovers, sync with v0.8.7`, push `origin main`, verify remote HEAD; complete/archive in follow-up docs commit.

## Risks

- Over-deletion: removing the namespace paragraph drops the "keep one enabled copy" hint for pre-repository installs; accepted per owner directive (repository installs have used the current `@namespace`).
- CHANGELOG trivia deletion slightly thins the release record; version sections and their substantive entries remain.

## Rollback plan

Focused commit revert.

## Completion notes

Evidence recorded via `ackit evidence verify` (AC-001–AC-004 verified with test-type command/grep evidence; `ackit evidence validate` passes):

- Full sweep: README (namespace migration paragraph deleted; legacy-layout behaviour in present tense; panel counts gained compact counts; local Playwright commands removed, CI-only note added; ACKit badges/workflow kept per owner instruction), CHANGELOG (`[0.8.5] - 2026-12-12` date restored from git `31eb9a3`; `[0.8.7]`/`[0.8.6]` lines reworded to current-state statements; `[0.6.0]` v0.4.x/namespace trivia lines and `[0.5.0]` `### Removed` subsection deleted; all other version sections intact as release record), CONTRIBUTING (ACKit/Versioning trimmed to AGENTS.md pointers; Playwright commands removed), AGENTS.md (no-local-Playwright hard constraint added; Validation block without Playwright commands; CI sentence updated), PR template and `.gitignore` aligned, bug-report version placeholder `0.7.0` → `0.8.7`. Scanned without change: SECURITY.md, CLAUDE/GEMINI/Copilot delegates (ACKit-managed), CODEOWNERS, feature-request template, `validate.yml`, LICENSE. Archived tasks and `.agents/skills/` managed assets untouched by design.
- Greps: README/CONTRIBUTING have no removed/no-longer/previously/older-manual/`v0.4.x`/new-installations hits; CHANGELOG's only remaining "removed" is the conditional stylesheet-restore behaviour in the preserved `[0.7.1]` entry; `playwright` appears in active docs only as CI-only/no-local-install notes (plus the untouched CI workflow and test file).
- Gates: `node --check`, `ackit doctor`, `ackit task doctor`, `ackit scan --ci` (34 files, readiness 97/100, 0 active findings), `git diff --check` all exit 0. Playwright not installed or run locally per owner policy.
- Commit `97f167d` pushed to `origin main` (remote HEAD verified via `ls-remote`); AC-004 evidence recorded after push verification, then task completed/archived in a follow-up docs commit.
