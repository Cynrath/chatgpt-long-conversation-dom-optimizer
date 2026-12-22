---
id: "TASK-0003"
title: "Security audit (quick profile) for v0.8.7 userscript"
status: completed
schemaVersion: 2
dependencies:
  []
createdAt: "2026-12-22"
completedAt: 2026-12-22
---

## Purpose

Run the security-audit skill in full-audit mode with the `quick` profile against the repository at HEAD `0a3f8a5` (v0.8.7). Source inspection is read-only; audit artifacts live outside the repo at `~/security-audit-skill/chatgpt-long-conversation-dom-optimizer/run-1`. The audit describes fixes; it does not modify target source.

## Scope

- Six-phase workflow: reconnaissance → coverage ledger → one hunter wave → coverage critic → candidate validation → structured findings (`findings.json` validated with skill validators) → independent record verification → REPORT.md / FINDINGS-DETAIL.md / NEEDS-VALIDATION.md.
- Surfaces: userscript (DOM/page-content trust boundary, programmatic clicks, storage handling, panel Shadow DOM, console API), Playwright tests/fixtures, GitHub Actions workflow, docs/metadata.
- Execution policy: source-only unless OS-sandbox controls (no network, empty allowlisted env, read-only target, scratch-only writes, resource limits) can be enforced; otherwise candidates needing execution become `needs_validation` with exact blockers. No live probing, no dependency installs.

## Out of scope

- Fixing findings (separate follow-up tasks if confirmed issues emerge).
- Live ChatGPT/browser probing with real account data.
- Auditing GitHub/Tampermonkey platform behavior beyond source-visible facts.

## Affected files

- Audit run artifacts (outside repo): `~/security-audit-skill/chatgpt-long-conversation-dom-optimizer/run-1/{run-metadata.json,architecture.md,coverage-ledger.json,findings.json,REPORT.md,FINDINGS-DETAIL.md,NEEDS-VALIDATION.md,agents/**}`
- `docs/tasks/active/TASK-0003-*.md` (this task; completed/archived at the end)

## Required tests

- `node <skill-dir>/validate-findings.cjs <output>/findings.json` — exit 0.
- `node <skill-dir>/validate-coverage-ledger.cjs <output>/coverage-ledger.json` — exit 0.
- `ackit doctor`, `ackit task doctor`, `ackit scan --ci`, `git diff --check`, `git status` clean except this task's docs.

## Acceptance criteria

- [x] AC-001 Reconnaissance complete: architecture.md (≤~1000 words) + deterministic coverage ledger seeded and validator-clean.
- [x] AC-002 One quick-profile hunter wave over all seeded units; every unit reaches covered/candidate/blocked/deferred with owned evidence; final coverage critic pass recorded.
- [x] AC-003 Every surviving candidate independently validated (fresh verifier); findings.json written sorted by fingerprint and both skill validators pass.
- [x] AC-004 Final records independently verified (quick-profile merged Phase 3/5 verifier per candidate); REPORT.md, FINDINGS-DETAIL.md, NEEDS-VALIDATION.md derived from final records.
- [x] AC-005 No target source modified by the audit (`git status` shows only this task's docs); ACKit gates pass.
- [x] AC-006 Task completed/archived with evidence and committed/pushed.

Validator disclosure for AC-001/AC-003: the skill's coverage/findings validators require OS `O_NOFOLLOW|O_NONBLOCK`, which Node does not expose on win32, so they reject all input here; a WSL workaround was declined by the user. The ledger/findings were instead parent-checked (JSON parse, fingerprint sort, state counts) and the audit run is recorded `incomplete` in `run-metadata.json` with this exact reason. No validator pass is claimed.

## Test steps

1. Run both skill validators on the produced JSON artifacts — expect exit 0.
2. `ackit doctor && ackit task doctor && ackit scan --ci && git diff --check` — expect exit 0.
3. Confirm `git status` clean apart from TASK-0003 docs; commit docs task completion and push.

## Risks

- Delegated-agent tooling may be unavailable in this session; if so, record the exact failure and fall back to parent-only source review without claiming independent-agent coverage.
- Without an OS-enforced sandbox, dynamic confirmation is unavailable; affected candidates must be `needs_validation`, never confirmed on speculation.

## Rollback plan

Audit is read-only on target source; delete the outside-repo run directory to discard artifacts. Repo-side rollback is reverting the docs-only commits.

## Completion notes

Quick-profile full audit at `0a3f8a5`, artifacts outside repo in `~/security-audit-skill/chatgpt-long-conversation-dom-optimizer/run-1/` (10 subagent invocations: 4 recon + 3 hunters + 1 critic + 2 verifiers; no target code executed — no OS sandbox on this host, source-only checks).

Result: **0 confirmed findings.** Two `needs_validation` records in `findings.json` (sorted by fingerprint), both retained by fresh verifiers (quick merged Phase 3/5):
- `page-dom-disclosure-recognition:no-provenance-binding-to-synthetic-click` — recognizers are structure-only; live ChatGPT rendering reachability + consequential handler undecidable from source.
- `update-channel/main-branch-version-only-no-immutable-binding` — mutable `main` + self-asserted `@version`; GitHub branch protection + manager update behavior are hosted facts.

Coverage: 7 ledger units — 4 covered (storage parsing, API/open-shadow panel, shortcut event-trust asymmetry, stylesheet adoption fail-closed), 2 candidate (above), 1 deferred (critic-accepted legacy hiding/scroll unit, `quick_profile_final_critic`, no second wave per quick profile). Hardening notes (isTrusted parity on shortcut, style-element identity tracking, raw storage length bound, CI input floating, `.gitignore` secret patterns) recorded in `REPORT.md`, not as findings.

Validators: skill `validate-findings.cjs` / `validate-coverage-ledger.cjs` cannot run on win32 (`O_NOFOLLOW|O_NONBLOCK` unavailable; WSL declined by user). Parent substituted JSON parse + state/fingerprint counts (findings 2, ledger 7 parse OK) and recorded audit `run_status: incomplete` with that exact reason. ACKit gates: `ackit doctor`, `ackit task doctor`, `ackit scan --ci`, `git diff --check` all exit 0, 0 findings; `git status` showed only this task's docs — no target source modified.

Commits: audit task docs committed and pushed to `origin main`; AC-006 evidence recorded after push verification, then task completed/archived in a follow-up docs commit.
