// Kin of the Day — the page. Pure logic lives in kin-logic.js.
import * as L from './kin-logic.js';

const $ = (id) => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function el(name, attrs, parent, text) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  parent.appendChild(e);
  return e;
}

const FONT = 'system-ui,-apple-system,"Segoe UI",sans-serif';
const d = (p) => `M${p[0]} C${p[1]} ${p[2]} ${p[3]}`;

// Shrink a line of the drawing's text until it fits across the drawing.
function fit(t) {
  const w = t.getComputedTextLength(), room = L.W - 40;
  if (w > room) t.setAttribute('font-size', parseFloat(t.getAttribute('font-size')) * room / w);
  return t;
}

// k grows the labels on a narrow screen (L.textScale); the Save copy is drawn at k = 1.
function draw(pool, key, k = 1) {
  const kk = Math.min(k, 1.6);
  const g = L.layout(pool, key), s = pool.species[g.today];
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  const faint = `hsl(${g.hue} 25% ${dark ? 40 : 72}%)`, bold = `hsl(${(g.hue + 180) % 360} 70% ${dark ? 65 : 38}%)`;
  const ink = dark ? '#e9eef2' : '#16202a', ink2 = dark ? '#93a0ab' : '#66727d', bg = dark ? '#121615' : '#fbfaf7';
  const svg = $('art');
  svg.replaceChildren();
  svg.setAttribute('viewBox', `0 0 ${L.W} ${L.H}`);
  // the page's font, written on the drawing itself: a saved copy has no page around it
  svg.setAttribute('font-family', FONT);
  el('rect', { width: L.W, height: L.H, fill: bg }, svg);
  // The axis ages and our clade names, in one group that is painted after today's line, each
  // ringed in the background. Painted under it, today's line ran through some label's letters
  // on 83 of 100 days at 390px (Amniota, Vertebrata, '100 million years ago'...).
  const labels = document.createElementNS(NS, 'g');
  for (const [a, v] of Object.entries({ class: 'labels', stroke: bg, 'stroke-width': 4.5 * k, 'stroke-linejoin': 'round', 'paint-order': 'stroke' })) labels.setAttribute(a, v);
  // the time axis, a few round ages, on the left margin
  for (const a of [1, 10, 100, 500, 1000, 2000]) {
    const y = L.yOf(a);
    el('line', { x1: 20, x2: L.W - 20, y1: y, y2: y, stroke: ink2, 'stroke-opacity': 0.18, 'stroke-dasharray': '2 6' }, svg);
    el('text', { x: 24, y: y - 4 * k, fill: ink2, 'font-size': 15 * k }, labels, a >= 1000 ? `${a / 1000} billion years ago` : `${a} million years ago`);
  }
  // 'now' sits on whichever margin today's tip leaves free
  const tipX = g.branches[g.today].p[3][0], nowLeft = tipX > L.W * 0.3;
  el('text', { x: nowLeft ? 24 : L.W - 24, y: g.top - 14, fill: ink2, 'font-size': 15 * k, 'text-anchor': nowLeft ? 'start' : 'end', class: 'key' }, svg, 'now');
  for (const b of g.branches) if (!b.today) el('path', { d: d(b.p), fill: 'none', stroke: faint, 'stroke-width': 1.4, 'data-i': b.i }, svg);
  // our line: from today's split up to us
  el('line', { x1: g.cx, x2: g.cx, y1: g.split, y2: g.top, stroke: ink, 'stroke-width': 4, 'stroke-linecap': 'round' }, svg);
  el('line', { x1: g.cx, x2: g.cx, y1: g.bottom, y2: g.split, stroke: ink, 'stroke-width': 4, 'stroke-opacity': 0.35 }, svg);
  // every dated split gets its dot; a name only where it clears the one above it
  let lastY = -Infinity;
  for (const [j, o] of g.ours.entries()) {
    el('circle', { cx: g.cx, cy: o.y, r: 4, fill: ink, 'data-dot': L.dotId({ side: 'ours', k: j }) }, svg);
    if (o.y - lastY < 14 * k) continue;
    el('text', { x: g.cx + 9 * k, y: o.y + 4 * k, fill: ink2, 'font-size': 12 * k }, labels, o.name);
    lastY = o.y;
  }
  const t = g.branches[g.today];
  el('path', { d: d(t.p), fill: 'none', stroke: bold, 'stroke-width': 5, 'stroke-linecap': 'round' }, svg);
  svg.appendChild(labels);
  for (const [j, c] of g.clades.entries()) el('circle', { cx: c.at[0], cy: c.at[1], r: 3.5, fill: bold, 'data-dot': L.dotId({ side: 'theirs', k: j }) }, svg);
  el('circle', { cx: g.cx, cy: g.split, r: 9, fill: bold, stroke: bg, 'stroke-width': 3, 'data-dot': 'split' }, svg);
  const tip = t.p[3], anchor = tip[0] > L.W * 0.75 ? 'end' : tip[0] < L.W * 0.25 ? 'start' : 'middle';
  el('text', { x: tip[0], y: g.top - 14, fill: bold, 'font-size': 22 * kk, 'font-weight': 700, 'text-anchor': anchor, class: 'key' }, svg, s.common);
  el('text', { x: g.cx, y: g.top - 14 - 30 * kk, fill: ink, 'font-size': 22 * kk, 'font-weight': 700, 'text-anchor': 'middle', class: 'key' }, svg, 'you');
  const head = fit(el('text', { x: L.W / 2, y: L.H - 50, fill: ink, 'font-size': 26 * kk, 'font-weight': 700, 'text-anchor': 'middle' }, svg,
    `You and the ${s.common}: ${L.fmtAge(s.age)}`));
  const foot = fit(el('text', { x: L.W / 2, y: L.H - 22, fill: ink2, 'font-size': 14 * k, 'text-anchor': 'middle' }, svg,
    `Kin of the Day · ${key} · ${pool.species.length} species, each split dated by TimeTree, the tree from Open Tree of Life`));
  // Both lines grow with k and fit() shrinks each by its own length, so at some widths (a
  // 340-355px drawing: 375-390px phones) the headline's box ran 1.1-1.5 units into the
  // credit line's. Measured, not guessed: lift the headline clear of whatever the credit is.
  const hb = head.getBBox(), fb = foot.getBBox(), over = hb.y + hb.height + 2 - fb.y;
  if (over > 0) head.setAttribute('y', L.H - 50 - over);
  svg.dataset.ink = ink;
  return { g, s };
}

