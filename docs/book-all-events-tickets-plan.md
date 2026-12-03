# Book All: events and tickets (plan, Dec 2, 2026)

**Goal:** a guest builds a trip, sees the events on it, and buys the event tickets in the same Book All checkout as the tours and tastings. One card payment, one confirmation email, same cancel link. Nothing here is built yet; this is the plan.

## Where we are today
- **Events already show in Build My Trip.** The planner adds event rows (a concert, a market, a show) to a plan. They are not "stops": no Swap, they live on a day, and they link out to the organizer.
- **263 events are listed on the live Okanagan site.** 150 are paid, 28 free, 11 by donation, 74 have no price recorded. Every paid event is tied to a venue we already list (galleries, wineries, theatres, the Kettle Valley railway, and so on).
- **Prices are thin.** Of the paid ones, many say only "Ticketed" with no amount. Some have a range ("$35–$65"). A ticket sale needs exact prices.
- **Book All today sells a business's standing offer**: item, price per person, weekdays, start times, max group. It has no idea of one dated event, a seat count, or ticket types.

## What is different about a ticket
| | Tour / tasting (today) | Event ticket |
|---|---|---|
| When | Any allowed weekday | One date and time (or a short run) |
| Stock | Max group size per booking | Fixed seats, shared by every buyer; can sell out |
| Price | One price per person | Often several (adult, child, member) |
| Cancel | Hours before the visit day | Organizer-set cutoff, often "no refunds" |
| Proof | Booking code in the email | Something to show at the door |
| Seller | The business that owns the offer | The organizer, who may not be the venue |

## Who can sell tickets (the first rule)
We only sell tickets for an event whose **organizer has joined Book All and agreed to the deal** (same 15% and terms as any business). We never sell on an organizer's behalf without their say-so. Events whose organizers have not joined keep their link-out as now. This keeps us out of reselling, scalping and refund disputes we can't settle.

Practically that means the first sellers are **venues that already have a portal and a Get bookings offer**: galleries, wineries, theatres and the railway are the best fit (they already show paid events).

## Build order
Each phase ships behind the existing flags and the test inbox, and each is its own PR.

### Phase A: tickets for businesses already in Get bookings (smallest useful piece)
- In the portal's Get bookings screen, a business can add a **Tickets** item: event name, date and time, price, **seats**, and a cancel cutoff (days before, or "no refunds").
- Stored beside offers, with a seats-sold count. Quote and checkout reserve seats at the card hold and release them if the hold fails or the guest cancels (same hold-then-capture as today; idempotency keys keep a double tap from taking two seats).
- Sold out or past the date: it simply drops out of the quote, like a closed day does now.
- Banker: one line per ticket order per business, same split (15%, card fee on our side), paid after the event date, refunds handled the same way.
- Emails: the guest confirmation and the business email name the event, date, time and ticket count; the reminder goes the day before (event date, not "visit day").
- **No new payment code.** Tickets are "stops" with a fixed date.

### Phase B: show tickets on the event row in Build My Trip
- When an event on the plan has an active ticket offer, its row shows a price and "Included in Book All". It joins the same Book All card; the guest picks how many tickets (default = group size, capped by seats left).
- Events without tickets look exactly as they do today.
- The guest's trip date and the event date must agree; if the plan puts the event on a different day than the ticket, the row says so plainly instead of booking the wrong day.

### Phase C: ticket proof and door check
- A QR code in the confirmation email and on the guest's cancel page. A simple "mark as used" page for the organizer (phone first, no app), so a ticket can't be used twice.
- Per-ticket names only if the organizer asks for them.

**Phase C design (proposed, not built):**
- **No new paid service, no new package.** The QR is drawn on our own server as a small image (a QR generator written in plain code, about 150 lines, tested against known codes), served at `/tickets/<code>.png`. Email clients block inline data images, so the email links to it.
- **The code in the QR is the booking's existing secret code plus the ticket line**, not a guessable number. Scanning it opens nothing for the public; only the organizer's door page understands it.
- **Door page:** the organizer's own portal link gets a "Door check" button per event. It shows a big camera-free search box (type the last 4 of the booking code or guest name) and a list of bookings with seats; each has one big "Mark as used" button. Phones' own camera apps can open the QR link, which lands on the same page with that booking highlighted. Already-used shows red "Used at 7:42 pm" so a second scan is refused.
- **Once only:** a `book_all_ticket_checkins` table (order_id, ticket_id, qty_used, used_at); marking is a single guarded insert so two phones at the door can't both succeed. Partial groups allowed (3 of 4 arrived).
- **Cancelled or refunded bookings show "Cancelled, do not admit".** Practice bookings show "Practice" and are never counted.
- **EN/FR, both sites, behind the same flags.**

### Phase D: more event types
- Several ticket types (adult, child, member), and run-of-show events (a play with eight dates, one ticket per date).
- Organizer who is not the venue (a promoter booking a winery's room): organizer joins on their own, the venue is just a place.

## Money, rules and risks
- **Real money still waits on the same things as the rest of Book All:** the BC licence answer, accountant check, Stripe live mode. Tickets add one more question for the accountant: GST/PST on event admission may be owed by the organizer, and our commission is on the total. Add it to the accountant list before launch.
- **Refund policy is the organizer's, shown before the guest pays.** "No refunds" must be stated beside the price, not only in the email.
- **Cancelled or moved events:** the organizer needs a one-tap "cancel this event" that refunds every ticket and emails every guest. This is a must-have for Phase A, not a nice-to-have.
- **Overselling:** seats are taken at the card hold, under a database transaction, so two guests can't take the last seat. The test: two simultaneous orders for one seat, exactly one succeeds.
- **Fake prices:** a ticket price only ever comes from the organizer's own Tickets item, never from our event listing text.
- **Whistler Roam:** same design; the code is shared. Okanagan first, Whistler a week after it proves out.

## What we need from Dayton
1. **OK to start with Phase A only** (no change visible to guests until a business adds Tickets and the flags go live).
2. **Which businesses to pilot with.** Best candidates are venues that already list paid events and have claimed their portal; I can pull the list from the live data.
3. **Refund stance:** are "no refunds" events allowed, as long as it is shown before payment? (My recommendation: yes.)
4. **Add the admission-tax question to the accountant list.**

## What I would not build yet
- Reselling tickets from other platforms (Eventbrite, Ticketmaster, venue box offices). We link out to those, as now.
- Ticket sales for events whose organizer has not joined.
- Seat maps (choose your seat). General admission only for now.

## Rough size
Phase A is the largest: a new Tickets item in the portal, seat holding in checkout, Banker lines, emails (EN/FR) and tests, on both sites. Phases B to D are each smaller. None of it needs Stripe approval to build and test in test mode.
