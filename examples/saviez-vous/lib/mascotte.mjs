// La mascotte : un « ? » vivant. Son corps est le point ; son crochet se redresse en « ! » quand il découvre quelque chose.
import { Path2D, TAU, avec, cel, clamp, degrade, lerp, lisse, osc, ovale, radial, rgba, rnd, tube, rond } from './base.mjs';

const ENCRE = '#2b1645', J1 = '#FFE680', J2 = '#FFC628', J3 = '#FF9A1F';
const Q = [[-58, -232], [-44, -284], [4, -308], [54, -282], [62, -232], [34, -194], [6, -168], [0, -136]];   // ?
const X = [[0, -330], [0, -302], [0, -274], [0, -246], [0, -220], [0, -192], [0, -164], [0, -140]];             // !

/** Clignement naturel : 0 = ouvert, 1 = fermé. */
export const clin = (t, s = 0) => { const p = 2.7, k = Math.floor(t / p + s), u = t / p + s - k, d = .15 + rnd(k, 9 + s) * .7; const v = Math.abs(u - d) / .035; return v < 1 ? 1 - v * v : 0; };

export function oeil(c, x, y, rx, ry, o = {}) {
  const { lx = 0, ly = 0, ferme = 0, coul = ENCRE } = o;
  if (ferme > .85) { c.strokeStyle = coul; c.lineWidth = rx * .5; c.lineCap = 'round'; c.beginPath(); c.arc(x, y - ry * .1, rx * .95, .15 * Math.PI, .85 * Math.PI); c.stroke(); return; }
  c.save(); c.translate(x + lx, y + ly); c.scale(1, 1 - ferme); ovale(c, 0, 0, rx, ry, coul); rond(c, -rx * .28, -ry * .4, rx * .42, '#fff'); c.globalAlpha *= .75; rond(c, rx * .34, ry * .36, rx * .2, '#fff'); c.restore();
}
export function bouche(c, x, y, l, ouv, o = {}) {
  const { coul = ENCRE, langue = '#ff6b81', sourire = 1, v = 'a', ep = 7 } = o;
  if (ouv < .08) { c.strokeStyle = coul; c.lineWidth = ep; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - l * .5, y - 3 * sourire); c.quadraticCurveTo(x, y + l * .42 * sourire, x + l * .5, y - 3 * sourire); c.stroke(); return; }
  const w = l * (v === 'o' ? .62 : v === 'i' ? 1.12 : .95) * .5, h = l * (v === 'o' ? 1 : v === 'i' ? .55 : .9) * ouv, p = new Path2D();
  if (v === 'o' || sourire < 0) p.ellipse(x, y + h * .35, w, Math.max(4, h * .72), 0, 0, TAU);
  else { p.moveTo(x - w, y - 2); p.quadraticCurveTo(x, y - 2 + h * .12, x + w, y - 2); p.bezierCurveTo(x + w * 1.02, y + h * .75, x + w * .45, y + h * 1.12, x, y + h * 1.12); p.bezierCurveTo(x - w * .45, y + h * 1.12, x - w * 1.02, y + h * .75, x - w, y - 2); p.closePath(); }
  c.fillStyle = coul; c.fill(p); c.save(); c.clip(p); ovale(c, x + w * .1, y + h * (v === 'o' ? 1.02 : 1.15), w * .8, h * .5, langue); if (v !== 'o' && h > 12) { c.fillStyle = '#fff'; c.fillRect(x - w * .7, y - 6, w * 1.4, 5 + h * .16); } c.restore();
}

function main(c, [x, y, type = 'moufle', rot = 0, s = 1], miroir) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s * (miroir ? -1 : 1), s);
  const p = new Path2D();
  if (type === 'doigt') { p.roundRect(-16, -74, 26, 66, 13); p.moveTo(28, 0); p.arc(0, 4, 29, 0, TAU); }
  else if (type === 'pouce') { p.roundRect(-14, -58, 25, 56, 12); p.moveTo(29, 6); p.arc(0, 6, 29, 0, TAU); }
  else if (type === 'ouverte') { [-.75, -.25, .25, .75].forEach(a => { const X1 = Math.sin(a) * 36, Y1 = -Math.cos(a) * 36; p.moveTo(X1 + 12, Y1); p.arc(X1, Y1, 12, 0, TAU); }); p.moveTo(29, 0); p.arc(0, 0, 29, 0, TAU); p.moveTo(41, 6); p.arc(30, 6, 11, 0, TAU); }
  else { p.arc(0, 0, 28, 0, TAU); p.moveTo(33, -8); p.arc(22, -10, 12, 0, TAU); }
  c.fillStyle = '#E98412'; c.fill(p); c.clip(p); c.translate(-4, -6); c.fillStyle = '#FFC02B'; c.fill(p); c.restore();
}

