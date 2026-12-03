'use strict';
// Post maker for the Roam assistant (2026-12-03, Dayton: "Post maker first"). Grok asks for a carousel, a spotlight or a
// story/reel; the site lays out the slides from each listing's OWN real photos (never stock, never visitor photos), with
// the photo credit, the business name and town, and only the facts Grok confirmed itself (each needs its https source;
// the source and date stay in the post's data for the report, not on the image). Story slides keep text out of the
// areas Instagram/TikTok cover (profile bar on top, reply bar + Reel caption at the bottom, buttons on the right). Slides are plain web pages at an unguessable link (/assistant-posts/<token>/<n>), sized exactly
// (1080x1350 feed, 1080x1920 story/reel, 1000x1500 pin); Grok's own computer screenshots them to PNG and joins them into
// a video with the ffmpeg line we hand back. Also returns a caption draft (search phrase first, a pin and @handle per
// business, closing question, tracked link) and the handles/pages to tag. Links expire after 30 days.

const crypto = require('crypto');

const FORMATS = { feed: { w: 1080, h: 1350 }, story: { w: 1080, h: 1920 }, pin: { w: 1000, h: 1500 } };
const MAX_LISTINGS = 8;
const MAX_SPOTLIGHT_PHOTOS = 5;
const KEEP_DAYS = 30;
const C = { teal: '#1F5C5C', deep: '#163F3F', cream: '#F4EDDE', gold: '#DBA542', ink: '#2A2019' };
const QUESTIONS = ['Which one are you trying first? 👇', 'Been to any of these? Tell us your go-to 👇', 'Tag who you’d bring 👇', 'Save this for your next trip 👇'];

function ensureTable(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS assistant_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token TEXT NOT NULL UNIQUE,
      style TEXT NOT NULL,
      format TEXT NOT NULL,
      title TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().replace(/\s+/g, ' ').slice(0, max) : '');
