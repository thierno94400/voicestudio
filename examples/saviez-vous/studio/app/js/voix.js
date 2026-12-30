// La voix du studio : une phrase par scène, calculée dans l'appareil puis gardée, avec l'instant de chaque mot et l'ouverture de la bouche.
import { decoupe } from './moteur/film.js';
export const VOIX = [ // les 10 timbres du modèle ; hauteur et relief mesurés, prénoms inventés
  { id: 5, nom: 'Félix', dit: 'homme, claire' }, { id: 8, nom: 'Ismaël', dit: 'homme, médium' }, { id: 7, nom: 'Hugo', dit: 'homme, grave' }, { id: 6, nom: 'Gaspard', dit: 'homme, très grave et posée' }, { id: 9, nom: 'Jules', dit: 'homme, très grave et animée' },
  { id: 4, nom: 'Éloïse', dit: 'femme, grave' }, { id: 2, nom: 'Capucine', dit: 'femme, médium et très animée' }, { id: 0, nom: 'Alma', dit: 'femme, claire et animée' }, { id: 3, nom: 'Daphné', dit: 'femme, aiguë et posée' }, { id: 1, nom: 'Bérénice', dit: 'femme, aiguë et animée' }];
const hache = s => { let a = 0x811c9dc5, b = 5381; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
/** Ouverture de la bouche, 25 fois par seconde (0 à 1) */
export function bouche(x, sr) { const h = Math.round(sr / 25), n = Math.ceil(x.length / h), e = new Float32Array(n); let m = 0; for (let i = 0; i < n; i++) { let s = 0, k = 0; for (let j = i * h, f = Math.min(x.length, j + h); j < f; j += 2) { s += x[j] * x[j]; k++; } e[i] = Math.sqrt(s / Math.max(1, k)); if (e[i] > m) m = e[i]; } const T = Float32Array.from(e).sort(), r = T[Math.floor(n * .92)] || m || 1; for (let i = 0; i < n; i++) e[i] = Math.min(1, Math.max(0, e[i] / r - .06)) ** .8; return e; }
const db = () => new Promise((ok, ko) => { const r = indexedDB.open('studio-sons', 1); r.onupgradeneeded = () => { r.result.createObjectStore('v'); r.result.createObjectStore('f'); }; r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
export const tiroir = { // réserve dans l'appareil ; si elle est indisponible, tout marche quand même, sans rien garder
  m: new Map(),
  async lit(b, k) { if (this.m.has(b + k)) return this.m.get(b + k); try { const d = await db(); return await new Promise(ok => { const q = d.transaction(b).objectStore(b).get(k); q.onsuccess = () => ok(q.result); q.onerror = () => ok(); }); } catch { } },
  async garde(b, k, v) { try { const d = await db(); const r = await new Promise(ok => { const t = d.transaction(b, 'readwrite'); t.objectStore(b).put(v, k); t.oncomplete = () => ok(1); t.onerror = t.onabort = () => ok(0); }); if (r) return true; } catch { } this.m.set(b + k, v); return false; },
  async ote(b, k) { this.m.delete(b + k); try { const d = await db(); d.transaction(b, 'readwrite').objectStore(b).delete(k); } catch { } },
  async clefs(b) { try { const d = await db(); return await new Promise(ok => { const q = d.transaction(b).objectStore(b).getAllKeys(); q.onsuccess = () => ok(q.result); q.onerror = () => ok([]); }); } catch { return []; } },
};
const court = x => { const y = new Int16Array(x.length); for (let i = 0; i < x.length; i++) y[i] = Math.max(-1, Math.min(1, x[i])) * 32767; return y; }, long = x => { const y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) y[i] = x[i] / 32767; return y; };

const clair = m => 'La voix n’a pas pu se faire. Vérifiez la connexion, puis réessayez. Détail : ' + m;
export class Voix {
  constructor(url = new URL('./voix.worker.js', import.meta.url)) { this.url = url; this.w = null; this.att = new Map(); this.n = 0; this.prete = false; this.surCharge = null; this.vit = null; }
  ouvrier() { if (this.w) return this.w; const w = this.w = new Worker(this.url, { type: 'module' }); w.onmessage = ({ data: m }) => { if (m.type === 'charge') { this.surCharge?.(m.lu, m.total); return; } if (m.type === 'pret') this.prete = true; const a = this.att.get(m.id); if (!a) return; this.att.delete(m.id); m.type === 'erreur' ? a[1](new Error(clair(m.message))) : a[0](m); }; w.onerror = e => { const m = clair(e.message || 'elle ne démarre pas sur cet appareil'); for (const a of this.att.values()) a[1](new Error(m)); this.att.clear(); this.ferme(); }; return w; }
  demande(m) { return new Promise((ok, ko) => { const id = ++this.n; this.att.set(id, [ok, ko]); this.ouvrier().postMessage({ ...m, id }); }); }
  charge() { return this.demande({ type: 'charge' }).then(() => { this.prete = true; }); }
  ferme() { this.w?.terminate(); this.w = null; this.prete = false; for (const a of this.att.values()) a[1](new Error('arrêt')); this.att.clear(); }
  static cle(texte, r) { return 'a2' + hache([texte.replace(/’/g, "'"), r.voix ?? 5, r.vitesse ?? 1.05, r.langue ?? 'fr', r.prise ?? 1].join('|')); }
  /** Voix d'une scène : { son, sr, duree, mots, env }. Déjà faite ? elle revient tout de suite. */
  async scene(p, r, { seulementGardee = false } = {}) {
    if (p.maVoix) { const v = await tiroir.lit('f', p.maVoix); if (v) return { ...v, son: long(v.son), env: bouche(long(v.son), v.sr) }; }
    const texte = p.texte.trim(); if (!texte) return null; const q = { ...r, prise: p.prise ?? 1 }, k = Voix.cle(texte, q), v = await tiroir.lit('v', k); if (v) { const son = long(v.son); return { ...v, son, env: bouche(son, v.sr) }; } if (seulementGardee) return null;
    const m = await this.demande({ type: 'dis', texte: p.dit?.trim() || texte, langue: r.langue ?? 'fr', voix: r.voix ?? 5, vitesse: r.vitesse ?? 1.05, graine: p.prise ?? 1, mots: decoupe(p.dit?.trim() || texte) }); this.vit = m.ms / 1000 / m.duree; const n = decoupe(texte).length, son = m.son; let mots = m.mots; if (mots.length !== n) mots = repartit(texte, m.duree);
    await tiroir.garde('v', k, { son: court(son), sr: m.sr, duree: m.duree, mots }); return { son, sr: m.sr, duree: m.duree, mots, env: bouche(son, m.sr) };
  }
  dejaFaite(p, r) { return this.scene(p, r, { seulementGardee: true }); }
}
/** Sans repères exacts : les mots se partagent la durée selon leur longueur */
export function repartit(texte, duree, debut = .06) { const M = decoupe(texte), P = M.map(m => 1.4 + m.replace(/[^\p{L}\p{N}]/gu, '').length + (/[.!?…]$/.test(m) ? 4 : /[,;:]$/.test(m) ? 2 : 0)), T = P.reduce((a, b) => a + b, 0) || 1; let t = debut; const d = duree - debut - .08; return M.map((m, i) => { const a = t, f = t + d * P[i] / T; t = f; return [+a.toFixed(3), +(f - .02).toFixed(3)]; }); }
/** Un fichier son de la personne, découpé aux silences pour coller aux scènes */
export function decoupeVoix(x, sr, textes) {
  const h = Math.round(sr * .02), n = Math.floor(x.length / h), e = new Float32Array(n); let max = 0; for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < h; j++) s += x[i * h + j] ** 2; e[i] = Math.sqrt(s / h); if (e[i] > max) max = e[i]; } const T = Float32Array.from(e).sort(), seuil = Math.max(max * .035, T[Math.floor(n * .08)] * 2.2); let a = 0, z = n - 1; while (a < z && e[a] < seuil) a++; while (z > a && e[z] < seuil) z--; const S = []; for (let i = a, d = -1; i <= z; i++) { if (e[i] < seuil) { if (d < 0) d = i; } else if (d >= 0) { if (i - d >= 7) S.push([d, i]); d = -1; } }
  const P = textes.map(t => decoupe(t).reduce((s, m) => s + 1.4 + m.length + (/[.!?…]$/.test(m) ? 5 : /[,;:]$/.test(m) ? 2 : 0), 0)), tot = P.reduce((u, v) => u + v, 0) || 1, coupes = [a]; let s = 0; for (let i = 0; i < textes.length - 1; i++) { s += P[i]; const vise = a + (z - a) * s / tot; let m = null, c = 1e9; for (const [d, f] of S) { const q = (d + f) / 2; if (q <= coupes.at(-1) + 12) continue; const k = Math.abs(q - vise) / (z - a) - Math.min(.03, (f - d) * .0012); if (k < c) { c = k; m = q; } } coupes.push(m != null && c < .12 ? m : Math.max(coupes.at(-1) + 5, vise)); } coupes.push(z + 1);
  return textes.map((_, i) => { const d = Math.max(0, Math.floor(coupes[i]) * h - (i ? 0 : Math.round(.05 * sr))), f = Math.min(x.length, Math.ceil(coupes[i + 1]) * h + (i === textes.length - 1 ? Math.round(.1 * sr) : 0)); return x.slice(d, f); });
}
export const pourTiroir = (x, sr, texte) => { const duree = x.length / sr; return { son: court(x), sr, duree, mots: repartit(texte, duree) }; };