export function mascotte(c, o) {
  const { x = 540, y = 960, s = 1, t = 0, lx = 0, ly = 0, ouv = 0, v = 'a', humeur = 'joie', excl = 0, r = 0, squash = 0, g, d, acc, dos, clignote = 1, ombre = 0, hy = 0 } = o;
  c.save(); c.translate(x, y); if (ombre) { c.save(); c.translate(0, 118 * s); c.scale(1, .2); c.fillStyle = radial(c, 0, 0, 130 * s, ['rgba(20,8,50,.34)', 'rgba(20,8,50,.24)', 'rgba(20,8,50,0)']); c.beginPath(); c.arc(0, 0, 130 * s, 0, TAU); c.fill(); c.restore(); }
  c.rotate(r); c.scale(s * (1 + squash * .5), s * (1 - squash)); if (squash) c.translate(0, 100 * squash);
  if (dos) dos(c);
  // crochet ? → !
  const e = clamp(excl), P = Q.map((q, i) => { const k = (7 - i) / 7, w = k * k; return [lerp(q[0], X[i][0], e) + w * (9 * osc(t, .55) + lx * 6), lerp(q[1], X[i][1], e) + w * 5 * osc(t, .8, .2) + hy * w]; });
  const L = []; for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < 6; k++) { const u = k / 6, a = P[Math.max(0, i - 1)], b = P[i], q = P[i + 1], z = P[Math.min(7, i + 2)], f = (n) => .5 * (2 * b[n] + (q[n] - a[n]) * u + (2 * a[n] - 5 * b[n] + 4 * q[n] - z[n]) * u * u + (3 * b[n] - a[n] - 3 * q[n] + z[n]) * u ** 3); L.push([f(0), f(1)]); } L.push(P[7]);
  const ho = tube(L, k => lerp(lerp(40, 34, k), lerp(58, 26, k), e)); cel(c, ho, J2, { ombre: '#F08A12', dx: -7, dy: -7 });
  c.save(); c.clip(ho); c.fillStyle = degrade(c, ['rgba(255,240,170,.85)', 'rgba(255,240,170,0)'], 0, -330, 0, -170); c.fillRect(-120, -480, 240, 380); c.restore();
  // corps
  const b = new Path2D(); b.ellipse(0, 0, 106, 100, 0, 0, TAU); c.fillStyle = '#EE8410'; c.fill(b); c.save(); c.clip(b); c.translate(-8, -11); c.fillStyle = radial(c, -34, -48, 178, [[0, J1], [.42, J2], [1, J3]]); c.fill(b); c.restore();
  c.save(); c.globalAlpha *= .6; ovale(c, -46, -62, 25, 13, '#fff', -.62); c.restore();
  // visage
  const M = { joie: [0, 0, 1, 1], surpris: [-15, 0, 1.24, 1], inquiet: [-9, .42, 1.08, -1], pense: [-6, -.25, .95, .4], fier: [2, -.22, .92, 1], blase: [7, 0, .9, 0], triste: [-7, .5, 1, -1], fou: [-18, 0, 1.36, 1], decide: [6, -.42, .98, .6] }[humeur] || [0, 0, 1, 1];
  const cl = clignote ? clin(t, s * .13) : 0, joieF = humeur === 'fier' ? 1 : 0, ex = 37, ey = -12;
  c.save(); c.globalAlpha *= .5; ovale(c, -68 + lx * 5, 20 + ly * 4, 17, 11, '#ff6f61'); ovale(c, 68 + lx * 5, 20 + ly * 4, 17, 11, '#ff6f61'); c.restore();
  if (humeur === 'surpris' || humeur === 'fou') for (const q of [-1, 1]) ovale(c, q * ex + lx * 8, ey + ly * 6, 27 * M[2] * .92, 33 * M[2] * .92, '#fff');
  for (const q of [-1, 1]) oeil(c, q * ex + lx * 10, ey + ly * 9, 16 * M[2], (humeur === 'blase' ? 15 : 23) * M[2] * (humeur === 'surpris' ? .82 : humeur === 'fou' ? .62 : 1), { ferme: joieF || cl });
  if (humeur === 'blase') for (const q of [-1, 1]) { c.fillStyle = J2; c.fillRect(q * ex - 26 + lx * 10, ey - 34 + ly * 9, 52, 24); c.strokeStyle = '#D97A10'; c.lineWidth = 5; c.beginPath(); c.moveTo(q * ex - 22 + lx * 10, ey - 10 + ly * 9); c.lineTo(q * ex + 22 + lx * 10, ey - 10 + ly * 9); c.stroke(); }
  c.strokeStyle = '#8a4a10'; c.lineWidth = 8; c.lineCap = 'round'; for (const q of [-1, 1]) { c.save(); c.translate(q * ex + lx * 11, ey - 40 + M[0] + ly * 8); c.rotate(q * M[1]); c.beginPath(); c.moveTo(-15, 0); c.quadraticCurveTo(0, -7, 15, 0); c.stroke(); c.restore(); }
  bouche(c, lx * 8, 32 + ly * 6, 46, ouv, { sourire: M[3], v });
  if (acc) acc(c);
  main(c, g || [-134, 44 + 5 * osc(t, .7)], true); main(c, d || [134, 44 + 5 * osc(t, .7, .4)], false);
  c.restore();
}

