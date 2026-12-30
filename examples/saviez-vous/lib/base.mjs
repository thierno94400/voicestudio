// Boîte à outils de dessin : tout est calculé à partir du temps t (secondes), rien n'est aléatoire d'un rendu à l'autre.
import { createCanvas, GlobalFonts, Path2D } from '@napi-rs/canvas';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export { createCanvas, Path2D };
export const W = 1080, H = 1920, TAU = Math.PI * 2;
const ICI = path.dirname(fileURLToPath(import.meta.url));
GlobalFonts.registerFromPath(path.join(ICI, '../polices/Bricolage-800.ttf'), 'Titre');
GlobalFonts.registerFromPath(path.join(ICI, '../polices/Bricolage-600.ttf'), 'Texte');

// ---------- temps & courbes ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const inv = (x, a, b) => clamp((x - a) / (b - a));
export const map = (x, a, b, c, d, e = lin) => lerp(c, d, e(inv(x, a, b)));
export const lin = x => x;
export const inQ = x => x * x, outQ = x => 1 - (1 - x) ** 2;
export const inC = x => x ** 3, outC = x => 1 - (1 - x) ** 3;
export const ioC = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
export const ioS = x => .5 - Math.cos(Math.PI * x) / 2;
export const outX = x => x >= 1 ? 1 : 1 - 2 ** (-10 * x);
export const inX = x => x <= 0 ? 0 : 2 ** (10 * x - 10);
export const back = (s = 1.9) => x => 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2;
export const outB = back(), inB = x => 2.9 * x ** 3 - 1.9 * x * x;
export const elast = x => x <= 0 ? 0 : x >= 1 ? 1 : 2 ** (-9 * x) * Math.sin((x * 9 - .75) * TAU / 3) + 1;
export const bounce = x => { const n = 7.5625, d = 2.75; return x < 1 / d ? n * x * x : x < 2 / d ? n * (x -= 1.5 / d) * x + .75 : x < 2.5 / d ? n * (x -= 2.25 / d) * x + .9375 : n * (x -= 2.625 / d) * x + .984375; };
export const pop = (t, t0, d = .42, e = outB) => t < t0 ? 0 : e(inv(t, t0, t0 + d));
export const fen = (t, a, b, i = .25, o = .25) => Math.min(inv(t, a, a + i), 1 - inv(t, b - o, b));   // apparition puis disparition
export const osc = (t, f = 1, p = 0) => Math.sin((t * f + p) * TAU);
export const puls = (t, t0, d = .35) => t < t0 || t > t0 + d ? 0 : Math.sin(Math.PI * (t - t0) / d);   // bosse 0→1→0
export const amorti = (t, t0, f = 3, k = 5) => t < t0 ? 0 : Math.exp(-k * (t - t0)) * Math.sin((t - t0) * f * TAU);
export const secousse = (t, t0, amp = 26, d = .5) => { const k = t < t0 ? 0 : (1 - inv(t, t0, t0 + d)) ** 2 * amp; return [k * Math.sin(t * 91), k * Math.sin(t * 73 + 1)]; };

// ---------- hasard figé ----------
export const rnd = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
export const bruit = (x, s = 0) => { const i = Math.floor(x), f = x - i; return lerp(rnd(i, s), rnd(i + 1, s), f * f * (3 - 2 * f)) * 2 - 1; };

// ---------- couleurs ----------
const hex = c => { if (Array.isArray(c)) return c; c = c.replace('#', ''); if (c.length === 3) c = [...c].map(x => x + x).join(''); return [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16)); };
export const rgba = (c, a = 1) => { const [r, g, b] = hex(c); return `rgba(${r | 0},${g | 0},${b | 0},${a})`; };
export const mix = (a, b, k) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], clamp(k))).toString(16).padStart(2, '0')).join(''); };
export const fonce = (c, k = .2) => mix(c, '#1a0b2e', k), clair = (c, k = .2) => mix(c, '#ffffff', k);

