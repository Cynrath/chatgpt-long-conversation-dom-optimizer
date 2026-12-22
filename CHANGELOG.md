# Changelog

All notable changes to this project are documented here.

## [0.8.7] - 2026-12-22

### Fixed

- Panel numeric settings (keep recent, reveal step, auto threshold) and the Automatic/CV toggles are editable again under ChatGPT native virtualization instead of being disabled; they remain legacy-only in effect, which the numeric fields' tooltips now explain.
- Periodic panel updates no longer overwrite a numeric field while it is being edited.

## [0.8.6] - 2026-12-22

### Changed

- Floating panel auto-docks flush to the right edge above the composer: at rest it slides off-screen leaving only a slim, slightly translucent handle, and glides fully in on hover or while a panel control has focus. Clicking the handle runs full Optimize; the existing collapse/expand behaviour is unchanged.
- Removed the fixed panel header text; the header now shows only a small `N↓` badge while hidden legacy turn wrappers exist, and nothing (no stray spacing) when the count is zero.
- Panel colours now follow ChatGPT's active light/dark theme (dark anthracite glass with backdrop blur in dark mode) instead of system `Canvas`/`CanvasText`, and re-sync on every panel update without a page reload.
- Moved the feedback toast outside the sliding dock container so it remains visible while the panel is docked off-screen.

## [0.8.5]

- Reconcile an earlier nested native activity during an in-progress turn when a later assistant response establishes a completed phase; keep the active phase and unrelated controls untouched.
- Observe assistant-response and response-starting markers, and retain the current mounted manual open across completion.
- Add a synthetic multi-phase browser regression without recording private conversation content.
- Compact verified native analysis bodies during active streaming and after completion.
- Preserve trusted manual opens on mounted controls, including through completion.
- Exclude mixed outer activity/answer containers; avoid native clicks on live activity-only outer rows.
- Clarify why CV is unavailable with native virtualization and extend regression coverage.

## [0.8.4] - 2026-11-27

### Fixed

- Remove invalid nested CSS :has() that caused Chromium to discard both v0.8.3 activity guard selectors.
- Emit separate CSS rules and validate support and CSSOM rule presence before activating the once-per-key lock.
- Report actual computed hidden activity bodies and guard readiness in diagnostics.

### Verification

- Sanitized November 27 DOM snapshot: 17 expanded activity bodies; original selector hid 0, corrected selector hid all 17 in Chromium.
- Retain the previously failing five-remount regression and add browser assertions for CSS rule parsing, user-content exclusion, and fail-closed behavior.

## [0.8.3] - 2026-11-27

### Fixed

- Prevent virtualized activity reopening from causing repetitive collapse clicks and scroll-height oscillation.
- Guard only verified completed native activity bodies before layout, request native closure once per stable key, and leave native scroll/height and React state untouched.
- Never replay manual opening clicks on remount; trusted clicks still reveal a currently locked activity.
- Add diagnostics for visual locks and native-open locked bodies, and regression coverage for repeated remounts and layout stability.

## [0.8.2] - 2026-11-27

### Fixed

- Recognize the actual nested and row-wrapped ChatGPT activity header layout, including open outer thinking headers whose content is not a direct header sibling.
- Reconcile nested disclosures before outer headers can unmount them; observe virtualizer identity and visibility changes and add a three-second recovery scan.
- Full Optimize clears current-conversation remembered manual opens, including unmounted reasoning; Reset schedules a new scan.
- Keep automatic retries bounded per mounted button even if the native component briefly accepts and then reverses a click.

### Added

- Privacy-safe `diagnose()` counters and regression fixtures for real-world activity row structure, nested ordering, visibility transitions, and offscreen manual-open reset.

## [0.8.1] - 2026-11-27

### Added

- Independent Compact (Writing Blocks, enabled by default) and Code (opt-in) settings; use only verified native disclosure controls and never alter user messages.
- Stable message/surface identity for compact preferences, compact diagnostics and regression coverage for reversible controls, missing reverse controls, editable surfaces and unrelated buttons.

### Fixed

- Correct Map key iteration in route-specific statistics (v0.8.0 CI regression).
- Exclude user-message contexts from modern and legacy disclosure detection.
- Keep one-way editor-opening actions from being replayed on virtualization remounts; retain normal native behavior when a reverse control is unavailable.

## [0.8.0] - 2026-11-27

### Fixed

- Preserve open/closed reasoning preferences across native virtualized remounts; track trusted manual interactions and verify native toggles with bounded retries.
- Scope current disclosure detection to completed activity headers; use message-relative structural keys instead of a flat disclosure index or generated React IDs.
- Never move the native conversation scroll position or apply legacy turn hiding/content visibility in native mode.
- Honor pause, streaming and route guards; clear stale marks and timers on DOM changes.
- Start after document load, prevent duplicate instances and exclude iframes.

