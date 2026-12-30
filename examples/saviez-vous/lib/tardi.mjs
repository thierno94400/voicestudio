// Le tardigrade : vu de face (debout) ou de profil ; « sec » 0→1 = il se dessèche en tonnelet.
import { Path2D, TAU, avec, cel, clair, clamp, courbe, fonce, lerp, mix, osc, ovale, rgba, rond, trait, tube } from './base.mjs';
import { clin, oeil } from './mascotte.mjs';

const griffes = (c, x, y, a, k, col) => avec(c, { x, y, r: a, s: k }, () => { c.fillStyle = col; for (const q of [-.55, 0, .55]) avec(c, { r: q }, () => { c.beginPath(); c.moveTo(12, -6); c.quadraticCurveTo(32, -7, 38, 6); c.quadraticCurveTo(26, 4, 12, 7); c.fill(); }); });
function patte(c, a, b, l, col, om, dk, k = 1) { if (k < .06) return; const e = [lerp(a[0], b[0], k), lerp(a[1], b[1], k)], m = [(a[0] + e[0]) / 2 + (e[1] - a[1]) * .1, (a[1] + e[1]) / 2 - (e[0] - a[0]) * .1], an = Math.atan2(e[1] - m[1], e[0] - m[0]); griffes(c, e[0], e[1], an, l / 46 * k, dk); cel(c, tube(courbe([a, m, e], 6), [l * 1.12, l * .84]), col, { ombre: om, dx: -4, dy: -5 }); }

