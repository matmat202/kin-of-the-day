// node site/kin-logic.test.mjs — the page's logic against the shipped pool. LOGIC=<path>
// swaps in a mutant (test/plant.sh). Exit 1 on any failure.
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const L = await import(pathToFileURL(resolve(process.env.LOGIC || join(here, 'kin-logic.js'))).href);
const pool = JSON.parse(readFileSync(join(here, 'data/pool.json'), 'utf8'));
const N = pool.species.length;
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL', msg); } };
const keyAt = (i) => new Date(Date.UTC(2026, 10, 1) + i * 864e5).toISOString().slice(0, 10);

// --- the daily sequence -----------------------------------------------------------------
ok(L.dayIndex(L.EPOCH) === 0 && L.dayIndex('2026-11-11') === 10 && L.dayIndex('2027-11-01') === 365, 'dayIndex counts days');
ok(L.dayIndex('2027-03-15') - L.dayIndex('2027-03-13') === 2, 'dayIndex across the DST change');
// 61 and 67 are the first cycles whose deck opens on the previous cycle's last species, so
// the swap runs there and nowhere in the first two years
for (const c of [-1, 0, 1, 2, 7, 61, 67]) {
  const seen = new Set();
  for (let k = 0; k < N; k++) seen.add(L.pickIndex(N, keyAt(c * N + k)));
  ok(seen.size === N, `cycle ${c}: every species exactly once (${seen.size}/${N})`);
}
let runs = 0;
for (let i = -N; i < 12 * N; i++) if (L.pickIndex(N, keyAt(i)) === L.pickIndex(N, keyAt(i + 1))) runs++;
for (const c of [61, 67]) for (let i = c * N - 2; i < c * N + 2; i++) if (L.pickIndex(N, keyAt(i)) === L.pickIndex(N, keyAt(i + 1))) runs++;
ok(runs === 0, `no species two days running, cycle boundaries included (${runs} repeats)`);
// small decks collide at cycle boundaries often, so the swap and the pre-epoch days get exercised
let small = 0, smallBoundary = 0;
for (let n = 2; n <= 9; n++) for (let i = -40 * n; i < 40 * n; i++) {
  if (L.pickIndex(n, keyAt(i)) === L.pickIndex(n, keyAt(i + 1))) small++;
  if ((i + 1) % n === 0) smallBoundary++;
}
ok(small === 0 && smallBoundary > 100, `small decks: no repeats across ${smallBoundary} boundaries (${small} repeats)`);
// from 3 up the deck is shuffled; only 2 alternates
ok(new Set(Array.from({ length: 20 }, (_, c) => [0, 1, 2].map((k) => L.pickIndex(3, keyAt(3 * c + k))).join())).size > 1, 'a deck of 3 is shuffled, not cycled');
const order = (c) => Array.from({ length: N }, (_, k) => L.pickIndex(N, keyAt(c * N + k))).join();
ok(order(0) !== order(1) && order(1) !== order(2) && order(-1) !== order(0), 'each cycle has its own order');
ok(new Set([0, 1, 2, 3, 4].map((i) => L.pickIndex(N, keyAt(i)))).size === 5, 'consecutive days differ');
ok(L.pickIndex(N, '2026-11-03') === L.pickIndex(N, '2026-11-03'), 'a day is stable');

