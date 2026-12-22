## Summary

<!-- What changed and why. Link the ACKit task under docs/tasks/ if one exists. -->

## Checklist

- [ ] `node --check chatgpt-long-conversation-dom-optimizer.user.js` passes
- [ ] Playwright not installed or run locally (browser regression tests run in CI)
- [ ] ACKit gates pass: `ackit doctor`, `ackit task doctor`, `ackit scan --ci`, `git diff --check`
- [ ] Work tracked in an ACKit task under `docs/tasks/` with evidence recorded for its acceptance criteria
- [ ] If this is a release: version bumped in all locations (userscript `@version`, diagnostics/stats `version`, README badge, tests) and release notes added to `CHANGELOG.md` only
- [ ] No local artifacts committed (`node_modules/`, package files, `.ackit/`, secrets)
