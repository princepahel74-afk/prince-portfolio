/* The Royal Pen
   One long list of pen moves ("items") runs from the word "portfolio" to the heart at the
   bottom. `s` is how far along that list the pen is. The intro moves s by time, after that
   scrolling moves it, forwards or backwards. */
{
const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const root = document.documentElement;
const NS = 'http://www.w3.org/2000/svg';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- SETTINGS ---------- */
const INTRO_SECONDS = 4.2;   // time to write the word and its underline
const PEN_SPEED = 1700;      // top writing speed while scrolling, px per second
const PEN_LINE = 0.66;       // where the pen works on screen: 0 top, 1 bottom
const NIB = 17;              // thickness of the big letters
const PEN_ANGLE = 31;        // tilt of the pen in degrees

/* ---------- LETTERS ----------
   Single-line cursive. Baseline is y = 0, small letters are about 100 tall.
   Each letter starts where the one before ended, so x starts at 0. */
const LETTERS = {
  p: 'M0 10C26 -6 50 -62 64 -112C64 -40 62 60 62 128C62 60 62 -20 70 -50C78 -88 102 -108 124 -106C152 -104 162 -74 157 -44C151 -10 122 6 96 2C84 0 75 -6 68 -14C88 12 136 16 164 -14',
  o: 'M0 -14C24 -34 54 -66 72 -94C56 -112 12 -106 0 -60C-11 -18 8 5 32 4C62 3 80 -30 78 -62C76 -90 62 -104 48 -99C52 -80 82 -78 106 -94',
  r: 'M0 -94C13 -102 22 -113 30 -126C31 -112 40 -105 54 -105C66 -105 69 -98 68 -84C66 -60 63 -34 66 -14C70 8 92 6 112 -22',
  t: 'M0 -22C25 -60 46 -130 56 -202C54 -140 50 -60 52 -24C54 8 80 8 102 -22',
  f: 'M0 -22C40 -70 78 -150 80 -205C81 -242 60 -246 52 -212C46 -180 48 40 46 130C60 100 72 44 62 2C74 6 92 2 108 -14',
  l: 'M0 -94C40 -110 78 -160 80 -206C81 -242 58 -246 51 -210C45 -170 43 -70 46 -26C50 8 76 8 98 -22',
  i: 'M0 -22C15 -45 30 -75 38 -104C36 -70 33 -45 35 -22C38 8 64 8 86 -14'
};
const ICONS = { // drawn in a 64 x 64 box
  chat: 'M8 10H56Q60 10 60 14V42Q60 46 56 46H26L16 57V46H8Q4 46 4 42V14Q4 10 8 10M15 23H48M15 32H40',
  pencil: 'M8 56L12 40L44 8L57 21L25 53L8 56M37 15L50 28M12 40L25 53',
  laptop: 'M12 44V12H52V44M4 52H60V45H4V52M27 21L20 28L27 35M37 21L44 28L37 35',
  rocket: 'M20 44C16 26 22 12 32 4C42 12 48 26 44 44H20M20 32L9 46L20 44M44 32L55 46L44 44M38 23A6 6 0 1 0 37.9 23.8M26 50V58M38 50V58M32 50V61'
};
const HEART = 'M16 28C4 18 2 12 4 7C7 1 14 3 16 9C18 3 26 1 28 7C30 13 26 20 16 28';

/* ---------- Geometry helpers ---------- */
const probe = document.createElementNS(NS, 'path');
function flatten(d, step = 3) {            // one path string -> list of strokes, each a list of points
  return d.split(/(?=M)/).filter(Boolean).map(part => {
    probe.setAttribute('d', part);
    const len = probe.getTotalLength(), n = Math.max(2, Math.ceil(len / step)), out = [];
    for (let i = 0; i <= n; i++) { const p = probe.getPointAtLength(len * i / n); out.push([p.x, p.y]); }
    return out;
  });
}
function smooth(way) {                     // soft curve through waypoints; [x, y, r] adds a little loop
  const w = [];
  way.forEach((p, i) => {
    w.push([p[0], p[1]]);
    if (!p[2]) return;
    const a = way[i - 1], b = way[i + 1], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), r = p[2];
    const side = b[0] > a[0] ? -1 : 1, cx = p[0] - Math.sin(ang) * r * side, cy = p[1] + Math.cos(ang) * r * side;
    const from = Math.atan2(p[1] - cy, p[0] - cx);
    for (let k = 1; k <= 9; k++) { const turn = from + side * k * Math.PI / 4, fwd = k * r * .13; w.push([cx + Math.cos(turn) * r + Math.cos(ang) * fwd, cy + Math.sin(turn) * r + Math.sin(ang) * fwd]); }
  });
  let d = `M${w[0]}`;
  for (let i = 0; i < w.length - 1; i++) {
    const p0 = w[i - 1] || w[i], p1 = w[i], p2 = w[i + 1], p3 = w[i + 2] || p2;
    const l = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const tan = (a, b) => { const m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / m * l * .36, (b[1] - a[1]) / m * l * .36]; };
    const t1 = tan(p0, p2), t2 = tan(p1, p3);
    d += `C${p1[0] + t1[0]} ${p1[1] + t1[1]} ${p2[0] - t2[0]} ${p2[1] - t2[1]} ${p2[0]} ${p2[1]}`;
  }
  return flatten(d, 4)[0];
}
const box = el => { const r = el.getBoundingClientRect(); return { l: r.left + scrollX, t: r.top + scrollY, r: r.right + scrollX, b: r.bottom + scrollY, w: r.width, h: r.height }; };
// A flat nib held at 45 degrees: thick going down, thin going up
function nibQuad(a, b, size) {
  const n = size * .3536, q = [[a[0] - n, a[1] + n], [a[0] + n, a[1] - n], [b[0] + n, b[1] - n], [b[0] - n, b[1] + n]];
  const turn = (q[1][0] - q[0][0]) * (q[2][1] - q[1][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[1][0]);
  if (turn < 0) q.reverse();
  return 'M' + q.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
}

/* ---------- Ink layers and the pen itself ---------- */
function layer(cls) { const e = document.createElementNS(NS, 'svg'); e.setAttribute('class', cls); e.setAttribute('aria-hidden', 'true'); document.body.append(e); return e; }
const under = layer('inkpad'), over = layer('inkpad top'), doodle = layer('inkpad');
const clip = document.createElement('div');
clip.className = 'pen-clip'; clip.setAttribute('aria-hidden', 'true');
clip.innerHTML = `<div class="pen">
<svg class="shade" viewBox="0 0 40 200"><path d="M20 200L13 168L10 120V16Q10 2 20 2Q30 2 30 16V120L27 168Z" fill="#15142a"/></svg>
<svg class="barrel" viewBox="0 0 40 200">
<defs>
<linearGradient id="pb"><stop offset="0" stop-color="#0b0f3c"/><stop offset=".26" stop-color="#3547b8"/><stop offset=".4" stop-color="#1d2a86"/><stop offset=".78" stop-color="#0e1450"/><stop offset="1" stop-color="#060824"/></linearGradient>
<linearGradient id="pg"><stop offset="0" stop-color="#7d5a1c"/><stop offset=".32" stop-color="#ffe9a8"/><stop offset=".6" stop-color="#c79a3c"/><stop offset="1" stop-color="#6d4c14"/></linearGradient>
<linearGradient id="ps"><stop offset="0" stop-color="#7c808c"/><stop offset=".36" stop-color="#fbfcff"/><stop offset=".62" stop-color="#b6bac6"/><stop offset="1" stop-color="#646875"/></linearGradient>
</defs>
<path d="M20 200L13.2 174Q12.6 167 14 162H26Q27.4 167 26.8 174Z" fill="url(#ps)"/><path d="M20 199V177" stroke="#3b3d48" stroke-width=".8"/><circle cx="20" cy="176" r="1.5" fill="#3b3d48"/>
<path d="M13.6 163L11.4 132H28.6L26.4 163Z" fill="url(#pb)"/><rect x="13" y="160.500" width="14" height="3" rx="1" fill="url(#pg)"/>
<path d="M11 132L9.600 84H30.400L29 132Z" fill="url(#pb)"/><rect x="10.600" y="128" width="18.800" height="4.500" rx="1.200" fill="url(#pg)"/>
<path d="M9 86V18Q9 2 20 2Q31 2 31 18V86Z" fill="url(#pb)"/><rect x="8.600" y="80" width="22.800" height="6.500" rx="1.400" fill="url(#pg)"/><rect x="8.600" y="76" width="22.800" height="1.800" fill="url(#pg)"/>
<path d="M9.800 15Q12 3.600 20 3.600Q28 3.600 30.200 15Z" fill="url(#pg)"/>
<path d="M24.500 15H28V62Q28 67 26.200 67Q24.500 67 24.500 62Z" fill="url(#ps)"/>
<path d="M13 20V74M13.400 90L14.600 126" stroke="#a9b6ff" stroke-opacity=".5" stroke-width="1.300" stroke-linecap="round"/>
</svg></div>`;
document.body.append(clip);
const pen = $('.pen'), penBody = $('.barrel', pen), penShade = $('.shade', pen);

/* ---------- Build the list of pen moves from the page layout ---------- */
let items = [], total = 0, home = 0, envelope = [], W = 0, H = 0;

function add(it) {
  const last = items.at(-1);
  if (last) {                               // lift the pen across gaps
    const a = last.pts.at(-1), b = it.pts[0], gap = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (gap > 4) push({ type: 'air', pts: [a, b], len: 30 + gap * .5 });
  }
  push(it);
}
function push(it) {
  it.cum = [0];
  for (let i = 1; i < it.pts.length; i++) it.cum.push(it.cum[i - 1] + Math.hypot(it.pts[i][0] - it.pts[i - 1][0], it.pts[i][1] - it.pts[i - 1][1]));
  it.geo = it.cum.at(-1); it.len ??= it.geo; it.at = total; it.t = -1;
  total += it.len; items.push(it);
}
function thin(pts, svg = under, speed = 1) {
  const node = document.createElementNS(NS, 'path');
  node.setAttribute('class', 'thin');
  node.setAttribute('d', 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L'));
  svg.append(node);
  add({ type: 'thin', pts, node }); const it = items.at(-1);
  it.len = it.geo / speed; total = it.at + it.len;
  node.style.strokeDasharray = `${it.geo} ${it.geo + 20}`;
}
function nib(pts, size) {
  const nodes = [];
  for (let i = 0; i < pts.length - 1; i += 40) {
    const node = document.createElementNS(NS, 'path'); node.setAttribute('class', 'nib'); under.append(node);
    nodes.push({ node, from: i, quads: pts.slice(i, i + 41).slice(0, -1).map((p, k) => nibQuad(p, pts[i + k + 1], size)) });
  }
  add({ type: 'nib', pts, nodes });
}
function write(el) {
  const r = box(el), pts = [], n = Math.max(6, Math.round(r.w / 9));
  for (let i = 0; i <= n; i++) pts.push([r.l + r.w * i / n, r.t + r.h * (.6 + (i % 2 ? -.15 : .13))]);
  add({ type: 'write', pts, el, w: r.w, em: parseFloat(getComputedStyle(el).fontSize), len: r.w * 1.15 });
}
const reveal = els => { const p = items.at(-1).pts.at(-1); push({ type: 'show', pts: [p, p], els, len: .01 }); };
const end = () => items.at(-1).pts.at(-1);
const X = x => clamp(x, 7, W - 7);

function build() {
  W = root.clientWidth; H = document.body.scrollHeight;
  for (const s of [under, over, doodle]) { s.setAttribute('width', W); s.setAttribute('height', H); }
  under.textContent = over.textContent = '';
  items = []; total = 0;

  // 1. The word
  const w = box($('#word')), units = []; let x = 0, tx, ix;
  for (const c of 'portfolio') {
    const pts = flatten(LETTERS[c], 5)[0];
    if (c === 't') tx = x; if (c === 'i') ix = x;
    units.push(...pts.map(p => [p[0] + x, p[1]]).slice(units.length ? 1 : 0)); x += pts.at(-1)[0];
  }
  flatten(`M${x} -94C${x + 26} -100 ${x + 44} -112 ${x + 64} -124`, 5)[0].slice(1).forEach(p => units.push(p));
  const k = w.w / (x + 110), put = p => [w.l + (p[0] - p[1] * .1 + 4) * k, w.t + (p[1] + 262) * k];
  const size = NIB * k;
  nib(units.map(put), size);
  nib(flatten(`M${tx + 12} -132C${tx + 40} -140 ${tx + 70} -134 ${tx + 98} -142`, 5)[0].map(put), size * .9);
  nib(flatten(`M${ix + 33} -158L${ix + 43} -146`, 3)[0].map(put), size * 1.1);
  const e = put([x + 64, -124]), L = put([74, 72]);
  thin(smooth([e, [X(e[0] + 34 * k), e[1] + 18 * k], [X(e[0] + 44 * k), e[1] + 90 * k], [e[0] - 40 * k, L[1] - 22 * k], [(e[0] + L[0]) / 2, L[1] + 4 * k], L]));
  home = total;

  // A curl into the left side of a heading
  const hook = (h, from = []) => {
    const r = box($('.ln', h)), o = Math.min(62, r.l - 8), y = r.t + r.h * .6;
    thin(smooth([end(), ...from, [X(r.l - o), y - r.h * .75], [X(r.l - o * .95), y - 8], [r.l - 12, y + 6]]));
  };

  // 2. About
  const about = $('#about'), ah = $('h2', about), a1 = box($('.ln', ah));
  let s0 = end(), mid = (s0[1] + a1.t) / 2;
  hook(ah, [[X(s0[0] + 10), s0[1] + (mid - s0[1]) * .4], [X(a1.l + 6), mid, 17], [X(a1.l + 34), mid + 80]]);
  $$('.ln', ah).forEach(write);
  reveal($$('.after', about));

  // 3. Process
  const proc = $('#process'), ph = $('h2', proc), para = box($('.body', about)), chips = box($('.chips', about)), p1 = box($('.ln', ph));
  s0 = end();
  hook(ph, [[X(Math.max(para.r + 26, s0[0] + 20)), (para.t + para.b) / 2], [X(Math.max(para.r - 40, s0[0])), chips.b + 34], [p1.l + p1.w * .5, chips.b + 70, 17], [p1.l + p1.w * .42, chips.b + 130]]);
  $$('.ln', ph).forEach(write);
  const pb = box(ph);
  $$('.steps li').forEach((li, n) => {
    const c = box($('.num', li)), cx = (c.l + c.r) / 2, cy = (c.t + c.b) / 2, q = end(), top = [cx - 6, cy - c.h * .5];
    const dx = top[0] - q[0], dy = top[1] - q[1];
    if (!n) thin(smooth([[q[0] + 6, q[1]], [q[0] + 2, pb.b + 12], [q[0] - 44, pb.b + 26, 17], [q[0] + dx * .6, pb.b + 54], top]));
    else thin(smooth([q, [q[0] + dx * .35, q[1] + dy * .4, 17], [q[0] + dx * .7, q[1] + dy * .7], top]));
    const ring = [];                        // hand-drawn circle that overshoots a little
    for (let i = 0; i <= 44; i++) { const a = -1.74 + i / 44 * 6.65, r = c.w * (.49 + .02 * Math.sin(a * 2 + 1) + i * .0006); ring.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    thin(ring);
    write($('.ln', li)); reveal([$('.after', li)]);
    const ic = box($('.icon', li));
    flatten(ICONS[$('.icon', li).dataset.icon], 2).forEach(st => thin(st.map(p => [ic.l + p[0] * ic.w / 64, ic.t + p[1] * ic.h / 64]), under, 1.6));
  });

  // 4. Work
  const work = $('#work'), wh = $('h2', work), w1 = box($('.ln', wh)), cards = $$('.card', work).map(box);
  s0 = end(); const gapY = w1.t - s0[1];
  hook(wh, [[X(s0[0] - W * .03), s0[1] + gapY * .22], [X((s0[0] + w1.l) / 2 + W * .05), s0[1] + gapY * .42, 17], [X(w1.l + W * .07), s0[1] + gapY * .62]]);
  $$('.ln', wh).forEach(write);
  const wb = box(wh).b;
  thin(smooth([[w1.l, wb + 18], [w1.l + w1.w * .5, wb + 10], [w1.l + w1.w * 1.04, wb + 13]]));
  cards.forEach(c => thin(smooth([[c.r - 20, c.t + 2], [c.r - 12, c.t + 16], [c.r + 5, c.t - 18]]), over));

  // 5. Contact
  const con = $('#contact'), ch = $('h2', con), lines = $$('.ln', ch), c1 = box(lines[0]), lastCard = cards.at(-1);
  s0 = end(); const g0 = lastCard.b, g = c1.t - g0;
  hook(ch, [[X(lastCard.r + 22), (lastCard.t + lastCard.b) / 2], [X(lastCard.r - 30), g0 + g * .16], [X(W * .6), g0 + g * .3, 17], [X(W * .56), g0 + g * .5]]);
  lines.forEach(write);
  const b = box($('#hello')), q = end(), bx = (b.l + b.r) / 2, by = (b.t + b.b) / 2, tip = [b.r + 22, by + 2];
  const last = [X(Math.max(q[0] + 10, b.r + 44)), q[1] + 4];
  thin(smooth([last, [last[0] - 4, (last[1] + tip[1]) / 2], tip]));
  thin([[tip[0] + 13, tip[1] - 10], tip, [tip[0] + 15, tip[1] + 6]]);
  const oval = [];
  for (let i = 0; i <= 60; i++) { const a = -.25 - i / 60 * 6.7; oval.push([bx + Math.cos(a) * (b.w / 2 + 13 + i * .05), by + Math.sin(a) * (b.h / 2 + 9 + Math.sin(a * 2) * 2)]); }
  thin(oval);
  thin(flatten(HEART, 2)[0].map(p => [X(b.r + 34) + p[0] * .9, b.b + 18 + p[1] * .9]));

  // For every point: the lowest place on the page the pen has reached by then
  envelope = []; let low = 0;
  for (const it of items) if (it.at >= home - .01) it.pts.forEach((p, i) => { low = Math.max(low, p[1]); envelope.push([low, it.at + (it.geo ? it.cum[i] / it.geo : 1) * it.len]); });
}

/* ---------- Draw everything up to s ---------- */
function paint() {
  for (const it of items) {
    const t = clamp((s - it.at) / it.len, 0, 1);
    if (t === it.t) continue;
    it.t = t;
    if (it.type === 'thin') { it.node.style.strokeDashoffset = it.geo * (1 - t); it.node.style.visibility = t ? 'visible' : 'hidden'; }
    else if (it.type === 'nib') {
      const n = Math.round(t * (it.pts.length - 1));
      for (const c of it.nodes) { const m = clamp(n - c.from, 0, c.quads.length); if (m !== c.m) { c.m = m; c.node.setAttribute('d', c.quads.slice(0, m).join('')); } }
    }
    else if (it.type === 'write') { it.el.style.setProperty('--p', (t * (it.w + it.em * .5)).toFixed(1) + 'px'); it.el.classList.toggle('full', t === 1); }
    else if (it.type === 'show') it.els.forEach(e => e.classList.toggle('on', t === 1));
  }
}
function where() {                          // pen position at s
  let it = items.findLast(i => i.at <= s) || items[0];
  const t = clamp((s - it.at) / it.len, 0, 1), d = t * it.geo;
  let i = 1; while (i < it.cum.length - 1 && it.cum[i] < d) i++;
  const a = it.pts[i - 1], b = it.pts[i], f = it.cum[i] > it.cum[i - 1] ? clamp((d - it.cum[i - 1]) / (it.cum[i] - it.cum[i - 1]), 0, 1) : 0;
  return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, lift: it.type === 'air' ? Math.sin(t * Math.PI) : 0 };
}

/* ---------- Scroll and animation loop ---------- */
let s = 0, ready = false, rush = 1, hold = null, off = [0, 0], shown = [0, 0], tilt = 0, prev = 0, running = false;

function goal() {
  if (still) return total;
  const max = H - innerHeight, y = scrollY;
  if (y < 4) return home;
  if (y > max - 4) return total;
  const nearEnd = clamp((y - (max - innerHeight * .6)) / (innerHeight * .6), 0, 1);
  const lineY = y + innerHeight * (PEN_LINE + (1 - PEN_LINE) * nearEnd) * Math.min(1, .72 + y / innerHeight);
  let a = 0, b = envelope.length;
  while (a < b) { const m = (a + b) >> 1; if (envelope[m][0] <= lineY) a = m + 1; else b = m; }
  return a ? envelope[a - 1][1] : home;
}
function placePen(dt) {
  const p = where(); let lift = p.lift;
  if (hold) { off = [hold.x - p.x, hold.y - p.y]; lift = hold.down ? 0 : .6; }
  else { const k = Math.exp(-dt * 8); off = [off[0] * k, off[1] * k]; if (Math.hypot(...off) < .5) off = [0, 0]; }
  const x = p.x + off[0], y = p.y + off[1], vx = dt ? (x - shown[0]) / dt : 0;
  tilt += (clamp(vx / 260, -7, 7) - tilt) * Math.min(1, dt * 9); if (Math.abs(tilt) < .02) tilt = 0;
  shown = [x, y];
  const scale = clamp(W / 1400, .62, 1);
  pen.style.transform = `translate3d(${x.toFixed(1)}px,${(y - lift * 12).toFixed(1)}px,0) scale(${scale})`;
  penBody.style.transform = `rotate(${(PEN_ANGLE + tilt).toFixed(2)}deg)`;
  penShade.style.transform = `translate(${6 + lift * 10}px,${4 + lift * 16}px) rotate(${(PEN_ANGLE + 7 + tilt).toFixed(2)}deg)`;
}
function frame(now) {
  const dt = Math.min(.12, (now - prev) / 1000 || .016); prev = now;
  if (!ready) {
    s = Math.min(home, s + home / INTRO_SECONDS * rush * dt);
    if (s >= home) { ready = true; root.classList.add('ready'); }
  } else {
    const d = goal() - s, far = Math.abs(d), top = PEN_SPEED + Math.max(0, far - 1600) * 4;
    s = far < .4 ? s + d : s + Math.sign(d) * Math.min(far * (1 - Math.exp(-dt * 7)), top * dt);
  }
  paint(); placePen(dt);
  if (!ready || Math.abs(goal() - s) > .4 || off[0] || off[1] || tilt) requestAnimationFrame(frame); else running = false;
}
function kick() { if (!running) { running = true; prev = performance.now(); requestAnimationFrame(frame); } }

addEventListener('scroll', () => { if (!ready && scrollY > 8) rush = 5; if (hold && !hold.down) hold = null; kick(); }, { passive: true });

/* ---------- Draw on the hero with the mouse ---------- */
const hero = $('#hero'), clear = $('#clear');
hero.addEventListener('pointerdown', e => {
  if (!ready || still || e.button || e.pointerType === 'touch' || e.target.closest('a,button')) return;
  e.preventDefault(); hero.setPointerCapture(e.pointerId);
  const node = document.createElementNS(NS, 'path'); node.setAttribute('class', 'nib'); doodle.append(node);
  hold = { x: e.pageX, y: e.pageY, down: true, node, d: '' }; clear.hidden = false; kick();
});
hero.addEventListener('pointermove', e => {
  if (!hold?.down) return;
  hold.d += nibQuad([hold.x, hold.y], [e.pageX, e.pageY], 8); hold.node.setAttribute('d', hold.d);
  hold.x = e.pageX; hold.y = e.pageY; kick();
});
for (const n of ['pointerup', 'pointercancel']) hero.addEventListener(n, () => { if (hold) { hold.down = false; kick(); } });
clear.onclick = () => { doodle.textContent = ''; clear.hidden = true; hold = null; kick(); };

/* ---------- Start, and rebuild when the layout changes ---------- */
function rebuild() {
  const i = items.findLastIndex(i => i.at <= s), f = i < 0 ? 0 : (s - items[i].at) / items[i].len, atHome = Math.abs(s - home) < 1;
  build(); s = atHome ? home : i < 0 ? 0 : items[i] ? items[i].at + f * items[i].len : total;
  paint(); placePen(0); kick();
}
const fonts = Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2500))]);
fonts.then(() => {
  build();
  if (still || scrollY > 40) { s = still ? total : home; ready = true; root.classList.add('ready'); }
  if (still) clip.style.display = 'none';
  paint(); placePen(0); kick();
  let was = W + 'x' + H;
  new ResizeObserver(() => { const now = root.clientWidth + 'x' + document.body.scrollHeight; if (now !== was) { was = now; rebuild(); } }).observe(document.body);
});
}