// ---------- accessoires (dessinés dans le repère de la mascotte) ----------
export const acc = {
  beret(c) { avec(c, { x: 10, y: -86, r: .1 }, () => { ovale(c, 0, 0, 92, 34, '#17306b'); ovale(c, -6, -8, 88, 30, '#2347a0'); boite2(c, -4, -48, 9, 20, '#17306b'); }); c.strokeStyle = '#3b1f12'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(-2, 22); c.quadraticCurveTo(-20, 12, -40, 24); c.moveTo(2, 22); c.quadraticCurveTo(20, 12, 40, 24); c.stroke(); },
  casque(c) { const p = new Path2D(); p.ellipse(0, -8, 138, 134, 0, 0, TAU); c.fillStyle = 'rgba(190,225,255,.17)'; c.fill(p); c.strokeStyle = '#EAF2FF'; c.lineWidth = 12; c.stroke(p); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.arc(0, -8, 112, Math.PI * 1.08, Math.PI * 1.32); c.stroke(); c.fillStyle = '#C9D6EE'; c.beginPath(); c.roundRect(-104, 104, 208, 30, 15); c.fill(); },
  masque(c) { c.strokeStyle = '#0d2b4a'; c.lineWidth = 12; c.beginPath(); c.ellipse(0, -14, 104, 60, 0, Math.PI * 1.06, Math.PI * 1.94); c.stroke(); const p = new Path2D(); p.roundRect(-78, -54, 156, 82, 38); c.fillStyle = 'rgba(150,235,255,.3)'; c.fill(p); c.strokeStyle = '#FF5D73'; c.lineWidth = 13; c.stroke(p); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-56, -34); c.lineTo(-36, -42); c.stroke(); c.strokeStyle = '#FF5D73'; c.lineWidth = 16; c.beginPath(); c.moveTo(66, 54); c.quadraticCurveTo(118, 50, 116, -20); c.lineTo(116, -96); c.stroke(); },
  gaulois(c) { const p = new Path2D(); p.moveTo(-98, -44); p.bezierCurveTo(-96, -132, -40, -152, 0, -156); p.bezierCurveTo(40, -152, 96, -132, 98, -44); p.quadraticCurveTo(0, -72, -98, -44); cel(c, p, '#C9CFDD', { ombre: '#8B93AB' }); c.strokeStyle = '#E2A33B'; c.lineWidth = 13; c.beginPath(); c.moveTo(-100, -46); c.quadraticCurveTo(0, -76, 100, -46); c.stroke(); for (const q of [-1, 1]) avec(c, { x: q * 96, y: -84, sx: q, r: -.25 * q }, () => { for (const [a, l] of [[.0, 66], [-.32, 78], [-.64, 84]]) avec(c, { r: a }, () => ovale(c, l * .55, -6, l * .55, 13, a === -.32 ? '#fff' : '#e9ecf6')); }); },
  lunettesSoleil(c) { c.fillStyle = '#1a1030'; for (const q of [-1, 1]) { c.beginPath(); c.roundRect(q * 38 - 33, -36, 66, 46, [10, 10, 24, 24]); c.fill(); } c.fillRect(-12, -30, 24, 9); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(-62, -30); c.lineTo(-44, -30); c.lineTo(-58, 0); c.closePath(); c.fill(); c.beginPath(); c.moveTo(14, -30); c.lineTo(32, -30); c.lineTo(18, 0); c.closePath(); c.fill(); },
  egypte(c) { const p = new Path2D(); p.moveTo(-104, 70); p.lineTo(-112, -30); p.bezierCurveTo(-104, -118, -46, -132, 0, -132); p.bezierCurveTo(46, -132, 104, -118, 112, -30); p.lineTo(104, 70); p.lineTo(74, 62); p.bezierCurveTo(88, -10, 74, -62, 0, -66); p.bezierCurveTo(-74, -62, -88, -10, -74, 62); p.closePath(); c.save(); c.fillStyle = '#F2B632'; c.fill(p); c.clip(p); c.fillStyle = '#1F5FBF'; for (let i = -6; i < 9; i++) { c.save(); c.translate(0, i * 27); c.fillRect(-140, 0, 280, 12); c.restore(); } c.restore(); c.fillStyle = '#F2B632'; c.beginPath(); c.roundRect(-78, -78, 156, 18, 9); c.fill(); ovale(c, 0, -92, 11, 19, '#E0533D'); },
  sueur(c, t) { for (let i = 0; i < 3; i++) { const u = (t * .9 + i / 3) % 1; c.globalAlpha = (1 - u) * .9; c.fillStyle = '#7fdcff'; c.beginPath(); const x = [-92, 88, 70][i], y = -58 + u * 74 + i * 9; c.moveTo(x, y - 15); c.quadraticCurveTo(x + 11, y + 3, x, y + 9); c.quadraticCurveTo(x - 11, y + 3, x, y - 15); c.fill(); } c.globalAlpha = 1; },
};
function boite2(c, x, y, w, h, f) { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, w / 2); c.fill(); }
