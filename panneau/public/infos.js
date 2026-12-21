// Vue Infos : lecture seule, elle n'envoie aucune action au jeu.
import { poser, creer, nombre, dixieme, altitude, duree, vitesse, niveau, SEUILS, part, LIENS, MODES, Saut, lieuEnClair } from './commun.js';

import { coque, local, associer } from './coque.js';

// Les éléments sont gardés en mémoire : ils changent de document dans la fenêtre flottante.
const el = Object.fromEntries([...document.querySelectorAll('[id]')].map((e) => [e.id, e]));
const texte = (id, v) => poser(el[id], 'texte', v);
const visible = (id, v) => poser(el[id], 'hidden', !v);

let lien = { lien: 'connexion' };
let trame = null;
let fige = 0;

const VITAUX = [
  ['health', 'Santé', { bas: 'Blessé', critique: 'Critique' }, SEUILS.corps],
  ['oxygen', 'Oxygène', { bas: 'Bas', critique: 'Critique' }, SEUILS.corps],
  ['thirst', 'Soif', { bas: 'Boire bientôt', critique: 'Boire vite' }],
  ['hunger', 'Faim', { bas: 'Manger bientôt', critique: 'Manger vite' }],
].map(([cle, nom, mots, seuils]) => {
  const c = creer('div', 'vital'), tete = creer('div', 'tete'), avis = creer('span'), valeur = creer('span', 'valeur'), piste = creer('span', 'piste'), barre = creer('i');
  tete.append(creer('span', '', nom), avis);
  piste.append(barre);
  c.append(tete, valeur, piste);
  el.vitaux.append(c);
  return { cle, mots, seuils, c, avis, valeur, barre };
});

const JAUGES = [
  ['Coque', (v) => v.health], ['Boucliers', (v) => v.shields?.level],
  ['Hydrogène', (v) => v.flight?.instruments?.hydrogen_fuel, SEUILS.carburant], ['Carb. quantum', (v) => v.flight?.instruments?.quantum_fuel, SEUILS.carburant],
  ['Boost', (v) => v.flight?.instruments?.boost?.reserves, null],
].map(([nom, lire, seuils]) => {
  const c = creer('div', 'jauge'), piste = creer('span', 'piste'), barre = creer('i'), valeur = creer('span');
  piste.append(barre);
  c.append(creer('span', '', nom), piste, valeur);
  el.jauges.append(c);
  return { lire, seuils, c, barre, valeur };
});

function remplir({ c, barre, valeur }, ratio, n) {
  const ok = Number.isFinite(ratio);
  poser(c, 'hidden', !ok);
  if (!ok) return;
  const r = Math.min(1, Math.max(0, ratio));
  barre.style.transform = `scaleX(${r.toFixed(3)})`;
  poser(c, 'data-niveau', n);
  poser(valeur, 'texte', `${Math.round(r * 100)} %`);
}

const trajet = new Saut();
function saut(v) {
  const e = trajet.etape(v?.quantum_travel, v?.master_mode?.mode);
  visible('quantum', Boolean(e));
  if (!e) return;
  texte('q-etat', e.actif ? e.nom : `Quantum : ${e.nom.toLowerCase()}`);
  texte('q-cible', e.cible);
  texte('q-arrivee', e.arrivee ?? '');
  texte('q-detail', e.detail);
  visible('q-barre', e.actif && e.part !== null);
  if (e.part !== null) el['q-barre'].value = e.part;
}

function afficher() {
  const v = trame?.vehicle, a = trame?.actor, i = v?.flight?.instruments, vit = a?.vitals;
  poser(el.tableau, 'data-vue', v ? 'vaisseau' : 'pied');
  texte('qui', v ? v.name || v.class_name : a?.state?.player_name || 'Infos en jeu');
  texte('lieu', lieuEnClair(trame));

  visible('vol', Boolean(v));
  if (v) {
    const [val, unite] = vitesse(i?.speed);
    texte('vitesse', val); texte('unite', unite);
    const m = v.master_mode;
    texte('mode', MODES[m?.mode] || '');
    poser(el.mode, 'data-charge', m && !m.spooled ? 'oui' : null);
    texte('altitude', altitude(i?.altitude ?? NaN));
    texte('sol', altitude(i?.radar_altitude));
    texte('vario', i ? `${i.vertical_speed_indicator > 0.5 ? '+' : ''}${nombre(i.vertical_speed_indicator)} m/s` : '—');
    texte('cap', i ? `${nombre(i.heading)}°` : '—');
    texte('g', i?.g_meter ? dixieme.format(i.g_meter.current) : '—');
    for (const j of JAUGES) { const r = j.lire(v) ?? NaN; remplir(j, r, j.seuils === null ? (i?.boost?.critical ? 'critique' : 'normal') : niveau(r, j.seuils)); }
  }
  saut(v);

  for (const x of VITAUX) {
    const r = part(vit?.[x.cle]), n = niveau(r, x.seuils);
    remplir(x, r, n);
    poser(x.avis, 'texte', x.mots[n] || '');
  }
  visible('milieu', Boolean(vit && !v));
  if (vit && !v) {
    const e = a.environment;
    texte('pouls', vit.heart_rate > 0 ? `${nombre(vit.heart_rate)} bpm` : '—');
    texte('corps', vit.body_temperature ? `${dixieme.format(vit.body_temperature.current)} °C` : '—');
    texte('dehors', e ? `${nombre(e.external_temperature)} °C` : '—');
    texte('gravite', `${dixieme.format(vit.gravity)} g`);
    texte('air', e ? (e.breathable_atmosphere ? 'Respirable' : 'Casque requis') : '—');
  }
}

function alerter() {
  const t = LIENS[lien.lien]?.[1] || (fige ? `Données figées depuis ${duree(fige / 1000)}.` : '')
    || (lien.lien === 'connecte' && trame && !trame.actor && trame.game?.state === 'FRONT_END' ? "Entrez dans l'univers pour voir vos infos." : '');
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
  f.document.title = 'Infos en jeu';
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