// ---------- fonds & lumières ----------
export function degrade(c, stops, x0 = 0, y0 = 0, x1 = 0, y1 = H) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (stops.length - 1), s)); return g; }
export function radial(c, x, y, r, stops, r0 = 0) { const g = c.createRadialGradient(x, y, r0, x, y, r); stops.forEach((s, i) => Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (stops.length - 1), s)); return g; }
export function fond(c, stops) { c.fillStyle = degrade(c, stops); c.fillRect(-400, -400, W + 800, H + 800); }
export function lueur(c, x, y, r, coul, a = 1, mode = 'screen') { if (a <= 0 || r <= 0) return; c.save(); c.globalCompositeOperation = mode; c.fillStyle = radial(c, x, y, r, [rgba(coul, a), rgba(coul, a * .45), rgba(coul, a * .12), rgba(coul, 0)]); c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore(); }
export function vignette(c, a = .35, coul = '#0a0420') { c.fillStyle = radial(c, W / 2, H * .46, H * .68, [[0, rgba(coul, 0)], [.55, rgba(coul, 0)], [1, rgba(coul, a)]]); c.fillRect(-60, -60, W + 120, H + 120); }
export function rayons(c, x, y, n, c1, rot = 0, R = 1800, k = .5) { c.fillStyle = c1; c.beginPath(); for (let i = 0; i < n; i++) { const a = rot + i / n * TAU; c.moveTo(x, y); c.arc(x, y, R, a, a + TAU / n * k); c.closePath(); } c.fill(); }

