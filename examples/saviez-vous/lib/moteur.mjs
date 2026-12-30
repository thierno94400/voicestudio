// Ligne de temps (calée sur la voix), sous-titres, synchro labiale, scènes et transitions.
import fs from 'node:fs';
import path from 'node:path';
import * as B from './base.mjs';
import { mascotte } from './mascotte.mjs';
const { W, H, TAU, clamp, inv, lerp, pop, outB, outC, ioC, inC, rgba, createCanvas } = B;

const net = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

export function ligneDeTemps(dossier) {
  const d = JSON.parse(fs.readFileSync(path.join(dossier, 'temps.json'), 'utf8')), par = Object.fromEntries(d.lignes.map(l => [l.id, l]));
  const wav = fs.readFileSync(path.join(dossier, 'voix.wav')); let p = 12; while (wav.toString('latin1', p, p + 4) !== 'data') p += 8 + wav.readUInt32LE(p + 4);
  const n = wav.readUInt32LE(p + 4) / 4 | 0, x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = wav.readFloatLE(p + 8 + i * 4);
  const pas = 44100 / 60, env = []; for (let i = 0; i * pas < n; i++) { let s = 0; const a = i * pas | 0, b = Math.min(n, a + pas * 1.5 | 0); for (let j = a; j < b; j++) s += x[j] * x[j]; env.push(Math.sqrt(s / (b - a + 1))); }
  const ref = [...env].sort((a, b) => a - b)[env.length * .93 | 0], mots = d.lignes.flatMap(l => l.mots);
  const T = {
    duree: d.duree, lignes: d.lignes, mots, env,
    d: id => par[id].debut, f: id => par[id].fin,
    /** instant où le mot est prononcé : m('h2', 'tonnes') ; n = quelle occurrence */
    m(id, mot, n = 0) { const k = net(mot), l = par[id].mots.filter(w => net(w.m).startsWith(k) || net(w.m.replace(/^.{1,2}['’]/, '')).startsWith(k)); if (!l[n]) throw new Error(`mot « ${mot} » introuvable dans ${id} : ${par[id].mots.map(w => w.m).join(' ')}`); return l[n].debut; },
    /** bouche de la mascotte à l'instant t */
    parle(t) { const i = t * 60, a = env[i | 0] || 0, b = env[(i | 0) + 1] || 0, o = clamp((lerp(a, b, i % 1) / ref - .12) * 1.05); const w = mots.find(w => t >= w.debut && t < w.fin); let v = 'a'; if (w) { const s = net(w.m), q = s[Math.min(s.length - 1, (t - w.debut) / Math.max(.05, w.fin - w.debut) * s.length | 0)] || 'a'; v = 'ou'.includes(q) ? 'o' : 'iey'.includes(q) ? 'i' : 'a'; } return { ouv: o < .1 ? 0 : o, v }; },
  };
  return T;
}

// ---------- sous-titres ----------
const PETITS = new Set('le la les l un une des du de d et ou a au aux en on ne n se s ce c il elle ils elles sur dans par pour que qu qui est son sa ses leur mais donc si y the pas plus tout vers meme avec sans vous grosse gros petit petits petite grande grand simple seul seule quelle quel chaque cette ces mon votre nos vos deux trois mille tres trop jamais ai a sont etait peut environ presque entre depuis chez sous des'.split(' '));
export function sousTitres(T, o = {}) {
  const { taille = 86, max = 930, accent = '#FFD93D', encre = '#1b1030' } = o, c = createCanvas(8, 8).getContext('2d'); B.police(c, taille); const esp = taille * .24, blocs = [];
  for (const l of T.lignes) {
    const w = l.mots.map(m => ({ ...m, txt: m.m.replace(/[\s\u00a0]*[,.;:…]+$/, ''), fort: m.fort })), n = w.length; w.forEach((m, i) => { const g = m.fort && !w[i - 1]?.fort ? taille * .17 : 0, d = m.fort && !w[i + 1]?.fort ? taille * .17 : 0; m.l = c.measureText(m.txt).width + g + d; m.dec = (g - d) / 2; });
    const colle = m => /['\u2019]$/.test(m.txt) ? taille * .02 : esp, large = g => g.reduce((s, m, i) => s + m.l + (i < g.length - 1 ? colle(m) : 0), 0);
    const coup = Array(n + 1).fill(1e9), de = Array(n + 1).fill(0); coup[0] = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j <= n; j++) {
      const g = w.slice(i, j), L = large(g); if (j - i > 1 && L > max) break;
      const fin = g[g.length - 1], ponct = /[,.;:!?…]$/.test(fin.m), petit = j < n && (/['\u2019]$/.test(fin.txt) || PETITS.has(net(fin.txt)) || /^\d/.test(fin.txt)) && !ponct, dedans = g.slice(0, -1).some(m => /[.!?:]$/.test(m.m)), virg = g.slice(0, -1).some(m => /,$/.test(m.m)), dur = (w[j]?.debut ?? l.fin) - g[0].debut;
      const k = ((L - max * .66) / max) ** 2 * 3 + (petit ? 1.3 : 0) + (dedans ? 4 : 0) + (virg ? 1.1 : 0) - (ponct ? .5 : 0) + (dur < .45 ? 1.2 : 0) + .35;
      if (coup[i] + k < coup[j]) { coup[j] = coup[i] + k; de[j] = i; }
    }
    const cuts = []; for (let j = n; j > 0; j = de[j]) cuts.unshift([de[j], j]);
    for (const [i, j] of cuts) { const g = w.slice(i, j), L = large(g); let x = -L / 2; g.forEach(m => { m.x = x + m.l / 2; x += m.l + colle(m); }); blocs.push({ mots: g, L, debut: g[0].debut - .05, id: l.id }); }
  }
  blocs.forEach((b, i) => { const s = blocs[i + 1]; const f = b.mots[b.mots.length - 1].fin; b.fin = s ? (s.debut - f < .55 ? s.debut : f + .3) : f + .04; });
  const dessine = (c, t, y = 1375, cache = []) => {
    const b = blocs.find(b => t >= b.debut && t < b.fin); if (!b || cache.includes(b.id)) return; const k = Math.min(1, max / b.L);
    c.save(); c.translate(W / 2, y); c.scale(k, k); B.police(c, taille); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    const app = m => inv(t, m.debut - .05, m.debut + .12);
    for (let i = 0; i < b.mots.length; i++) if (b.mots[i].fort && !b.mots[i - 1]?.fort) {
      const a = b.mots[i], u = app(a); if (u <= 0) continue; const g = a.x - a.l / 2; let d = g + a.l; for (let j = i + 1; b.mots[j]?.fort; j++) d = lerp(d, b.mots[j].x + b.mots[j].l / 2, outC(app(b.mots[j])));
      const s = .55 + .45 * B.back(2.4)(u); c.save(); c.translate((g + d) / 2, 0); c.rotate(-.022); c.scale(s, s); c.globalAlpha = clamp(u * 2.5); c.shadowColor = 'rgba(12,4,34,.45)'; c.shadowBlur = 18; c.shadowOffsetY = 8; c.fillStyle = accent; c.beginPath(); c.roundRect((g - d) / 2, -taille * .84, d - g, taille * 1.14, taille * .24); c.fill(); c.restore();
    }
    for (const m of b.mots) {
      const u = app(m); if (u <= 0) continue; const s = .55 + .45 * B.back(2.4)(u), actif = t < m.fin + .02;
      c.save(); c.translate(m.x, 0); c.scale(s, s); c.globalAlpha = clamp(u * 2.5);
      if (m.fort) { c.rotate(-.022); c.fillStyle = encre; c.fillText(m.txt, m.dec, 0); }
      else { c.shadowColor = 'rgba(12,4,34,.5)'; c.shadowBlur = 16; c.shadowOffsetY = 7; c.strokeStyle = encre; c.lineWidth = taille * .2; c.strokeText(m.txt, 0, 0); c.shadowColor = 'transparent'; c.fillStyle = actif ? '#FFF3B8' : '#fff'; c.fillText(m.txt, 0, 0); }
      c.restore();
    }
    c.restore();
  };
  return { blocs, dessine };
}

// ---------- transitions ----------
const tampon = [0, 1].map(() => createCanvas(W, H));
const capture = (i, f) => { const c = tampon[i].getContext('2d'); c.reset?.(); c.clearRect(0, 0, W, H); c.save(); f(c); c.restore(); return tampon[i]; };
const cadre = (c, x, y, f) => { c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, W, H); c.clip(); f(c); c.restore(); };
export const transitions = {
  iris(c, k, A, Z, s) { const [x, y] = s.iris || [W / 2, H * .42], R = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) * 1.03 * ioC(k); A(c); c.fillStyle = s.coul || '#FFD93D'; c.beginPath(); c.arc(x, y, R + 46 * (1 - k) + 14, 0, TAU); c.fill(); c.save(); c.beginPath(); c.arc(x, y, R, 0, TAU); c.clip(); Z(c); c.restore(); },
  gauche(c, k, A, Z) { const e = ioC(k); cadre(c, -W * e, 0, A); cadre(c, W * (1 - e), 0, Z); },
  droite(c, k, A, Z) { const e = ioC(k); cadre(c, W * e, 0, A); cadre(c, -W * (1 - e), 0, Z); },
  haut(c, k, A, Z) { const e = ioC(k); cadre(c, 0, -H * e, A); cadre(c, 0, H * (1 - e), Z); },
  bas(c, k, A, Z) { const e = ioC(k); cadre(c, 0, H * e, A); cadre(c, 0, -H * (1 - e), Z); },
  zoom(c, k, A, Z) { const e = ioC(k), a = capture(0, A), z = capture(1, Z), q = (im, s, al) => { c.save(); c.globalAlpha = al; c.translate(W / 2, H * .42); c.scale(s, s); c.drawImage(im, -W / 2, -H * .42); c.restore(); }; q(a, 1 + 1.6 * inC(k) + .4 * e, 1); q(z, lerp(.72, 1, outC(k)), clamp((k - .25) * 2.2)); },
  dezoom(c, k, A, Z) { const a = capture(0, A), z = capture(1, Z), q = (im, s, al) => { c.save(); c.globalAlpha = al; c.translate(W / 2, H * .42); c.scale(s, s); c.drawImage(im, -W / 2, -H * .42); c.restore(); }; q(z, lerp(1.55, 1, outC(k)), 1); q(a, lerp(1, .25, inC(k)), 1 - clamp((k - .35) * 2)); },
  bandes(c, k, A, Z, s) { const cols = [s.coul || '#FFD93D', '#ffffff', s.coul2 || '#FF5D73']; (k < .5 ? A : Z)(c); const h = H / 5; for (let i = 0; i < 5; i++) { const u = clamp(k * 1.5 - i * .1), x = u < .5 ? lerp(-W * 1.15, 0, ioC(u * 2)) : lerp(0, W * 1.15, ioC(u * 2 - 1)); c.fillStyle = cols[i % 3]; c.save(); c.transform(1, 0, -.18, 1, x + 170, 0); c.fillRect(-340, i * h - 2, W + 680, h + 4); c.restore(); } },
  flash(c, k, A, Z) { (k < .22 ? A : Z)(c); c.fillStyle = `rgba(255,255,255,${k < .22 ? k / .22 : (1 - (k - .22) / .78) ** 1.6})`; c.fillRect(-80, -80, W + 160, H + 160); },
};

let grain;
function pellicule(c) { if (!grain) { grain = createCanvas(270, 270); const g = grain.getContext('2d'), im = g.createImageData(270, 270); for (let i = 0; i < 270 * 270; i++) { const v = B.rnd(i, 3) > .5 ? 255 : 0; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 3 + B.rnd(i, 4) * 5; } g.putImageData(im, 0, 0); } for (let y = 0; y < H; y += 270) for (let x = 0; x < W; x += 270) c.drawImage(grain, x, y); }

/** Assemble un épisode : scènes + transitions + secousses + sous-titres. */
export function episode({ T, scenes, chocs = [], accent, ysub = () => 1375, cache = [], fin = T.duree }) {
  scenes.sort((a, b) => a.de - b.de); const st = sousTitres(T, { accent });
  return { duree: fin, scenes, st, dessine(c, t) {
    let i = 0; while (i + 1 < scenes.length && scenes[i + 1].de <= t) i++; const s = scenes[i], p = scenes[i - 1], d = s.trd ?? .42, k = (t - s.de) / d;
    const joue = q => cc => { cc.save(); q.f(cc, t - q.de, (scenes[scenes.indexOf(q) + 1]?.de ?? fin) - q.de, t); cc.restore(); };
    c.save(); let dx = 0, dy = 0; for (const [t0, a, du] of chocs) { const [x, y] = B.secousse(t, t0, a, du); dx += x; dy += y; } if (dx || dy) { c.translate(W / 2 + dx, H / 2 + dy); c.scale(1.035, 1.035); c.translate(-W / 2, -H / 2); }
    if (p && k < 1 && s.tr && s.tr !== 'coupe') transitions[s.tr](c, clamp(k), joue(p), joue(s), s); else joue(s)(c);
    c.restore(); pellicule(c); st.dessine(c, t, ysub(t), cache);
  } };
}

/** Carte signature : la mascotte est le « ? » de LE SAVIEZ-VOUS ? */
export function signature(c, u, d, t, { fonds, rayon, c1 = '#ffffff', c2 = '#FFE27A', deco, acc }) {
  B.fond(c, fonds); B.rayons(c, W / 2, 860, 16, rayon, t * .35, 1900); if (deco) deco(c, u, t); B.lueur(c, W / 2, 860, 760, '#ffffff', .28);
  c.save(); c.translate(W / 2 - 14, 850); const z = 1 + .03 * u; c.scale(z, z); c.rotate(-.05 + .012 * Math.sin(t * 5));
  const L = (s, x, y, q, t0) => B.titre(c, s, x, y - 60 * (1 - pop(u, t0, .3, outC)), q, { c1, c2, sc: pop(u, t0, .34), rot: (1 - pop(u, t0, .34)) * -.3 });
  L('LE', -345, -176, 200, .0); L('SAVIEZ', -110, 50, 246, .1); L('VOUS', -185, 278, 246, .26);
  const j = pop(u, .4, .4), h = u < .4 ? 0 : -170 * Math.sin(Math.PI * clamp((u - .4) / .42)); if (j > 0) mascotte(c, { x: 352, y: 184 + h, s: 1.02 * j, t, humeur: 'joie', ouv: u > .5 ? .75 : .2, squash: .16 * B.amorti(u, .82, 3, 7), r: .05, g: [-120, -4 + 20 * Math.sin(t * 16), 'ouverte', -.3, .9], d: [120, -10 - 20 * Math.sin(t * 16), 'ouverte', .3, .9], acc });
  c.restore();
}
