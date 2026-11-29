// "Email me my edit link" (/owner/link), simplified 2026-11-29 (dashboard: 43 opened it on both sites in a month, 2 asked):
// one line, the field, the button, one "Have a login?" line; what to do if nothing arrives shows after sending; and the
// owner's own login email works as well as the email on the edit link. Put okanagan.db back afterwards (git checkout okanagan.db).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');

const DB_FILE = path.join(__dirname, '..', 'okanagan.db');
for (const s of ['', '-wal', '-shm', '-journal']) { try { fs.unlinkSync(DB_FILE + s); } catch (e) { /* not there */ } }
process.env.ENRICHMENT_ADMIN_TOKEN = 'new-link-test-token';
delete process.env.BREVO_API_KEY;
const app = require('../server.js');
const db = require('../db.js');

test('new-link page: short, the after-sending help, and a login email gets the link too', async () => {
  const sent = [];
  app.setOwnerEmailTransport(async (m) => { sent.push(m); });
  app.setVenueSubmissionTransport(async (m) => { sent.push(m); });
  const srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const page = await (await fetch(`${base}/owner/link`)).text();
    assert.match(page, /Type your business email and we’ll send your private edit link/);
    assert.match(page, /id="onlDone" hidden>[\s\S]*?Nothing after 5 minutes\?[\s\S]*?Claim this listing/);
    assert.doesNotMatch(page, /We don&rsquo;t have your email, or it changed\?/, 'the what-ifs are gone from the first screen');
    const fr = await (await fetch(`${base}/fr/owner/link`)).text();
    assert.match(fr, /href="\/fr\/owner\/login">Connectez-vous ici/);

    const v = app.createVenue({ name: 'New Link Cafe', slug: 'new-link-cafe', region: 'kelowna', type: 'cafe', address: '6 Main St', description: 'A cafe.' });
    app.createOwnerLink(v.id, { contact_email: 'onlink@example.com' });
    const acc = Number(db.prepare("INSERT INTO owner_accounts (email, password_hash) VALUES ('login.owner@example.com', 'x')").run().lastInsertRowid);
    db.prepare('INSERT INTO owner_account_venues (account_id, venue_id) VALUES (?, ?)').run(acc, v.id);
    const ask = (email) => fetch(`${base}/owner/link`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', Origin: base }, body: JSON.stringify({ email }) }).then((r) => r.json());
    assert.equal((await ask('login.owner@example.com')).ok, true);
    assert.ok(sent.some((m) => JSON.stringify(m).includes('New Link Cafe')), 'the login email got the edit link');
    const before = sent.length;
    assert.equal((await ask('nobody@example.com')).ok, true, 'the same answer for an email we don’t have');
    assert.equal(sent.length, before, 'and nothing is sent');
  } finally { srv.close(); }
});
