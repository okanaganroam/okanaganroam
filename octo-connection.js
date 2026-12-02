'use strict';
// OCTO connection for Book All (2026-12-02). OCTO is the open booking standard for tours and activities (github.com/octotravel,
// docs.octo.travel): Ventrata, Peek, Zaui, TuriTop and 130+ other systems speak it, so this one file books into all of them.
// Not wired into the checkout yet: that needs each business's own key (see docs/octo-connection.md).
//
// The same four calls every reseller connection has (the Checkfront and Xola ones in the booking preview use them too):
//   quote({item, date, qty})        -> { available, total, currency, token, reason? }   total in cents
//   book({quote, guest, ref})       -> { id, status }       status: 'confirmed' | 'pending' | 'cancelled'
//   status(id)                      -> 'confirmed' | 'pending' | 'cancelled'
//   cancel(id)                      -> 'cancelled'
// `ref` is our order id. It becomes the OCTO booking uuid, so a repeat tap finds the booking it already made.
//
// Checked against the official mock server (github.com/octotravel/octomock) on 2026-12-02:
//  - Prices only come back when the request sends "Octo-Capabilities: octo/pricing", and they are per unit
//    (availability.unitPricing[].retail, in minor units, with a currency), not one total.
//  - A booking is made on hold (POST /bookings, with our uuid) and then confirmed (POST /bookings/{uuid}/confirm).
//    A hold expires by itself, so book() confirms straight away and releases the hold if the confirm fails.

const crypto = require('node:crypto');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CAPABILITIES = 'octo/pricing';
// OCTO availability statuses that can be sold.
const SELLABLE = new Set(['AVAILABLE', 'FREESALE', 'LIMITED']);