const isHttps = (u) => { try { return new URL(u).protocol === 'https:'; } catch (e) { return false; } };
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
function igHandle(url) {
  const m = /instagram\.com\/([A-Za-z0-9._]{1,30})\/?(?:[?#].*)?$/i.exec(String(url || '').trim());
  if (!m || ['p', 'reel', 'reels', 'explore', 'stories', 'accounts'].includes(m[1].toLowerCase())) return null;
  return `@${m[1]}`;
}

// deps: { db, siteName, origin, regionLabel(region), venueListingUrl(v), galleryPhotos(v) -> [{src, credit}], ownPhotoRe,
//         todayLocal() }
function createPostMaker(deps) {
  const { db } = deps;
  ensureTable(db);
  const host = deps.origin.replace(/^https?:\/\//, '');

  function photosFor(v) {
    return deps.galleryPhotos(v).filter((p) => p && p.src && !/^\/images\/visitor\//.test(p.src) && deps.ownPhotoRe.test(String(p.src).split('?')[0]));
  }
  function linksOf(id) {
    try { return db.prepare('SELECT instagram_url, facebook_url FROM venue_links WHERE venue_id = ?').get(id) || {}; } catch (e) { return {}; }
  }
  const abs = (src) => (/^https?:\/\//.test(src) ? src : `${deps.origin}${src}`);
  const tracked = (url, campaign) => `${url}${url.includes('?') ? '&' : '?'}utm_source={platform}&utm_medium=social&utm_campaign=${encodeURIComponent(campaign)}`;

  function make(a) {
    const style = a.style === 'spotlight' ? 'spotlight' : a.style === 'list' ? 'list' : null;
    if (!style) throw new Error('style must be "list" or "spotlight"');
    const format = FORMATS[a.format] ? a.format : null;
    if (!format) throw new Error('format must be feed, story or pin');
    const title = clean(a.title, 70);
    if (title.length < 4) throw new Error('title: the search phrase people type, 4-70 characters (e.g. "Cheap eats in Squamish")');
    const ids = Array.isArray(a.listing_ids) ? [...new Set(a.listing_ids.filter((n) => Number.isInteger(n) && n > 0))] : [];
    if (style === 'spotlight' && ids.length !== 1) throw new Error('a spotlight is one listing: listing_ids: [id]');
    if (style === 'list' && (ids.length < 2 || ids.length > MAX_LISTINGS)) throw new Error(`a list needs 2-${MAX_LISTINGS} listing_ids`);
    const facts = {};
    for (const f of Array.isArray(a.facts) ? a.facts : []) {
      if (!f || !Number.isInteger(f.listing_id)) continue;
      const text = clean(f.text, 90);
      if (!text) continue;
      if (!isHttps(f.source_url)) throw new Error(`facts for listing ${f.listing_id}: source_url must be the business's own https page`);
      if (/[<>]/.test(text)) throw new Error('facts: no < or >');
      facts[f.listing_id] = { text, source: hostOf(f.source_url), source_url: f.source_url };
    }
    const today = deps.todayLocal();
    const campaign = clean(a.campaign, 40).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

    const picks = [], skipped = [];
    for (const id of ids) {
      const v = db.prepare('SELECT * FROM venues WHERE id = ?').get(id);
      if (!v || v.redirect_to) { skipped.push({ listing_id: id, reason: 'no such listing' }); continue; }
      const photos = photosFor(v);
      if (!photos.length) { skipped.push({ listing_id: id, name: v.name, reason: 'no real photo of its own on our site: pick another business' }); continue; }
      const links = linksOf(v.id);
      picks.push({ v, photos, town: deps.regionLabel(v.region) || v.region, url: deps.venueListingUrl(v), handle: igHandle(links.instagram_url), facebook: links.facebook_url || null, fact: facts[v.id] || null });
    }
    if (style === 'list' && picks.length < 2) return { ok: false, error: 'Fewer than 2 of those businesses have their own real photo on our site.', skipped };
    if (!picks.length) return { ok: false, error: 'That business has no real photo of its own on our site.', skipped };

    // Slides: cover, one per business (list) or one per photo (spotlight), end card.
    const slides = [];
    const first = picks[0];
    // The cover never repeats the next slide's photo: a list uses a business's second photo, or a mosaic of the place
    // photos when none has a second; a spotlight starts its place slides at photo 2 when it has 2 or more.
    const sub = clean(a.subtitle, 80) || (style === 'spotlight' ? `${first.v.name} · ${first.town}` : '');
    if (style === 'list') {
      const spare = picks.find((p) => p.photos.length > 1);
      slides.push(spare ? { kind: 'cover', photo: spare.photos[1], title, sub } : { kind: 'cover', grid: picks.slice(0, 4).map((p) => p.photos[0]), title, sub });
      for (const p of picks) slides.push({ kind: 'place', listing_id: p.v.id, photo: p.photos[0], name: p.v.name, town: p.town, fact: p.fact, handle: p.handle });
    } else {
      const p = first;
      slides.push({ kind: 'cover', photo: p.photos[0], title, sub });
      const rest = p.photos.length > 1 ? p.photos.slice(1, 1 + MAX_SPOTLIGHT_PHOTOS) : p.photos.slice(0, 1);
      rest.forEach((ph, i) => slides.push({ kind: 'place', listing_id: p.v.id, photo: ph, name: p.v.name, town: p.town, fact: i === 0 ? p.fact : null, handle: p.handle }));
    }
    slides.push({ kind: 'end' });

    const question = clean(a.closing_question, 80) || QUESTIONS[(picks.length + title.length) % QUESTIONS.length];
    const pinLines = picks.map((p) => `📍 ${p.v.name}, ${p.town}${p.handle ? ` ${p.handle}` : ''}${p.fact ? ` · ${p.fact.text}` : ''}`);
    const link = style === 'spotlight' ? tracked(first.url, campaign) : tracked(`${deps.origin}/`, campaign);
    const caption = [`${title} ✨`, '', ...pinLines, '', question, '', `${style === 'spotlight' ? 'Hours, menu and directions' : 'Hours, menus and directions for every spot'}: link in bio (${host})`].join('\n');

    const token = crypto.randomBytes(16).toString('hex');
    const payload = { style, format, title, slides, made: today, site: deps.siteName };
    const r = db.prepare('INSERT INTO assistant_posts (token, style, format, title, payload) VALUES (?, ?, ?, ?, ?)').run(token, style, format, title, JSON.stringify(payload));
    return { ok: true, ...describe(Number(r.lastInsertRowid), token, payload), caption,
      tag: picks.map((p) => ({ listing_id: p.v.id, name: p.v.name, instagram: p.handle, facebook_page: p.facebook, note: p.handle ? 'from our listing: open instagram.com/<handle> and confirm it is their live account before tagging' : 'no Instagram on our listing: find it or swap the business' })),
      location_tag: style === 'spotlight' ? `${first.v.name}, ${first.town}` : (new Set(picks.map((p) => p.town)).size === 1 ? first.town : deps.siteName.replace(' Roam', '')),
      links: picks.map((p) => ({ listing_id: p.v.id, name: p.v.name, url: tracked(p.url, campaign) })), main_link: link,
      photo_credits: picks.map((p) => ({ name: p.v.name, credits: [...new Set(p.photos.map((ph) => ph.credit || p.v.name))] })),
      facts_used: picks.filter((p) => p.fact).map((p) => ({ listing_id: p.v.id, name: p.v.name, text: p.fact.text, source_url: p.fact.source_url, checked: today })),
      skipped,
      reminders: ['Facts on slides are only the ones you passed with a source. Re-check them on the business’s own page today.', 'Add the photo tags (Tag people) on each business’s slide, plus the caption @handles.', 'Replace {platform} in links with instagram, facebook, tiktok, youtube or pinterest.'] };
  }

  function describe(id, token, payload) {
    const { w, h } = FORMATS[payload.format];
    const base = `${deps.origin}/assistant-posts/${token}`;
    const slides = payload.slides.map((s, i) => ({ n: i + 1, kind: s.kind, listing_id: s.listing_id || null, url: `${base}/${i + 1}` }));
    const files = slides.map((s) => `slide-${String(s.n).padStart(2, '0')}.png`);
    const shots = slides.map((s, i) => `chromium --headless=new --hide-scrollbars --force-device-scale-factor=1 --window-size=${w},${h} --virtual-time-budget=10000 --screenshot=${files[i]} "${s.url}"`);
    // Reel: 3 s a slide, 0.5 s crossfades, silent stereo track (Instagram wants audio), 30 fps H.264.
    const d = 3, x = 0.5;
    let chain = '', prev = '[0:v]';
    for (let i = 1; i < files.length; i++) { const out = i === files.length - 1 ? '[v]' : `[x${i}]`; chain += `${prev}[${i}:v]xfade=transition=fade:duration=${x}:offset=${(i * (d - x)).toFixed(1)}${out};`; prev = out; }
    const total = (files.length * d - (files.length - 1) * x).toFixed(1);
    const reel = `ffmpeg -y ${files.map((f) => `-loop 1 -t ${d} -i ${f}`).join(' ')} -f lavfi -t ${total} -i anullsrc=r=44100:cl=stereo -filter_complex "${chain.replace(/;$/, '')};[v]fps=30,scale=${w}:${h},format=yuv420p[vo]" -map "[vo]" -map ${files.length}:a -c:v libx264 -preset veryfast -crf 20 -c:a aac -shortest -movflags +faststart reel.mp4`;
    return { post_id: id, preview_url: base, size: `${w}x${h}`, format: payload.format, slides,
      render: { png: shots, video: payload.format === 'feed' ? null : reel, note: 'Run on your computer. If chromium is missing use google-chrome or a Playwright screenshot at the same size; wait for fonts. The video line is for story/reel format (feed carousels post as photos).' } };
  }

  function get(a) {
    const row = Number.isInteger(a.post_id) ? db.prepare('SELECT * FROM assistant_posts WHERE id = ?').get(a.post_id) : null;
    if (!row) throw new Error('no post with that id');
    return { ok: true, ...describe(row.id, row.token, JSON.parse(row.payload)) };
  }

  // --- the slide pages -------------------------------------------------------------------------------------------------
  const FONT = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Nunito:wght@600;700;800&display=block" rel="stylesheet">';
  function slideHtml(payload, s, n, total) {
    const { w, h } = FORMATS[payload.format];
    const story = payload.format === 'story';
    const big = Math.round(w / 10.5);
    const brand = `<div class="brand">${esc(payload.site)}</div>`;
    const pageNo = `<div class="no">${n}/${total}</div>`;
    let inner;
    if (s.kind === 'cover') {
      const bg = s.grid ? `<div class="grid n${s.grid.length}">${s.grid.map((ph) => `<img src="${esc(abs(ph.src))}" alt="">`).join('')}</div>`
        : `<img class="ph" src="${esc(abs(s.photo.src))}" alt="">`;
      inner = `${bg}<div class="shade"></div>${brand}
        <div class="cover"><h1>${esc(s.title)}</h1>${s.sub ? `<p>${esc(s.sub)}</p>` : ''}<div class="swipe">Swipe ›</div></div>
        <div class="credit">${s.grid ? 'Photos: courtesy of the businesses' : `Photo: ${esc(s.photo.credit || 'courtesy of the business')}`}</div>`;
    } else if (s.kind === 'place') {
      inner = `<img class="ph" src="${esc(abs(s.photo.src))}" alt=""><div class="shade low"></div>${brand}${pageNo}
        <div class="card"><h2>${esc(s.name)}</h2><div class="town">📍 ${esc(s.town)}${s.handle ? ` · ${esc(s.handle)}` : ''}</div>
        ${s.fact ? `<div class="fact">${esc(s.fact.text)}</div>` : ''}</div>
        <div class="credit">Photo: ${esc(s.photo.credit || s.name)}</div>`;
    } else {
      inner = `<div class="end"><div class="brand2">${esc(payload.site)}</div><h2>Hours, menus and<br>directions for every spot.</h2>
        <p>Free. No sign-up. Updated by the businesses.</p><div class="pill">Link in bio</div><div class="url">${esc(host)}</div></div>`;
    }
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>${esc(payload.title)} ${n}/${total}</title>${FONT}
<style>/* ${story ? 'story safe areas' : 'full frame'} */*{margin:0;padding:0;box-sizing:border-box}html,body{width:${w}px;height:${h}px;overflow:hidden;background:${C.deep}}
body{position:relative;font-family:'Nunito',sans-serif;color:${C.cream}}
.ph{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.grid{position:absolute;inset:0;display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:1fr;gap:6px;background:${C.deep}}
.grid img{width:100%;height:100%;object-fit:cover;min-height:0}.grid.n2{grid-template-columns:1fr}.grid.n3 img:first-child{grid-column:span 2}
.shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(22,63,63,.35) 0%,rgba(22,63,63,.15) 35%,rgba(22,63,63,.85) 100%)}
.shade.low{background:linear-gradient(180deg,rgba(22,63,63,.25) 0%,rgba(0,0,0,0) 30%,rgba(0,0,0,0) 55%,rgba(22,63,63,.9) 100%)}
.brand{position:absolute;top:${Math.round(h * (story ? 0.075 : 0.035))}px;left:${Math.round(w * 0.06)}px;font-weight:800;font-size:${Math.round(w * 0.032)}px;letter-spacing:.14em;text-transform:uppercase;color:${C.gold};text-shadow:0 2px 10px rgba(0,0,0,.5)}
.no{position:absolute;top:${Math.round(h * (story ? 0.075 : 0.035))}px;right:${Math.round(w * 0.06)}px;font-weight:800;font-size:${Math.round(w * 0.03)}px;background:rgba(22,63,63,.75);padding:6px 16px;border-radius:30px}
.cover{position:absolute;left:${Math.round(w * 0.06)}px;right:${Math.round(w * (story ? 0.16 : 0.06))}px;bottom:${Math.round(h * (story ? 0.24 : 0.1))}px}
.cover h1{font-family:'Fraunces',serif;font-weight:700;font-size:${big}px;line-height:1.04;text-shadow:0 4px 24px rgba(0,0,0,.45)}
.cover p{margin-top:24px;font-size:${Math.round(w * 0.042)}px;font-weight:700}
.swipe{display:inline-block;margin-top:34px;background:${C.gold};color:${C.deep};font-weight:800;font-size:${Math.round(w * 0.037)}px;padding:14px 34px;border-radius:50px}
.card{position:absolute;left:${Math.round(w * 0.06)}px;right:${Math.round(w * (story ? 0.16 : 0.06))}px;bottom:${Math.round(h * (story ? 0.24 : 0.075))}px;border-left:10px solid ${C.gold};padding-left:28px}
.card h2{font-family:'Fraunces',serif;font-weight:700;font-size:${Math.round(w * 0.075)}px;line-height:1.05;text-shadow:0 3px 18px rgba(0,0,0,.5)}
.town{margin-top:14px;font-size:${Math.round(w * 0.038)}px;font-weight:800}
.fact{margin-top:18px;font-size:${Math.round(w * 0.04)}px;font-weight:700;background:rgba(22,63,63,.8);display:inline-block;padding:10px 18px;border-radius:14px}
.credit{position:absolute;${story ? `left:${Math.round(w * 0.06)}px;bottom:${Math.round(h * 0.2)}px` : `right:${Math.round(w * 0.04)}px;bottom:${Math.round(h * 0.022)}px`};font-size:${Math.round(w * 0.022)}px;opacity:.88;text-shadow:0 1px 6px rgba(0,0,0,.7)}
.end{position:absolute;inset:0;background:${C.teal};display:flex;flex-direction:column;justify-content:center;padding:0 ${Math.round(w * 0.08)}px}
.brand2{font-weight:800;font-size:${Math.round(w * 0.04)}px;letter-spacing:.14em;text-transform:uppercase;color:${C.gold}}
.end h2{font-family:'Fraunces',serif;font-weight:700;font-size:${Math.round(w * 0.085)}px;line-height:1.06;margin:34px 0}
.end p{font-size:${Math.round(w * 0.045)}px;font-weight:700;opacity:.92}
.pill{align-self:flex-start;margin-top:60px;background:${C.gold};color:${C.deep};font-weight:800;font-size:${Math.round(w * 0.05)}px;padding:22px 44px;border-radius:60px}
.url{margin-top:30px;font-weight:800;font-size:${Math.round(w * 0.042)}px;color:${C.gold}}
</style></head><body>${inner}</body></html>`;
  }

  function previewHtml(payload, token) {
    const { w, h } = FORMATS[payload.format];
    const scale = 0.32;
    const frames = payload.slides.map((s, i) => `<iframe src="/assistant-posts/${token}/${i + 1}" width="${w}" height="${h}" style="transform:scale(${scale});transform-origin:0 0;border:0" loading="lazy"></iframe>`)
      .map((f) => `<div style="width:${Math.round(w * scale)}px;height:${Math.round(h * scale)}px;overflow:hidden;border-radius:10px;flex:none">${f}</div>`).join('');
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>${esc(payload.title)}</title></head>
<body style="font-family:sans-serif;background:#eee;padding:20px"><h1 style="font-size:20px">${esc(payload.title)} <small>(${payload.style}, ${payload.format}, made ${esc(payload.made)})</small></h1>
<div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:14px">${frames}</div></body></html>`;
  }

  // GET /assistant-posts/<token>[/<n>]; true when handled.
  function handlePublic(req, res, pathname, method) {
    const m = /^\/assistant-posts\/([a-f0-9]{32})(?:\/(\d{1,2}))?\/?$/.exec(pathname);
    if (!m) return false;
    if (method !== 'GET' && method !== 'HEAD') { res.writeHead(405, { Allow: 'GET' }); res.end(); return true; }
    const row = db.prepare(`SELECT * FROM assistant_posts WHERE token = ? AND created_at >= datetime('now', '-${KEEP_DAYS} days')`).get(m[1]);
    const head = { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'private, max-age=300', 'Referrer-Policy': 'no-referrer' };
    if (!row) { res.writeHead(404, { ...head, 'Cache-Control': 'no-store' }); res.end(method === 'HEAD' ? '' : 'Not found (links last 30 days).'); return true; }
    const payload = JSON.parse(row.payload);
    let html;
    if (m[2]) {
      const n = Number(m[2]);
      const s = payload.slides[n - 1];
      if (!s) { res.writeHead(404, { ...head, 'Cache-Control': 'no-store' }); res.end('No such slide.'); return true; }
      html = slideHtml(payload, s, n, payload.slides.length);
    } else html = previewHtml(payload, m[1]);
    res.writeHead(200, head);
    res.end(method === 'HEAD' ? '' : html);
    return true;
  }

  const TOOLS = [
    {
      name: 'make_post',
      description: 'Make a ready-to-post set of slides from our listings\' OWN real photos (never stock or visitor photos): style "list" (cover + one slide per business + end card, 2-8 businesses) or "spotlight" (one business, cover + up to 5 of its photos + end card). format: "feed" 1080x1350 (Instagram/Facebook/TikTok photo carousel), "story" 1080x1920 (story, Reel, Short, TikTok video), "pin" 1000x1500 (Pinterest). Only facts you pass (with the business\'s own https source, checked today) appear on slides. Returns slide links, the commands to turn them into PNGs (and a video for story/pin), a caption draft, the handles to tag and tracked links. Businesses without their own photo are skipped: pick others.',
      inputSchema: { type: 'object', properties: {
        style: { type: 'string', enum: ['list', 'spotlight'] },
        format: { type: 'string', enum: ['feed', 'story', 'pin'] },
        title: { type: 'string', description: 'The search phrase people type, e.g. "Cheap eats in Squamish" (4-70 characters). Becomes the cover and the first caption line.' },
        subtitle: { type: 'string', description: 'Optional short line under the title.' },
        listing_ids: { type: 'array', items: { type: 'integer' }, description: 'List: 2-8 ids in slide order. Spotlight: exactly 1.' },
        facts: { type: 'array', items: { type: 'object', properties: { listing_id: { type: 'integer' }, text: { type: 'string', description: 'Up to 90 characters, e.g. "Tacos $4 on Tuesdays".' }, source_url: { type: 'string', description: 'The business\'s own page you checked today.' } }, required: ['listing_id', 'text', 'source_url'] } },
        closing_question: { type: 'string' },
        campaign: { type: 'string', description: 'Short tag for the tracked links, e.g. "cheap-eats-squamish".' },
      }, required: ['style', 'format', 'title', 'listing_ids'], additionalProperties: false },
    },
    {
      name: 'get_post',
      description: 'Get a post you made again (slide links, render commands), by post_id. Links last 30 days.',
      inputSchema: { type: 'object', properties: { post_id: { type: 'integer' } }, required: ['post_id'], additionalProperties: false },
      annotations: { readOnlyHint: true },
    },
  ];

  return { TOOLS, tools: { make_post: make, get_post: get }, handlePublic, igHandle, FORMATS };
}

module.exports = { createPostMaker, igHandle, FORMATS };
