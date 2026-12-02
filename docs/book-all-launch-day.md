# Book All launch day (both sites)

Everything below is off today. Nothing real reaches guests or businesses until the flags are flipped, in this order. Do not skip ahead; each step has a check.

## Before any flag (blockers, in /admin/dashboard "Book All" checklist)

0. **Real card entry (built, test mode only).** Guests type a card into Stripe's Payment Element; we hold it, then capture after the businesses confirm. Tested end to end on both sites with Stripe test cards, including cancel-and-refund (Dec 2). Still to do before launch: (a) add the live key and approve the code change that lets checkout use it, and (b) in Stripe's **live** mode, turn off Klarna, Affirm, Link and the other extra payment methods in Settings → Payment methods, as we did in test mode, so guests only see cards (and Apple Pay). Steps 1 and 4 below depend on this.
1. **BC licence answer** from Consumer Protection BC. Tap Done on the dashboard item.
2. **Accountant check** (GST on our commission, how guest money is held). Tap Done.
3. **Stripe ready for real payouts**: photo ID approved, "Payouts paused" task gone. Tap Done.
4. **At least one business joined** (Get bookings finished, not paused).
5. **Banker clean**: "Clear practice bookings" and "Clear test orders" (Banker page, both sites). The test-orders button refuses once BOOK_ALL_LIVE is on, so do it first.
6. **Whistler connected** shows green on the checklist.

## Flip order (Claude does these; each one is a Railway variable on BOTH sites)

| # | Change | Check right after |
|---|--------|-------------------|
| 1 | Switch the real card entry to the live key (item 0 above), add `BOOK_ALL_STRIPE_LIVE_KEY` (Dayton pastes it into Railway himself), and approve the code change that lets checkout use it | Dashboard "Real-money checkout" ticks. No real charge yet: the card is still hidden |
| 2 | `BOOK_ALL_PORTAL=on` | A business sees "Get bookings" in the portal and can finish it (there is no admin approval step: agreeing to the terms is what makes it count) |
| 3 | `BOOK_ALL_LIVE=on` | Booking/cancel/statement emails now go to real addresses, no [TEST] prefix. Send nothing yet. Clear-test-orders now refuses |
| 4 | `TRIP_BOOK_ALL=on` | The Book All card shows in Build My Trip. Do one real small booking with your own card, confirm email, then cancel it from the email link and confirm the refund in Stripe |
| 5 | Watch the Banker | The booking shows as "Booked", cancelled one as "Refunded", Cancelled tile counts it |

If anything looks wrong, turn `TRIP_BOOK_ALL` off first (visitors stop seeing it); the rest can stay on.

## First week

- Monday: Banker "Ready to pay" -> approve batch -> Wise file -> send in Wise -> Mark as sent.
- After month end: "Email statements" on the Banker page.
- Reseller businesses (FareHarbor, Checkfront, Xola) owe 10% monthly; "Owed to us" tile tracks it.

## Still outside our control

Xola, Consumer Protection BC, FareHarbor replies; Stripe ID approval. Partner outreach emails stay drafts until setup is done.