/** Repère : centre du corps ; de face ≈ 200 × 420, de profil ≈ 460 × 230. */
export function tardigrade(c, o = {}) {
  const { x = 540, y = 800, s = 1, t = 0, r = 0, sens = 1, vue = 'face', humeur = 'joie', ouv = 0, lx = 0, ly = 0, sec = 0, marche = 0, coul = '#F090B4', bras, jambes, acc, dos, squash = 0, ph = 0, a = 1 } = o;
  avec(c, { x, y, r, sx: s * sens * (1 + squash * .4), sy: s * (1 - squash), a }, () => {
    const col = mix(coul, '#B98A66', sec * .8), om = fonce(col, .2), far = fonce(col, .24), farO = fonce(col, .38), dk = '#6A2C55', q = lerp(1, .58, sec), g = lerp(1, .8, sec), L = 1 - sec, face = vue === 'face', b = 1 + .012 * osc(t, .8, ph);
    const seg = face ? [[0, 142 * q, 86 * g], [0, 66 * q, 104 * g * b], [0, -22 * q, 98 * g]] : [[-152 * q, 16, 62 * g], [-84 * q, 2, 84 * g], [6 * q, -6, 93 * g * b], [94 * q, 0, 84 * g]], T = face ? [0, -128 * q, 92 * g] : [176 * q, -8, 80 * g];
    if (dos) dos(c);
    if (face) { const Y = [-52, 26, 98, 168], X = [80, 92, 84, 44]; for (let i = 3; i >= 0; i--) for (const z of [-1, 1]) { const w = 14 * osc(t, 1.1, i * .22 + (z > 0 ? .5 : 0)) * (marche || .35), P = i === 3 ? (jambes || [[-62, 236], [62, 236]])[z > 0 ? 1 : 0] : [z * (X[i] + 74), Y[i] + 26 + w]; if (i || !bras) patte(c, [z * X[i] * .8 * g, Y[i] * q], [P[0], P[1] * lerp(1, .7, sec)], i === 3 ? 60 : 50, col, om, dk, L); } }
    else for (let i = 0; i < 4; i++) { const X = [-150, -78, 4, 84][i] * q, w = marche ? 34 * osc(t, 1.5, i * .25 + .5) : 6 * osc(t, .6, i * .3), h = marche ? 14 * Math.max(0, osc(t, 1.5, i * .25 + .75)) : 0; patte(c, [X + 44, 40], [X + 52 + w, 102 - h], 44, far, farO, dk, L); }
    const p = new Path2D(); for (const [X, Y, R] of [...seg, T]) { p.moveTo(X + R, Y); p.arc(X, Y, R, 0, TAU); } cel(c, p, col, { ombre: om, dx: -9, dy: -13 }); c.save(); c.clip(p);
    c.strokeStyle = rgba(om, .75); c.lineWidth = 7; c.lineCap = 'round'; const S = [...seg, T]; for (let i = 0; i < S.length - 1; i++) { const A = S[i], B = S[i + 1], M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; c.beginPath(); if (face) { const w = (A[2] + B[2]) * .5; c.moveTo(-w * .96, M[1] - 4); c.quadraticCurveTo(0, M[1] + 40 * q, w * .96, M[1] - 4); } else { const h = (A[2] + B[2]) * .5; c.moveTo(M[0] + 8, -h * .96); c.quadraticCurveTo(M[0] - 24, 0, M[0] + 8, h * .9); } c.stroke(); }
    ovale(c, face ? -36 : -40, face ? 60 * q : -56 * g, face ? 26 : 74, face ? 60 * q : 15, 'rgba(255,255,255,.2)', face ? .1 : -.04); if (sec > .05) { c.strokeStyle = rgba(farO, .5 * sec); c.lineWidth = 5; for (let i = 0; i < 6; i++) { c.beginPath(); if (face) { const Y = (-190 + i * 70) * q; c.moveTo(-70, Y); c.quadraticCurveTo(-20, Y + 22, 10, Y + 4); c.quadraticCurveTo(44, Y - 12, 74, Y + 10); } else { const X = (-190 + i * 74) * q; c.moveTo(X, -80); c.quadraticCurveTo(X + 18, -20, X, 10); c.quadraticCurveTo(X - 12, 44, X + 8, 80); } c.stroke(); } } c.restore();
    if (!face) for (let i = 0; i < 4; i++) { const X = [-150, -78, 4, 84][i] * q, w = marche ? 34 * osc(t, 1.5, i * .25) : 6 * osc(t, .6, i * .3 + .4), h = marche ? 14 * Math.max(0, osc(t, 1.5, i * .25 + .25)) : 0; patte(c, [X, 46], [X + w, 118 - h], 50, col, om, dk, L); }
    // visage
    const X0 = T[0] + (face ? 0 : 20) + lx * 9, Y0 = T[1] + ly * 8, ec = face ? 43 : 33, F = '#3a1a2c', ferme = sec > .5 || humeur === 'dort' || humeur === 'fier'; avec(c, { x: X0, y: Y0, s: g }, () => {
      for (const z of [-1, 1]) { if (face || z < 0) ovale(c, z * (ec + 24), 22, 15, 10, 'rgba(255,60,110,.42)'); if (humeur === 'ko') { for (const u of [-1, 1]) trait(c, [[z * ec - 13, -14 - 13 * u], [z * ec + 13, -14 + 13 * u]], F, 8); continue; } if (humeur === 'surpris' || humeur === 'peur') ovale(c, z * ec, -14, 23, 27, '#fff'); oeil(c, z * ec + (humeur === 'surpris' ? lx * 5 : 0), -14, humeur === 'surpris' || humeur === 'peur' ? 10 : 14, humeur === 'surpris' || humeur === 'peur' ? 13 : 19, { ferme: ferme ? 1 : clin(t, ph + 2), coul: F }); const n = { triste: .42, peur: .4, decide: -.42, surpris: 0 }[humeur]; if (n !== undefined) avec(c, { x: z * ec, y: -50, r: z * n }, () => { c.strokeStyle = F; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(-14, 0); c.quadraticCurveTo(0, -6, 14, 0); c.stroke(); }); }
      ovale(c, 0, 33, 39, 31, om); ovale(c, 0, 29, 38, 30, clair(col, .34)); const m = 8 + 17 * clamp(ouv); if (ouv > .08) { rond(c, 0, 29, m + 5, '#C9606B'); rond(c, 0, 29, m, '#5B1A34'); for (let i = 0; i < 8; i++) { const u = i / 8 * TAU; rond(c, Math.cos(u) * m, 29 + Math.sin(u) * m, 3, '#FFE9E0'); } } else { c.strokeStyle = F; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); if (humeur === 'triste' || humeur === 'ko' || humeur === 'peur') { c.moveTo(-13, 36); c.quadraticCurveTo(0, 22, 13, 36); } else { c.moveTo(-14, 25); c.quadraticCurveTo(0, 41, 14, 25); } c.stroke(); }
      if (acc) acc(c);
    });
    if (face && bras) for (const z of [-1, 1]) patte(c, [z * 72 * g, -40 * q], bras[z > 0 ? 1 : 0], 50, col, om, dk, L);
  });
}
/** Accessoires, dans le repère du visage. */
export const tacc = {
  lunettes(c) { c.fillStyle = '#1a1030'; for (const q of [-1, 1]) { c.beginPath(); c.roundRect(q * 42 - 34, -36, 68, 46, [10, 10, 24, 24]); c.fill(); } c.fillRect(-14, -30, 28, 9); c.fillStyle = 'rgba(255,255,255,.35)'; for (const q of [-66, 18]) { c.beginPath(); c.moveTo(q, -30); c.lineTo(q + 18, -30); c.lineTo(q + 4, 0); c.closePath(); c.fill(); } },
  bonnet(c) { const p = new Path2D(); p.moveTo(-84, -44); p.bezierCurveTo(-80, -122, 80, -122, 84, -44); p.closePath(); cel(c, p, '#3E8AE8', { dx: -6, dy: -6 }); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-90, -62, 180, 30, 15); c.fill(); rond(c, 0, -116, 21, '#fff'); },
  ourson(c) { for (const q of [-1, 1]) { rond(c, q * 66, -70, 34, '#A8693C'); rond(c, q * 66, -68, 19, '#F2C79B'); } },
};