// A stable uuid (v4 shape) from our order reference, so the same order always maps to the same OCTO booking.
function octoUuid(ref) {
  const h = crypto.createHash('sha256').update('roam:' + ref).digest('hex');
  const variant = ((parseInt(h.slice(16, 17), 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

function stateOf(status) {
  const s = String(status || '').toUpperCase();
  if (s === 'CONFIRMED' || s === 'REDEEMED') return 'confirmed';
  if (s === 'CANCELLED' || s === 'EXPIRED' || s === 'REJECTED') return 'cancelled';
  return 'pending'; // ON_HOLD, PENDING, and anything new
}

// The total for `qty` guests, in cents, from an availability slot's per-unit prices. One price line per unit type means
// "each"; one line per guest (as many as asked for) is summed. null when the slot carries no price for our unit.
function totalFor(slot, unit, qty) {
  const lines = (Array.isArray(slot && slot.unitPricing) ? slot.unitPricing : []).filter((p) => p && (p.unitId === unit || p.unitId == null));
  if (!lines.length) return null;
  const retail = (p) => (Number.isFinite(Number(p.retail)) ? Number(p.retail) : null);
  if (lines.some((p) => retail(p) === null)) return null;
  const cents = (p) => Math.round(retail(p) * Math.pow(10, 2 - (Number.isInteger(p.currencyPrecision) ? p.currencyPrecision : 2)));
  if (lines.length === qty && qty > 1) return lines.reduce((t, p) => t + cents(p), 0);
  return cents(lines[0]) * qty;
}

// account: { base, key, product, option?, unit?, currency? }; fetchImpl is for tests.
function createOctoConnection(account, { fetchImpl = fetch, timeoutMs = 20000, retryMs = 500 } = {}) {
  if (!account || !/^https?:\/\//.test(String(account.base || ''))) throw new Error('OCTO account needs a base URL');
  const base = String(account.base).replace(/\/$/, '');
  const option = account.option || 'DEFAULT';
  const unit = account.unit || 'adult';
  const currency = String(account.currency || 'CAD').toUpperCase();
  const headers = { Accept: 'application/json', 'Content-Type': 'application/json', 'Octo-Capabilities': CAPABILITIES };
  if (account.key) headers.Authorization = 'Bearer ' + account.key;

  async function call(method, path, body, { tries = 3 } = {}) {
    for (let n = 0; ; n++) {
      const r = await fetchImpl(`${base}/${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
      const text = await r.text();
      let data; try { data = text ? JSON.parse(text) : null; } catch (e) { data = { raw: text }; }
      if (r.ok) return data;
      if (r.status === 429 && n < tries - 1) { await sleep(retryMs * 2 ** n); continue; }
      throw Object.assign(new Error((data && (data.errorMessage || data.error_description || data.message)) || 'The booking system refused the request'), { code: r.status, octo: data && data.error });
    }
  }

  async function quote({ item, date, qty }) {
    const product = item || account.product;
    const n = Number.isInteger(qty) && qty >= 1 ? qty : 1;
    if (!product || !/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return { available: false, total: null, currency, reason: 'invalid' };
    const slots = await call('POST', 'availability', { productId: product, optionId: option, localDateStart: date, localDateEnd: date, units: [{ id: unit, quantity: n }] });
    const open = (Array.isArray(slots) ? slots : []).find((a) => a && (a.available === true || SELLABLE.has(String(a.status || '').toUpperCase())) && (a.vacancies == null || a.vacancies >= n));
    if (!open) return { available: false, total: null, currency, reason: 'sold_out' };
    const total = totalFor(open, unit, n);
    if (total === null) return { available: false, total: null, currency, reason: 'no_price' };
    const lineCurrency = String((open.unitPricing[0] && open.unitPricing[0].currency) || currency).toUpperCase();
    if (lineCurrency !== currency) return { available: false, total: null, currency: lineCurrency, reason: 'currency' };
    return { available: true, total, currency, token: { product, option, availabilityId: open.id, qty: n, date } };
  }

  async function book({ quote: q, guest, ref }) {
    if (!q || !q.token) throw Object.assign(new Error('Nothing to book'), { code: 400 });
    const uuid = octoUuid(ref);
    const prior = await call('GET', 'bookings/' + uuid, undefined, { tries: 1 }).catch(() => null);
    if (prior && prior.uuid) return { id: uuid, status: stateOf(prior.status) };
    const t = q.token;
    await call('POST', 'bookings', { uuid, productId: t.product, optionId: t.option, availabilityId: t.availabilityId, unitItems: Array.from({ length: t.qty }, () => ({ unitId: unit })), notes: `Booked through ${account.brand || 'Okanagan Roam'} (order ${ref})` });
    try {
      const c = await call('POST', `bookings/${uuid}/confirm`, { resellerReference: ref, contact: { fullName: guest.name, emailAddress: guest.email, phoneNumber: guest.phone || null } });
      return { id: uuid, status: stateOf(c && c.status) };
    } catch (e) {
      // The hold would only expire on its own; let the space go now.
      await call('POST', `bookings/${uuid}/cancel`, { reason: 'Not confirmed by ' + (account.brand || 'Okanagan Roam') }, { tries: 1 }).catch(() => {});
      throw e;
    }
  }

  async function status(id) { return stateOf((await call('GET', 'bookings/' + id)).status); }
  async function cancel(id) {
    await call('POST', `bookings/${id}/cancel`, { reason: `Released by ${account.brand || 'Okanagan Roam'}: another stop in the trip could not be booked` });
    return 'cancelled';
  }
  return { quote, book, status, cancel };
}

// The businesses connected so far, from the environment only (keys never go in source control):
//   ROAM_OCTO_ACCOUNTS = {"<business>":{"base":"https://api.ventrata.com/octo","key":"...","product":"...","option":"DEFAULT","unit":"adult"}}
function octoAccountsFromEnv(env = process.env) {
  try { const a = JSON.parse(env.ROAM_OCTO_ACCOUNTS || '{}'); return a && typeof a === 'object' ? a : {}; } catch (e) { return {}; }
}

module.exports = { createOctoConnection, octoUuid, octoAccountsFromEnv, stateOf, totalFor, CAPABILITIES };