// ---------- formes ----------
export function avec(c, o, f) { c.save(); if (o.a !== undefined) c.globalAlpha *= clamp(o.a); c.translate(o.x || 0, o.y || 0); if (o.r) c.rotate(o.r); if (o.s !== undefined || o.sx || o.sy) c.scale((o.s ?? 1) * (o.sx ?? 1), (o.s ?? 1) * (o.sy ?? 1)); f(c); c.restore(); }
export function cam(c, { x = W / 2, y = H / 2, z = 1, r = 0, dx = 0, dy = 0 }, f) { c.save(); c.translate(W / 2 + dx, H / 2 + dy); if (r) c.rotate(r); c.scale(z, z); c.translate(-x, -y); f(c); c.restore(); }
export const rond = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
export const ovale = (c, x, y, rx, ry, f, rot = 0) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); c.fill(); };
export const boite = (c, x, y, w, h, r, f) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
export const trait = (c, pts, coul, l, o = {}) => { c.strokeStyle = coul; c.lineWidth = l; c.lineCap = o.cap || 'round'; c.lineJoin = 'round'; if (o.dash) c.setLineDash(o.dash), c.lineDashOffset = o.off || 0; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (o.ferme) c.closePath(); c.stroke(); c.setLineDash([]); };
/** Courbe lisse passant par les points (Catmull-Rom). */
export function lisse(pts, ferme = true, k = 1) {
  const p = new Path2D(), n = pts.length, g = i => ferme ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < (ferme ? n : n - 1); i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), q = k / 6; p.bezierCurveTo(b[0] + (c[0] - a[0]) * q, b[1] + (c[1] - a[1]) * q, c[0] - (d[0] - b[0]) * q, c[1] - (d[1] - b[1]) * q, c[0], c[1]); }
  if (ferme) p.closePath(); return p;
}
/** Points régulièrement répartis sur une courbe lisse. */
export function courbe(pts, n = 6) { const L = [], g = i => pts[clamp(i, 0, pts.length - 1)]; for (let i = 0; i < pts.length - 1; i++) { const a = g(i - 1), b = g(i), q = g(i + 1), z = g(i + 2); for (let k = 0; k < n; k++) { const u = k / n, h = m => .5 * (2 * b[m] + (q[m] - a[m]) * u + (2 * a[m] - 5 * b[m] + 4 * q[m] - z[m]) * u * u + (3 * b[m] - a[m] - 3 * q[m] + z[m]) * u ** 3); L.push([h(0), h(1)]); } } L.push(pts[pts.length - 1]); return L; }
/** Tube à épaisseur variable : tentacules, trompes, queues, pattes. */
export function tube(pts, larg) {
  const n = pts.length, L = [], R = [], w = i => typeof larg === 'function' ? larg(i / (n - 1)) : lerp(larg[0], larg[1], i / (n - 1));
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d, r = w(i) / 2; L.push([pts[i][0] + nx * r, pts[i][1] + ny * r]); R.push([pts[i][0] - nx * r, pts[i][1] - ny * r]); }
  const p = new Path2D(), suit = Q => { for (let i = 1; i < n - 1; i++) p.quadraticCurveTo(Q[i][0], Q[i][1], (Q[i][0] + Q[i + 1][0]) / 2, (Q[i][1] + Q[i + 1][1]) / 2); p.lineTo(Q[n - 1][0], Q[n - 1][1]); };   // bords arrondis, sans facettes
  p.moveTo(L[0][0], L[0][1]); suit(L);
  const e = pts[n - 1], re = w(n - 1) / 2, ae = Math.atan2(L[n - 1][1] - e[1], L[n - 1][0] - e[0]); p.arc(e[0], e[1], re, ae, ae - Math.PI, true);
  R.reverse(); p.lineTo(R[0][0], R[0][1]); suit(R); R.reverse();
  const s = pts[0], rs = w(0) / 2, as = Math.atan2(R[0][1] - s[1], R[0][0] - s[0]); p.arc(s[0], s[1], rs, as, as - Math.PI, true); p.closePath(); return p;
}
/** Remplissage façon dessin animé : base + croissant d'ombre + reflet. */
export function cel(c, p, base, o = {}) {
  const { ombre = fonce(base, .22), dx = -10, dy = -14, reflet, rx = 8, ry = 12 } = o;
  c.save(); c.fillStyle = ombre; c.fill(p); c.clip(p); c.translate(dx, dy); c.fillStyle = base; c.fill(p);
  if (reflet) { c.translate(-dx, -dy); c.globalAlpha *= .55; c.fillStyle = reflet; const q = new Path2D(); q.addPath(p); c.fill(q); c.globalAlpha /= .55; c.translate(rx, ry); c.fillStyle = base; c.fill(p); }
  c.restore();
}
export const ombreSol = (c, x, y, rx, ry = rx * .22, a = .28, coul = '#0a0420') => { c.save(); c.translate(x, y); c.scale(1, ry / rx); c.fillStyle = radial(c, 0, 0, rx, [rgba(coul, a), rgba(coul, a * .8), rgba(coul, 0)]); c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill(); c.restore(); };
export function etoile(c, x, y, r, coul, n = 4, k = .32, rot = 0) { c.fillStyle = coul; c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * k : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
export function coeur(s = 1) { const p = new Path2D(); p.moveTo(0, 34 * s); p.bezierCurveTo(-62 * s, -6 * s, -46 * s, -52 * s, -18 * s, -46 * s); p.bezierCurveTo(-6 * s, -43 * s, 0, -32 * s, 0, -26 * s); p.bezierCurveTo(0, -32 * s, 6 * s, -43 * s, 18 * s, -46 * s); p.bezierCurveTo(46 * s, -52 * s, 62 * s, -6 * s, 0, 34 * s); p.closePath(); return p; }

// ---------- décors réutilisables ----------
export function etoiles(c, t, n = 120, s = 1, h = H, a = 1) { for (let i = 0; i < n; i++) { const x = rnd(i, s) * (W + 80) - 40, y = rnd(i, s + 1) * h, r = .8 + rnd(i, s + 2) ** 3 * 3.2, k = .45 + .55 * Math.abs(osc(t, .15 + rnd(i, s + 3) * .4, rnd(i, s + 4))); c.fillStyle = rgba(['#ffffff', '#ffe9c4', '#cfe3ff'][i % 3], a * k); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); if (r > 3.1) { c.globalAlpha = k * .8 * a; etoile(c, x, y, r * 4.2, '#ffffff', 4, .12); c.globalAlpha = 1; } } }
export const NUAGE = [[0, 0, 150], [-150, 40, 110], [150, 34, 118], [-250, 86, 76], [256, 84, 80], [-70, -76, 104], [84, -66, 112], [-180, 96, 70], [180, 100, 70], [0, 92, 90], [90, 98, 84], [-90, 98, 84]];
export function nuage(c, x, y, s, o = {}) {
  const { base = '#ffffff', ombre = '#bcd6f2', reflet = '#ffffff', t = 0, seed = 0, plat = 1 } = o, p = new Path2D();
  NUAGE.forEach(([a, b, r], i) => { const q = r * (1 + .035 * osc(t, .35, i * .21 + seed)); p.moveTo(a + q, b); p.arc(a, b, q, 0, TAU); });
  c.save(); c.translate(x, y); c.scale(s, s * plat); if (o.lueur) { c.shadowColor = o.lueur; c.shadowBlur = 60 * s; } c.fillStyle = ombre; c.fill(p); c.shadowColor = 'transparent';
  c.clip(p); c.fillStyle = degrade(c, [[0, reflet], [.45, base], [1, ombre]], 0, -190, 0, 180); c.fillRect(-400, -240, 800, 480);
  c.globalAlpha *= .5; NUAGE.forEach(([a, b, r], i) => { if (i < 7) { c.fillStyle = radial(c, a - r * .3, b - r * .42, r * 1.05, [[0, rgba(reflet, .95)], [.6, rgba(reflet, .25)], [1, rgba(reflet, 0)]]); c.beginPath(); c.arc(a, b, r, 0, TAU); c.fill(); } }); c.restore();
}
export function bulles(c, t, n, o = {}) { const { s = 0, x0 = 0, x1 = W, v = 90, r = 12, coul = '#d6f6ff', a = .55 } = o; for (let i = 0; i < n; i++) { const q = r * (.3 + rnd(i, s) ** 2), hh = H + 200, y = H + 60 - ((t * v * (.6 + rnd(i, s + 1)) + rnd(i, s + 2) * hh) % hh), x = lerp(x0, x1, rnd(i, s + 3)) + 18 * osc(t, .3 + rnd(i, s + 4) * .3, i * .37); c.globalAlpha = a; c.strokeStyle = coul; c.lineWidth = Math.max(1.5, q * .18); c.beginPath(); c.arc(x, y, q, 0, TAU); c.stroke(); c.fillStyle = rgba(coul, .16); c.fill(); rond(c, x - q * .35, y - q * .35, q * .2, '#fff'); } c.globalAlpha = 1; }
export function confettis(c, t, t0, x, y, n = 60, o = {}) { const { s = 5, v = 1500, g = 2600, cols = ['#FFD23F', '#FF5D73', '#3DDBD9', '#8B5CF6', '#ffffff'], d = 1.8 } = o, u = t - t0; if (u < 0 || u > d) return; for (let i = 0; i < n; i++) { const a = rnd(i, s) * TAU, q = v * (.35 + .65 * rnd(i, s + 1)), f = (1 - Math.exp(-2.6 * u)) / 2.6, px = x + Math.cos(a) * q * f, py = y + Math.sin(a) * q * f - 260 * f + g * u * u * .22; avec(c, { x: px, y: py, r: u * 9 * (rnd(i, s + 2) - .5) * 2 + i, sx: Math.cos(u * 9 + i), a: 1 - inv(u, d - .5, d) }, () => { c.fillStyle = cols[i % cols.length]; if (i % 3) c.fillRect(-9, -15, 18, 30); else { c.beginPath(); c.arc(0, 0, 11, 0, TAU); c.fill(); } }); } }
export function onde(c, x, y, t, t0, R = 700, coul = '#ffffff', l = 40, d = .55) { const k = inv(t, t0, t0 + d); if (k <= 0 || k >= 1) return; c.strokeStyle = rgba(coul, 1 - k); c.lineWidth = l * (1 - k) + 1; c.beginPath(); c.arc(x, y, R * outC(k), 0, TAU); c.stroke(); }
export function vitesse(c, t, o = {}) { const { n = 34, coul = '#ffffff', a = .35, dir = 1, s = 0, v = 3200 } = o; for (let i = 0; i < n; i++) { const x = rnd(i, s) * W, l = 120 + rnd(i, s + 1) * 340, hh = H + 700, y = ((t * v * (.6 + rnd(i, s + 2) * .8) + rnd(i, s + 3) * hh) % hh) * dir + (dir > 0 ? -350 : H + 350); c.strokeStyle = rgba(coul, a * (.3 + .7 * rnd(i, s + 4))); c.lineWidth = 2 + rnd(i, s + 5) * 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + l); c.stroke(); } }

