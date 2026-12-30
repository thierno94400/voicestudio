// Le film : déroulé dans le temps, caméra, transitions, sous-titres. dessine(ctx, t) donne l'image exacte à l'instant t.
import { W, H, borne, mele, sort, doux, entre, bruit, retour, graine, mix, fonce, lumi, rond, cercle, poly, toile, libere, alea } from './base.js';
import { Pinceau, STYLES } from './styles.js'; import { decor } from './decors.js'; import { element, tempsMot } from './elements.js'; import { blocsSousTitres, sousTitres, titre } from './texte.js';

export const CAMERAS = { auto: 'Automatique', fixe: 'Fixe', avance: 'Avance', recule: 'Recule', gauche: 'Glisse à gauche', droite: 'Glisse à droite', monte: 'Monte', descend: 'Descend', punch: 'Coup de zoom', secousse: 'Secousse' };
export const TRANSITIONS = { auto: 'Selon le style', coupe: 'Coupe nette', glisse: 'Glissement', cercle: 'Cercle', page: 'Page tournée', fondu: 'Fondu', efface: 'Coup d’éponge', eclat: 'Éclat', mosaique: 'Mosaïque', zoom: 'Zoom' };
const LARGES = new Set(['barres', 'liste', 'frise', 'question', 'etapes', 'globe', 'duel', 'proportion', 'pourcentage', 'fin']);
const X0 = -190, Y0 = -200, LW = 1460, LH = 2280;
export const decoupe = t => String(t ?? '').split(/\s+/).filter(Boolean).reduce((L, m) => { if (/^[?!:;»%…–-]+$/.test(m) && L.length) L[L.length - 1] += '\u00a0' + m; else if (L.length && /^«$/.test(L.at(-1))) L[L.length - 1] += '\u00a0' + m; else L.push(m); return L; }, []);
// durée estimée tant que la voix n'est pas enregistrée
export function estime(mots, vitesse = 1.05) { let t = .05; return mots.map(m => { const a = t; const n = m.replace(/[^\p{L}\p{N}]/gu, '').length, ch = (m.match(/\d/g) || []).length; t += (.085 + n * .056 + ch * .11) / (vitesse / 1.05); const f = t; t += /[.!?…]$/.test(m) ? .34 : /[,;:]$/.test(m) ? .17 : 0; return [a, f]; }); }

/** Durée d'une scène, voix comprise (estimée si la voix n'existe pas encore) */
export const dureePlan = (p, vitesse, i, n, v) => { const B = v?.duree ?? (estime(decoupe(p.texte), vitesse).at(-1)?.[1] ?? 0) + .15; return Math.max(1.8, (p.avant ?? (i ? .3 : .42)) + B + (p.apres ?? (i === n - 1 ? 1.1 : .22))); };
function cam(p, t) {
  const d = p.duree, u = borne(t / d), e = doux(u), f = p.p.focus ?? [540, 860], k = p.camera; let x = 0, y = 0, z = 1, r = 0;
  if (k === 'fixe') z = 1 + .035 * u; else if (k === 'avance') { z = mele(1.01, 1.17, e); x = (f[0] - 540) * .32 * e; y = (f[1] - 960) * .2 * e; } else if (k === 'recule') { z = mele(1.2, 1.01, e); x = (f[0] - 540) * .32 * (1 - e); y = (f[1] - 960) * .2 * (1 - e); } else if (k === 'gauche') { z = 1.05; x = mele(72, -72, e); } else if (k === 'droite') { z = 1.05; x = mele(-72, 72, e); } else if (k === 'monte') { z = 1.05; y = mele(80, -50, e); } else if (k === 'descend') { z = 1.05; y = mele(-80, 50, e); }
  else if (k === 'punch') { const q = p.p.camMot != null ? tempsMot(p, p.p.camMot) : d * .5, v = sort(borne((t - q) / .3)); z = mele(1.01 + .03 * u, 1.2, v); x = (f[0] - 540) * .34 * v; y = (f[1] - 960) * .22 * v; } else if (k === 'secousse') { const q = p.p.camMot != null ? tempsMot(p, p.p.camMot) : .25, v = t < q ? 0 : Math.exp(-(t - q) * 2.6); z = 1.06; x = 34 * v * bruit(t * 19, 4); y = 34 * v * bruit(t * 19, 9); r = .014 * v * bruit(t * 15, 6); }
  return { x, y, z, r };
}

