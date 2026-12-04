'use strict';
// Build My Trip: "Add to calendar" (2026-12-01, from the GitHub research: TREK exports a trip as a calendar file).
// The page sends the stops on screen (each with its date, suggested start and end); this turns them into one .ics file,
// one event per stop, in Pacific time. Nothing is looked up or stored: the file holds only what the visitor sent, checked
// and cut to size. Same file on every Roam site (origin, brand and file name are passed in).
const crypto = require('crypto');

const MAX_EVENTS = 40;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// British Columbia's clock (both sites): Pacific time with daylight saving, as calendar apps expect it spelled out.
const VTIMEZONE = [
  'BEGIN:VTIMEZONE',
  'TZID:America/Vancouver',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:-0800',
  'TZOFFSETTO:-0700',
  'TZNAME:PDT',
  'DTSTART:19700308T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:-0700',
  'TZOFFSETTO:-0800',
  'TZNAME:PST',
  'DTSTART:19701101T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
];

function cleanText(x, max) {
  return String(x == null ? '' : x).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
// RFC 5545 text: backslash, semicolon, comma and newline escaped.
function icsText(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}
// Lines longer than 75 bytes continue on the next line after one space (never splitting a character).
function fold(line) {
  const out = [];
  let cur = '', bytes = 0;
  for (const ch of line) {
    const n = Buffer.byteLength(ch);
    if (bytes + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; }
    cur += ch; bytes += n;
  }
  out.push(cur);
  return out.join('\r\n ');
}
// A date and a minute of that day (may run past midnight) as a local calendar time, 20261212T143000.
function localStamp(date, minutes) {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d, 0, 0) + minutes * 60000);
  const p = (n) => String(n).padStart(2, '0');
  return `${t.getUTCFullYear()}${p(t.getUTCMonth() + 1)}${p(t.getUTCDate())}T${p(t.getUTCHours())}${p(t.getUTCMinutes())}00`;
}
function validDate(s) {
  if (!DATE_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCMonth() === m - 1 && t.getUTCDate() === d && y >= 2020 && y <= 2100;
}

// The visitor's list, checked: a real date, a start inside the day, an end after it (else an hour), a name. A stop page
// is a path on this site only. Anything else is dropped; at most MAX_EVENTS.
function cleanEvents(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const e of list.slice(0, MAX_EVENTS)) {
    if (!e || typeof e !== 'object') continue;
    const date = String(e.date || ''), start = Number(e.start);
    const title = cleanText(e.title, 120);
    if (!validDate(date) || !Number.isInteger(start) || start < 0 || start >= 1440 || !title) continue;
    let end = Number(e.end);
    if (!Number.isInteger(end) || end <= start || end - start > 720) end = start + 60;
    const path = typeof e.url === 'string' && /^\/[A-Za-z0-9\-._~%/]*$/.test(e.url) && !e.url.startsWith('//') ? e.url.slice(0, 300) : '';
    out.push({ date, start, end, title, label: cleanText(e.label, 60), location: cleanText(e.location, 200), note: cleanText(e.note, 200), path });
  }
  return out;
}

function buildTripIcs(input, opts) {
  const o = opts || {};
  const origin = String(o.origin || '').replace(/\/$/, '');
  const brand = cleanText(o.brand || 'Roam', 60);
  const events = cleanEvents(input && input.events);
  const fr = !!(input && input.lang === 'fr');
  const name = cleanText(input && input.title, 120) || (fr ? 'Notre voyage' : 'Our trip');
  const suggested = fr ? `Heure suggérée par le planificateur de voyage ${brand}. Vérifiez les horaires avant de partir.` : `Suggested time from ${brand}'s trip planner. Check hours before you go.`;
  const now = o.now instanceof Date ? o.now : new Date();
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const host = origin.replace(/^https?:\/\//, '') || 'roam';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${icsText(brand)}//Build My Trip//EN`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${icsText(name)}`, 'X-WR-TIMEZONE:America/Vancouver', ...VTIMEZONE];
  events.forEach((e) => {
    const uid = crypto.createHash('sha1').update([e.date, e.start, e.title, e.location].join('|')).digest('hex').slice(0, 20) + '@' + host;
    const url = e.path && origin ? origin + e.path : '';
    // The description says what the stop is, that the time is a suggestion, and where to read more.
    const desc = [e.label, e.note, suggested, url].filter(Boolean).join('\n');
    lines.push('BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${stamp}`, `DTSTART;TZID=America/Vancouver:${localStamp(e.date, e.start)}`, `DTEND;TZID=America/Vancouver:${localStamp(e.date, e.end)}`, `SUMMARY:${icsText(e.title)}`);
    if (e.location) lines.push(`LOCATION:${icsText(e.location)}`);
    lines.push(`DESCRIPTION:${icsText(desc)}`);
    if (url) lines.push(`URL:${url}`);
    lines.push('TRANSP:OPAQUE', 'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return { count: events.length, ics: lines.map(fold).join('\r\n') + '\r\n' };
}

// A safe download name from the trip's title: "a-2-day-kelowna-wine-getaway.ics".
function icsFileName(title, fallback) {
  const slug = String(title || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return (slug || fallback || 'trip') + '.ics';
}

module.exports = { buildTripIcs, cleanEvents, icsFileName, MAX_EVENTS, icsText, fold, localStamp, cleanText, VTIMEZONE };
