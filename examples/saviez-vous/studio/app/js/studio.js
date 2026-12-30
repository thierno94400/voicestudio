// Point d'entrée : vues, navigation, barre de fabrication.
import { E } from './etat.js'; import { $, h, vide, bouton, ic, dit, temps } from './ui.js'; import { usine, stopEcoute, V } from './atelier.js'; import { claude } from './claude.js';
const VUES = { accueil: () => import('./vues/accueil.js'), nouvelle: () => import('./vues/nouvelle.js'), serie: () => import('./vues/serie.js'), chaine: () => import('./vues/chaine.js'), texte: () => import('./vues/texte.js'), animation: () => import('./vues/animation.js'), sortie: () => import('./vues/sortie.js') };
let vue = null, jeton = 0; const Z = () => $('#vue');
export const va = h_ => { if (location.hash === '#' + h_) route(); else location.hash = h_; };
export function route() {
  const n = decodeURIComponent(location.hash.slice(1)) || 'accueil', m = /^video-([a-z0-9]+)(?:-(texte|animation|sortie))?$/i.exec(n), j = ++jeton; let k = m ? m[2] ?? 'texte' : VUES[n] && !['texte', 'animation', 'sortie'].includes(n) ? n : 'accueil', id = m?.[1]; if (m && !E.videos.has(id)) { k = 'accueil'; id = null; if (E.pret && E.enLigne !== 'attente') dit('Cette vidéo n’existe plus.'); }
  stopEcoute(); for (const a of document.querySelectorAll('#nav a')) a.dataset.v === (m ? 'accueil' : k === 'nouvelle' ? 'accueil' : k) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  VUES[k]().then(async M => { if (j !== jeton) return; try { vue?.ferme?.(); } catch (e) { console.error(e); } vue = null; const z = Z(); z.replaceChildren(); document.body.classList.toggle('plein', k === 'animation'); z.className = ''; const r = await M.monte(z, { id, va, etape: k }); if (j !== jeton) { r?.ferme?.(); return; } vue = r ?? {}; vue.cle = k + (id ?? ''); scrollTo(0, 0); }).catch(e => { console.error(e); if (j !== jeton) return; vide(Z(), h('div.page', h('h1', 'Cette partie ne s’ouvre pas'), h('p', 'Vérifiez la connexion, puis réessayez. ' + (e?.message ?? '')), h('div.ligne', bouton('Réessayer', route, { c: 'prim' }), bouton('Revenir aux vidéos', () => va('accueil'))))); });
}
const MOTS = { telecharge: t => `Voix : téléchargement unique, ${Math.round((t.oct ?? 0) / 1048576)} Mo sur 138`, reveil: () => 'La voix se prépare', parle: t => `Voix : ${t.k ?? 0} scène${t.k > 1 ? 's' : ''} sur ${t.n ?? '?'}`, son: () => 'Mixage du son', image: t => `Fichier final : ${Math.round(t.u * 100)} %` };
function barre() {
  const z = $('#barre'), t = usine.cours; if (!t) { z.hidden = true; z.replaceChildren(); delete z.dataset.t; return; } const v = E.videos.get(t.id), reste = usine.file.length, titre = v?.titre || v?.sujet || 'Nouvelle vidéo', quoi = t.type === 'ecrit' ? 'Claude cherche et écrit' : MOTS[t.mot]?.(t) ?? 'Préparation'; z.hidden = false;
  if (z.dataset.t !== t.type + t.id) { z.dataset.t = t.type + t.id; vide(z, h('div.ligne', h('div.dit', h('span#barre-mot'), h('div.avancee', { hidden: t.type === 'ecrit' }, h('i#barre-u'))), bouton('Arrêter', () => { usine.retire(t.id, t.type); if (t.type === 'ecrit') dit('Écriture arrêtée.'); }, { id: 'barre-stop' }))); }
  $('#barre-mot').textContent = `${quoi}${location.hash.includes(t.id) ? '' : ' · ' + (titre.length > 42 ? titre.slice(0, 40) + '…' : titre)}${t.reste > 8 ? ` · encore ${t.reste > 75 ? Math.ceil(t.reste / 60) + ' min' : Math.ceil(t.reste / 5) * 5 + ' s'}` : ''}${reste ? ` · ${reste} en attente` : ''}`; $('#barre-u').style.width = Math.round((t.u ?? 0) * 100) + '%';
}
export async function demarrer() {
  usine.addEventListener('pas', barre); usine.addEventListener('rate', e => dit(e.detail.message || 'La fabrication s’est arrêtée.', { grave: true, duree: 8000 })); E.addEventListener('erreur', e => dit(e.detail, { duree: 7000 }));
  addEventListener('hashchange', route); await E.ouvre(); route(); let t; const plus = () => { clearTimeout(t); t = setTimeout(() => vue?.tout?.(), 60); }; E.addEventListener('tout', plus); E.addEventListener('lien', () => vue?.lien?.()); E.addEventListener('distant', e => { if (vue?.cle?.endsWith(e.detail)) vue.distant?.(); });
  // après une mise à jour du studio, on revient au même endroit
  window.claude?.hot?.snapshot?.(() => ({ h: location.hash })); window.claude?.hot?.ready?.(d => { if (d?.h && d.h !== location.hash) location.hash = d.h; });
  addEventListener('beforeunload', e => { if (usine.cours && usine.cours.type !== 'ecrit') e.preventDefault(); }); claude.pret().then(() => vue?.lien?.());
}