function words(pool, key, g, s) {
  const named = s.theirs.filter(Boolean), theirs = named.length ? named.join(' → ') : '(Open Tree names no clade on its side)';
  const between = g.between.length ? g.between.slice().reverse().join(' → ') : '';
  const raised = s.age !== s.tt
    ? `<p class="note">TimeTree's own median for this pair is ${L.fmtAge(s.tt)}, younger than a split nearer to us, which cannot be; the page uses ${L.fmtAge(s.age)}, the oldest age above it.</p>` : '';
  const ci = s.ci ? ` (95% interval ${Math.round(s.ci[0])}–${Math.round(s.ci[1])} Mya, from ${s.studies} studies)` : '';
  $('words').innerHTML = `
    <h2>The ${esc(s.common)} <i>${esc(s.sci)}</i></h2>
    <p class="big">You last shared an ancestor <b>${L.fmtAge(s.age)} ago</b>: ${esc(L.ancestor(s))}.</p>${look(s)}
    <p>If the Earth's 4.54 billion years were one calendar year, that ancestor lived on <b>${L.earthDate(s.age)}</b>.</p>
    <p><b>Its line since then</b>: ${esc(theirs)}.</p>
    ${between ? `<p><b>Yours</b>: ${esc(between)} → you.</p>` : ''}
    <p class="note">TimeTree median${esc(ci)}.</p>${raised}`;
}

// What it looks like: Wikipedia's lead picture (free licences only, build.py) with its
// credit, and the article. A species with no article of its own links where its genus's
// name leads (Paramecium; Monosiga redirects to all choanoflagellates), and says so.
const readOn = (s, w = s.wiki) => w.genus
  ? `<i>${esc(s.sci)}</i> has no article of its own: <a id="wiki" href="${esc(w.page)}">read about ${esc(w.title)} on Wikipedia →</a>`
  : `<a id="wiki" href="${esc(w.page)}">Read about the ${esc(s.common)} on Wikipedia →</a>`;
