# Contributing

Contributions are welcome, especially fixes for ChatGPT DOM changes and browser compatibility issues.

## Before opening a pull request

1. Keep the userscript dependency-free.
2. Avoid generated/hash class names when a stable attribute or structural check is available.
3. Do not make reasoning detection depend on translated UI text.
4. Do not add tracking, analytics, external telemetry, or unnecessary userscript permissions.
5. Preserve existing user settings when changing configuration storage.
6. Increment `@version` only for a release-ready change.
7. Run:

```bash
node --check chatgpt-long-conversation-dom-optimizer.user.js
npm install --no-save --no-package-lock playwright@1.56.1
npx playwright install chromium
node --test tests/optimizer.test.cjs
ackit doctor
ackit task doctor
ackit scan --ci
git diff --check
```

This repository follows the [ACKit](https://github.com/Cynrath/agent-context-kit) docs-first, task-first workflow: substantial work is tracked in a task under `docs/tasks/` with evidence-linked acceptance criteria (`ackit task`, `ackit evidence`), and the ACKit gates above are standing requirements. See [AGENTS.md](AGENTS.md) for the full agent/contributor policy.

## Versioning

While the version is `0.x`, minor bumps carry features and patch bumps carry fixes. A version bump updates every location together — userscript `@version`, the `version` fields in `collectDisclosureDiagnostics()` and `collectStats()`, the README badge, and any test asserting `stats.version` — and adds release notes to [CHANGELOG.md](CHANGELOG.md) only (do not add versioned release sections to the README, and do not leave an `[Unreleased]` section behind after a release). This repository uses no git tags.

## Bug reports

Include:

- Browser and version
- Tampermonkey/userscript-manager version
- Userscript version
- ChatGPT interface language
- Reproduction steps
- Relevant DOM snippet when the issue is selector-related

Do not include private conversation content unless it is necessary and has been redacted.
