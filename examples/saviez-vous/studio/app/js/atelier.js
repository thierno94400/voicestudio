// L'atelier : relie le moteur d'animation, la voix, le son et la fabrication. Lecteur d'aperçu, vignettes de scènes, file de fabrication.
import { Reserve } from './moteur/objets.js'; import { Film, dureePlan } from './moteur/film.js'; import { compose, illustre, neuf, realigne, coupe } from './moteur/plans.js'; import { Voix, tiroir, bouche } from './voix.js'; import { Sonotheque, mixe, partition, FONDS } from './son.js'; import { E, texteOK, videoOK, garde, lit } from './etat.js'; import { claude, scenePropre, sourcesPropres, textesPropres } from './claude.js'; import { pause } from './ui.js';
const abs = p => new URL('../' + p, import.meta.url).href;
export const R = new Reserve(abs('donnees/')), S = new Sonotheque(abs('sons/')), V = new Voix();
const POLICES = ['800 40px Sora', '600 40px Sora', '700 40px Fredoka', '400 40px Bangers', '400 40px "Caveat Brush"', '400 40px "Jersey 10"', '700 40px Recursive'];
let pretM = null; export const moteur = () => pretM ??= Promise.all([R.charge(), ...POLICES.map(f => document.fonts.load(f, 'Aéœ 12').catch(() => { }))]).catch(e => { pretM = null; throw e; });
export let monde = null; export const chargeMonde = async () => monde ??= await (await fetch(abs('donnees/monde.json'))).json();

// ——— dessins ajoutés par la personne ———
const inscrits = new Set();
export async function inscrit(v) { for (const [id, o] of Object.entries(v.dessins ?? {})) { if (inscrits.has(id)) continue; if (o.svg) { R.ajoute(id, { svg: o.svg }); inscrits.add(id); } else if (o.fichier) { const b = await tiroir.lit('f', id); if (b) { R.ajoute(id, { url: URL.createObjectURL(b instanceof Blob ? b : new Blob([b])) }); inscrits.add(id); } } } }
export const nomDessin = (v, e) => v?.dessins?.[e]?.nom ?? R.info?.[R.cle(e)]?.nom ?? '';

// ——— scènes brutes → plans complets ———
const CADRE = e => { const k = R.cle(e); return !(k && R.d[k]?.r); };
export function plansDe(scenes, reglages, debut = 0, n = scenes.length, prec = null) { const filtre = b => reglages.cadre ? { ...b, objets: (b.objets ?? []).filter(o => CADRE(typeof o === 'string' ? o : o?.emoji)), items: b.items?.map(k => k && typeof k === 'object' && k.emoji && !CADRE(k.emoji) ? { ...k, emoji: undefined } : k) } : b; return scenes.map((b, i) => prec = compose(filtre(scenePropre(b)), { R, reglages, i: debut + i, n, prec })).filter(p => p.texte); }
export async function metEnScene(v, texte) { await moteur(); await chargeMonde(); return plansDe(illustre(texte, { R, monde }), v.reglages); }
export const sorties = { compose: (b, v, i) => plansDe([b], v.reglages, i, v.plans.length, v.plans[i - 1] ?? null)[0] };

// ——— voix d'un projet ———
export async function voixDe(v) { const r = {}; await Promise.all(v.plans.map(async p => { const q = await V.dejaFaite(p, v.reglages).catch(() => null); if (q) r[p.id] = q; })); return r; }
export const voixManquantes = (v, L) => v.plans.filter(p => p.texte.trim() && !L[p.id]);

