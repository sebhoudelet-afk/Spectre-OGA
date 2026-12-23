// Mini deck : douze touches en lecture seule, à garder au-dessus du jeu. Aucune action n'est envoyée.
import { poser, duree, LIENS, lieuEnClair } from './commun.js';
import { coque, local, associer } from './coque.js';
import { creerTouche } from './deck.js';
import { MINI } from './disposition.js';

// Les éléments sont gardés en mémoire : ils changent de document dans la fenêtre flottante.
const el = Object.fromEntries([...document.querySelectorAll('[id]')].map((e) => [e.id, e]));
const texte = (id, v) => poser(el[id], 'texte', v);
const visible = (id, v) => poser(el[id], 'hidden', !v);

let lien = { lien: 'connexion' };
let trame = null;
let fige = 0;

const outils = { lecture: true, lien: () => lien.lien, page: () => ({}) };
const jeux = Object.fromEntries(Object.entries(MINI).map(([nom, defs]) => [nom, defs.map((d) => creerTouche(d, outils))]));
let jeu = null;

function afficher() {
  const v = trame?.vehicle, suivant = v || !trame ? 'vol' : 'pied';
  if (suivant !== jeu) { jeu = suivant; el.touches.replaceChildren(...jeux[jeu].map((t) => t.el)); }
  for (const t of jeux[jeu]) t.maj(trame);
  texte('qui', v ? v.name || v.class_name : trame?.actor?.state?.player_name || 'Spectre ORGA');
  texte('lieu', v ? '' : lieuEnClair(trame));
}

function alerter() {
  const t = LIENS[lien.lien]?.[1] || (fige ? `Données figées depuis ${duree(fige / 1000)}.` : '')
    || (lien.lien === 'connecte' && trame && !trame.actor && trame.game?.state === 'FRONT_END' ? "Entrez dans l'univers pour voir vos infos." : '');
  poser(el.touches, 'class', `touches${fige ? ' fige' : ''}`);
  texte('alerte', t);
  visible('alerte', Boolean(t));
}

function ouvrir() {
  const source = new EventSource('/api/flux');
  const lire = (type, fn) => source.addEventListener(type, (e) => { fn(JSON.parse(e.data)); alerter(); });
  lire('lien', (d) => { lien = { ...lien, ...d }; if (lien.lien !== 'connecte') { trame = null; fige = 0; afficher(); } });
  lire('trame', (d) => { trame = d; fige = 0; afficher(); });
  lire('fige', (d) => { fige = d.age; });
  source.onerror = () => {
    lien = { ...lien, lien: 'panneau' }; trame = null; afficher(); alerter();
    if (source.readyState !== EventSource.CLOSED) return; // le navigateur réessaie seul
    source.close();
    if (local) setTimeout(ouvrir, 2000); else associer();
  };
}

// ---------- Fenêtre flottante ----------
// Fenêtre normale de Windows, toujours au premier plan : rien n'est ajouté au jeu.

const aider = (t, bouton) => { el.aide.replaceChildren(...(t ? [t, ...(bouton ? [' ', bouton] : [])] : [])); el.aide.hidden = !t; };

async function flotter() {
  if (!('documentPictureInPicture' in window)) {
    aider(window.isSecureContext ? `Ce navigateur ne sait pas garder une page au premier plan. Ouvrez ${location.href} dans Chrome ou Edge.`
      : 'La fenêtre flottante ne marche que sur le PC de jeu, pas depuis un autre appareil.');
    return;
  }
  if (window.documentPictureInPicture.window) { window.documentPictureInPicture.window.close(); return; }
  let f;
  try { f = await window.documentPictureInPicture.requestWindow({ width: 340, height: 500 }); } catch (e) { aider(`Ouverture refusée par le navigateur : ${e.message}`); return; }
  f.document.documentElement.lang = 'fr';
  f.document.title = 'Spectre ORGA';
  f.document.body.className = 'page-infos flottant';
  for (const l of document.querySelectorAll('link[rel="stylesheet"]')) {
    const c = f.document.createElement('link');
    c.rel = 'stylesheet'; c.href = l.href;
    f.document.head.append(c);
  }
  f.document.body.append(el.place);
  el.flotter.textContent = 'Fermer la fenêtre flottante';
  aider('Les infos sont dans la fenêtre flottante. Gardez cet onglet ouvert, et le jeu en mode sans bordure.');
  f.addEventListener('pagehide', () => {
    document.body.append(el.place);
    el.flotter.textContent = 'Garder au-dessus du jeu';
    aider('');
  }, { once: true });
}
el.flotter.addEventListener('click', () => (coque === 'bureau' ? location.assign('spectre://mini') : flotter()));
if (coque === 'android' || !('documentPictureInPicture' in window || coque || local)) el.flotter.hidden = true;
if (location.hash === '#mini') document.body.classList.add('flottant');

afficher();
ouvrir();