// --- words and numbers --------------------------------------------------------------------
ok(L.fmtAge(6.45) === '6.5 million years', 'fmtAge small: ' + L.fmtAge(6.45));
ok(L.fmtAge(89.48) === '89.5 million years', 'fmtAge under 100');
ok(L.fmtAge(318.8) === '319 million years', 'fmtAge hundreds');
ok(L.fmtAge(1455.3) === '1.46 billion years', 'fmtAge billions: ' + L.fmtAge(1455.3));
// earthDate against an independent reading: a non-leap year's real calendar
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
let bad = 0;
for (let a = 4539; a > 60; a -= 7.3) {
  const t = new Date(Date.UTC(2025, 0, 1) + (1 - a / L.EARTH) * 365 * 864e5);
  if (L.earthDate(a) !== `${MON[t.getUTCMonth()]} ${t.getUTCDate()}`) { bad++; if (bad < 3) console.log('  ', a, L.earthDate(a), MON[t.getUTCMonth()], t.getUTCDate()); }
}
ok(bad === 0, `earthDate matches the real 2025 calendar (${bad} off)`);
ok(L.earthDate(L.EARTH) === 'Jan 1', 'the Earth forms on Jan 1');
ok(L.earthDate(1455.3) === 'Sep 5', 'eukaryotes: ' + L.earthDate(1455.3));
ok(L.earthDate(6.5) === 'Dec 31, 11:27 am', 'chimp split: ' + L.earthDate(6.5));
ok(L.earthDate(0.0001) === 'Dec 31, 11:59 pm', 'now is the last minute: ' + L.earthDate(0.0001));
ok(L.earthDate(5.9) === 'Dec 31, 12:36 pm', 'just after noon is pm: ' + L.earthDate(5.9));
ok(L.earthDate(12) === 'Dec 31, 12:50 am', 'early on Dec 31: ' + L.earthDate(12));
const chimp = pool.species.find((s) => s.sci === 'Pan troglodytes'), dog = pool.species.find((s) => s.sci === 'Canis lupus');
ok(L.ancestor(dog) === 'an ancestor within the Boreoeutheria' || L.ancestor(dog) === 'the first of the Boreoeutheria', 'ancestor wording');
ok(L.ancestor({ named: true, mrca: 'X' }) === 'the first of the X' && L.ancestor({ named: false, mrca: 'X' }) === 'an ancestor within the X', 'named vs unnamed ancestor');

// --- the drawing --------------------------------------------------------------------------
ok(L.yOf(0) === 150, 'the present is at the top');
const ys = [0, 1, 6.5, 89, 720, 1455, 2000].map(L.yOf);
ok(ys.every((y, i) => i === 0 || y > ys[i - 1]), 'older is lower on the page');
let geomBad = 0, orderBad = 0, oursBad = 0, cladeBad = 0;
for (let i = 0; i < 3 * N; i++) {
  const key = keyAt(i), g = L.layout(pool, key), s = pool.species[g.today];
  if (g.today !== L.pickIndex(N, key)) geomBad++;
  for (const b of g.branches) {
    const sp = pool.species[b.i];
    if (b.p[0][0] !== g.cx || Math.abs(b.p[0][1] - L.yOf(sp.age)) > 1e-9 || b.p[3][1] !== g.top) geomBad++;
  }
  if (new Set(g.branches.map((b) => b.p[3][0].toFixed(3))).size !== N) geomBad++;
  // on each side, a branch that split earlier has its tip farther from us
  for (const side of [-1, 1]) {
    const bs = g.branches.filter((b) => Math.sign(b.p[3][0] - g.cx) === side).sort((a, b) => Math.abs(a.p[3][0] - g.cx) - Math.abs(b.p[3][0] - g.cx));
    for (let k = 1; k < bs.length; k++) if (pool.species[bs[k].i].age < pool.species[bs[k - 1].i].age) orderBad++;
  }
  if (g.ours.some((o) => !(o.age < s.age)) || g.ours.length !== pool.spine.filter((o) => o.named && o.age < s.age).length) oursBad++;
  if (g.clades.length !== s.theirs.length || g.clades.some((c, k) => c.name !== s.theirs[k])) cladeBad++;
  if (g.between.some((n) => !pool.ours.find((o) => o.name === n && o.depth < s.depth))) oursBad++;
}
ok(geomBad === 0, `every branch rises from its split on our line to the present (${geomBad})`);
ok(orderBad === 0, `older splits sit farther out (${orderBad} out of order)`);
ok(oursBad === 0, `our side shows only dated splits younger than today's (${oursBad})`);
ok(cladeBad === 0, `today's clades are drawn in order (${cladeBad})`);
const g0 = L.layout(pool, keyAt(0)), g1 = L.layout(pool, keyAt(1));
ok(g0.hue !== g1.hue || g0.branches[5].p[3][0] !== g1.branches[5].p[3][0], 'the art changes with the day');
ok(JSON.stringify(L.layout(pool, keyAt(9))) === JSON.stringify(L.layout(pool, keyAt(9))), 'a day draws the same picture twice');
const chimpDay = Array.from({ length: N }, (_, i) => keyAt(i)).find((k) => pool.species[L.pickIndex(N, k)].sci === 'Pan troglodytes');
ok(L.layout(pool, chimpDay).between.join() === 'Homo', 'chimp day: only Homo lies between us and the split');
ok(L.layout(pool, chimpDay).ours.length === 0, 'chimp day: no dated split of ours is younger');
ok(chimp.age === 6.5, 'chimp split 6.5 Mya');