// ——— lecteur d'aperçu ———
let ctxA = null; export const audio = () => { if (!ctxA) { const C = globalThis.AudioContext ?? globalThis.webkitAudioContext; ctxA = new C({ latencyHint: 'interactive' }); } if (ctxA.state !== 'running') ctxA.resume?.().catch(() => { }); return ctxA; };
export class Lecteur {
  constructor(c, o = {}) { this.c = c; this.x = c.getContext('2d', { alpha: false }); this.o = o; this.e = o.echelle ?? .5; this.film = new Film(R, this.e); this.film.garde = o.garde ?? 3; c.width = Math.round(1080 * this.e); c.height = Math.round(1920 * this.e); this.t = 0; this.joue = false; this.voix = {}; this.fini = false; this.prets = new Map(); this.sonActif = true; this.boites = false; }
  async charge(v) { this.v = v; await moteur(); await inscrit(v); this.voix = await voixDe(v); if (this.fini) return; this.remonte(); }
  remonte() { if (!this.v?.plans?.length || this.fini) return; const i = this.film.plans?.length ? this.film.planA(this.t) : 0, dt = this.film.plans?.[i] ? this.t - this.film.plans[i].debut : 0; this.film.monte(this.v, this.voix); if (this.film.monde == null && this.v.plans.some(p => p.els.some(e => e.g === 'globe'))) chargeMonde().then(m => { this.film.monde = m; this.dessine(); }); this.prets.clear(); this.duree = this.film.duree; const p = this.film.plans[Math.min(i, this.film.plans.length - 1)]; this.t = Math.min(p.debut + Math.min(dt, p.duree - .02), this.duree - .02); this.mix = null; this.petits = new Map(); if (this.joue) this.pause(); this.dessine(); this.o.surMonte?.(); }
  get plan() { return this.film.plans?.length ? this.film.planA(this.t) : 0; }
  async prepare(i) { if (i < 0 || i >= this.film.plans.length) return; let p = this.prets.get(i); if (!p) this.prets.set(i, p = this.film.prepare(i).catch(() => { })); return p; }
  /** Redessine l'instant courant (attend les images si besoin) */
  async dessine() { if (this.fini || !this.film.plans?.length) return; const j = this.jeton = (this.jeton ?? 0) + 1, i = this.plan; await this.prepare(i); if (this.film.plans[i] && this.t - this.film.plans[i].debut < .5 && !this.o.net) await this.prepare(i - 1); if (this.fini || j !== this.jeton || this.joue) return; this.trace(); }
  trace() { try { this.film.dessine(this.x, this.t, { boites: this.boites && !this.joue, sansTransition: !this.joue, pose: this.o.pose && !this.joue, fantomes: this.joue ? null : this.fantomes }); } catch (e) { console.error(e); } this.o.surImage?.(this.t); }
  va(t) { const j = this.joue; if (j) this.pause(); this.t = Math.max(0, Math.min(t, this.duree - .02)); this.o.surTemps?.(this.t); if (j) this.lance(this.fin); else this.dessine(); }
  vaPlan(i, u = null) { const p = this.film.plans[i]; if (p) this.va(p.debut + (u == null ? Math.min(p.duree * .8, p.duree - .1) : u)); }
  /** Prépare le son complet si quelque chose a changé */
  async sonPret() { if (this.mix) return this.mix; const f = this.film, v = this.v; if (FONDS[v.reglages.son?.fond]?.fichier) S.perso = await monSon(v); const m = mixe(f, this.voix, S); this.mix = m; try { const r = await m; if (this.mix === m) this.mix = r; return r; } catch (e) { this.mix = null; throw e; } }
  /** Le son d'une seule scène, prêt en un instant */
  async sonScene(i) { const p = this.film.plans[i]; if (this.petits.has(p.p.id)) return this.petits.get(p.p.id); if (FONDS[this.v.reglages.son?.fond]?.fichier) S.perso = await monSon(this.v); const m = await mixe({ r: this.film.r, duree: p.duree, plans: [{ ...p, debut: 0, i: Math.min(1, i) }] }, this.voix, S); this.petits.set(p.p.id, m); return m; }
  /** fin : instant d'arrêt (une scène) ou null (jusqu'au bout) */
  async lance(fin = null) {
    if (this.joue || !this.film.plans?.length) return; const A = this.sonActif ? audio() : null; if (this.t >= (fin ?? this.duree) - .06) this.t = fin != null ? this.film.plans[this.plan].debut : 0; this.fin = fin; this.joue = true; this.o.surEtat?.('attente'); const j = this.jeu = (this.jeu ?? 0) + 1; await Promise.all([this.prepare(this.plan), this.prepare(this.plan + 1)]); let son = null, d0 = 0; if (A) try { if (fin != null && !this.mix?.son) { son = (await this.sonScene(this.plan)).son; d0 = this.film.plans[this.plan].debut; } else son = (await this.sonPret()).son; } catch (e) { console.error(e); this.o.surErreur?.('Le son n’a pas pu être préparé.'); } if (this.fini || j !== this.jeu || !this.joue) return;
    let t0, base = this.t; if (son && A) { if (A.state !== 'running') await Promise.race([A.resume(), pause(400)]); this.src = A.createBufferSource(); this.src.buffer = son; const g = A.createGain(); g.gain.value = 1; this.src.connect(g).connect(A.destination); t0 = A.currentTime + .06; this.src.start(t0, Math.max(0, base - d0)); } const lat = A ? Math.min(.25, A.outputLatency || A.baseLatency || 0) : 0, p0 = performance.now(); this.o.surEtat?.('lecture');
    const tour = () => { if (this.fini || j !== this.jeu || !this.joue) return; const t = son && A.state === 'running' ? base + Math.max(0, A.currentTime - t0 - lat) : base + (performance.now() - p0) / 1000, f = this.fin ?? this.duree; if (t >= f - .02) { this.t = f - .02; this.pause(true); return; } this.t = t; const i = this.plan; if (i !== this.dernier) { this.dernier = i; this.prepare(i + 1); this.o.surPlan?.(i); } this.trace(); this.o.surTemps?.(t); this.raf = requestAnimationFrame(tour); }; this.raf = requestAnimationFrame(tour);
  }
  pause(fini = false) { if (!this.joue) return; this.joue = false; this.jeu++; cancelAnimationFrame(this.raf); try { this.src?.stop(); } catch { } this.src = null; this.o.surEtat?.('pause', fini); this.o.surTemps?.(this.t); if (fini) this.trace(); else this.dessine(); }
  ferme() { this.pause(); this.fini = true; this.film.ferme(); this.c.width = this.c.height = 1; this.mix = null; }
}
// un son court à écouter tout de suite (bruitage, fond, voix)
let ecoute = null; export function stopEcoute() { if (ecoute) { try { ecoute.g.gain.linearRampToValueAtTime(0, ecoute.A.currentTime + .15); ecoute.q.stop(ecoute.A.currentTime + .18); } catch { } ecoute.fin?.(); ecoute = null; } }
export async function joueSon(nom, { duree = 6, depart = .3, boucle = false, fin, vol = 1, buffer } = {}) { stopEcoute(); const A = audio(), b = buffer ?? await S.charge(nom), q = A.createBufferSource(), g = A.createGain(); q.buffer = b; q.loop = boucle; const d = Math.min(duree, b.duration - (boucle ? 0 : depart)); g.gain.setValueAtTime(boucle ? 0 : vol, A.currentTime); if (boucle) g.gain.linearRampToValueAtTime(vol, A.currentTime + .25); if (d > 1.5 && boucle) { g.gain.setValueAtTime(vol, A.currentTime + d - .6); g.gain.linearRampToValueAtTime(0, A.currentTime + d); } q.connect(g).connect(A.destination); q.start(0, boucle ? depart : 0); q.stop(A.currentTime + d + .05); const e = ecoute = { A, q, g, fin }; q.onended = () => { if (ecoute === e) { ecoute = null; fin?.(); } }; return d; }
export async function monSon(v) { const k = v.reglages.son?.fichier; if (!k) return null; const b = await tiroir.lit('f', k); if (!b) return null; const { decode } = await import('./son.js'); return decode(await (b instanceof Blob ? b.arrayBuffer() : Promise.resolve(b.slice(0)))); }

