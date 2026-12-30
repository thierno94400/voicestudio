// Voix de synthèse Supertonic 3, calculée dans l'appareil. D'après l'exemple web officiel (supertone-inc/supertonic, licence MIT).
import * as ort from '../lib/ort.wasm.min.mjs';
ort.env.wasm.wasmPaths = new URL('../lib/', import.meta.url).href; ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error';
const RACINE = new URL('../voix/', import.meta.url).href, SR = 44100, BLOC = 512 * 6, DIM = 144;
let plan, S = {}, voix, index, pret;

// ——— téléchargement par morceaux, gardés dans l'appareil pour les fois suivantes ———
const base = () => new Promise((ok, ko) => { const r = indexedDB.open('studio-voix', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
const lit = async k => { try { const d = await base(); return await new Promise(ok => { const q = d.transaction('p').objectStore('p').get(k); q.onsuccess = () => ok(q.result); q.onerror = () => ok(); }); } catch { } };
const garde = async (k, v) => { try { const d = await base(); await new Promise(ok => { const t = d.transaction('p', 'readwrite'); t.objectStore('p').put(v, k); t.oncomplete = t.onerror = t.onabort = ok; }); } catch { } };
const cumul = {}; let total = 1;
// Les poids voyagent dans des modules WebAssembly valides (section « poids », en-tête de plan.tete octets) : ce type est servi partout, un .bin peut être refusé.
const prend = async nom => { const r = await fetch(RACINE + nom); if (!r.ok) throw new Error(`le fichier de voix ${nom} n’est pas arrivé (${r.status})`); return r; };
async function morceau(nom, taille, cle) {
  const k = cle + nom, vu = await lit(k); if (vu && vu.byteLength === taille) { cumul[nom] = taille; avance(); return new Uint8Array(vu); }
  const r = await prend(nom), T = plan.tete, y = new Uint8Array(T + taille), l = r.body.getReader(); let n = 0;
  for (; ;) { const { done, value } = await l.read(); if (done) break; if (n + value.length > y.length) throw new Error('voix incomplète'); y.set(value, n); n += value.length; cumul[nom] = Math.max(0, n - T); avance(); }
  if (n !== y.length) throw new Error('voix incomplète'); const x = y.slice(T); await garde(k, x.buffer.slice(0)); return x;
}
let dernier = 0; const avance = () => { const s = Object.values(cumul).reduce((a, b) => a + b, 0), t = Date.now(); if (t - dernier > 120 || s >= total) { dernier = t; postMessage({ type: 'charge', lu: s, total }); } };
async function charge() {
  plan = await (await prend('plan.json')).json(); total = plan.taille; const cle = 'v3-' + plan.taille + '-', P = plan.part, parts = {};
  const part = i => parts[i] ??= morceau(`p${i}.wasm`, Math.min(P, plan.taille - i * P), cle), opt = { executionProviders: ['wasm'], graphOptimizationLevel: 'all', enableCpuMemArena: true };
  const b = (await (await prend('petit.wasm')).arrayBuffer()).slice(plan.tete), [nv, nu] = plan.indexe; voix = new Float32Array(b.slice(0, nv)); index = new Int32Array(b.slice(nv, nv + nu));
  for (const [k, [o, n]] of Object.entries(plan.modeles)) {
    const a = Math.floor(o / P), z = Math.floor((o + n - 1) / P), m = new Uint8Array(n); await Promise.all(Array.from({ length: z - a + 1 }, (_, i) => part(a + i)));
    for (let i = a; i <= z; i++) { const p = await parts[i], d = Math.max(o, i * P), f = Math.min(o + n, i * P + p.length); m.set(p.subarray(d - i * P, f - i * P), d - o); }
    for (let i = 0; i < z; i++) delete parts[i]; S[k] = await ort.InferenceSession.create(m, opt);
  }
}

// ——— texte → identifiants ———
const nettoie = t => { t = t.normalize('NFKD').replace(/\p{Extended_Pictographic}/gu, '').replace(/[–‑—]/g, '-').replace(/[“”«»]/g, '"').replace(/[‘’´`]/g, "'").replace(/[_\[\]|/#→←*]/g, ' ').replace(/\s+([,.!?;:'])/g, '$1').replace(/\s+/g, ' ').trim(); return /[.!?;:,'")\]}…]$/.test(t) ? t : t + '.'; };
const ids = (t, l) => { const c = `<${l}>${nettoie(t)}</${l}>`; return BigInt64Array.from(c, x => BigInt(index[x.codePointAt(0)] ?? -1)); };
const F = (a, d) => new ort.Tensor('float32', a, d);
function hasard(g) { let a = g >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const style = v => { const [a, b, c, d] = plan.style, n = plan.voix, i = v % n; return { ttl: F(voix.slice(i * a * b, (i + 1) * a * b), [1, a, b]), dp: F(voix.slice(n * a * b + i * c * d, n * a * b + (i + 1) * c * d), [1, c, d]) }; };

// ——— calage des mots : l'attention du modèle dit, pour chaque tranche de son, quelle lettre est en train d'être prononcée ———
function chemin(a, L, N) { // a [L,N] → suite croissante la plus probable (Viterbi), ramenée vers une lecture régulière
  const pas = BLOC / SR, g = (t, j) => Math.log(a[t * N + j] + 1e-4) - 8 * Math.max(0, Math.abs(Math.min(1, Math.max(0, (j - 4) / (N - 9))) - Math.min(1, Math.max(0, (t * pas - .1) / (L * pas - .2)))) - .04);
  let D = new Float64Array(N).fill(-1e9), B = []; for (let j = 0; j < Math.min(8, N); j++) D[j] = g(0, j);
  for (let t = 1; t < L; t++) { const E = new Float64Array(N), b = new Uint8Array(N); for (let j = 0; j < N; j++) { let m = D[j], s = 0; for (let k = 1; k < 7 && k <= j; k++) { const c = D[j - k] - .3 * k; if (c > m) { m = c; s = k; } } E[j] = m + g(t, j); b[j] = s; } B.push(b); D = E; }
  let j = 0; for (let i = 1; i < N; i++) if (D[i] > D[j]) j = i; const p = [j]; for (let t = L - 2; t >= 0; t--) { j -= B[t][j]; p.push(j); } return p.reverse();
}
function cale(att, dims, c, mots, d) {
  const [H, C, L, N] = dims, a = new Float32Array(L * N); for (const h of [5, 7]) for (let i = 0; i < a.length; i++) a[i] += att[(h * C) * L * N + i] / 2;
  const p = chemin(a, L, N), pas = BLOC / SR, quand = i => { let t = p.findIndex(v => v >= i); return t < 0 ? d : Math.min(d, t * pas + .02); }; let i = c.indexOf('>') + 1; const P = [];
  for (const m of mots) { const n = nettoie(m).replace(/[.!?;:,'")\]}…]+$/, '') || nettoie(m), q = n.slice(0, 3); let j = c.indexOf(q, i); if (j < 0) j = i; P.push([j, j + n.length]); i = j + n.length; }
  const R = P.map(([j, k]) => [quand(j), quand(k)]); R.forEach((r, k) => { if (k) r[0] = Math.max(r[0], R[k - 1][0] + .05); if (k === R.length - 1) r[1] = Math.max(r[1], r[0] + .12); r[1] = Math.max(r[1], r[0] + .08); }); R.forEach((r, k) => { if (k < R.length - 1) r[1] = Math.min(r[1], Math.max(r[0] + .06, R[k + 1][0])); }); return R.map(r => r.map(v => +v.toFixed(3)));
}
async function dis({ texte, langue = 'fr', voix: v = 5, vitesse = 1.05, pas = 8, graine = 1, mots = [] }) {
  await (pret ??= charge()); const s = style(v), c = `<${langue}>${nettoie(texte)}</${langue}>`, x = ids(texte, langue), n = x.length, tx = new ort.Tensor('int64', x, [1, n]), masque = F(new Float32Array(n).fill(1), [1, 1, n]);
  const d = (await S.dp.run({ text_ids: tx, style_dp: s.dp, text_mask: masque })).duration.data[0] / vitesse, emb = (await S.te.run({ text_ids: tx, style_ttl: s.ttl, text_mask: masque })).text_emb;
  const L = Math.floor((Math.floor(d * SR) + BLOC - 1) / BLOC), r = hasard(graine), lm = F(new Float32Array(L).fill(1), [1, 1, L]); let y = new Float32Array(DIM * L), R = null;
  for (let i = 0; i < y.length; i++) y[i] = Math.sqrt(-2 * Math.log(Math.max(1e-4, r()))) * Math.cos(2 * Math.PI * r());
  for (let k = 0; k < pas; k++) { const f = mots.length && k === Math.min(4, pas - 1), q = await S.ve.run({ noisy_latent: F(y, [1, DIM, L]), text_emb: emb, style_ttl: s.ttl, latent_mask: lm, text_mask: masque, current_step: F(new Float32Array([k]), [1]), total_step: F(new Float32Array([pas]), [1]) }, f ? ['denoised_latent', 'att'] : ['denoised_latent']); y = q.denoised_latent.data; if (f) R = cale(q.att.data, q.att.dims, [...c].join(''), mots, d); }
  const w = (await S.voc.run({ latent: F(y, [1, DIM, L]) })).wav_tts.data.slice(0, Math.floor(d * SR));
  return { son: w, sr: SR, duree: d, mots: R };
}
let file = Promise.resolve();
onmessage = ({ data: m }) => { file = file.then(async () => { try { if (m.type === 'charge') { await (pret ??= charge()); postMessage({ type: 'pret', id: m.id }); } else { const t = performance.now(), r = await dis(m); postMessage({ type: 'son', id: m.id, ms: performance.now() - t, ...r }, [r.son.buffer]); } } catch (e) { if (!S.voc || !S.ve) pret = null; postMessage({ type: 'erreur', id: m.id, message: String(e?.message || e) }); } }); };
