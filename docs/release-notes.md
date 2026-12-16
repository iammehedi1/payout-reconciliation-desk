# Release notes

## v1.1.1 - 2026-12-17

- Fixes: saved-state validation on load (prototype-chain IDs, duplicate order matches, unreadable storage discarded or replaced with seed data), reset overwrite fallback when storage removal fails, strict quantity parsing, grapheme-cluster character counting for references, and negative-zero money formatting.
- Local checks (macOS, Node 24.24.0, uncommitted working tree):
  - `npm test`: 23 tests pass.
  - `npm run coverage`: 23 tests pass; line coverage project.mjs 100.00%, ui.mjs 97.62%.
  - `npm run sample`: regenerated `docs/sample-session.txt` and `docs/sample-SET-101.csv` with no diff (`git diff --exit-code docs/sample-session.txt docs/sample-SET-101.csv`).
- Not run for this pass: Playwright, `impeccable detect`, and GitHub Actions CI.

## v1.1.0 - 2026-12-16

- Tested commit: `226d9da`. The commit that adds this file changes only this file; CI runs on it as well and the release tag points at it.
- CI run: https://github.com/iammehedi1/payout-reconciliation-desk/actions/runs/49846870792 (test: success, pages: success)
- Pages: https://iammehedi1.github.io/payout-reconciliation-desk/ (deployed from GitHub Actions; previously the legacy branch build)

### Checks run locally (macOS, Node 23)

- `npm run coverage`: 14 tests pass; line coverage project.mjs 100.00%, ui.mjs 97.50%.
- `npm run sample`: regenerates the files under `docs/sample-*`.
- Playwright Chromium against `npm start` (127.0.0.1:11709) at 1440x900 and 390x844: no console errors, no horizontal scroll, no interactive target under 44px, no text under WCAG AA contrast (computed per element), visible focus on every tab stop, and a scripted flow: confirm a suggestion, record two manual matches (an empty reference is blocked by the required field), close the batch, reload and check it is locked, download the batch CSV, reset.
- `impeccable detect` on the local page: clean.

### Checks run in CI (ubuntu-latest, Node 22)

- `npm run coverage`
- `npm run sample && git diff --exit-code docs/`
- Pages artifact contains only the app files (tests, scripts and docs are not published; `project.test.mjs` returns 404).

### Published URL verification

- `curl` 200 for the page, CSS, modules and fonts.
- The same Playwright checks and scripted flow against the published URL: all passed.
- `impeccable detect https://iammehedi1.github.io/payout-reconciliation-desk/`: clean.

### Not covered

- Browsers other than Chromium; no screen reader run (names and roles checked through the DOM only).
