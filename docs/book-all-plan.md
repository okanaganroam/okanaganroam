# Book All: the plan (Dec 1, 2026)

**Goal:** every business on Okanagan Roam and Whistler Roam that sells something we can earn a commission on can be booked from a trip with one **Book All** button. A **Banker** in the dashboard tracks the money and pays businesses.

The step-by-step checklist is on the dashboard home ("Book All program"). Tap **Done** as each step finishes.

## How it will work for a guest
1. They build a trip in Build My Trip.
2. They tap **Book All**. Every bookable stop is in one cart with its price.
3. They pay once by card (Stripe). The card is only charged after every business confirms. If one says no, nothing is charged.
4. They (and their group) get their own trip pages, emails and a reminder the day before.

## How each business joins (whatever suits them)
| Business | How we book | How we earn |
|---|---|---|
| Already on Viator, Stay22 or similar | Affiliate link | The platform pays us |
| Uses FareHarbor, Rezdy, Bókun or Checkfront | Reseller connection: we book straight into their system | Commission they set for us |
| Small business, no booking system | Direct: they add products in our portal, we take payment | We keep our commission and pay them the rest by Wise |
| Prefers to confirm by hand | Request to book: card held, they confirm | Same as direct |

One trip can mix all four.

## How the money flows (direct and reseller bookings)
Guest pays → Stripe → our Wise **holding balance** → after the trip date, the Banker lists who is owed → you approve → Wise pays every business → only our commission moves to the main balance.

## The six phases
1. **Ground rules** (before any real money): BC travel licence answer, accountant check, separate holding balance, guest terms and partner agreement, Stripe live settings.
2. **Find every business we can earn on**, on both sites, and pick the best way to work with each one. Join the reseller and affiliate programs.
3. **Business portal:** businesses add what they sell, accept the agreement, enter their own payout bank details and set simple availability.
4. **Book All button** in test mode: cart, one payment, automatic bookings, groups and traveler pages. Most of this is already proven in the private preview (github.com/okanaganroam/roam-booking-preview).
5. **Banker in the dashboard:** ledger of every booking, money check against Stripe and Wise, weekly payouts after the trip date, refunds and chargebacks, monthly report for the accountant.
6. **Pilot, then everyone:** 3 to 5 Okanagan businesses on real payments first, then every signed Okanagan business, then Whistler.

## Safety rules that stay on throughout
- Nothing real is charged until Phase 1 is answered.
- Businesses are paid after the trip date, and disputed bookings are held back.
- We never type anyone's bank numbers, card numbers or passwords.
- Paid placement never changes which places Build My Trip suggests.
