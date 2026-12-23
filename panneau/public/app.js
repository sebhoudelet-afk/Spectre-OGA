// Page « Touches » : toutes les commandes, rangées par thème, puis la liste complète renvoyée par le jeu.
import { ONGLETS } from './touches.js';
import { PICTO_ACTION, picto } from './pictos.js';
import { Commandes, poster } from './appui.js';
import { local, associer } from './coque.js';
import { poser, creer, duree, LIENS } from './commun.js';

const $ = (id) => document.getElementById(id);
const texte = (id, v) => poser($(id), 'texte', v), visible = (id, v) => poser($(id), 'hidden', !v);

let lien = { lien: 'connexion' }, actionsErreur = null, trame = null, figeDepuis = 0, finMessage = 0;
const touches = []; // { bouton, def, etatEl }
const commandes = new Commandes(annoncer);

// ---------- Messages ----------

const EVENEMENTS = { ACTOR_DEAD: 'Personnage mort', ACTOR_DOWNED: 'Personnage à terre', ACTOR_RESPAWN: 'Réapparition', ACTOR_SPAWN: "Entrée dans l'univers" };
function annoncer(t) { texte('message', t); visible('message', true); clearTimeout(finMessage); finMessage = setTimeout(() => visible('message', false), 4000); }
function majAvis() {
  let t = LIENS[lien.lien]?.[1];
  if (!t && figeDepuis) t = `Données figées depuis ${duree(figeDepuis / 1000)}.`;
  if (!t && lien.lien === 'connecte' && !commandes.actions.size) {
    t = actionsErreur ? `Le jeu refuse de donner la liste des actions : ${actionsErreur}`
      : "Aucune action disponible. Entrez dans l'univers, et vérifiez que Game Telemetry Actions est sur Oui.";
  }
  texte('avis', t || ''); visible('avis', Boolean(t));
}
function majLien() {
  commandes.connecte = lien.lien === 'connecte';
  poser($('liaison'), 'data-etat', lien.lien);
  texte('liaison-texte', (LIENS[lien.lien]?.[0] ?? lien.lien) + (lien.demo ? ' (démo)' : ''));
  if (!commandes.connecte) { trame = null; figeDepuis = 0; }
  majTouches(); majAvis();
}

// ---------- Touches ----------

function creerCommande(def) {
  const b = creer('button', 'tc tc-commande'), e = creer('span', 'ecran'), etatEl = creer('span', 'etat'), dessin = PICTO_ACTION[def.action];
  b.type = 'button';
  if (dessin && def.nom !== def.action) e.append(picto(dessin));
  // Les noms bruts du jeu se coupent après chaque tiret bas.
  e.append(creer('span', 'legende', def.nom === def.action ? def.nom.replace(/_/g, '_\u200b') : def.nom), etatEl);
  b.append(e, creer('span', 'charge'));
  commandes.brancher(b, def);
  touches.push({ bouton: b, def, etatEl });
  return b;
}
function grille(nom, defs) {
  const s = creer('section'), g = creer('div', 'grille');
  g.append(...defs.map(creerCommande)); s.append(creer('h2', '', nom), g);
  return s;
}
const TONS = { actif: 'menthe', transit: 'ambre', alerte: 'rouge', neutre: 'bleu' };
function majTouches() {
  for (const { bouton, def, etatEl } of touches) {
    const a = commandes.actions.get(def.action), [t, couleur] = (trame && def.etat?.(trame)) || ['', 'neutre'];
    poser(bouton, 'aria-disabled', a ? null : 'true');
    bouton.classList.toggle('sensible', Boolean(a?.sensible));
    poser(bouton, 'data-ton', TONS[couleur]);
    poser(etatEl, 'texte', t || (a?.sensible ? 'MAINTENIR' : ''));
  }
}

const onglets = [];
function choisir(i, focus) {
  onglets.forEach(({ bouton, page }, j) => {
    bouton.setAttribute('aria-selected', String(i === j));
    bouton.tabIndex = i === j ? 0 : -1;
    page.hidden = i !== j;
  });
  if (focus) onglets[i].bouton.focus();
  try { localStorage.setItem('onglet', i); } catch { /* stockage indisponible */ }
}
function ajouterOnglet(nom, contenu, classe) {
  const i = onglets.length, bouton = creer('button', '', nom), page = creer('div', classe);
  bouton.type = 'button'; bouton.id = `onglet-${i}`;
  bouton.setAttribute('role', 'tab'); bouton.setAttribute('aria-controls', `page-${i}`);
  bouton.addEventListener('click', () => choisir(i));
  bouton.addEventListener('keydown', (e) => {
    const pas = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (pas) choisir((i + pas + onglets.length) % onglets.length, true);
  });
  page.id = `page-${i}`;
  page.setAttribute('role', 'tabpanel'); page.setAttribute('aria-labelledby', bouton.id);
  page.append(...contenu);
  $('onglets').append(bouton); $('pages').append(page);
  onglets.push({ bouton, page });
}

