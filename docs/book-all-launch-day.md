# Book All launch day (both sites)

Everything below is off today. Nothing real reaches guests or businesses until the flags are flipped, in this order. Do not skip ahead; each step has a check.

## Before any flag (blockers, in /admin/dashboard "Book All" checklist)

0. **Real card entry (built, test mode only).** Guests type a card into Stripe's Payment Element; we hold it, then capture after the businesses confirm. Tested end to end on both sites with Stripe test cards, including cancel-and-refund (Dec 2). Still to do before launch: (a) add the live key (the code that uses it is built and sits switched off until `BOOK_ALL_LIVE=on`), and (b) in Stripe's **live** mode, turn off Klarna, Affirm, Link and the other extra payment methods in Settings → Payment methods, as we did in test mode, so guests only see cards (and Apple Pay). Steps 1 and 4 below depend on this.
1. **BC licence answer** from Consumer Protection BC. Tap Done on the dashboard item.
2. **Accountant check** (GST on our commission, how guest money is held, and whether GST/PST is owed on event ticket admission and who collects it). Tap Done.
3. **Stripe ready for real payouts**: photo ID approved, "Payouts paused" task gone. Tap Done.
4. **At least one business joined** (Get bookings finished, not paused).
5. **Banker clean**: "Clear practice bookings" and "Clear test orders" (Banker page, both sites). The test-orders button refuses once BOOK_ALL_LIVE is on, so do it first.
6. **Whistler connected** shows green on the checklist.

## Flip order (Claude does these; each one is a Railway variable on BOTH sites)

| # | Change | Check right after |
|---|--------|-------------------|
| 1 | Add `BOOK_ALL_STRIPE_LIVE_KEY` and the live `pk_live_` `BOOK_ALL_STRIPE_PUBLISHABLE_KEY` (Dayton pastes them into Railway himself; the code that uses them is already merged and only active once step 3 flips `BOOK_ALL_LIVE`) | Dashboard "Real-money checkout" ticks. No real charge yet: the card is still hidden |
| 2 | `BOOK_ALL_PORTAL=on` | A business sees "Get bookings" in the portal and can finish it (there is no admin approval step: agreeing to the terms is what makes it count) |
| 3 | `BOOK_ALL_LIVE=on` | Booking/cancel/statement emails now go to real addresses, no [TEST] prefix. Send nothing yet. Clear-test-orders now refuses |
| 4 | `TRIP_BOOK_ALL=on` | The Book All card shows in Build My Trip. Do one real small booking with your own card, confirm email, then cancel it from the email link and confirm the refund in Stripe |
| 5 | Watch the Banker | The booking shows as "Booked", cancelled one as "Refunded", Cancelled tile counts it |

If anything looks wrong, turn `TRIP_BOOK_ALL` off first (visitors stop seeing it); the rest can stay on.

## First week

- Monday: Banker "Ready to pay" (the page names any business with no payout email on file and won't approve until each has one) -> approve batch -> Wise file -> send in Wise -> Mark as sent.
- After month end: "Email statements" on the Banker page.
- Reseller businesses (FareHarbor, Checkfront, Xola) owe 10% monthly; "Owed to us" tile tracks it.

## Still outside our control

Xola, Consumer Protection BC, FareHarbor replies; Stripe ID approval. Partner outreach emails stay drafts until setup is done.

## Run sheet (the day we go live)

Do these in order, on both sites, one at a time. Claude runs the checks; Dayton is needed only for the two marked **you**. If a check fails, stop and use the rollback line.

**0. Morning of: before any change**
- Dashboard "Ready to launch Book All?" card: every "Before launch" row ticked (licence, accountant, Stripe payouts, Stripe live cards-only, a business joined, Banker clean, Whistler connected).
- Claude runs `node scripts/book-all-preflight.js --live` in each site's code: it checks every Book All safety line is still in the code (key mode, seats, payout emails) and that both live sites answer. Any miss stops the launch.
- Claude opens both sites' `/healthz` and the Banker page; "Every booking" shows 0 and the test-orders button has nothing left.

**1. Real card entry code (already merged, switched off)**
- Live keys work only when `BOOK_ALL_LIVE=on`. Until then only test keys are accepted. Once it is on, only live keys (`sk_live_`/`rk_live_` secret, `pk_live_` publishable) are accepted, Stripe must report a live payment, Stripe's test cards are refused, and Banker lines are real (not practice). Admin demo stops stay practice lines.
- Check: both sites' `/healthz` are fine and nothing visible changed.

**2. Live keys (you)**
- In Railway, on both sites, add (replacing the `pk_test_` publishable key with the live one) `BOOK_ALL_STRIPE_LIVE_KEY` (restricted live key) and `BOOK_ALL_STRIPE_PUBLISHABLE_KEY` (live `pk_live_…`). You paste them yourself; Claude never reads them.
- Check: the dashboard "Real-money checkout" row ticks.

**3. Flags (Claude, Railway tool), each exactly `on`, in this order**
1. `BOOK_ALL_PORTAL=on`. Check: a business portal shows "Get bookings".
2. `BOOK_ALL_LIVE=on`. Check: the test-orders button now refuses; a statement/booking email no longer carries [TEST].
3. `TRIP_BOOK_ALL=on`. Check: the Book All card shows in Build My Trip on both sites.

**4. First real booking (Claude clicks, you hold the card)**
- One small booking on each site with your own card. Check: confirmation email arrives with the cancel link; the business email goes to the real business (or a business you control); Stripe shows the payment captured.
- Cancel one from the email link. Check: refund shows in Stripe, Banker line says Refunded, "Cancelled this month" counts it, the business gets the Cancelled email.

**5. Watch**
- Banker for the first week; reminders go out at 9 AM Pacific the day before each visit.
- Monday: approve batch, Wise file, send, mark as sent.

**Rollback:** set `TRIP_BOOK_ALL` to anything but `on` (visitors stop seeing Book All). Leave the other flags. Refund any stray real booking from Stripe and tell the business.