// ---------- texte ----------
export const police = (c, taille, f = 'Titre') => { c.font = `${taille}px ${f}`; };
/** Gros texte « autocollant » : contour foncé, relief, dégradé. */
export function titre(c, s, x, y, taille, o = {}) {
  const { c1 = '#ffffff', c2 = c1, bord = '#1b1030', ep = taille * .15, relief = taille * .09, align = 'center', rot = 0, sc = 1, a = 1, max } = o;
  if (sc <= 0 || a <= 0) return 0; c.save(); police(c, taille); let k = 1; const lg = c.measureText(s).width; if (max && lg > max) k = max / lg;
  c.globalAlpha *= clamp(a); c.translate(x, y); c.rotate(rot); c.scale(sc * k, sc * k); c.textAlign = align; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  c.strokeStyle = bord; c.fillStyle = bord; c.lineWidth = ep; for (let i = Math.ceil(relief / 3); i >= 0; i--) { const d = Math.min(relief, i * 3); c.strokeText(s, 0, d); } c.fillStyle = c1 === c2 ? c1 : degrade(c, [c1, c2], 0, -taille * .72, 0, taille * .05); c.fillText(s, 0, 0); c.restore(); return lg * k;
}
export function texte(c, s, x, y, taille, coul = '#fff', o = {}) { c.save(); police(c, taille, o.f || 'Titre'); if (o.a !== undefined) c.globalAlpha *= clamp(o.a); c.textAlign = o.align || 'center'; c.textBaseline = o.base || 'middle'; c.translate(x, y); if (o.r) c.rotate(o.r); if (o.s !== undefined) c.scale(o.s, o.s); if (o.max) { const l = c.measureText(s).width; if (l > o.max) c.scale(o.max / l, o.max / l); } if (o.bord) { c.strokeStyle = o.bord; c.lineWidth = o.ep || taille * .16; c.lineJoin = 'round'; c.strokeText(s, 0, 0); } c.fillStyle = coul; c.fillText(s, 0, 0); c.restore(); }
export function etiquette(c, s, x, y, taille, o = {}) { const { fondc = '#ffffff', coul = '#1b1030', r = 999, px = .55, py = .34, sc = 1, rot = 0, a = 1, bord } = o; if (sc <= 0) return; c.save(); police(c, taille, o.f || 'Titre'); const l = c.measureText(s).width, w = l + taille * px * 2, h = taille * (1 + py * 2); c.globalAlpha *= clamp(a); c.translate(x, y); c.rotate(rot); c.scale(sc, sc); c.shadowColor = 'rgba(15,5,40,.28)'; c.shadowBlur = 22; c.shadowOffsetY = 8; c.fillStyle = fondc; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, Math.min(r, h / 2)); c.fill(); c.shadowColor = 'transparent'; if (bord) { c.strokeStyle = bord; c.lineWidth = taille * .1; c.stroke(); } c.fillStyle = coul; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 0, taille * .05); c.restore(); }
export const nombre = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
