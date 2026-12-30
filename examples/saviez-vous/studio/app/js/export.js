// Fabrication du fichier final : images dessinées une à une et son mixé, réunis en MP4 (H.264 + AAC) directement dans l'appareil.
import { Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioBufferSource, canEncodeVideo, canEncodeAudio } from '../lib/mediabunny.min.mjs';
import { toile, libere } from './moteur/base.js';
export const IPS = 30;
const souffle = (() => { const c = new MessageChannel(), F = []; c.port1.onmessage = () => F.shift()?.(); return () => new Promise(r => { F.push(r); c.port2.postMessage(0); }); })(); // rend la main à l'écran, même onglet caché
/** Ce que l'appareil sait fabriquer : { ok, w, h, aac } */
export async function capacites() {
  if (typeof VideoEncoder === 'undefined') return { ok: false, raison: 'Ce navigateur ne sait pas fabriquer de vidéo. Ouvrez le studio dans Safari (iOS 16.4 ou plus récent) ou Chrome.' };
  for (const [w, h, b] of [[1080, 1920, 5.5e6], [720, 1280, 3.2e6]]) if (await canEncodeVideo('avc', { width: w, height: h, bitrate: b }).catch(() => false)) return { ok: true, w, h, debit: b, aac: await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: 160000 }).catch(() => false) };
  return { ok: false, raison: 'Cet appareil ne sait pas fabriquer de vidéo H.264. Essayez avec un téléphone récent ou Chrome sur ordinateur.' };
}
let aacPret = false;
/** film déjà monté à l'échelle finale, son : AudioBuffer stéréo. surAvance(0…1). */
export async function fabrique({ film, son, surAvance, signal, cap, titre = '', couverture = null }) {
  cap ??= await capacites(); if (!cap.ok) throw new Error(cap.raison); if (!cap.aac && !aacPret) { const { registerAacEncoder } = await import('../lib/mediabunny-aac-encoder.min.mjs'); registerAacEncoder(); aacPret = true; }
  const c = toile(cap.w, cap.h), x = c.getContext('2d', { alpha: false }), but = new BufferTarget(), sortie = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: but }), V = new CanvasSource(c, { codec: 'avc', bitrate: cap.debit, keyFrameInterval: 2, latencyMode: 'quality' }), A = new AudioBufferSource({ codec: 'aac', bitrate: 160000 }); sortie.addVideoTrack(V, { frameRate: IPS }); sortie.addAudioTrack(A); try { sortie.setMetadataTags({ title: titre, comment: 'Voix générée par IA' }); } catch { }
  let verrou = null; try { verrou = await navigator.wakeLock?.request('screen'); } catch { } const n = Math.round(film.duree * IPS), t0 = performance.now(); let plan = -1;
  try {
    await sortie.start(); // le son part par tranches d'une seconde, au même rythme que l'image
    const sr = son.sampleRate, tranche = s => { const a = Math.round(s * sr), b = Math.min(son.length, Math.round((s + 1) * sr)); if (b <= a) return null; const m = new AudioBuffer({ length: b - a, numberOfChannels: 2, sampleRate: sr }); for (let k = 0; k < 2; k++) m.copyToChannel(son.getChannelData(k).subarray(a, b), k); return m; };
    for (let i = 0; i < n; i++) {
      if (signal?.aborted) throw new DOMException('Arrêté', 'AbortError'); const t = i / IPS, p = film.planA(t); if (p !== plan) { plan = p; await film.prepare(p); if (p + 1 < film.plans.length && film.plans[p].duree > 0) film.R && Promise.all([...film.images(p + 1)].map(() => 0)); }
      if (i % IPS === 0) { const m = tranche(i / IPS); if (m) await A.add(m); } film.dessine(x, t); await V.add(t, 1 / IPS); if (i % 5 === 4) { surAvance?.(i / n, (performance.now() - t0) / 1000); await souffle(); }
    }
    for (let s = Math.ceil(n / IPS); s * sr < son.length; s++) { const m = tranche(s); if (m) await A.add(m); } await sortie.finalize(); surAvance?.(1, (performance.now() - t0) / 1000);
    return { blob: new Blob([but.buffer], { type: 'video/mp4' }), duree: film.duree, images: n, w: cap.w, h: cap.h, secondes: (performance.now() - t0) / 1000 };
  } catch (e) { try { await sortie.cancel(); } catch { } throw e; } finally { libere(c); try { verrou?.release(); } catch { } }
}
export const enBlob = (c, type = 'image/jpeg', q = .92) => new Promise((ok, ko) => c.toBlob(b => b ? ok(b) : ko(new Error('image impossible')), type, q));
