# OCTO connection for Book All (Dec 2, 2026)

**What it is:** `octo-connection.js` books a tour straight into a business's own booking system when that system speaks OCTO, the open booking standard for tours and activities (Ventrata, Peek, Zaui, TuriTop and 130+ others). One connector covers all of them, so we do not write one per system.

**The four calls** (the same ones the Checkfront and Xola connections in the booking preview use):
| Call | What it does |
|---|---|
| `quote({item, date, qty})` | Is there space that day, and what is the total in cents (CAD only)? |
| `book({quote, guest, ref})` | Hold the space with our order id as the booking id, then confirm it with the guest's details. A repeat tap finds the same booking. If the confirm fails, the hold is released. |
| `status(id)` | `confirmed`, `pending` or `cancelled` |
| `cancel(id)` | Releases the booking |

**Tested against the official OCTO mock server** (github.com/octotravel/octomock) and an in-process fake: `node --test tests/octo-connection.test.js`. To also run the real mock: start it (`npm install`, `npm rebuild better-sqlite3`, `PORT=3002 npx tsx src/index.ts`) and run with `OCTOMOCK_URL=http://localhost:3002`. The mock prices in EUR and crashes now and then on Node 24 (a bug in its database module); restart it.

**What the mock taught us:**
- Prices only come back if the request sends `Octo-Capabilities: octo/pricing`, and they are **per unit** (`availability.unitPricing[].retail`, minor units, with a currency). The older preview connection read a field that does not exist and would always have quoted "no price". This version multiplies by the party, and refuses a quote that is not in CAD.
- A booking is a hold first, which expires by itself, then a confirm. So `book()` confirms straight away.

**Not wired into checkout yet.** What is missing is real data, not code:
1. A business that uses an OCTO system (Peek, Zaui, Ventrata) and its own API key for us: Zaui has a free OCTO test sign-up; Peek gives a test key by email.
2. A place to say which listing uses which connection (`ROAM_OCTO_ACCOUNTS` holds the keys: `{"<business>":{"base":"https://.../octo","key":"...","product":"...","option":"DEFAULT","unit":"adult"}}`).
3. In `trip-book-all.js` checkout, the "confirm each stop" step calls `book()` per OCTO stop and `cancel()` on the ones already made if a later stop fails.
4. Ask each partner how our commission is tracked (OCTO has no standard field for it).
