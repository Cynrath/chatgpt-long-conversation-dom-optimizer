# Contributing

Contributions are welcome, especially fixes for ChatGPT DOM changes and browser compatibility issues.

## Before opening a pull request

1. Keep the userscript dependency-free.
2. Avoid generated/hash class names when a stable attribute or structural check is available.
3. Do not make reasoning detection depend on translated UI text.
4. Do not add tracking, analytics, external telemetry, or unnecessary userscript permissions.
5. Preserve existing user settings when changing configuration storage.
6. Run:

```bash
node --check chatgpt-long-conversation-dom-optimizer.user.js
ackit doctor
ackit task doctor
ackit scan --ci
git diff --check
```

This repository follows the ACKit docs-first, task-first workflow; the gates above are standing requirements. Playwright browser tests run in CI only and must not be installed or used locally. See [AGENTS.md](AGENTS.md) for the full policy.

## Versioning

While the version is `0.x`, minor bumps carry features and patch bumps carry fixes. A version bump updates every location together — userscript `@version`, the `version` fields in `collectDisclosureDiagnostics()` and `collectStats()`, the README badge, and any test asserting `stats.version` — and adds release notes to [CHANGELOG.md](CHANGELOG.md) only. See [AGENTS.md](AGENTS.md) for the full release policy; this repository uses no git tags.

## Bug reports

Include:

- Browser and version
- Tampermonkey/userscript-manager version
- Userscript version
- ChatGPT interface language
- Reproduction steps
- Relevant DOM snippet when the issue is selector-related

Do not include private conversation content unless it is necessary and has been redacted.
