<!-- ackit:managed:start (codex) -->
# ACKit canonical workflow

- Docs-first, task-first: keep one active task under docs/tasks/ with a single `[~]` checklist item.
- Complete tasks only with recorded evidence; then continue with the next dependency-ready task.
- Prefer ACKit MCP for project queries. Use the repository-built CLI for operations the active profile does not expose.
- Run `ackit doctor` and `ackit scan --ci` as standing quality gates.
- Offline-first: never send repository content to external services.
<!-- ackit:managed:end (codex) -->

# Repository policy — ChatGPT Long Conversation DOM Optimizer

Single-file userscript project. The product is `chatgpt-long-conversation-dom-optimizer.user.js` (no build step, no `package.json` by design, dependency-free). `CLAUDE.md`, `GEMINI.md`, and `.github/copilot-instructions.md` delegate to this file; keep this as the one authoritative agent policy and do not duplicate volatile state (task/test/release status) here — that belongs in `docs/tasks/` and `CHANGELOG.md`.

## Hard constraints

- Keep the userscript dependency-free; no new runtime dependencies, external requests, analytics, or extra `@grant` permissions.
- Playwright must not be installed or used locally: no `npm install playwright`, no `npx playwright install`, and no local browser-test runs. The Playwright browser regression tests run in CI only (`.github/workflows/validate.yml`).
- Reasoning/disclosure detection must never depend on translated UI text or generated/hash class names; prefer stable structural checks (see `CONTRIBUTING.md`).
- Preserve the existing config storage keys and session-storage migration behaviour when changing settings.
- `node_modules/`, `package.json`/`package-lock.json`, and `.ackit/` are local-only artifacts (see `.gitignore`); never commit them.

## Validation (run before committing)

```bash
node --check chatgpt-long-conversation-dom-optimizer.user.js
ackit doctor
ackit task doctor
ackit scan --ci
git diff --check
```

CI (`.github/workflows/validate.yml`) runs the syntax/metadata checks and the Playwright browser regression tests on pushes and pull requests to `main`. GitHub Actions must stay pinned to full commit SHAs (ACKIT070).

## Versioning and releases

- A release bumps the version in all of: userscript `@version`, `collectStats().version`, `collectDisclosureDiagnostics().version`, the README version badge, and any test asserting `stats.version`.
- Release notes belong in `CHANGELOG.md` only. Do not add versioned release sections to `README.md`; describe current behaviour there instead. Keep `CHANGELOG.md` release-accurate: no leftover `[Unreleased]` section after a release — fold shipped items into their version entry.
- This repository uses no git tags; do not create release tags unless that policy changes.

## Git

- Work on `main`; commit and push only when the active task authorizes it, then continue with the next dependency-ready ACKit task.
- Keep GitHub Actions pinned to full commit SHAs (with `# vX` comments). Ownership is declared in `.github/CODEOWNERS`; enforcement lives in GitHub branch protection settings.