// Onglet « Toutes » : la liste réelle renvoyée par le jeu, sans interprétation.
const liste = creer('div'), recherche = creer('input', 'recherche');
recherche.type = 'search'; recherche.placeholder = 'Filtrer, par exemple : lights'; recherche.setAttribute('aria-label', 'Filtrer les actions');
function filtrer() {
  const q = recherche.value.trim().toLowerCase();
  for (const { bouton, def } of touches.slice(touchesFixes)) bouton.hidden = !def.nom.toLowerCase().includes(q);
  for (const s of liste.children) s.hidden = !s.querySelector('.tc:not([hidden])');
}
recherche.addEventListener('input', filtrer);
let touchesFixes = 0;
function majListe() {
  touches.length = touchesFixes;
  const par = new Map();
  for (const [nom, a] of commandes.actions) { if (!par.has(a.categorie)) par.set(a.categorie, []); par.get(a.categorie).push({ nom, action: nom }); }
  liste.replaceChildren(...[...par].map(([c, defs]) => grille(`${c} (${defs.length})`, defs)));
  filtrer();
}

// ---------- Liaison avec le serveur du panneau ----------

function ouvrir() {
  const source = new EventSource('/api/flux'), lire = (type, fn) => source.addEventListener(type, (e) => fn(JSON.parse(e.data)));
  lire('lien', (d) => {
    const avant = lien.lien;
    lien = { ...lien, ...d };
    majLien();
    if (local && lien.lien !== avant && ['sans-phrase', 'phrase-refusee'].includes(lien.lien) && !$('reglages').open) ouvrirReglages();
  });
  lire('actions', (d) => { commandes.actions = new Map(d.actions.map((a) => [a.nom, a])); actionsErreur = d.erreur; majListe(); majTouches(); majAvis(); });
  lire('trame', (d) => {
    trame = d;
    if (figeDepuis) { figeDepuis = 0; majAvis(); }
    for (const e of d.evenements) if (EVENEMENTS[e]) annoncer(EVENEMENTS[e]);
    texte('vaisseau', d.vehicle ? d.vehicle.name || d.vehicle.class_name : d.actor?.state?.player_name || 'Spectre ORGA');
    majTouches();
  });
  lire('fige', (d) => { figeDepuis = d.age; majAvis(); });
  source.onerror = () => {
    lien = { ...lien, lien: 'panneau' };
    commandes.actions = new Map();
    majListe(); majLien();
    if (source.readyState !== EventSource.CLOSED) return; // le navigateur réessaie seul
    source.close();
    if (local) setTimeout(ouvrir, 2000); else associer();
  };
}

function ouvrirReglages() {
  if (!local) return annoncer('La liaison avec le jeu se règle depuis le PC de jeu.');
  if (lien.demo) return annoncer('Mode démo : aucune liaison à régler.');
  $('phrase-erreur').textContent = '';
  $('phrase').value = '';
  $('reglages').showModal();
}
$('liaison').addEventListener('click', ouvrirReglages);

async function validerPhrase() {
  try {
    await poster('/api/phrase', { phrase: $('phrase').value });
    $('phrase').value = '';
    $('reglages').close();
  } catch (e) { $('phrase-erreur').textContent = e.message; }
}
$('appareils').hidden = !local;
$('phrase-ok').addEventListener('click', validerPhrase);
$('phrase').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); validerPhrase(); } });

for (const o of ONGLETS) ajouterOnglet(o.nom, o.groupes.map((g) => grille(g.nom, g.touches)));
touchesFixes = touches.length;
ajouterOnglet('Toutes', [recherche, liste], 'brut');
let depart = 0;
try { depart = Number(localStorage.getItem('onglet')) || 0; } catch { /* stockage indisponible */ }
choisir(onglets[depart] ? depart : 0);
majLien();
ouvrir();