### Changed

- Replace handled-only session history with desired-state history; retain existing local configuration. Legacy content-visibility defaults off for new installs.
- Use coalesced structural observation and route/streaming transition checks rather than periodic full disclosure scans.
- Add Chromium regression fixtures for remounts, manual preferences, streaming, failed toggles, pause, native scroll and navigation.

## [0.7.1] - 2026-10-10

### Fixed

- Restore the floating panel if ChatGPT removes its DOM host during hydration or navigation, retaining its Shadow DOM and event listeners.
- Mount the panel under `document.body` instead of directly under `html`.
- Keep the userscript stylesheet inside `document.head` and restore it if removed.

## [0.7.0] - 2026-09-24

### Fixed

- Updated conversation discovery for the redesigned ChatGPT DOM using `data-thread-find-target="conversation"` and `data-turn-key`.
- Updated reasoning disclosure detection for the current `button[aria-expanded][aria-labelledby]` structure.
- Updated streaming detection for the current `role="status"[aria-busy="true"]` response marker.
- Prevented the legacy turn-hiding optimizer from interfering with ChatGPT's new native virtualized conversation window.

### Changed

- Added explicit current-UI and legacy DOM modes with fail-closed self-checks.
- Native-virtualized mode now leaves ChatGPT's own turn window intact and keeps the script focused on reasoning cleanup.
- Legacy DOM optimization remains available as a compatibility fallback.
- Panel statistics now report native virtualization when the redesigned interface is detected.

## [0.6.0] - 2026-09-22

### Added

- Added a compact 2.6-second feedback toast for Optimize, DOM-only optimization, reasoning-history reset, and DOM safety events.
- Added a **DOM only** action that optimizes long-conversation DOM without changing reasoning blocks.
- Added handled/open reasoning counters to the floating panel and expanded console statistics.
- Added **Reset reasoning history** for clearing session-scoped handled reasoning keys.
- Added optional **Alt+Shift+O** full-Optimize keyboard shortcut.
- Added a conservative runtime DOM self-check with fail-safe pause behavior.
- Added `optimizeDom()`, `resetReasoning()`, and `selfCheck()` to the console API.

### Changed

- Automatic reasoning cleanup now waits while ChatGPT reports an active streaming state; explicit manual Optimize remains a force action.
- Panel actions were reorganized so full Optimize and DOM-only optimization are both directly accessible.
- Old v0.4.x manual-reasoning session storage is cleaned up automatically.
- Corrected installation documentation for older manually installed copies that used a different userscript namespace.

## [0.5.0] - 2026-09-22

### Changed

- Replaced continuous/manual-click reasoning overrides with a simpler one-shot-per-block model.
- Each reasoning disclosure is marked as handled the first time it is recognized; later manual opens are left alone.
- Closed reasoning blocks are also marked as handled, preventing a later manual open from being immediately auto-collapsed.
- The explicit Optimize action now force-closes all currently open reasoning blocks, regardless of whether they were handled before.

### Added

- Added an always-visible **Optimize** shortcut in the panel header, immediately to the left of the expand/collapse button.

### Removed

- Removed the trusted-click race handling and manual/pending reasoning override system introduced in v0.4.x.

## [0.4.2] - 2026-09-22

### Fixed

- Fixed a race where the periodic auto-collapse check could run immediately after a manual click and close the reasoning block before the manual-open override was recorded.
- User-clicked reasoning blocks are now protected immediately during the ChatGPT disclosure state transition, then promoted to a persistent per-block session override after the DOM settles.

## [0.4.1] - 2026-09-22

### Changed

- Manual reasoning interaction now takes precedence over automatic collapsing.
- Opening a reasoning block manually creates a per-block override keyed by conversation, turn ID, and reasoning position.
- New reasoning blocks in the same or another conversation continue to auto-collapse independently.
- Manually closing an overridden reasoning block removes its override.
- Manual overrides use `sessionStorage`, so they persist while navigating in the same tab without accumulating permanently.

## [0.4.0] - 2026-09-22

### Added

- Language-independent automatic collapse for open reasoning/analysis blocks.
- Reasoning toggle in the floating control panel.
- Turkish panel localization with English fallback.
- Tampermonkey `@updateURL` and `@downloadURL` metadata.
- Public repository metadata, documentation, issue templates, and CI syntax validation.

### Changed

- Cleaned userscript source for public distribution.
- Kept the existing local configuration storage key to preserve prior settings.
- Periodic reasoning checks only scan recent turns after the initial full scan.

## [0.3.0] - 2026-09-22

### Added

- Initial automatic analysis-block collapsing prototype.

## [0.2.0] - 2026-09-22

### Added

- Long-conversation turn hiding/restoration.
- Optional native `content-visibility` optimization.
- Floating controls and persisted settings.
