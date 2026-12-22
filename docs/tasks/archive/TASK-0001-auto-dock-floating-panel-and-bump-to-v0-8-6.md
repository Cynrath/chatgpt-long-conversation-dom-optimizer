---
id: "TASK-0001"
title: "Auto-dock floating panel and bump to v0.8.6"
status: completed
schemaVersion: 2
dependencies:
  []
createdAt: "2026-12-22"
completedAt: 2026-12-22
---

## Purpose

Auto-dock the floating panel at the right edge with a hover/focus handle, follow ChatGPT's light/dark theme, simplify the panel header to a hidden-turns badge, and bump the release to v0.8.6. Includes ACKit adoption (`ackit init`, agent instructions, `.gitignore`) and passing ACKit quality gates.

Verified current state: panel was fixed at `right:12px; bottom:92px` (overlapping the composer), used system `Canvas`/`CanvasText` colours that glow white in ChatGPT dark mode, and showed a fixed "ChatGPT DOM" header. Version was 0.8.5 in the userscript meta, `collectStats()`, and `collectDisclosureDiagnostics()`. CHANGELOG still had an `[Unreleased]` section whose items were already shipped in 0.8.5 (commit 3c290a0 is an ancestor of the v0.8.5 release commit 31eb9a3).

## Scope

- `createPanel()`/`updatePanel()` rework: host `right: 0`, `bottom: 192px`; sliding `.dock` (`translateX(calc(100% - 26px))` and reduced opacity at rest, fully open on `:hover`/`:focus-within` with transition); handle click runs `runFullOptimize`; `.feedback` stays outside `.dock`; existing `+`/`–` collapse behaviour preserved.
- Theme sync: dark when `<html>` has `dark` class, light when it has `light`, else `prefers-color-scheme: dark`; synced onto host/box/feedback/handle in `updatePanel()` (and on panel re-mount) via `.theme-dark`/`data-theme` with anthracite-glass variables in dark mode.
- Header: fixed title text removed; `.title` shows only `${hiddenWrappers}↓` when > 0, empty (no spacing) at 0.
- Version 0.8.6 in userscript `@version`, `collectStats().version`, `collectDisclosureDiagnostics().version`, README badge, and the test version assertion.
- CHANGELOG: new `[0.8.6]` entry; former `[Unreleased]` bullets merged into `[0.8.5]`. Release notes live in CHANGELOG.md only (no versioned sections added to README).
- ACKit adoption: `ackit init` outputs reviewed and customized (AGENTS.md repo policy), `.gitignore` for local artifacts (`node_modules/`, package files, `.ackit/`, `*.sarif`, `test-results/`).

## Out of scope

- Any optimizer, disclosure-detection, or config-storage logic changes.
- Git tags: this repository uses no version tags (`git tag --list` is empty).
- README historical version sections (left as-is); new release notes go to CHANGELOG.md only.

## Affected files

- `chatgpt-long-conversation-dom-optimizer.user.js`
- `tests/optimizer.test.cjs` (version assertion + new floating-panel regression test)
- `CHANGELOG.md`, `README.md` (badge + panel feature bullet)
- `.gitignore`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `.agents/skills/**` (ACKit adoption)
- `docs/tasks/active/TASK-0001-*.md` (this task)

## Required tests

- `node --check chatgpt-long-conversation-dom-optimizer.user.js`
- `node --test tests/optimizer.test.cjs` (Playwright/Chromium fixtures)
- `ackit doctor`, `ackit task doctor`, `ackit scan --ci`, `git diff --check`

## Acceptance criteria

- [x] AC-001 Panel docks at `right: 0`/`bottom: 192px`, slides in on hover/focus-within, handle click optimizes, feedback stays on-screen outside the dock, and collapse/expand still works.
- [x] AC-002 Header shows no fixed title; only the `N↓` badge when hidden wrappers exist, nothing at zero.
- [x] AC-003 Panel theme follows ChatGPT dark/light without reload (synced in `updatePanel()`), no `Canvas`/`CanvasText` colours remain in panel CSS.
- [x] AC-004 Version is 0.8.6 in all three userscript locations, README badge, and test assertion; CHANGELOG has a 0.8.6 entry and no `[Unreleased]` section.
- [x] AC-005 `node --check` and the full Playwright test suite pass; ACKit gates (`doctor`, `scan --ci`, `task doctor`) pass or findings are triaged with recorded rationale.
- [x] AC-006 Changes committed and pushed to `main` with a focused commit message.

## Test steps

1. `node --check chatgpt-long-conversation-dom-optimizer.user.js` — expect exit 0.
2. `node --test tests/optimizer.test.cjs` — expect all tests pass (13 pre-existing + 1 new panel regression).
3. `ackit doctor && ackit task doctor && ackit scan --ci && git diff --check` — expect exit 0 or triaged findings.
4. `git diff` review confirms only scoped changes; commit and `git push origin main`.

## Risks

- Docked panel covers the conversation's right edge while open; mitigated by the 26px idle handle and slide-away on mouse leave.
- Theme detection depends on ChatGPT's `dark`/`light` class on `<html>`; `prefers-color-scheme` fallback covers its absence.
- Handle click triggers full Optimize by design (documented in README); hover/focus already opens the panel for deliberate use.

## Rollback plan

Focused commit revert.

## Completion notes

Evidence recorded via `ackit evidence verify` (AC-001..AC-005 verified; AC-006 after push):

- `node --check chatgpt-long-conversation-dom-optimizer.user.js` — exit 0.
- `node --test tests/optimizer.test.cjs` — 14 pass / 0 fail (13 pre-existing + new floating-panel regression: docked tx=260 at rest, hover/focus-within tx=0, re-docks on mouse leave, feedback outside dock, title empty at 0 hidden, theme syncs to dark after `<html class=dark>` + `updatePanel()`).
- `ackit doctor` / `ackit task doctor` / `ackit scan --ci` — all exit 0, 0 findings. Initial scan had 2× MEDIUM ACKIT070 (mutable `v4` action refs); fixed properly by pinning `actions/checkout` and `actions/setup-node` to full commit SHAs (`11d5960…`, `49933ea…`, the commits the `v4` tags point to) — no suppressions, baselines, or rule weakening. Remaining readiness advisory (single-file userscript is a large context candidate) is accepted by design.
- `git diff --check` — exit 0. `grep 0.8.6` userscript = 3 matches; `grep Canvas` = none; `grep Unreleased` CHANGELOG = none.
- ACKit adoption: `ackit init` (AGENTS.md customized with repo policy outside the managed block; CLAUDE/GEMINI/Copilot delegate to it), `.gitignore` covers `node_modules/`, `package.json`/`package-lock.json`, `test-results/`, `.ackit/`, `*.sarif`, OS noise. Local test runs used the machine's existing Playwright driver/cache via a temporary shim — nothing was downloaded into the repo and no local artifacts are tracked.
- Commits/push: `feat(ui): auto-dock floating panel on hover and bump to v0.8.6` + `chore: adopt ackit gates, pin CI actions and ignore local artifacts`, pushed to `origin main`; AC-006 evidence recorded after push verification, then this task completed/archived in a follow-up docs commit.
