// Les projets : gardés dans l'appareil et, si possible, dans l'espace privé de l'artefact pour les retrouver sur un autre appareil. Annuler / refaire. Signatures de validation.
import { sage } from './ui.js'; import { neuf } from './moteur/plans.js';
const net = o => JSON.parse(JSON.stringify(o)), hache = s => { let a = 0x811c9dc5, b = 5381; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const local = () => new Promise((ok, ko) => { const r = indexedDB.open('studio-projets', 1); r.onupgradeneeded = () => { r.result.createObjectStore('videos'); r.result.createObjectStore('reglages'); r.result.createObjectStore('vignettes'); }; r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
export const garde = async (b, k, v) => { try { const d = await local(); await new Promise((ok, ko) => { const t = d.transaction(b, 'readwrite'); v === undefined ? t.objectStore(b).delete(k) : t.objectStore(b).put(v, k); t.oncomplete = ok; t.onerror = t.onabort = () => ko(t.error); }); return true; } catch { return false; } };
export const lit = async (b, k) => { try { const d = await local(); return await new Promise(ok => { const s = d.transaction(b).objectStore(b), q = k === undefined ? s.getAll() : s.get(k); q.onsuccess = () => ok(q.result); q.onerror = () => ok(k === undefined ? [] : undefined); }); } catch { return k === undefined ? [] : undefined; } };

export const DEFAUT = { style: 'plat', accent: '#d9552f', persos: 'sans', couvert: true, cadre: true, voix: 5, vitesse: 1.05, sousTitres: 'phrase', ySous: 1455, pseudo: '', chaine: '', son: { fond: 'reel', choix: null, vol: {} }, type: 'saviez', duree: 70, reseaux: ['tiktok', 'youtube', 'instagram'] };
export const CHAINE = { id: 'chaine', nom: '', pseudo: '', reglages: DEFAUT, jours: [1, 3, 5], heure: '18:00', theme: '', maj: 0 };

class Etat extends EventTarget {
  videos = new Map(); chaine = net(CHAINE); db = null; pret = false; enLigne = 'attente'; hist = new Map();
  dit(t, d) { this.dispatchEvent(new CustomEvent(t, { detail: d })); }
  async ouvre() {
    for (const v of await lit('videos')) this.videos.set(v.id, v); const c = await lit('reglages', 'chaine'); if (c) this.chaine = this.complete(c); this.pret = true; this.dit('tout'); this.relie();
  }
  complete(c) { return { ...net(CHAINE), ...c, reglages: { ...net(DEFAUT), ...c.reglages, son: { ...DEFAUT.son, ...c.reglages?.son } } }; }
  // l'espace de l'artefact arrive plus tard, ou jamais : le studio marche sans
  async relie() {
    let db = null; try { db = await Promise.race([window.claude?.use?.('db') ?? null, new Promise(r => setTimeout(() => r(null), 12000))]); } catch { } if (!db) { this.enLigne = 'local'; this.dit('lien'); return; }
    const echec = () => { if (this.enLigne === 'attente') { this.enLigne = 'local'; this.dit('lien'); } }, T = setTimeout(echec, 10000);
    try {
      db.collection('videos').onSnapshot(s => { if (!s.metadata?.fromCache) { clearTimeout(T); this.db = db; this.enLigne = 'oui'; } let n = 0; const vus = new Set(); for (const d of s.docs) { const v = d.data(); if (!v || typeof v !== 'object') continue; vus.add(d.id); const l = this.videos.get(d.id); if (v.efface) { if (l && (l.maj ?? 0) <= (v.maj ?? 0)) { this.videos.delete(d.id); garde('videos', d.id, undefined); n++; } continue; } if (!l || (v.maj ?? 0) > (l.maj ?? 0)) { const c = net(v); c.id = d.id; this.videos.set(d.id, c); garde('videos', d.id, c); n++; if (l) this.dit('distant', d.id); } } if (!s.metadata?.fromCache) for (const [id, v] of this.videos) if (!vus.has(id)) this.envoie(id); else { const d = s.docs.find(q => q.id === id)?.data(); if (d && (d.maj ?? 0) < (v.maj ?? 0) && !this.enCours?.has(id)) this.envoie(id); } if (n) this.dit('tout'); this.dit('lien'); }, echec);
      db.doc('reglages/chaine').onSnapshot(s => { if (s.exists) { const c = net(s.data()); if ((c.maj ?? 0) > (this.chaine.maj ?? 0)) { this.chaine = this.complete(c); garde('reglages', 'chaine', this.chaine); this.dit('tout'); } } if (!s.metadata?.fromCache && (this.chaine.maj ?? 0) > (s.exists ? s.data().maj ?? 0 : 0)) db.doc('reglages/chaine').set(net(this.chaine)).catch(() => { }); }, () => { });
    } catch { echec(); }
  }
  file = new Map(); enCours = new Set();
  async envoie(id) { if (!this.db) return; if (this.enCours.has(id)) { this.file.set(id, 1); return; } this.enCours.add(id); try { const v = this.videos.get(id); await this.db.doc('videos/' + id).set(v ? net(v) : { efface: true, maj: Date.now() }); this.echecs = 0; } catch (e) { this.echecs = (this.echecs ?? 0) + 1; if (this.echecs === 1) this.dit('erreur', 'Enregistrement en ligne impossible pour l’instant. Vos vidéos restent gardées dans cet appareil.'); } finally { this.enCours.delete(id); if (this.file.delete(id) && (this.echecs ?? 0) < 3) this.envoie(id); } }
  attente = new Map();
  /** Enregistre un projet (tout de suite dans l'appareil, un peu après en ligne) */
  sauve(v, vite) { v.maj = Date.now(); this.videos.set(v.id, v); let g = this.attente.get(v.id); if (!g) this.attente.set(v.id, g = sage(() => { const q = this.videos.get(v.id); if (q) garde('videos', v.id, net(q)); this.envoie(v.id); }, 700)); vite ? g.vite() : g(); this.dit('video', v.id); }
  ote(id) { this.attente.get(id)?.stop(); const v = this.videos.get(id); this.videos.delete(id); garde('videos', id, undefined); garde('vignettes', id, undefined); this.envoie(id); this.dit('tout'); return v; }
  sauveChaine() { this.chaine.maj = Date.now(); garde('reglages', 'chaine', net(this.chaine)); if (this.db) this.db.doc('reglages/chaine').set(net(this.chaine)).catch(() => { }); this.dit('chaine'); }
  // ——— annuler / refaire, par projet ———
  h(id) { let q = this.hist.get(id); if (!q) this.hist.set(id, q = { avant: [], apres: [], groupe: null, t: 0 }); return q; }
  /** Modifie un projet en gardant l'état d'avant. groupe : les petites retouches d'affilée ne comptent que pour une. */
  change(v, f, groupe = null) { const q = this.h(v.id), t = Date.now(); if (!groupe || q.groupe !== groupe || t - q.t > 1500) { q.avant.push(this.cliche(v)); if (q.avant.length > 60) q.avant.shift(); } q.groupe = groupe; q.t = t; q.apres.length = 0; f(v); this.sauve(v); }
  cliche(v) { return JSON.stringify({ plans: v.plans, reglages: v.reglages, titre: v.titre, textes: v.textes }); }
  defait(v) { return this.pas(v, 'avant', 'apres'); } refait(v) { return this.pas(v, 'apres', 'avant'); }
  pas(v, a, b) { const q = this.h(v.id), s = q[a].pop(); if (!s) return false; q[b].push(this.cliche(v)); q.groupe = null; Object.assign(v, JSON.parse(s)); this.sauve(v); return true; }
}
export const E = new Etat();

// ——— validations : une signature de ce qui a été vu. La moindre retouche l'annule. ———
export const sigTexte = v => hache(JSON.stringify([v.titre, ...v.plans.map(p => [p.id, p.texte])]));
export const sigVideo = v => hache(JSON.stringify([sigTexte(v), v.plans, { ...v.reglages, reseaux: 0, type: 0, duree: 0 }]));
export const texteOK = v => !!v.valide?.texte && v.valide.texte === sigTexte(v);
export const videoOK = v => texteOK(v) && !!v.valide?.video && v.valide.video === sigVideo(v);
export const etape = v => v.publie ? 'publiee' : videoOK(v) ? (v.date ? 'programmee' : 'prete') : texteOK(v) ? 'video' : v.plans?.length ? 'texte' : 'idee';
export const ETAPES = { idee: 'En écriture', texte: 'Texte à valider', video: 'Vidéo à valider', prete: 'Validée', programmee: 'Programmée', publiee: 'Publiée' };
export const nouvelle = (o = {}) => ({ id: neuf('v'), v: 1, cree: Date.now(), maj: Date.now(), titre: '', sujet: '', reglages: net({ ...E.chaine.reglages, pseudo: E.chaine.pseudo || '', chaine: E.chaine.nom || '' }), plans: [], sources: [], textes: null, valide: {}, date: null, publie: null, ...o });
export const clone = net;
/** Prochain créneau libre selon les jours et l'heure de la chaîne */
export function creneau(apres = Date.now(), pris = [...E.videos.values()].map(v => v.date).filter(Boolean)) { const c = E.chaine, [h, m] = (c.heure || '18:00').split(':').map(Number), J = c.jours?.length ? c.jours : [1, 3, 5], d = new Date(apres); for (let i = 0; i < 400; i++) { const q = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i, h, m); if (q.getTime() > apres + 36e5 && J.includes(q.getDay()) && !pris.some(p => Math.abs(p - q.getTime()) < 6e5)) return q.getTime(); } return null; }