// ——— vignettes de scènes : une seule à la fois, et seulement celles qui ont changé ———
export class Vignettes {
  constructor(e = .2) { this.e = e; this.film = new Film(R, e); this.film.garde = 2; this.c = new Map(); this.sig = new Map(); this.f = Promise.resolve(); }
  toile(id) { let c = this.c.get(id); if (!c) { c = document.createElement('canvas'); c.width = Math.round(1080 * this.e); c.height = Math.round(1920 * this.e); c.className = 'mini'; c.setAttribute('aria-hidden', 'true'); this.c.set(id, c); } return c; }
  /** Met à jour toutes les vignettes du projet */
  maj(v) { const j = this.j = (this.j ?? 0) + 1; return this.f = this.f.then(async () => { if (j !== this.j || this.fini) return; await moteur(); await inscrit(v); const r = JSON.stringify([v.reglages.style, v.reglages.accent, v.reglages.persos, v.reglages.couvert]); let monte = false; for (let i = 0; i < v.plans.length; i++) { if (j !== this.j || this.fini) return; const p = v.plans[i], s = r + JSON.stringify([p.els, p.decor, p.moment, p.teinte, p.texte]); if (this.sig.get(p.id) === s) continue; if (!monte) { this.film.monte(v); monte = true; } try { await this.film.prepare(i); const q = this.film.plans[i]; if (this.fini) return; this.film.dessine(this.toile(p.id).getContext('2d'), q.debut + q.duree * .82, { sansTransition: 1, sansSousTitres: 1, sansPseudo: 1, sansCamera: 1, pose: 1 }); this.sig.set(p.id, s); } catch (e) { console.error(e); } await pause(0); } }); }
  ferme() { this.fini = true; this.f.then(() => this.film.ferme()); this.c.clear(); }
}
/** Image de couverture en JPEG */
export async function couverture(v, l = 1080, o = v.couv ?? {}) { await moteur(); await inscrit(v); const e = l / 1080, f = new Film(R, e); f.garde = 1; f.monte(v, await voixDe(v)); const i = Math.max(0, Math.min(v.plans.length - 1, o.plan ?? 0)); await f.prepare(i); const c = document.createElement('canvas'); c.width = l; c.height = Math.round(l * 16 / 9); f.couverture(c.getContext('2d', { alpha: false }), o.texte || v.titre, i); f.ferme(); return c; }
let fileMini = Promise.resolve(); const sigMini = v => [v.titre, v.reglages.style, v.reglages.accent, v.reglages.persos, v.plans[v.couv?.plan ?? 0]?.id, [...JSON.stringify(v.plans[v.couv?.plan ?? 0] ?? '')].reduce((a, c) => Math.imul(a, 31) + c.charCodeAt(0) | 0, 7), v.couv?.texte ?? ''].join('|');
export function miniature(v) { return fileMini = fileMini.catch(() => { }).then(async () => { if (!v.plans?.length) return null; const s = sigMini(v), g = await lit('vignettes', v.id); if (g?.s === s) return g.u; const c = await couverture(v, 324), u = c.toDataURL('image/jpeg', .8); c.width = 1; garde('vignettes', v.id, { s, u }); return u; }); }