function look(s) {
  const w = s.wiki;
  if (!w) return '';
  const read = readOn(s);
  const im = w.img;
  if (!im) return `<p class="note">${read}</p>`;
  const by = im.artist ? `${esc(im.artist.length > 80 ? im.artist.slice(0, 79) + '…' : im.artist)}, ` : '';
  const lic = im.license_url ? `<a href="${esc(im.license_url)}">${esc(im.license)}</a>` : esc(im.license);
  return `<figure id="look"><img src="${esc(im.src)}" width="${im.w}" height="${im.h}" alt="The ${esc(s.common)}" referrerpolicy="no-referrer">
    <figcaption>Photo: ${by}${lic}, via <a href="${esc(im.filepage)}">Wikimedia Commons</a>. ${read}</figcaption></figure>`;
}

// A picture that does not arrive (Wikimedia down, a bad connection, a blocker) left a grey
// box the size of a photo, credited to someone, with its alt text in the corner. Drop it and
// keep the article link, as for a species with no free picture.
function unbroken(fig, s) {
  const img = fig && fig.querySelector('img');
  if (!img) return;
  const drop = () => fig.replaceWith(Object.assign(document.createElement('p'), { className: 'note', innerHTML: readOn(s) }));
  if (img.complete && !img.naturalWidth) drop(); else img.addEventListener('error', drop);
}

const shift = L.addDays;

// "Fri, Dec 4", read in UTC because the key is a date, not a moment
const nice = (key) => new Date(key + 'T00:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
// The finder's own, shorter: 100 options have to fit a 320px phone beside a 29-character
// common name ("sleeping-sickness trypanosome"), and the weekday costs 34 of the 73px that
// put the longest option past the box. The prose above the chart keeps the weekday.
const niceShort = (key) => new Date(key + 'T00:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });

// A tap (or, with a mouse, a hover) on a faint line names its species and links to its day;
// on a dot, it names that clade (the drawing labels only the dots that have room).
// The pick lives outside the drawing, so Save and the redraws never carry it.
const HINT = 'Tap a faint line to see which species it is, or a dot to name it.';
function picker(pool, key, g, here) {  // g: the day's layout, which the redraws never change; here: its species
  const svg = $('art'), out = $('pick');
  let on = null;  // a line's index, or a dot
  const same = (a, b) => a === b || (a && b && typeof a === 'object' && typeof b === 'object' && L.dotId(a) === L.dotId(b));
  const show = (pick) => {
    for (const p of svg.querySelectorAll('path.picked')) { p.classList.remove('picked'); p.removeAttribute('style'); }
    for (const c of svg.querySelectorAll('circle.picked')) { c.classList.remove('picked'); c.setAttribute('r', c.dataset.r); }
    on = pick;
    if (pick === null) { out.innerHTML = HINT; return; }
    if (typeof pick === 'object') {
      const c = svg.querySelector(`circle[data-dot="${L.dotId(pick)}"]`);
      if (c) { c.classList.add('picked'); c.dataset.r = c.getAttribute('r'); c.setAttribute('r', +c.dataset.r * 1.8); }
      out.innerHTML = L.dotLine(g, here, pick);
      return;
    }
    const i = pick, p = svg.querySelector(`path[data-i="${i}"]`);
    // in ink, not today's colour, and lifted above the other faint lines (still under ours)
    if (p) { p.classList.add('picked'); p.style.stroke = svg.dataset.ink; p.style.strokeWidth = 2.5; svg.insertBefore(p, svg.querySelector('line[stroke-width="4"]')); }
    const s = pool.species[i], today = L.dayKey(), day = L.dayOf(pool.species.length, i, today);
    const when = day === today ? 'today' : nice(day);
    out.innerHTML = `<b>${esc(s.common)}</b> <i>${esc(s.sci)}</i>: you last shared an ancestor ${L.fmtAge(s.age)} ago. `
      + (day === key ? `This page is its day.` : `<a href="?d=${day}">Its day: ${when} →</a>`);
  };
  const at = (e) => {
    const r = svg.getBoundingClientRect(), u = L.W / r.width, x = (e.clientX - r.left) * u, y = (e.clientY - r.top) * u;
    return L.pick(g, x, y, 12 * u, 22 * u);  // reaches in screen px
  };
  svg.addEventListener('click', (e) => show(at(e)));
  svg.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { const p = at(e); if (!same(p, on)) show(p); } });
  show(null);
  return () => { if (on !== null) show(on); };  // after a redraw, mark the pick again
}