// --- served days stay served --------------------------------------------------------------
// ?d= links are shareable, so a day already shown must draw the same species and picture
// forever. These pin the live site (bytes checked 2026-11-11). A new pool or retune must
// start on an unserved date and move the hash in the same commit, and a new pool.json needs a
// day-gated file table first (which-way's SERIES_FILES), since pickIndex deals by pool size.
// 2026-12-08: moved for the h2007-1/h2007-2 clade names going null on 37 fungus days; every
// position, colour and species unchanged across all 731 days (names are never drawn).
const served = 'Pan troglodytes|Crocodylus niloticus|Amborella trichopoda|Dictyostelium discoideum|Calypte anna|Plasmodium falciparum|Pongo abelii|Aptenodytes forsteri|Nematostella vectensis|Hypsibius dujardini|Quercus alba';
ok(Array.from({ length: 11 }, (_, i) => pool.species[L.pickIndex(N, keyAt(i))].sci).join('|') === served, 'served days 11-01..11-11 keep their species');
const { createHash } = await import('node:crypto');
const hh = createHash('sha256');
for (let i = 0; i < 731; i++) hh.update(JSON.stringify(L.layout(pool, keyAt(i))));
ok(hh.digest('hex') === '0b3be8243725a7e6ee40f4807574a30a1a39ce86dde722d76c023f255db09795', 'two years of drawings are unchanged (hash)');
ok(L.hash('kin') === 1995950837 && L.rng(1)() === 0.6270739405881613, 'hash and rng are the shipped ones');
ok(L.W === 1000 && L.H === 1250 && L.yOf(2000) === 1150, 'page size and the deepest line');
// de Casteljau, an independent reading of the cubic
const lerp = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
const casteljau = (p, t) => { let q = p; while (q.length > 1) q = q.slice(1).map((v, k) => lerp(q[k], v, t)); return q[0]; };
const P = [[0, 0], [1, 2], [3, 5], [7, 11]];
ok([0, 0.3, 0.5, 0.9, 1].every((t) => L.bez(P, t).every((v, k) => Math.abs(v - casteljau(P, t)[k]) < 1e-12)), 'bez matches de Casteljau');
ok(L.dayKey(new Date(2026, 0, 5, 23, 59)) === '2026-01-05' && L.dayKey(new Date(2027, 10, 11)) === '2027-11-11', 'dayKey pads and is local');
// every minute of Dec 31 against the platform's own 12-hour clock
let clockBad = 0;
for (let m = 0; m < 1440; m += 7) {
  const mya = L.EARTH * (1 - (364 + (m + 0.5) / 1440) / 365);
  const want = 'Dec 31, ' + new Date(Date.UTC(2025, 11, 31, 0, m)).toLocaleTimeString('en-US', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' }).replace('AM', 'am').replace('PM', 'pm');
  if (L.earthDate(mya) !== want) { clockBad++; if (clockBad < 3) console.log('  ', m, L.earthDate(mya), want); }
}
ok(clockBad === 0, `Dec 31 reads the right clock time (${clockBad} off)`);
ok(L.fmtAge(1000) === '1.00 billion years' && L.fmtAge(100) === '100 million years' && L.fmtAge(99.96) === '100.0 million years', 'fmtAge at its edges');

// a 320px phone draws at 273-288px (with and without a scrollbar): MIN_PX must still hold there
ok([273, 288, 250].every(px => 12 * L.textScale(px) * px / L.W >= L.MIN_PX - 1e-9), 'at 320px the smallest label still reads at MIN_PX');
ok(L.textScale(750) === 1 && L.textScale(1200) === 1, 'labels keep their size at desktop widths');
ok(Math.abs(12 * L.textScale(358) * 358 / L.W - L.MIN_PX) < 1e-9, 'on a phone the smallest label reads at MIN_PX');
ok(L.textScale(100) === L.MAX_SCALE && L.MAX_SCALE === 3 && L.textScale(0) === 1 && L.textScale(NaN) === 1, 'the growth is capped, and a hidden drawing is left alone');
// the guard is on px > 0, not px > 1: a sliver-wide drawing is still a drawing, and capped
ok(L.textScale(1) === 3 && L.textScale(0.5) === 3 && L.textScale(1e-9) === 3, 'a drawing under a pixel wide is scaled, not left alone');

// --- naming a faint branch ---------------------------------------------------------------
// the tap lands on the nearest branch, read against a dense, independent distance
const dist = (b, x, y) => { let m = Infinity; for (let k = 0; k <= 400; k++) { const q = casteljau(b.p, k / 400); m = Math.min(m, Math.hypot(q[0] - x, q[1] - y)); } return m; };
let tapBad = 0, tapN = 0, onLine = 0;
for (const day of ['2026-11-03', '2026-11-13', '2027-02-01']) {
  const g = L.layout(pool, day), r = L.rng(7);
  for (let t = 0; t < 40; t++) {
    const x = 40 + 920 * r(), y = 160 + 980 * r(), got = L.nearest(g, x, y, 60);
    const others = g.branches.filter((b) => !b.today).map((b) => [b.i, dist(b, x, y)]).sort((a, b) => a[1] - b[1]);
    tapN++;
    // 48 chords per branch may misjudge a near-tie by a unit, never more
    if (others[0][1] > 60 ? got !== -1 && dist(g.branches[got], x, y) > 61 : got === -1 || dist(g.branches[got], x, y) > others[0][1] + 1) tapBad++;
  }
  for (const b of g.branches) if (!b.today && L.nearest(g, ...L.bez(b.p, 44 / 48), 60) === b.i) onLine++;
  ok(L.nearest(g, ...L.bez(g.branches[g.today].p, 44 / 48), 3) === -1, `${day}: a tap on today's own branch names no other`);
  ok(L.nearest(g, 500, 1240, 60) === -1, `${day}: a tap in the empty margin names nothing`);
}
ok(tapBad === 0 && tapN === 120, `a tap names the nearest branch (${tapBad}/${tapN} wrong)`);
ok(onLine === 3 * (N - 1), `a tap on a branch's own line names it (${onLine}/${3 * (N - 1)})`);
// --- the edges of a branch: its tip, just past it, the first sample point, and a tie --------
// A synthetic trio in the real shape (flat tangent at the split, a sideways sweep, a vertical
// finish at the tip), because the pool's own layout never lands a tap EXACTLY on a sample
// point, exactly on a tip, just past one, or at equal distance from two branches -- so the
// chord loop's two bounds, its clamp and its tie-break had no case that could reach them.
const synth = (x1, i) => ({ i, today: false, p: [[500, 1000], [500 + (x1 - 500) * 0.35, 1000], [x1, 1000 + (150 - 1000) * 0.65], [x1, 150]] });
const gs = { branches: [synth(120, 0), synth(880, 1), synth(300, 2)] };
let curveBad = 0;
for (const b of gs.branches) for (let k = 1; k <= 48; k++) if (L.nearest(gs, ...L.bez(b.p, k / 48), 0.05) !== b.i) curveBad++;
ok(curveBad === 0, `a tap on any of the 48 sample points names that branch (${curveBad}/${3 * 48} missed)`);
ok(L.nearest(gs, 120, 150, 1) === 0, 'a tap exactly on a tip names its branch');
ok(L.nearest(gs, 120, 145, 3) === -1, 'a tap 5 units past the tip, out of reach, names nothing');
// every branch leaves our line at its own split, so two species of the same age start at the
// same point -- a tap there is exactly equidistant from all three and must name the first
ok(L.nearest(gs, 500, 1000, 5) === 0, 'branches at equal distance: the first wins, not the last');

ok(L.addDays('2027-03-13', 1) === '2027-03-14' && L.addDays('2026-12-31', 1) === '2027-01-01' && L.addDays('2026-11-01', -1) === '2026-10-31', 'addDays across DST, the year, and backwards');
let dayBad = 0;
for (const from of ['2026-11-13', '2027-01-30', keyAt(61 * N - 3)]) for (let i = 0; i < N; i++) {
  const d = L.dayOf(N, i, from);
  if (!d || d < from || L.pickIndex(N, d) !== i) { dayBad++; continue; }
  for (let k = 0; L.addDays(from, k) < d; k++) if (L.pickIndex(N, L.addDays(from, k)) === i) { dayBad++; break; }
}
ok(dayBad === 0, `each species' next day is the first one that shows it (${dayBad} wrong)`);
ok(L.dayOf(N, L.pickIndex(N, '2026-11-13'), '2026-11-13') === '2026-11-13', "today's species' day is today");

// --- the finder: all 100, A to Z, each with the first day from `from` that shows it -----
let findBad = 0, findOrder = 0;
for (const from of ['2026-11-13', '2027-01-30', keyAt(61 * N - 3)]) {
  const f = L.finder(pool.species, from);
  if (f.length !== N || new Set(f.map((r) => r.i)).size !== N) findBad++;
  for (const r of f) if (r.name !== pool.species[r.i].common || r.day !== L.dayOf(N, r.i, from)) findBad++;
  // case-folded code points, not localeCompare: the check must not share the page's comparator
  for (let k = 1; k < f.length; k++) if (f[k - 1].name.toLowerCase() > f[k].name.toLowerCase()) findOrder++;
}
ok(findBad === 0, `the finder lists every species once, each at its next day (${findBad} wrong)`);
ok(findOrder === 0, `the finder runs A to Z, capitals or not (${findOrder} out of order)`);
const f0 = L.finder(pool.species, '2026-11-13');
ok(f0.slice(0, 3).map((r) => r.name).join() === 'African bush elephant,Amborella,American cockroach', `the finder opens A to Z (${f0.slice(0, 3).map((r) => r.name)})`);
ok(f0.find((r) => r.i === L.pickIndex(N, '2026-11-13')).day === '2026-11-13', "the finder gives today's species today");

// --- shared links: one page per species, each opening on that species ------------------
const slugs = pool.species.map(L.slug);
ok(new Set(slugs).size === N && slugs.every((x) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(x)), `every species has its own clean slug (${new Set(slugs).size}/${N})`);
ok(L.slug({ sci: 'Homo sapiens' }) === 'homo-sapiens' && L.slug({ sci: 'Canis lupus familiaris' }) === 'canis-lupus-familiaris', 'slug is the scientific name, hyphenated');
ok(L.shareHref(pool.species[3], '2026-12-04') === `k/${slugs[3]}/?d=2026-12-04`, 'the share link names the species and the day');
ok(L.landing(N, 5, '2027-02-10', '2026-11-21') === '../../?d=2027-02-10', 'a shared day opens that day');
let landBad = 0;
for (const today of ['2026-11-21', keyAt(61 * N - 1)]) for (let i = 0; i < N; i++) for (const q of [null, '', 'tomorrow', '2026-1-5']) {
  const d = L.landing(N, i, q, today).replace('../../?d=', '');
  if (L.pickIndex(N, d) !== i || d < today || L.dayIndex(d) - L.dayIndex(today) >= 2 * N) landBad++;
}
ok(landBad === 0, `a link with no usable day opens on its own species, on or after today (${landBad} wrong)`);

// ?d= must name a real day: shape alone passed 2026-13-45 and 2026-02-30 through, and the
// page then drew a rolled-over day's species under the impossible date.
const realDays = ['2026-11-22', '2028-02-29', '2026-12-31', '2027-01-01', '1999-06-30'];
const fakeDays = ['2026-13-45', '2026-02-30', '2027-02-29', '2026-04-31', '2026-00-10', '2026-11-00', '2026-1-5', '20261122', '', null, undefined, 'tomorrow'];
ok(realDays.every((d) => L.validDay(d) === d), 'every real day, leap day included, is kept');
const fakeKept = fakeDays.filter((d) => L.validDay(d) !== null);
ok(fakeKept.length === 0, `no impossible day is kept (${fakeKept.join(', ') || 'none'})`);
let landFake = 0;
for (const q of fakeDays.slice(0, 6)) for (let i = 0; i < N; i++) {
  const d = L.landing(N, i, q, '2026-11-21').replace('../../?d=', '');
  if (d !== L.dayOf(N, i, '2026-11-21')) landFake++;
}
ok(landFake === 0, `a share link with an impossible day opens its species' next day (${landFake} wrong)`);

// --- kin you have met ---------------------------------------------------------------------
const known = slugs.slice(0, 5);
for (const raw of [null, undefined, '', '{', 'null', '"homo-sapiens"', '{}', '7', '[1,2,null]', '[["a"]]'])
  ok(Array.isArray(L.metRead(raw, known)) && L.metRead(raw, known).length === 0, `met: nothing stored or garbage (${raw}) reads as none`);
ok(JSON.stringify(L.metRead(JSON.stringify([known[2], known[0]]), known)) === JSON.stringify([known[2], known[0]]), 'met: a good list reads back whole, in order');
ok(L.metRead(JSON.stringify([known[1], 'homo-sapiens', known[1], 'E. coli', known[3]]), known).join() === [known[1], known[3]].join(), 'met: unknown slugs and repeats are dropped');
const m0 = [known[0]], m1 = L.metAdd(m0, known[1]);
ok(m1.join() === [known[0], known[1]].join() && m0.length === 1, 'met: adding appends without touching the old list');
ok(L.metAdd(m1, known[0]) === m1 && L.metAdd(m1, known[1]).length === 2, 'met: adding one already met changes nothing');
ok(L.metLine(1, 100) === 'You have met 1 of the 100.' && L.metLine(99, 100) === 'You have met 99 of the 100.', 'met: the line counts');
ok(L.metLine(100, 100) === 'You have met all 100.', 'met: all of them says so');
let all = [];
for (let k = 0; k < 3 * N; k++) all = L.metAdd(all, slugs[L.pickIndex(N, keyAt(k))]);
ok(L.metRead(JSON.stringify(all), slugs).length === N, `met: a visitor every day of a cycle meets all ${N}`);

// --- the arrow keys -----------------------------------------------------------------------
const key = (k, o = {}) => L.dayStep({ key: k, target: { tagName: 'BODY' }, ...o });
ok(key('ArrowLeft') === -1 && key('ArrowRight') === 1, 'keys: left is the day before, right the day after');
ok(['ArrowUp', 'ArrowDown', 'Enter', ' ', 'a', 'Home'].every((k) => key(k) === 0), 'keys: no other key steps a day');
for (const mod of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey', 'repeat'])
  ok(key('ArrowLeft', { [mod]: true }) === 0 && key('ArrowRight', { [mod]: true }) === 0, `keys: ${mod} held leaves the arrows to the browser`);
for (const tagName of ['SELECT', 'INPUT', 'TEXTAREA'])
  ok(key('ArrowRight', { target: { tagName } }) === 0, `keys: in a ${tagName} the arrows are the field's`);
ok(key('ArrowLeft', { target: { tagName: 'DIV', isContentEditable: true } }) === 0, 'keys: in editable text the arrows are the text\'s');
ok(key('ArrowLeft', { target: { tagName: 'A' } }) === -1 && key('ArrowRight', { target: { tagName: 'svg' } }) === 1 && L.dayStep({ key: 'ArrowLeft' }) === -1, 'keys: on a link, the drawing, or no target, they step');
let labelBad = 0;
for (let k = 0; k < N; k++) {
  const d = keyAt(k), s = pool.species[L.pickIndex(N, d)], lab = L.artLabel(s, d);
  if (!lab.startsWith(d) || !lab.includes(`the ${s.common} `) || !lab.includes(`${L.fmtAge(s.age)} ago`)) labelBad++;
}
ok(labelBad === 0, `the drawing's spoken label names each day, its species and its age (${labelBad} wrong)`);


// --- a tap on a dot names it -----------------------------------------------------------
// Every dot of every day in a cycle: a tap on it names a dot at that same spot (two dots can
// sit together, and then the first wins), a tap just past the reach names nothing there,
// and the words say what that side can say: our dots their TimeTree age, its dots their
// order and never an age, the split the day's age.
const dotsOf = (g) => [{ side: 'split', at: [g.cx, g.split] }, ...g.ours.map((o, k) => ({ side: 'ours', k, at: [g.cx, o.y] })),
  ...g.clades.map((c, k) => ({ side: 'theirs', k, at: c.at }))];
let dotBad = 0, dotN = 0, wordBad = 0, idBad = 0, unnamedSeen = 0, reachBad = 0, theirsSeen = 0;
for (let d = 0; d < N; d++) {
  const day = keyAt(d), g = L.layout(pool, day), s = pool.species[g.today], dots = dotsOf(g);
  if (new Set(dots.map(L.dotId)).size !== dots.length) idBad++;
  for (const dot of dots) {
    dotN++;
    const got = L.dotAt(g, dot.at[0] + 0.3, dot.at[1] - 0.4, 1);
    const hit = got && dotsOf(g).find((o) => L.dotId(o) === L.dotId(got));
    if (!hit || Math.hypot(hit.at[0] - dot.at[0], hit.at[1] - dot.at[1]) > 1e-9) dotBad++;
    const w = L.dotLine(g, s, dot);
    if (dot.side === 'split') { if (!w.includes(`${L.fmtAge(s.age)} ago`) || !w.includes(s.common)) wordBad++; }
    else if (dot.side === 'ours') { const o = g.ours[dot.k]; if (!w.startsWith(`<b>${o.name}</b>`) || !w.includes(`${L.fmtAge(o.age)} ago`)) wordBad++; }
    else {
      theirsSeen++;
      const name = g.clades[dot.k].name;
      if (name === null) unnamedSeen++;
      if (!w.includes(`step ${dot.k + 1} of ${g.clades.length} since`) || /million|billion/.test(w) || !w.includes('not their age')
        || (name ? !w.startsWith(`<b>${name}</b>`) : !w.startsWith('A branching Open Tree leaves unnamed'))) wordBad++;
    }
  }
  // reach: a tap 10 units off the split, straight down into the empty pale stem, names the
  // split with reach 10.5 and nothing with reach 9.5
  const below = [g.cx, g.split + 10];
  const near = L.dotAt(g, ...below, 10.5), far = L.dotAt(g, ...below, 9.5);
  if (!near || near.side !== 'split' || far !== null) reachBad++;
}
ok(dotN > 1000 && dotBad === 0, `a tap on a dot names that dot (${dotBad}/${dotN} wrong)`);
ok(idBad === 0, `every dot of a day has its own id (${idBad} days collide)`);
ok(wordBad === 0 && theirsSeen > 300, `each dot's words say what its side can (${wordBad} wrong of ${dotN})`);
ok(unnamedSeen > 0, `an unnamed dot on its side is reached and said to be unnamed (${unnamedSeen} seen)`);
ok(reachBad === 0, `a dot's reach ends where it says (${reachBad} days wrong)`);
{
  const g = L.layout(pool, keyAt(0));
  ok(L.dotAt(g, 500, 1240, 30) === null && L.dotAt(g, 40, 200, 30) === null, 'a tap in the empty margin names no dot');
  // the nearest, not the first in reach: just above our second dot, with the split and our
  // first dot in reach too (the first day with two of ours: the chimpanzee's has none)
  let d2 = 0; while (L.layout(pool, keyAt(d2)).ours.length < 2) d2++;
  const g2 = L.layout(pool, keyAt(d2)), o = g2.ours[1];
  ok(L.dotId(L.dotAt(g2, g2.cx, o.y - 1, 2000)) === 'ours-1', `of several dots in reach, the nearest is named (${keyAt(d2)})`);
  const s = { ...pool.species[g.today], common: 'a<b>&"c' };
  const w = L.dotLine(g, s, { side: 'split' }) + L.dotLine(g, s, { side: 'theirs', k: 0 });
  ok(!w.includes('a<b>') && w.includes('a&lt;b&gt;&amp;&quot;c'), 'dot words escape what they quote');
}

// --- dot or line: the nearer wins ------------------------------------------------------
// At phone scale (390 px: 1 px ~ 2.8 units) a dot reaches 34 units, a line 62; the ring is
// the painted dot. The shot caught a faint-line tap beside today's dots naming the dot.
{
  const DR = 34, LR = 62, RING = (dot) => L.DOT_R[dot.side], isDot = (p) => p !== null && typeof p === 'object';
  let ringBad = 0, lineBad = 0, lineNearDot = 0, ruleBad = 0, dotFar = 0, lineWon = 0, rr = 7;
  const rnd = () => ((rr = (rr * 48271) % 2147483647) / 2147483647);
  // paint order, top first: the split, then its clades, then ours (app.js). A tap on a
  // painted dot names the top one there; the split hides our dots beside it.
  const rank = { split: 0, theirs: 1, ours: 2 };
  const onTop = (dots, x, y) => dots.filter((o) => Math.hypot(o.at[0] - x, o.at[1] - y) <= RING(o)).sort((a, b) => rank[a.side] - rank[b.side])[0];
  let covered = 0;
  for (let d = 0; d < N; d++) {
    const g = L.layout(pool, keyAt(d)), dots = dotsOf(g);
    for (const dot of dots) {
      const top = onTop(dots, ...dot.at), p = L.pick(g, ...dot.at, DR, LR);
      if (top.side !== dot.side) covered++;
      if (!isDot(p) || L.dotAt0(g, p).some((v, q) => Math.abs(v - top.at[q]) > 1e-9)) ringBad++;
    }
    for (const b of g.branches) if (!b.today) for (const t of [0.5, 0.65, 0.8, 0.92]) {
      const pt = L.bez(b.p, t), dmin = Math.min(...dots.map((o) => Math.hypot(o.at[0] - pt[0], o.at[1] - pt[1]) - RING(o)));
      if (dmin <= 1 || L.nearest(g, ...pt, 0.01) !== b.i) continue;
      if (dmin < DR) lineNearDot++;
      if (L.pick(g, ...pt, DR, LR) !== b.i) lineBad++;
    }
    for (let q = 0; q < 20; q++) {
      const o = dots[Math.floor(rnd() * dots.length)], x = o.at[0] + (rnd() - 0.5) * 2 * DR, y = o.at[1] + (rnd() - 0.5) * 2 * DR;
      const p = L.pick(g, x, y, DR, LR), near = L.dotAt(g, x, y, DR), top = onTop(dots, x, y);
      if (top) { if (!isDot(p) || L.dotAt0(g, p).some((v, q) => Math.abs(v - top.at[q]) > 1e-9)) ruleBad++; }
      else if (isDot(p)) {
        const dd = Math.hypot(...L.dotAt0(g, p).map((v, k) => v - [x, y][k]));
        if (L.dotId(p) !== L.dotId(near) || (dd > RING(p) && L.nearest(g, x, y, dd - RING(p)) !== -1)) ruleBad++;
        if (dd > RING(p)) dotFar++;
      } else if (near) {
        const dd = Math.hypot(...L.dotAt0(g, near).map((v, k) => v - [x, y][k]));
        if (p === null || dd <= RING(near) || L.nearest(g, x, y, dd - RING(near)) !== p) ruleBad++; else lineWon++;
      } else if (p !== (L.nearest(g, x, y, LR) < 0 ? null : L.nearest(g, x, y, LR))) ruleBad++;
    }
  }
  ok(ringBad === 0 && covered > 0, `pick: a tap on a dot's centre names that dot, or the one painted over it (${ringBad} wrong, ${covered} covered)`);
  ok(lineBad === 0 && lineNearDot > 20, `pick: a tap on a faint line clear of every ring names the line, ${lineNearDot} of them with a dot in reach (${lineBad} wrong)`);
  ok(ruleBad === 0 && dotFar > 50 && lineWon > 50, `pick: the nearer wins, both ways (${ruleBad} wrong; dot beyond its ring ${dotFar}, line over a dot ${lineWon})`);
  const g = L.layout(pool, keyAt(0));
  ok(L.pick(g, 500, 1240, DR, LR) === null, 'pick: the empty margin names nothing');
  // a tap on the painted split (app.js: r 9, ring 3) names it, whatever faint line is nearer;
  // pinned to the paint, not to DOT_R (a 4-unit ring let a line take one on 2026-10-15)
  let splitBad = 0;
  for (let d = 0; d < N; d++) { const gd = L.layout(pool, keyAt(d));
    for (let q = 0; q < 16; q++) { const p = L.pick(gd, gd.cx + 9 * Math.cos(q * Math.PI / 8), gd.split + 9 * Math.sin(q * Math.PI / 8), DR, LR); if (!p || p.side !== 'split') splitBad++; } }
  ok(splitBad === 0, `pick: a tap on the painted split names it (${splitBad} of ${16 * N} wrong)`);
  // and the small dots: 3.5 units from the centre of each of ours and its clades
  let smallBad = 0;
  for (let d = 0; d < N; d++) { const gd = L.layout(pool, keyAt(d));
    for (const o of dotsOf(gd).slice(1)) for (let q = 0; q < 8; q++) { const p = L.pick(gd, o.at[0] + 3.5 * Math.cos(q * Math.PI / 4), o.at[1] + 3.5 * Math.sin(q * Math.PI / 4), DR, LR); if (!p || typeof p !== 'object') smallBad++; } }
  ok(smallBad === 0, `pick: a tap on a painted small dot names a dot (${smallBad} wrong)`);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
