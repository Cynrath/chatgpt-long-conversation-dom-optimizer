# ChatGPT Long Conversation DOM Optimizer

[![Version](https://img.shields.io/badge/version-0.8.7-blue.svg)](https://github.com/Cynrath/chatgpt-long-conversation-dom-optimizer/blob/main/CHANGELOG.md)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Tampermonkey](https://img.shields.io/badge/userscript-Tampermonkey-black.svg)](https://www.tampermonkey.net/)
[![AgentContextKit](https://img.shields.io/github/stars/cynrath/agent-context-kit?style=social)](https://github.com/Cynrath/agent-context-kit)
[![ACKit npm downloads](https://img.shields.io/npm/dt/%40cynrath%2Fagent-context-kit)](https://www.npmjs.com/package/@cynrath/agent-context-kit)

A lightweight userscript for long ChatGPT conversations. On the current ChatGPT interface it cooperates with ChatGPT's native turn virtualization and focuses on safe reasoning/analysis and native assistant-content compaction; on the legacy interface it can still hide older turn wrappers and use `content-visibility`.

[**Install / Update userscript**](https://raw.githubusercontent.com/Cynrath/chatgpt-long-conversation-dom-optimizer/main/chatgpt-long-conversation-dom-optimizer.user.js)

## Features

- Detects the current ChatGPT native virtualization contract (`data-thread-find-target="conversation"` + `data-turn-key`) and does not fight ChatGPT's own virtualized turn window.
- Keeps legacy turn hiding/restoration and `content-visibility` as a compatibility fallback for the previous conversation DOM.
- Compacts assistant Writing Blocks using their original, structurally validated native disclosure controls; optional code compaction requires a native code-body toggle. Never compacts user messages or regular response prose.
- Remembers the desired open/closed state per reasoning/activity disclosure and keeps active and completed activities compact when ChatGPT remounts a virtualized turn; manual opens apply only to the current mounted control.
- Trusted manual clicks update the preference. Automatic clicks are verified and limited to two attempts per mounted button, so rejected toggles cannot loop.
- The panel header includes an always-visible **Optimize** shortcut. Manual Optimize performs a one-shot force cleanup: it optimizes the DOM and closes supported reasoning blocks and enabled compact blocks, except active editors and unknown controls.
- Shows a compact 2.6-second feedback toast after Optimize, DOM-only optimization, reasoning-history reset, or a DOM safety event.
- Includes a **DOM only** action for optimizing old conversation turns without touching reasoning blocks.
- Shows hidden-turn, handled-reasoning, and currently-open-reasoning counts in the panel.
- Includes a **Reset reasoning history** action for clearing the current tab session's handled keys.
- Supports **Alt+Shift+O** as an optional full-Optimize keyboard shortcut.
- Collapses verified native analysis disclosures during streaming as well as after completion; skips mixed activity/answer containers and leaves legacy streaming protection intact.
- Runs a conservative DOM self-check and pauses destructive automation if the expected conversation-root structure changes.
- Reasoning detection does **not** depend on labels such as `Analiz edildi`, `Reasoned`, or another UI language.
- Uses a filtered, coalesced structural observer and limits streaming changes to recognized live native analysis controls; a lightweight route/streaming poll catches transitions.
- Preserves scroll position when old turns are hidden or restored.
- Includes a small floating control panel that auto-docks to the right edge: at rest it slides mostly off-screen leaving only a slim handle, and it glides fully in on hover or while a panel control has focus. Clicking the handle runs full Optimize. The panel follows ChatGPT's light/dark theme and sits above the composer so it never covers the message input.
- Turkish UI when ChatGPT/browser language is Turkish; English UI otherwise.
- Supports Tampermonkey update checks through `@updateURL` and `@downloadURL`.
- No external requests, analytics, tracking, or additional userscript permissions.

## Installation

1. Install [Tampermonkey](https://www.tampermonkey.net/) or a compatible userscript manager.
2. Open the [userscript installation link](https://raw.githubusercontent.com/Cynrath/chatgpt-long-conversation-dom-optimizer/main/chatgpt-long-conversation-dom-optimizer.user.js).
3. Confirm **Install** in Tampermonkey.
4. Open or refresh `https://chatgpt.com/`.

If you installed an older manual copy that used a different `@namespace`, Tampermonkey may treat it as a separate userscript. After installing the repository version, check Tampermonkey and keep only one enabled copy.

## Default settings

| Setting | Default | Purpose |
| --- | ---: | --- |
| Keep recent turns | `40` | Number of newest turn wrappers kept visible after optimization |
| Reveal step | `20` | Number of older turns restored per click |
| Auto threshold | `80` | Automatic turn optimization starts at this conversation size |
| Automatic | On | Automatically applies long-conversation optimization |
| CV | Off (new installations) | Optional legacy-only `content-visibility`; never applied to native virtualization |
| Reasoning | On | Collapses active and completed native reasoning; never automatically reopens remounted blocks |
| Compact | On | Native Writing Block controls; skip editors and missing reverse controls |
| Code | Off | Optional native code-body collapse only |
| Shortcut | On | Enables `Alt+Shift+O` for full Optimize |

Settings are stored locally in the browser using `localStorage`. Per-reasoning handled keys use `sessionStorage`. Obsolete v0.4.x manual-reasoning session keys are removed automatically.

## How reasoning collapse works

Automatic reasoning cleanup stores the **desired disclosure state**, not just a handled flag. New active and completed native reasoning/activity disclosures default to closed. Trusted manual clicks update that preference; manual opens remain on the mounted control; remounts default to closed, without using generated React label IDs or translated text.

The key combines the conversation path, stable turn/message identity and the disclosure's structural address within that message. The current activity-header contract is restricted to conversation activity stacks and excludes composer, user-message, menu and dialog controls. Structural addresses are stable for the supplied completed-turn layout; a future layout change can require another compatibility update.

A click is checked after the native component updates. Automatic retries are bounded per mounted button. Legacy streaming, pause, route changes and unknown structure prevent automatic clicks. Native live analysis is handled independently of the outer response. Manual Optimize resets the recognized disclosures to closed; the DOM-only action does not explicitly change disclosure preferences. In native mode neither Optimize action jumps to the bottom or hides turns.

Preferences are stored in sessionStorage (up to 4,000 entries). The previous handled-only history cannot identify manual choices, so v0.8 starts a fresh reasoning history; local configuration is retained. The reset action clears the new history. Legacy CV remains available as an opt-in; previously saved CV preferences are retained.

## Active analysis compatibility (v0.8.5)

Verified nested analysis bodies are compacted during `in_progress` as well as `complete`. Trusted manual opens remain open while the same control is mounted, including across streaming and completion; explicit Optimize can reset them. Mixed outer rows containing regular assistant answers are never automatically collapsed or CSS-hidden. An activity-only live outer row can be visually guarded without sending a native close that might affect a later answer. CV remains legacy-only; the panel tooltip explains its disabled state.

## Scroll stability (v0.8.4)

Native virtualization may recreate a previously closed disclosure as open and remeasure its expanded height before a delayed native click closes it. Repeating this on each mount can cause a scroll loop. For the verified active or completed activity stack layout, the optimizer now applies a narrowly scoped pre-layout CSS guard to the native activity body and requests a native close at most once per stable reasoning key during this page lifetime. The original header remains available. If React remounts it as expanded, the body stays visually closed without another automatic click. A trusted click on an already-native-open but visually locked header releases the guard without toggling the native state closed. The native aria-expanded value remains owned by ChatGPT; diagnostics distinguish visual lock from native expansion.

Manual opening is scoped to the currently mounted control. No automatic opening click is replayed on scroll or remount. Only the verified nested animation body and row-sibling activity stack are CSS guarded; normal messages, users, editors and unknown bodies are not hidden. Pause, safety failure, disabling Reasoning, route changes and destroy release the guard. No scrollTop writes, virtualizer height overrides, React internals or attribute spoofing are used in native mode. CSS support for :has is required for the pre-layout guard. v0.8.4 fixes the invalid nested :has() selector that caused Chromium to discard the entire v0.8.3 guard rule. Independent valid selectors are checked using CSS.supports and CSSOM before the guard is activated. Diagnostics report activityGuardStylesReady and activityGuardActive.

## Current activity header compatibility (v0.8.2)

The top-level thinking header may be wrapped in a separate row, with its activity stack in the row's next sibling. An open disclosure no longer needs a direct body sibling under the header. The optimizer recognizes structurally verified native activity headers, including nested analysis headers, without matching translated text. It processes nested controls before outer headers and uses a low-frequency reconciliation fallback for virtualizer reuse and missed visibility transitions.

Full Optimize clears remembered manual-open reasoning preferences for the current conversation, including offscreen turns; ordinary automatic cleanup still respects trusted manual opens. `resetReasoning()` also schedules a fresh reconciliation. `diagnose()` reports recognized, open, manually held open, hidden, pending, and retry-exhausted reasoning counts without returning conversation text or IDs.

## Native compact blocks (v0.8.1)

Compact uses the application's own button clicks and reads `aria-expanded`; it never sets this attribute directly, changes editor contents or adds CSS truncation. Writing Block controls must be inside a marked assistant Writing Block surface and reference its own preview by `aria-controls`. Code is opt-in and requires a control in the native code controls that references the actual code body. No translated labels or generated IDs are used as durable identities.

The November 27 interface snapshot contains already-collapsed Writing Blocks with Show more buttons, an expanded editable Writing Block with no reverse button, and code with copy controls only. The latter two are deliberately left alone: a missing native collapse action is not simulated, and an editable block is never automatically closed. A manually opened compact block is never automatically reopened after a remount. This prevents a one-way Show more action from opening an editor or stealing focus while scrolling. Reasoning preferences continue to use the existing history.

The Compact and Code switches are independent. Full Optimize respects these switches, while `collapseAnalyses()` still affects only reasoning. Compact stats report recognized native controls, not all writing/code blocks. Reset disclosure history clears both categories. Streaming, pause, active editor/selection, user content, foreign controls and unknown structures are excluded.

## Console API

The script exposes a small API for debugging and manual control:

```js
ChatGPTDOMOptimizer.stats();
ChatGPTDOMOptimizer.diagnose(); // reason for remaining open native activity blocks
ChatGPTDOMOptimizer.optimize(); // force DOM optimization + close supported reasoning and enabled compact blocks
ChatGPTDOMOptimizer.optimizeDom(); // DOM only; leave disclosure preferences unchanged
ChatGPTDOMOptimizer.resetReasoning();
ChatGPTDOMOptimizer.selfCheck();
ChatGPTDOMOptimizer.revealOlder();
ChatGPTDOMOptimizer.collapseAnalyses();
ChatGPTDOMOptimizer.restore();
ChatGPTDOMOptimizer.pause();
ChatGPTDOMOptimizer.resume();
ChatGPTDOMOptimizer.config();
ChatGPTDOMOptimizer.destroy();
```

## Automatic updates

The userscript points Tampermonkey to the raw file in this repository:

```text
https://raw.githubusercontent.com/Cynrath/chatgpt-long-conversation-dom-optimizer/main/chatgpt-long-conversation-dom-optimizer.user.js
```

Each published update must increment the userscript `@version` value. Tampermonkey can then detect the newer version according to the user's update settings.

## Supported sites

- `https://chatgpt.com/*`
- `https://chat.openai.com/*`

## Compatibility

ChatGPT is a frequently changing web application. This userscript deliberately relies on a small set of DOM attributes and structural checks instead of generated/hash class names where practical, but future ChatGPT UI changes can still require selector updates.

The runtime self-check verifies either the current native-virtualized conversation contract or the legacy conversation root before destructive operations. In native mode, legacy DOM hiding controls are disabled because ChatGPT already manages rendered turns. After repeated structural mismatches, the optimizer enters a runtime safety pause instead of continuing to click or alter DOM elements.

If something stops working, open a [bug report](https://github.com/Cynrath/chatgpt-long-conversation-dom-optimizer/issues/new/choose) and include the browser, userscript-manager version, script version, and the affected ChatGPT UI behavior.

## Development

GitHub Actions runs syntax, metadata and Chromium fixture regression checks. For local validation (Node.js 22+):

```bash
node --check chatgpt-long-conversation-dom-optimizer.user.js
npm install --no-save --no-package-lock playwright@1.56.1
npx playwright install chromium
node --test tests/optimizer.test.cjs
```

This repository follows the [ACKit](https://github.com/Cynrath/agent-context-kit) docs-first, task-first workflow: substantial work is tracked in a task under `docs/tasks/` with evidence-linked acceptance criteria (`ackit task`, `ackit evidence`), and the standing quality gates are:

```bash
ackit doctor
ackit task doctor
ackit scan --ci
git diff --check
```

Agent/contributor policy lives in [AGENTS.md](AGENTS.md) (`CLAUDE.md`, `GEMINI.md`, and `.github/copilot-instructions.md` delegate to it). Local ACKit state (`.ackit/`) and validation artifacts (`node_modules/`, package files) are git-ignored and never committed.

See [CONTRIBUTING.md](CONTRIBUTING.md) before submitting changes.

## License

MIT © 2026 [Cynrath](https://github.com/Cynrath)