export class Film {
  constructor(R, echelle = .5) { this.R = R; this.e = echelle; this.lieux = new Map(); this.garde = 3; this.monde = null; }
  /** Met le projet en temps : chaque plan reçoit son début, sa durée et l'instant de chaque mot */
  monte(projet, infos = {}) {
    const r = projet.reglages, st = STYLES[r.style] ? r.style : 'plat'; if (this.style !== st) { this.videLieux(); this.R.vide(); } this.style = st; this.projet = projet; this.r = r; const s = STYLES[st];
    this.P = new Pinceau(st); this.P.echelle = s.pixels ? 1 / s.pixels : this.e; this.P2 = new Pinceau(st); this.P2.echelle = this.e; this.accent = r.accent || '#e2703a'; const l = lumi(this.accent); this.accentTexte = l > .56 ? fonce(this.accent, borne((l - .56) * 1.5 + .1, 0, .45)) : this.accent;
    let t = 0; this.plans = projet.plans.map((p, i) => {
      const M = decoupe(p.texte), v = infos[p.id], ok = v?.mots?.length === M.length, B = ok ? v.mots : estime(M, r.vitesse ?? 1.05), avant = p.avant ?? (i ? .3 : .42), voix = ok ? v.duree : (B.at(-1)?.[1] ?? 0) + .15, apres = p.apres ?? (i === projet.plans.length - 1 ? 1.1 : .22), duree = Math.max(1.8, avant + voix + apres);
      const mots = M.map((m, k) => ({ m, a: avant + B[k][0], b: avant + B[k][1] })), prec = projet.plans[i - 1], suite = prec && !p.transition && prec.decor === p.decor && (prec.moment ?? 'jour') === (p.moment ?? 'jour') && (prec.teinte ?? '') === (p.teinte ?? '');
      const q = { p, i, debut: t, duree, avant, mots, env: v?.env, voixReelle: ok, blocs: blocsSousTitres(mots), camera: !p.camera || p.camera === 'auto' ? (LARGES.has(p.mise) ? 'fixe' : ['avance', 'droite', 'recule', 'gauche'][i % 4]) : p.camera, transition: i ? (suite ? 'suite' : !p.transition || p.transition === 'auto' ? s.transition : p.transition) : 'coupe' }; t += duree; return q;
    }); this.duree = t; this.boites = []; return this;
  }
  planA(t) { let k = 0; for (let i = 0; i < this.plans.length; i++) if (t >= this.plans[i].debut) k = i; return k; }
  images(i) { const p = this.projet.plans[i], L = new Set(); if (!p) return L; for (const e of p.els ?? []) { for (const v of [e.emoji, e.tient, ...(e.cles ?? []).map(k => k.tient), ...(e.items ?? []).map(k => k?.emoji)]) if (v) L.add(v); } return L; }
  async prepare(i) { const tr = this.r.persos ?? 'visage'; await this.R.charge(); await Promise.all([...this.images(i)].map(e => { const k = this.R.vivant(e) && tr === 'aucun' ? null : e; return k ? this.R.image(k, tr === 'ombre' ? 'yeux' : tr) : Promise.all(['🪶', '🐚', '🐾', '🥚', '🌿', '🕸️'].map(q => this.R.image(q, tr))); })); if (!this.monde && (this.projet.plans[i]?.els ?? []).some(e => e.g === 'globe')) this.monde = await (await fetch(this.R.base + 'monde.json')).json(); this.lieu(i); }
  videLieux() { for (const d of this.lieux.values()) d.couches.forEach(q => libere(q.im)); this.lieux.clear(); }
  lieu(i) {
    const p = this.plans[i], id = [this.style, p.p.decor, p.p.moment, p.p.teinte ?? this.accent, p.p.graine ?? p.p.decor].join('|'); let D = this.lieux.get(id); if (D) { this.lieux.delete(id); this.lieux.set(id, D); return D; }
    const P = new Pinceau(this.style), e = this.P.echelle; P.echelle = e; D = decor(P, p.p.decor, p.p.moment ?? 'jour', graine(p.p.graine ?? p.p.decor) % 900 + 1, p.p.teinte ?? this.accent); D.P = P;
    for (const q of D.couches) if (q.fixe) { const c = toile(LW * e, LH * e), x = c.getContext('2d'); x.scale(e, e); x.translate(-X0, -Y0); P.sur(x); P.temps(0); P.n = 0; P.fin = 1; P.amb = D.amb; q.fixe(P); P.fin = 0; q.im = c; }
    this.lieux.set(id, D); while (this.lieux.size > this.garde) { const [k, v] = this.lieux.entries().next().value; v.couches.forEach(q => libere(q.im)); this.lieux.delete(k); } return D;
  }
  // une scène entière (décor + éléments), sans sous-titres
  scene(x, i, t, o = {}) {
    const p = this.plans[i], D = this.lieu(i), s = STYLES[this.style], pix = s.pixels, w = x.canvas.width, e = w / W; let c = x, ec = e;
    if (pix) { this.petit ??= toile(W / pix, H / pix); c = this.petit.getContext('2d', { willReadFrequently: true }); ec = 1 / pix; }
    const tq = this.P.temps(t); this.P2.temps(t); const K = o.sansCamera ? { x: 0, y: 0, z: 1, r: 0 } : cam(p, tq); c.setTransform(ec, 0, 0, ec, 0, 0); c.globalAlpha = 1; c.imageSmoothingEnabled = true; c.fillStyle = D.fond; c.fillRect(0, 0, W, H);
    const cadre = (z, f = 1) => { const k = 1 + (K.z - 1) * borne(.25 + .75 * z, 0, 1.5) * f; c.translate(540 - K.x * z * f, 1000 - K.y * z * f); if (K.r) c.rotate(K.r * f); c.scale(k, k); c.translate(-540, -1000); };
    const couche = q => { c.save(); cadre(q.z); if (q.im) c.drawImage(q.im, X0, Y0, LW, LH); if (q.vif) { D.P.sur(c); D.P.temps(t); D.P.amb = D.amb; q.vif(D.P, D.P.t); } c.restore(); };
    for (const q of D.couches) if (q.z <= 1.01) couche(q);
    const P = this.P; Object.assign(P, { amb: null, sombre: D.sombre, lointain: D.lointain, fond: D.fond, prof: 0, n: 0 }); Object.assign(this.P2, { amb: null, sombre: D.sombre, lointain: D.lointain, fond: D.fond, prof: 0 }); P.sur(c); const boites = o.boites ? [] : null;
    const ctx = { P, R: this.R, accent: p.p.teinte && p.p.accentLieu ? p.p.teinte : this.accent, accentTexte: this.accentTexte, traits: this.r.persos ?? 'visage', couvert: this.r.couvert, mots: p.mots, duree: p.duree, monde: this.monde, boites, pose: o.pose, voix: q => { const v = q - p.avant; if (!p.env) return Math.abs(Math.sin(v * 11)) * (v > 0 && v < p.duree - p.avant - .3 ? .6 : 0); return p.env[Math.floor(v * 25)] ?? 0; }, passe: pix ? 1 : 0, sansSol: ['ciel', 'espace', 'corps', 'parchemin'].includes(p.p.decor) };
    const BAS = new Set(['perso', 'objet', 'effet', 'fleche', 'duel', 'image']); for (const el of p.p.els ?? []) { if (pix && !BAS.has(el.g)) continue; c.save(); cadre(1, BAS.has(el.g) ? 1 : .3); ctx.t0 = Math.max(0, tempsMot(ctx, el.mot, .04)); element(ctx, el, tq); c.restore(); }
    if (o.fantomes?.els && !pix) for (const f of o.fantomes.temps) { const el = o.fantomes.els; c.save(); cadre(1, BAS.has(el.g) ? 1 : .3); c.globalAlpha = .24; const b0 = ctx.boites; ctx.boites = null; element(ctx, { ...el, m: 'aucun', e: 'aucune' }, f); ctx.boites = b0; c.restore(); }
    for (const q of D.couches) if (q.z > 1.01) couche(q);
    if (pix) { this.palette(c); x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false; x.drawImage(this.petit, 0, 0, w, x.canvas.height); this.moyen ??= toile(360, 640); const ym = this.moyen.getContext('2d'); ym.setTransform(1, 0, 0, 1, 0, 0); ym.clearRect(0, 0, 360, 640); ym.setTransform(1 / 3, 0, 0, 1 / 3, 0, 0); ym.imageSmoothingEnabled = false; ym.globalAlpha = 1; P.sur(ym); ctx.passe = 2; ctx.boites = null; const c0 = c; c = ym; for (const el of p.p.els ?? []) { if (BAS.has(el.g) && !(el.nom && ['perso', 'objet'].includes(el.g))) continue; c.save(); cadre(1, BAS.has(el.g) ? 1 : .3); if (!BAS.has(el.g)) ctx.boites = boites; ctx.t0 = Math.max(0, tempsMot(ctx, el.mot, .04)); element(ctx, el, tq); ctx.boites = null; c.restore(); } c = c0; x.drawImage(this.moyen, 0, 0, w, x.canvas.height); }
    if (o.boites) this.boites = boites.map(b => { const f = BAS.has(b.e.g) ? 1 : .3, k = 1 + (K.z - 1) * f; return { ...b, X: 540 - K.x * f + (b.x - 540) * k, Y: 1000 - K.y * f + (b.y - 1000) * k, k }; }); this.K = K; x.setTransform(e, 0, 0, e, 0, 0); return p;
  }
  // palette réduite et tramage façon console 16 bits
  palette(c) { const w = c.canvas.width, h = c.canvas.height, d = c.getImageData(0, 0, w, h), a = d.data, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], n = 14, q = 255 / (n - 1); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const b = (B[(y & 3) * 4 + (x & 3)] / 16 - .47) * q * .55; a[i] = Math.round((a[i] + b) / q) * q; a[i + 1] = Math.round((a[i + 1] + b) / q) * q; a[i + 2] = Math.round((a[i + 2] + b) / q) * q; } c.putImageData(d, 0, 0); }
  dessine(x, t, o = {}) {
    const n = this.plans.length; if (!n) return; t = borne(t, 0, this.duree - 1e-3); const i = o.plan ?? this.planA(t), p = this.plans[i], tp = t - p.debut, e = x.canvas.width / W, D = p.transition === 'suite' ? .3 : p.transition === 'coupe' ? 0 : .46;
    if (i && tp < D && !o.sansTransition) { this.tampon ??= toile(1, 1); if (this.tampon.width !== x.canvas.width) { this.tampon.width = x.canvas.width; this.tampon.height = x.canvas.height; } const y = this.tampon.getContext('2d'), a = this.plans[i - 1]; this.scene(x, i - 1, t - a.debut); this.scene(y, i, tp, o); this.passage(x, this.tampon, p.transition, tp / D, i); } else this.scene(x, i, tp, o);
    x.setTransform(e, 0, 0, e, 0, 0); x.globalAlpha = 1; x.imageSmoothingEnabled = true; const P = this.P2; P.sur(x); if (!o.sansSousTitres && (this.r.sousTitres ?? 'phrase') !== 'aucun') sousTitres(P, p.blocs, tp, { forme: this.r.sousTitres ?? 'phrase', accent: this.accentTexte, y: this.r.ySous ?? 1455 });
    P.fond = P.s.feuille ?? '#101418'; P.temps(t); P.finition(x, P.t); if (this.r.pseudo && !o.sansPseudo) { x.save(); x.globalAlpha = .62; x.font = '600 30px "Sora", sans-serif'; x.textAlign = 'center'; x.lineWidth = 6; x.strokeStyle = 'rgba(0,0,0,.35)'; x.strokeText(this.r.pseudo, 540, 1612); x.fillStyle = '#ffffff'; x.fillText(this.r.pseudo, 540, 1612); x.restore(); } return i;
  }
  passage(x, B, type, u, g) {
    const w = x.canvas.width, h = x.canvas.height, e = w / W, v = doux(u), A = this.accent, enc = STYLES[this.style].encre ?? '#ffffff', pose = (dx = 0, dy = 0, k = 1) => { x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.translate(w / 2 + dx * e, h / 2 + dy * e); x.scale(k, k); x.drawImage(B, -w / 2, -h / 2); x.restore(); }; x.setTransform(e, 0, 0, e, 0, 0); x.globalAlpha = 1; x.imageSmoothingEnabled = true;
    if (type === 'suite' || type === 'fondu') { x.globalAlpha = v; pose(); x.globalAlpha = 1; }
    else if (type === 'glisse') { const q = 1 - (1 - u) ** 3, d = g % 2 ? 1 : -1; x.save(); x.fillStyle = A; x.fillRect(d > 0 ? W * (1 - q) - 70 : W * q - W - 0, 0, W + 70, H); x.beginPath(); x.rect(d > 0 ? W * (1 - q) : W * q - W, 0, W, H); x.clip(); pose(d * W * (1 - q) * .35); x.restore(); }
    else if (type === 'cercle') { const r = v * 1180; x.save(); x.fillStyle = A; x.beginPath(); x.arc(540, 900, r + 44 * Math.sin(u * Math.PI), 0, 7); x.fill(); x.beginPath(); x.arc(540, 900, r, 0, 7); x.clip(); pose(); x.restore(); }
    else if (type === 'page') { const X = mele(W + 160, -260, v); x.save(); x.beginPath(); x.moveTo(X + 130, -10); x.lineTo(W + 400, -10); x.lineTo(W + 400, H + 10); x.lineTo(X - 60, H + 10); x.closePath(); x.save(); x.clip(); pose(); x.restore(); x.beginPath(); x.moveTo(X + 130, -10); x.lineTo(X - 60, H + 10); x.lineTo(X - 60 + 190 * Math.sin(u * Math.PI) + 8, H + 10); x.lineTo(X + 130 + 130 * Math.sin(u * Math.PI) + 8, -10); x.closePath(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 40 * e; x.fillStyle = STYLES[this.style].feuille ?? '#fffdf6'; x.fill(); x.restore(); }
    else if (type === 'efface') { const r = alea(g + 3), n = 7, bh = H / n; x.save(); x.beginPath(); for (let j = 0; j < n; j++) { const q = borne(u * 1.7 - j * .1), W2 = (W + 160) * doux(q); if (j % 2) x.rect(W + 80 - W2, j * bh - 1, W2, bh + 2); else x.rect(-80, j * bh - 1, W2, bh + 2); } x.clip(); pose(); x.restore(); }
    else if (type === 'eclat') { const R = v * 1500, n = 18, r = alea(g + 9), Q = Array.from({ length: n * 2 }, (_, k) => (k % 2 ? .72 : 1) * (.9 + r(0, .2))), f = k => { x.beginPath(); Q.forEach((q, j) => { const a = j / (n * 2) * 6.283; x[j ? 'lineTo' : 'moveTo'](540 + k * q * Math.cos(a), 900 + k * q * Math.sin(a)); }); x.closePath(); }; x.save(); f(R + 90 * Math.sin(u * Math.PI)); x.fillStyle = '#ffd83d'; x.fill(); x.lineWidth = 12; x.strokeStyle = '#111114'; x.stroke(); f(R); x.clip(); pose(); x.restore(); }
    else if (type === 'mosaique') { const k = Math.max(1, Math.round(Math.sin(u * Math.PI) * 26)), src = u < .5 ? null : B, q = toile(Math.ceil(w / (k * 6 * e)), Math.ceil(h / (k * 6 * e))), y = q.getContext('2d'); y.drawImage(src ?? x.canvas, 0, 0, q.width, q.height); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false; x.drawImage(q, 0, 0, w, h); x.restore(); libere(q); }
    else if (type === 'zoom') { if (u < .5) { const q = entre(u * 2); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.translate(w / 2, h / 2); x.scale(1 + q * 1.6, 1 + q * 1.6); x.drawImage(x.canvas, -w / 2, -h / 2); x.restore(); } else pose(0, 0, 1 + (1 - sort((u - .5) * 2)) * .5); }
    else pose();
  }
  /** Image de couverture : la scène choisie, avec le titre en grand */
  couverture(x, texte, i = 0, t = null) { const p = this.plans[borne(i, 0, this.plans.length - 1)]; const els = p.p.els; p.p.els = (els ?? []).filter(e => !['titre', 'texte', 'nombre', 'question', 'liste', 'bulle'].includes(e.g)); try { this.scene(x, p.i, t ?? p.duree * .7, { sansCamera: true }); } finally { p.p.els = els; } const P = this.P2; P.sur(x); titre(P, { texte: texte || this.projet.titre || '', x: 540, y: 430, t: 9, accent: this.accentTexte, taille: 150, max: 960, lignes: 4 }); P.finition(x, 0); }
  ferme() { this.videLieux(); this.R.vide(); for (const k of ['tampon', 'petit', 'moyen']) { libere(this[k]); this[k] = null; } }
}
