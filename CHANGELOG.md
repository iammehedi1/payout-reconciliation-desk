# Changelog

## 1.1.0 - 2026-12-16

- A batch can be closed once every payout line is matched; a closed batch refuses every change and shows as locked.
- Batch CSV is in USD with a numeric difference column and a batch status row.
- Errors show next to the form that caused them; a footer button resets the demo data.
- 44px touch targets, focus rings on inputs, a cooler page background, and a synthetic-data note on the page.
- Tests: 14 node:test tests including a 300-run seeded property test; `npm run sample` writes a reproducible session to `docs/`.
- CI runs coverage and the sample diff, then deploys GitHub Pages from Actions.

## Before 1.1.0

- First public version: payout-to-order matching worksheet with suggestions, manual matches and variance.
