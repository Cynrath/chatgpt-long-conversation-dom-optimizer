---
id: "TASK-0006"
title: "Remove outdated historical sections from README"
status: completed
schemaVersion: 2
dependencies:
  []
createdAt: "2026-12-22"
completedAt: 2026-12-22
---

## Purpose

Owner request: remove old and unnecessary writing from the docs. README still carries four version-dated historical compatibility sections (v0.8.5 active analysis, v0.8.4 scroll stability, v0.8.2 activity header, v0.8.1 native compact blocks) whose release-note content already lives in CHANGELOG.md, plus a dated v0.8-migration sentence inside "How reasoning collapse works". README should describe current behaviour only (per AGENTS.md versioning policy).

## Scope

- Delete the four version-dated historical sections from README.md (from `## Active analysis compatibility (v0.8.5)` through the end of `## Native compact blocks (v0.8.1)`, immediately before `## Console API`).
- Trim the dated migration sentences in the "How reasoning collapse works" paragraph (v0.8 fresh-history wording), keeping the current storage/reset/opt-in behaviour.
- Verify no other README section references the removed headings.

## Out of scope

- CHANGELOG.md history (kept intact — it is the release record).
- `docs/tasks/archive/` task records (kept — ACKit evidence/history, not prose clutter).
- ACKit-managed skill files under `.agents/skills/` and the AGENTS/CLAUDE/GEMINI/Copilot shims (managed assets; doctor would flag drift).
- Any userscript or behaviour change; no version bump (docs-only, unreleased cleanup).

## Affected files

- `README.md`
- `docs/tasks/active/TASK-0006-*.md` (this task)

## Required tests

- `ackit doctor`, `ackit task doctor`, `ackit scan --ci`, `git diff --check` — exit 0.
- Grep README for removed headings/versioned section titles — no matches.

## Acceptance criteria

- [x] AC-001 The four dated historical sections are gone from README; Console API section follows "How reasoning collapse works" directly.
- [x] AC-002 No dated v0.8-migration wording remains in the reasoning-collapse paragraph; current behaviour sentences preserved.
- [x] AC-003 CHANGELOG, task archive, and managed skill files untouched; ACKit gates pass.
- [x] AC-004 Committed and pushed to `main`; task completed/archived with evidence.

## Test steps

1. `grep` README for `v0.8.5|v0.8.4|v0.8.2|v0.8.1|November 27` — expect no section headings/dated paragraphs (version badge/history elsewhere unaffected).
2. `ackit doctor && ackit task doctor && ackit scan --ci && git diff --check` — expect exit 0.
3. Commit `docs: remove outdated historical sections from README`, push, verify remote HEAD; complete/archive task in follow-up docs commit.

## Risks

- Detail loss: some current-behaviour nuance lived only in those sections (e.g. CSS guard mechanics). Mitigated by Features + "How reasoning collapse works" coverage; full history remains in CHANGELOG.md.

## Rollback plan

Focused commit revert.

## Completion notes

Evidence recorded via `ackit evidence verify` (AC-001..AC-003 verified; AC-004 after push):

- Removed the four version-dated README sections (Active analysis v0.8.5, Scroll stability v0.8.4, Current activity header v0.8.2, Native compact blocks v0.8.1 incl. the dated November 27 snapshot paragraphs); their release-note content remains in CHANGELOG.md. Console API now follows "How reasoning collapse works" directly.
- Trimmed the dated v0.8 fresh-history sentences from the reasoning-collapse paragraph; current storage/reset/CV-retention behaviour preserved.
- Verification: README grep for `v0.8.5|v0.8.4|v0.8.2|v0.8.1|November 27|fresh reasoning history` = no matches; `git diff --stat` = README.md only (25 deletions, 1 insertion) plus this task's docs; CHANGELOG.md, `docs/tasks/archive/`, and ACKit-managed `.agents/skills/` untouched by design (release record / evidence archive / managed assets).
- Gates: `ackit doctor`, `ackit task doctor`, `ackit scan --ci` (32 files, 0 findings), `git diff --check` all exit 0.
- Commit `docs: remove outdated historical sections from README` pushed to `origin main`; AC-004 evidence recorded after push verification, then task completed/archived in a follow-up docs commit.