// ——— la file de fabrication : une chose à la fois, elle continue pendant qu'on fait autre chose dans le studio ———
class Usine extends EventTarget {
  file = []; cours = null; arret = null; echecs = new Map();
  dit() { this.dispatchEvent(new Event('pas')); }
  a(type, id) { return this.cours?.type === type && this.cours.id === id || this.file.some(t => t.type === type && t.id === id); }
  ajoute(type, id, o = {}) { if (this.a(type, id)) return; this.echecs.delete(type + id); const t = { type, id, u: 0, ...o }; o.vite ? this.file.unshift(t) : this.file.push(t); this.dit(); this.tourne(); }
  retire(id, type) { this.file = this.file.filter(t => t.id !== id || type && t.type !== type); if (this.cours?.id === id && (!type || this.cours.type === type)) { this.arret?.abort(); if (this.cours.type === 'voix') V.ferme(); } this.dit(); }
  async tourne() {
    if (this.cours) return; const t = this.file.shift(); if (!t) { this.veille?.release?.().catch(() => { }); this.veille = null; this.dit(); return; } this.cours = t; this.arret = new AbortController(); if (!this.veille && (document.featurePolicy?.allowsFeature?.('screen-wake-lock') ?? true)) try { this.veille = await navigator.wakeLock?.request('screen'); } catch { } this.dit();
    try { await this[t.type](t); this.dispatchEvent(new CustomEvent('fait', { detail: t })); } catch (e) { if (e?.name !== 'AbortError' && e?.code !== 'cancelled' && e?.message !== 'arrêt') { console.error(e); this.echecs.set(t.type + t.id, e.message || 'Arrêt inattendu'); this.dispatchEvent(new CustomEvent('rate', { detail: { ...t, message: e.message } })); if (['absent', 'rate_limited', 'not_granted', 'session_expired', 'sampling_disabled', 'not_declared', 'capability_disabled'].includes(e?.code)) this.file = this.file.filter(q => q.type !== 'ecrit'); } } finally { this.cours = null; this.dit(); this.tourne(); }
  }
  avance(t, u, mot) { t.u = u; if (mot) t.mot = mot; const n = performance.now(); if (n - (this.tD ?? 0) > 140 || u >= 1) { this.tD = n; this.dit(); } }
  /** Écriture du texte par Claude */
  async ecrit(t) { const v = E.videos.get(t.id); if (!v) return; await moteur(); await applique(v, await claude.scenario(v.sujet, v.reglages, { signal: this.arret.signal })); }
  /** Voix de toutes les scènes, une par une */
  async voix(t) {
    const v = E.videos.get(t.id); if (!v) return; let L = await voixDe(v), M = voixManquantes(v, L); t.n = v.plans.length; t.k = t.n - M.length; if (!M.length) { this.avance(t, 1); return; }
    if (!V.prete) { t.mot = 'telecharge'; V.surCharge = (a, b) => { t.oct = a; this.avance(t, a / b, a < b ? 'telecharge' : 'reveil'); }; await V.charge(); } t.mot = 'parle'; const d0 = performance.now(), tot = M.reduce((s, p) => s + p.texte.length, 0); let fait = 0;
    for (const p of M) { if (this.arret.signal.aborted) throw new DOMException('', 'AbortError'); const q = v.plans.find(a => a.id === p.id); if (!q) continue; await V.scene(q, v.reglages); fait += p.texte.length; t.k++; t.reste = (performance.now() - d0) / fait * (tot - fait) / 1000; this.avance(t, fait / tot); this.dispatchEvent(new CustomEvent('voix', { detail: { id: v.id, plan: p.id } })); }
    // le modèle occupe beaucoup de mémoire : on le range après un moment sans travail
    clearTimeout(this.repos); this.repos = setTimeout(() => { if (this.cours?.type !== 'voix' && !V.att.size) V.ferme(); }, 90000);
  }
  /** Fichier final. Refusé tant que la vidéo n'a pas été validée. */
  async rendu(t) {
    const v = E.videos.get(t.id); if (!v) return; if (!videoOK(v)) throw new Error('Validez d’abord la vidéo : aucun fichier final ne sort sans votre accord.'); const { fabrique, capacites } = await import('./export.js'); const cap = await capacites(); if (!cap.ok) throw new Error(cap.raison); await moteur(); await inscrit(v); const L = await voixDe(v); if (voixManquantes(v, L).length) throw new Error('Il manque la voix d’une scène. Ouvrez l’animation : elle se terminera toute seule.');
    V.ferme(); const f = new Film(R, cap.w / 1080); f.garde = 2; try { f.monte(v, L); if (v.plans.some(p => p.els.some(e => e.g === 'globe'))) f.monde = await chargeMonde(); if (FONDS[v.reglages.son?.fond]?.fichier) S.perso = await monSon(v); this.avance(t, .01, 'son'); const m = await mixe(f, L, S); t.mot = 'image'; const sig = v.valide.video, r = await fabrique({ film: f, son: m.son, cap, titre: v.titre, signal: this.arret.signal, surAvance: (u, s) => { t.reste = u > .02 ? s / u * (1 - u) : null; this.avance(t, .02 + u * .97, 'image'); } }); await tiroir.garde('f', 'film-' + v.id, { blob: r.blob, sig, duree: r.duree, w: r.w, h: r.h, quand: Date.now() }); const K = (await tiroir.clefs('f')).filter(k => String(k).startsWith('film-') && k !== 'film-' + v.id); for (const k of K) { const q = E.videos.get(String(k).slice(5)); if (!q || q.publie) await tiroir.ote('f', k); } } finally { f.ferme(); }
  }
}
export const usine = new Usine();
/** Range la réponse de Claude dans le projet : tout reste à valider */
export async function applique(v, j) { await moteur(); const P = plansDe(j.scenes, v.reglages); if (!P.length) throw new Error('Le texte est arrivé vide. Relancez l’écriture.'); E.change(v, () => { v.plans = P; v.titre = String(j.titre || v.titre || v.sujet).replace(/[*\u2013\u2014]/g, '').trim().slice(0, 90); v.accroches = (Array.isArray(j.accroches) ? j.accroches : []).map(a => String(a).slice(0, 200)).slice(0, 3); v.sources = sourcesPropres(j.sources); v.textes = textesPropres(j.textes); v.valide = {}; v.points = null; }); return v; }
export const filmFini = async v => { const f = await tiroir.lit('f', 'film-' + v.id); return f && f.sig === v.valide?.video && videoOK(v) ? f : null; };
export { partition, Film, neuf, tiroir, bouche, FONDS, realigne, coupe, dureePlan };
/** Durée totale du film, avec les voix déjà faites */
export const dureeFilm = (v, L = {}) => v.plans.reduce((s, p, i) => s + dureePlan(p, v.reglages.vitesse, i, v.plans.length, L[p.id]), 0);