// Look a species up by name: every one A to Z, each with the first day from today that shows
// it, and choosing one goes there. Days count from today, like the tap's link, not this page.
function finder(pool, key, met) {
  const sel = $('find'), today = L.dayKey(), mine = L.pickIndex(pool.species.length, key);
  // A closed <select> cuts an option too wide for it with no sign, and the widest option is
  // a pick away rather than on screen, so nobody sees it until they open the list. The
  // longest common name here ("sleeping-sickness trypanosome") is 222px at 16px, and its
  // day costs another 61px, which does not fit a 320px phone. Shrinking the text is not
  // available: bin/audit refuses a form control under 16px, because iPhone Safari zooms
  // into one on tap. So on a narrow screen the day is dropped and the name kept.
  //
  // MEASURED, not a breakpoint. A width chosen by hand would be right for today's hundred
  // names and wrong for the next one added, and it would sit in the gap between the two
  // gates that watch this (narrow-reflow at 320 and 360, the phone shot at 390) rather than
  // where the text actually stops fitting. This asks the box.
  const rows = L.finder(pool.species, today);
  for (const r of rows) {
    // this page's own species stays put: its entry says so, and choosing it goes nowhere
    const here = r.i === mine, o = new Option('', here ? key : r.day);
    o.dataset.i = r.i;
    o.dataset.name = r.name;
    o.dataset.met = met.has(L.slug(pool.species[r.i])) ? '✓ ' : '';
    o.dataset.suffix = here ? 'this page' : r.day === today ? 'today' : niceShort(r.day);
    sel.add(o);
  }
  const ruler = document.createElement('canvas').getContext('2d');
  // The widest the list can ever be, not the widest it happens to be today: the longest
  // name crossed with the widest month-and-day the calendar can make. Otherwise the layout
  // would change under a visitor as the dates roll on, and a gate would pass in November
  // and fail in May.
  const widest = (full) => {
    const cs = getComputedStyle(sel);
    ruler.font = [cs.fontStyle, cs.fontVariant, cs.fontWeight, cs.fontSize + '/' + cs.lineHeight, cs.fontFamily].join(' ');
    let w = 0;
    for (const o of sel.options) {
      if (!o.dataset.name) continue;
      const name = '✓ ' + o.dataset.name;  // as if met: the layout must not change as the count grows
      if (!full) { w = Math.max(w, ruler.measureText(name).width); continue; }
      for (const tail of [o.dataset.suffix, 'May 28'])
        w = Math.max(w, ruler.measureText(`${name} · ${tail}`).width);
    }
    return w;
  };
  const relabel = () => {
    const cs = getComputedStyle(sel);
    // the dropdown arrow eats room the padding does not describe; 16px on this engine
    const box = sel.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 16;
    const full = widest(true) <= box - 4;
    for (const o of sel.options) {
      if (!o.dataset.name) continue;
      o.textContent = o.dataset.met + (full ? `${o.dataset.name} · ${o.dataset.suffix}` : o.dataset.name);
    }
  };
  relabel();
  addEventListener('resize', relabel);
  sel.addEventListener('change', () => { if (sel.value && sel.value !== key) location.href = `?d=${sel.value}`; });
}

// Kin you have met: every species whose day this browser has opened, ticked in the finder and
// counted under it, so a daily visitor sees how far through the hundred they are. It lives in
// this browser alone (nothing is sent anywhere); where storage is refused (a locked-down or
// private window) the line stays hidden and the finder carries no ticks.
const MET = 'kin-met';
function meet(pool, s) {
  let met;
  try {
    met = L.metAdd(L.metRead(localStorage.getItem(MET), pool.species.map(L.slug)), L.slug(s));
    localStorage.setItem(MET, JSON.stringify(met));
  } catch (_) { return new Set(); }
  $('met').textContent = `${L.metLine(met.length, pool.species.length)} ${met.length < pool.species.length ? 'Each one you have opened is ticked in the list. ' : ''}Only this browser keeps the count.`;
  $('metrow').removeAttribute('hidden');
  return new Set(met);
}

// Save is a PNG, not the SVG: neither Photos on an iPhone nor an Android gallery opens an
// SVG, so on a phone the old download was a file nothing would show. SCALE x the drawing
// (3000 x 3750) still prints sharp at A4.
const SCALE = 3;
async function toPng(svg) {
  svg.setAttribute('width', L.W); svg.setAttribute('height', L.H);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: L.W * SCALE, height: L.H * SCALE });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('no PNG'))), 'image/png'));
  } finally { URL.revokeObjectURL(url); }
}

