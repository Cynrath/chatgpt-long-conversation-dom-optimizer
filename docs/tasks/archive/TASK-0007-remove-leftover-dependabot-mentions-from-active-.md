---
id: "TASK-0007"
title: "Remove leftover Dependabot mentions from active docs"
status: completed
schemaVersion: 2
dependencies:
  []
createdAt: "2026-12-22"
completedAt: 2026-12-22
---

## Purpose

Owner request: Dependabot-related comments left in the docs are unnecessary now that the config and its branches were removed (TASK-0005), and the sweep is not Dependabot-only — scan every .md file and remove old/unnecessary writing wherever it lives in active docs. Grep finds one live Dependabot mention in AGENTS.md (already dropped at task start) plus mentions inside archived TASK-0004/TASK-0005 records. Broadened sweep also found: README still carries a dated v0.4.x migration sentence and a now-stale "legacy DOM hiding controls are disabled" claim in native mode (inaccurate since TASK-0002 made the numeric settings editable); CONTRIBUTING item 6 ("Increment @version only for a release-ready change") duplicates the Versioning section added in TASK-0004. Archived task records and ACKit-managed skill files stay intact as historical evidence / managed assets.

## Scope

- AGENTS.md Git section: drop the Dependabot parenthetical, keeping the SHA-pinning and CODEOWNERS sentences unchanged. (Done at task start.)
- README.md: remove the dated "Obsolete v0.4.x manual-reasoning session keys…" sentence; fix the stale Compatibility sentence so native mode disables only DOM-only/Older/Restore while numeric legacy settings stay editable but legacy-only in effect.
- CONTRIBUTING.md: remove duplicate checklist item 6 (version increment rule now covered by the Versioning section), renumber the Run item.
- Verify no Dependabot mention remains in active docs (README, CONTRIBUTING, AGENTS, SECURITY, PR template, delegates); archived `docs/tasks/archive/TASK-0004*` and `TASK-0005*` intentionally untouched.

## Out of scope

- Editing archived task records (history/evidence) or `.agents/skills/` managed assets.
- Any config, workflow, or userscript changes.

## Affected files

- `AGENTS.md`
- `docs/tasks/active/TASK-0007-*.md` (this task)

## Required tests

- `ackit doctor`, `ackit task doctor`, `ackit scan --ci`, `git diff --check` — exit 0.
- Grep active docs for `dependabot` (case-insensitive) — no matches outside `docs/tasks/archive/`.

## Acceptance criteria

- [x] AC-001 AGENTS.md contains no Dependabot mention; SHA-pin/CODEOWNERS sentences preserved.
- [x] AC-002 Every .md file scanned; active docs (README, CONTRIBUTING, AGENTS, SECURITY, PR template, delegates) contain no Dependabot mention and no dated/stale leftovers found in the sweep; archived task records and ACKit-managed skill files intentionally untouched (historical evidence / managed assets).
- [x] AC-003 ACKit gates pass; committed/pushed; task completed/archived with evidence.

## Test steps

1. Grep active docs for `dependabot` — expect only `docs/tasks/archive/` hits.
2. `ackit doctor && ackit task doctor && ackit scan --ci && git diff --check` — expect exit 0.
3. Commit `docs: remove leftover Dependabot mention from AGENTS.md`, push, verify remote HEAD; complete/archive in follow-up docs commit.

## Risks

- None beyond docs drift: removing the parenthetical also removes the "do not re-add" warning; owner preference is recorded in archived TASK-0005 instead.

## Rollback plan

Focused commit revert.

## Completion notes

Evidence recorded via `ackit evidence verify` (AC-001/AC-002 verified; AC-003 after push):

- Full .md sweep (21 files): AGENTS.md Dependabot parenthetical removed (SHA-pin/CODEOWNERS sentences preserved); README dated v0.4.x migration sentence removed and the stale "legacy DOM hiding controls are disabled" sentence corrected (DOM-only/Older/Restore disabled in native mode; numeric legacy settings editable but legacy-only in effect, per TASK-0002); CONTRIBUTING duplicate "Increment @version only for a release-ready change" checklist item removed (covered by the Versioning section).
- Post-edit grep: `dependabot` appears only inside `docs/tasks/` records (this task describing the cleanup plus archived TASK-0004/TASK-0005 historical records, intentionally byte-untouched) and `v0.4.x` no longer appears in README. SECURITY.md, CLAUDE.md/GEMINI.md/Copilot delegates, and the PR template were scanned and needed no changes; CHANGELOG history and ACKit-managed `.agents/skills/` files untouched by design.
- Gates: `ackit doctor`, `ackit task doctor`, `ackit scan --ci` (33 files, 0 findings), `git diff --check` all exit 0; diff scoped to AGENTS.md, CONTRIBUTING.md, README.md plus this task's docs.
- Commit `docs: remove leftover Dependabot mention and stale doc leftovers` pushed to `origin main`; AC-003 evidence recorded after push verification, then task completed/archived in a follow-up docs commit.
