---
id: "TASK-0002"
title: "Enable numeric panel settings under native virtualization (v0.8.7)"
status: completed
schemaVersion: 2
dependencies:
  []
createdAt: "2026-12-22"
completedAt: 2026-12-22
---

## Purpose

Users cannot edit the panel's numeric settings (keep recent / reveal step / auto threshold): in ChatGPT native-virtualization mode `updatePanel()` sets the numeric inputs, Automatic, and CV controls `disabled`, so clicks/focus do nothing. Reproduced headlessly: panel opens on hover (tx 260→0) and coordinate-clicking Optimize fires its handler (feedback shows), while `.keep`/`.step`/`.threshold`/`.auto`/`.cv` all report `disabled === true` and focus stays null. Fix so the numbers are editable, and bump to v0.8.7 so installed users receive the fix via `@updateURL`.

## Scope

- `updatePanel()`: stop disabling keep/step/threshold/auto/cv under native virtualization (values persist and apply to legacy DOM; no effect under native virtualization — explained by a new tooltip). DOM-only/Older/Restore button disabled logic unchanged.
- `syncPanelInputs()`: never overwrite the numeric input that currently has focus, so periodic panel updates cannot revert a value mid-typing.
- Tooltip: new `numericLegacyTitle` i18n string (en/tr) on the three numeric inputs.
- Version 0.8.7 in `@version`, `collectDisclosureDiagnostics().version`, `collectStats().version`, README badge, test assertion; CHANGELOG `[0.8.7]` entry.
- Panel regression test: assert numeric inputs enabled in native mode, focus `.keep` opens dock via `:focus-within`, committing a changed value updates `config().keepRecent`.

## Out of scope

- Changing what the legacy settings do in native mode (they remain legacy-only; ChatGPT owns the native virtualized window).
- Re-enabling DOM-only/Older/Restore actions under native virtualization.

## Affected files

- `chatgpt-long-conversation-dom-optimizer.user.js`
- `tests/optimizer.test.cjs`
- `CHANGELOG.md`, `README.md`
- `docs/tasks/active/TASK-0002-*.md` (this task)

## Required tests

- `node --check chatgpt-long-conversation-dom-optimizer.user.js`
- `node --test tests/optimizer.test.cjs` (14 tests)
- `ackit doctor`, `ackit task doctor`, `ackit scan --ci`, `git diff --check`

## Acceptance criteria

- [x] AC-001 Numeric inputs are enabled and focusable in native mode; focusing one opens the dock via `:focus-within` and a committed edit updates the stored config.
- [x] AC-002 Typing in a focused numeric input is not reverted by `syncPanelInputs()` during periodic `updatePanel()` calls.
- [x] AC-003 Numeric inputs carry a tooltip explaining they only affect legacy conversations.
- [x] AC-004 Version is 0.8.7 everywhere (3 userscript locations, README badge, test assertion) with a CHANGELOG `[0.8.7]` entry.
- [x] AC-005 Full test suite and ACKit gates pass.
- [x] AC-006 Committed and pushed to `main`.

## Test steps

1. `node --check chatgpt-long-conversation-dom-optimizer.user.js` — expect exit 0.
2. `node --test tests/optimizer.test.cjs` — expect 14 pass / 0 fail.
3. `ackit doctor && ackit task doctor && ackit scan --ci && git diff --check` — expect exit 0.
4. Commit `fix(ui): allow editing legacy numeric settings under native virtualization and bump to v0.8.7`, push `origin main`, verify remote HEAD.

## Risks

- Users may edit legacy-only numbers expecting a native-mode effect; mitigated by tooltip and CHANGELOG/README wording.
- Focused-input guard in `syncPanelInputs()` reads `shadowRoot.activeElement`; guarded optional chaining keeps it fail-safe.

## Rollback plan

Focused commit revert.

## Completion notes

Root cause (headless repro before fix): panel hover-open and Optimize coordinate-click already worked; the numeric inputs were `disabled` in native mode, so clicks/focus did nothing. After fix the same repro shows all numeric controls enabled and a coordinate click focuses `.keep`.

Evidence recorded via `ackit evidence verify` (AC-001..AC-005 verified; AC-006 after push):

- `node --check chatgpt-long-conversation-dom-optimizer.user.js` — exit 0.
- `node --test tests/optimizer.test.cjs` — 14 pass / 0 fail; panel test now asserts numeric inputs enabled + tooltip in native mode, focuses `.keep` (dock opens via `:focus-within`), and commits value 55 into `config().keepRecent`.
- `ackit doctor` / `ackit task doctor` / `ackit scan --ci` / `git diff --check` — all exit 0, 0 findings.
- Commit `fix(ui): allow editing legacy numeric settings under native virtualization and bump to v0.8.7` pushed to `origin main`; AC-006 evidence recorded after push verification, then task completed/archived in a follow-up docs commit.
