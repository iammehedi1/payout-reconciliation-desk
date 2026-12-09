# Ledger Match

A settlement worksheet for synthetic retail orders. Expected deposit equals gross minus the processor fee, stored in integer cents. Confirm PAY-1, then manually match the ambiguous PAY-2 to ORDER-272 with a reference. Match PAY-3 to ORDER-274 to see the $1.35 variance. The CSV includes unresolved lines.

Prepared for GitHub Pages. Use the local run instructions below to try the demo.

Run `npm test` and `npm start` with Python 3 at `http://localhost:8000`. Edits stay in this browser. No banking service is connected.