async function main() {
  const res = await fetch('data/pool.json');
  if (!res.ok) throw new Error(`the species list answered ${res.status}`);
  const pool = await res.json();
  // The controls wait hidden in the markup: before the list arrives, before, after and Save
  // led nowhere and the finder was empty. Shown before the finder, which measures its box.
  for (const id of ['prev', 'next', 'save', 'sharerow', 'findrow']) $(id).removeAttribute('hidden');
  const q = new URLSearchParams(location.search).get('d');
  const key = L.validDay(q) || L.dayKey();
  // an impossible day (a typo, 2026-02-30) opens today, and the address stops naming it
  if (q !== null && key !== q) history.replaceState(null, '', location.pathname);
  const scale = () => L.textScale($('art').getBoundingClientRect().width);
  let k = scale();
  const { g, s } = draw(pool, key, k);
  words(pool, key, g, s);
  unbroken($('look'), s);
  const remark = picker(pool, key, g, s);
  finder(pool, key, meet(pool, s));
  // the words can bring a scrollbar, which narrows the drawing after its first draw
  if (Math.abs(scale() - k) > 0.01) draw(pool, key, (k = scale())), remark();
  $('prev').href = `?d=${shift(key, -1)}`;
  $('next').href = `?d=${shift(key, 1)}`;
  $('today').hidden = key === L.dayKey();
  // ← and → step the days, as the two links do (never inside the species list)
  addEventListener('keydown', (e) => {
    const n = L.dayStep(e);
    if (n) e.preventDefault(), (location.href = $(n < 0 ? 'prev' : 'next').href);
  });
  $('art').setAttribute('aria-label', L.artLabel(s, key));
  // a phone turned sideways, or a window resized, redraws at the new label size
  // (watching the drawing, not the window: a scrollbar appearing narrows it too)
  new ResizeObserver(() => { const n = scale(); if (Math.abs(n - k) > 0.01) draw(pool, key, (k = n)), remark(); }).observe($('art'));
  // The link to send is the species' own page (k/<slug>/, build_share.mjs), whose preview
  // names it; ?d= here would unfurl as the same card every day. A phone gets its share
  // sheet, a desktop the clipboard; the href itself is the link for a long-press or Copy.
  const share = $('share');
  share.href = L.shareHref(s, key);
  share.onclick = async (e) => {
    const url = share.href, said = $('shared');
    const touch = matchMedia('(pointer: coarse)').matches;
    if (touch && navigator.share) {
      e.preventDefault();
      try { await navigator.share({ title: `You and the ${s.common}`, text: `You and the ${s.common}: ${L.fmtAge(s.age)}`, url }); } catch (_) { /* dismissed */ }
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      e.preventDefault();
      try { await navigator.clipboard.writeText(url); said.textContent = 'Link copied.'; }
      catch (_) { said.textContent = `Copy this link: ${url}`; }
    }
  };
  $('save').onclick = async () => {
    draw(pool, key, 1);
    const svg = $('art').cloneNode(true);
    draw(pool, key, k);
    remark();
    const png = await toPng(svg);
    const file = new File([png], `kin-${key}.png`, { type: png.type });
    // a phone keeps a picture through its share sheet ("Save Image"); a desktop downloads it
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: `You and the ${s.common}` }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
    a.click();
  };
  document.body.dataset.ready = key;
}

// Without the species list there is no day to draw, and every control leads nowhere: before,
// after and Save went to '#' or did nothing, under an empty drawing and 'Failed to fetch'.
// Hide them, say it in words a visitor can act on, and try again on a tap or when the
// device gets its connection back.
main().catch((e) => {
  // setAttribute, not .hidden: an <svg> is not an HTMLElement and has no such property
  for (const id of ['art', 'pick', 'sharerow', 'findrow', 'metrow', 'prev', 'next', 'save']) $(id).setAttribute('hidden', '');
  $('words').innerHTML = `<p class="big" id="failed">The day's species did not load${navigator.onLine === false ? ': this device is offline' : ''}.</p>
    <p><button id="retry" type="button">Try again</button></p><p class="note">(${esc(e.message)})</p>`;
  $('retry').onclick = () => location.reload();
  addEventListener('online', () => location.reload(), { once: true });
  document.body.dataset.ready = 'error';
});
