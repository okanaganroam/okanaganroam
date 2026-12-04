'use strict';
// Build My Trip: pre-filled "Reserve a table" links (2026-12-02, Dayton: "get reservations in the build my trip").
// A restaurant's own OpenTable or Tock page opens with the trip's date, suggested time and party size already set, so the
// visitor only taps "Find a table" there. Nothing is booked for them and nothing is looked up: this only adds the three
// settings to the listing's own stored link. Checked in a real browser on 2026-12-02:
//   OpenTable  https://www.opentable.ca/restaurant/profile/<id>?covers=4&dateTime=2026-12-19T19%3A00
//   Tock       https://www.exploretock.com/<slug>/search?date=2026-12-19&size=4&time=19%3A00
// Any other site (SevenRooms, Toast, a restaurant's own page) is left exactly as stored.
// The functions below use only plain ES5 so clientSource() can send them to the page as they are (the same way trip-timing.js
// does); keep them free of anything but each other.

var RP_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
var RP_MONTHS_FR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juill.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

// A time of day in minutes, to the nearest 15 (reservation systems offer quarter-hours), as { h, m } or null.
function rpTime(minutes) {
  var n = Number(minutes);
  if (!isFinite(n) || n < 0 || n >= 1440) return null;
  var q = Math.round(n / 15) * 15;
  if (q >= 1440) q = 1425;
  return { h: Math.floor(q / 60), m: q % 60 };
}
function rpValidDate(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return null;
  var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]), t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d && y >= 2020 && y <= 2100 ? { y: y, mo: mo, d: d, dow: t.getUTCDay() } : null;
}
function rpParty(n) {
  var p = Number(n);
  return isFinite(p) && Math.floor(p) === p && p >= 1 && p <= 20 ? p : null;
}
// The listing's stored link with the date, time and party added. -> the new link, or null when the site is not one we
// pre-fill or the date or time is no good (the caller then keeps the stored link). party may be null: then the link
// carries only the date and time.
function rpUrl(raw, date, minutes, party) {
  try {
    var dt = rpValidDate(date), tm = rpTime(minutes), p = rpParty(party);
    if (!dt || !tm) return null;
    var u = new URL(String(raw || '').trim());
    if (u.protocol !== 'https:' || u.username || u.password) return null;
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var day = dt.y + '-' + pad(dt.mo) + '-' + pad(dt.d), clock = pad(tm.h) + ':' + pad(tm.m);
    var host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (/^opentable\.(com|ca)$/.test(host)) {
      // A restaurant's page, not the search or a city list.
      if (!/^\/(r\/|restaurant\/profile\/|restref\/)/.test(u.pathname)) return null;
      u.searchParams.delete('covers'); u.searchParams.delete('partySize'); u.searchParams.delete('dateTime'); u.searchParams.delete('datetime');
      if (p) u.searchParams.set('covers', String(p));
      u.searchParams.set('dateTime', day + 'T' + clock);
      return u.toString();
    }
    if (host === 'exploretock.com') {
      // /<slug> or /<slug>/search only; an experience page (/<slug>/experience/...) is a different booking.
      var m = /^\/([a-z0-9][a-z0-9_-]*)(?:\/search)?\/?$/i.exec(u.pathname);
      if (!m) return null;
      u.pathname = '/' + m[1] + '/search';
      u.search = '';
      u.searchParams.set('date', day);
      if (p) u.searchParams.set('size', String(p));
      u.searchParams.set('time', clock);
      return u.toString();
    }
    return null;
  } catch (e) { return null; }
}
// "For 4 · Sat, Dec 19 · 7:00 PM" (or without the party), said in English or French, for the line under the step.
function rpNote(date, minutes, party, fr) {
  var dt = rpValidDate(date), tm = rpTime(minutes), p = rpParty(party);
  if (!dt || !tm) return '';
  var days = fr ? ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var h12 = tm.h % 12 === 0 ? 12 : tm.h % 12, mm = (tm.m < 10 ? '0' : '') + tm.m;
  var time = fr ? tm.h + ' h' + (tm.m ? ' ' + mm : '') : h12 + ':' + mm + ' ' + (tm.h < 12 ? 'AM' : 'PM');
  var when = fr ? days[dt.dow] + ' ' + dt.d + ' ' + RP_MONTHS_FR[dt.mo - 1] : days[dt.dow] + ', ' + RP_MONTHS[dt.mo - 1] + ' ' + dt.d;
  return (p ? (fr ? 'Pour ' : 'For ') + p + ' · ' : '') + when + ' · ' + time;
}

function clientSource() {
  return 'var RP_MONTHS = ' + JSON.stringify(RP_MONTHS) + ', RP_MONTHS_FR = ' + JSON.stringify(RP_MONTHS_FR).replace(/</g, '\\u003c') + ';\n'
    + [rpTime, rpValidDate, rpParty, rpUrl, rpNote].map(function (f) { return f.toString(); }).join('\n');
}

module.exports = { rpUrl, rpNote, rpTime, clientSource };
