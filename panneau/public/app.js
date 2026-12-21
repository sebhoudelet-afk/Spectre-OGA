import { ONGLETS } from './touches.js';
import { local, associer } from './coque.js';
import { poser, creer, nombre, dixieme, altitude, duree, vitesse, niveau, SEUILS, part, leurres, LIENS, MODES, Saut, lieuEnClair } from './commun.js';

const $ = (id) => document.getElementById(id);
const DUREE_PROTECTION = 1000; // appui maintenu exigé pour les actions sensibles

let lien = { lien: 'hors-ligne' };
let actions = new Map(); // nom -> { maintien, sensible, categorie }
let actionsErreur = null;
let trame = null;
let figeDepuis = 0;
const touches = []; // { bouton, def, etatEl }

const texte = (id, v) => poser($(id), 'texte', v);
const visible = (id, v) => poser($(id), 'hidden', !v);

// ---------- Messages ----------

const STATUTS = {
  MAP_INACTIVE: 'indisponible dans votre situation actuelle',
  RATE_LIMITED: 'appuis trop rapprochés',
  FILTERED: 'bloqué par le jeu (menu ouvert ou séquence en cours)',
  FAILED: 'refusé par le jeu',
  UNKNOWN_ACTION: "absent de cette version du jeu",
  HOLD_NOT_ALLOWED: 'appui long refusé',
  NON_CONNECTE: 'le jeu est déconnecté',
  CONFIRMATION_REQUISE: 'maintenez la touche pour confirmer',
};
const EVENEMENTS = { ACTOR_DEAD: 'Personnage mort', ACTOR_DOWNED: 'Personnage à terre', ACTOR_RESPAWN: 'Réapparition', ACTOR_SPAWN: "Entrée dans l'univers" };

let ephemere = null;
let finEphemere = 0;
function annoncer(t) { ephemere = t; clearTimeout(finEphemere); finEphemere = setTimeout(() => { ephemere = null; majMessage(); }, 4000); majMessage(); }
function majMessage() {
  let t = ephemere;
  if (!t) t = LIENS[lien.lien]?.[1];
  if (!t && figeDepuis) t = `Données figées depuis ${duree(figeDepuis / 1000)}.`;
  if (!t && lien.lien === 'connecte' && !actions.size) {
    t = actionsErreur ? `Le jeu refuse de donner la liste des actions : ${actionsErreur}`
      : "Aucune action disponible. Entrez dans l'univers, et vérifiez que Game Telemetry Actions est sur Oui.";
  }
  texte('message', t || '');
  visible('message', Boolean(t));
}
function majLien() {
  poser($('liaison'), 'data-etat', lien.lien);
  texte('liaison-texte', (LIENS[lien.lien]?.[0] ?? lien.lien) + (lien.demo ? ' (démo)' : ''));
  if (lien.lien !== 'connecte') { trame = null; figeDepuis = 0; afficher(); }
  majMessage();
}

// ---------- Touches ----------

async function poster(url, corps) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erreur || `Erreur ${r.status}`);
  return j;
}

async function envoyer(def, bouton, confirme) {
  let statut, detail = '';
  try {
    const r = await poster('/api/action', { nom: def.action, maintien: def.maintien || 0, confirme });
    statut = r.statut; detail = r.message;
  } catch (e) { statut = 'ERREUR'; detail = e.message; }
  bouton.dataset.retour = statut === 'OK' ? 'ok' : 'refus';
  setTimeout(() => delete bouton.dataset.retour, 600);
  if (statut !== 'OK') annoncer(`${def.nom} : ${STATUTS[statut] || detail || 'échec'}.`);
}

function creerTouche(def) {
  const b = creer('button', 'touche');
  b.type = 'button';
  const etatEl = creer('span', 'etat');
  b.append(creer('span', 'nom', def.nom), etatEl, creer('span', 'charge'));
  const utilisable = () => b.getAttribute('aria-disabled') !== 'true';
  const sensible = () => actions.get(def.action)?.sensible;
  const refuser = () => annoncer(`${def.nom} : ${lien.lien === 'connecte' ? (actions.size ? STATUTS.UNKNOWN_ACTION : 'liste des actions non reçue') : STATUTS.NON_CONNECTE}.`);

  // Action simple : un appui. Action sensible : appui maintenu une seconde.
  let minuteur = 0;
  const debut = (e) => {
    if (!sensible() || !utilisable() || minuteur || (e.type === 'pointerdown' && e.button !== 0)) return;
    b.classList.add('appui');
    minuteur = setTimeout(() => { minuteur = 0; b.classList.remove('appui'); envoyer(def, b, true); }, DUREE_PROTECTION);
  };
  const relache = () => {
    if (!minuteur) return;
    clearTimeout(minuteur); minuteur = 0; b.classList.remove('appui');
    annoncer(`${def.nom} : ${STATUTS.CONFIRMATION_REQUISE}.`);
  };
  b.addEventListener('pointerdown', debut);
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) b.addEventListener(ev, relache);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  b.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && sensible()) { e.preventDefault(); if (!e.repeat) debut(e); } });
  b.addEventListener('keyup', (e) => { if (e.key === 'Enter' || e.key === ' ') relache(); });
  b.addEventListener('click', () => { if (!utilisable()) refuser(); else if (!sensible()) envoyer(def, b, false); });
  touches.push({ bouton: b, def, etatEl });
  return b;
}

function grille(nom, defs) {
  const s = creer('section');
  const g = creer('div', 'grille');
  g.append(...defs.map(creerTouche));
  s.append(creer('h2', '', nom), g);
  return s;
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
  const i = onglets.length;
  const bouton = creer('button', '', nom);
  bouton.type = 'button'; bouton.id = `onglet-${i}`;
  bouton.setAttribute('role', 'tab'); bouton.setAttribute('aria-controls', `page-${i}`);
  bouton.addEventListener('click', () => choisir(i));
  bouton.addEventListener('keydown', (e) => {
    const pas = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (pas) choisir((i + pas + onglets.length) % onglets.length, true);
  });
  const page = creer('div', classe);
  page.id = `page-${i}`;
  page.setAttribute('role', 'tabpanel'); page.setAttribute('aria-labelledby', bouton.id);
  page.append(...contenu);
  $('onglets').append(bouton); $('pages').append(page);
  onglets.push({ bouton, page });
}

// Onglet « Toutes » : la liste réelle renvoyée par le jeu, sans interprétation.
const liste = creer('div');
const recherche = creer('input', 'recherche');
recherche.type = 'search'; recherche.placeholder = 'Filtrer, par exemple : lights'; recherche.setAttribute('aria-label', 'Filtrer les actions');
function filtrer() {
  const q = recherche.value.trim().toLowerCase();
  for (const s of liste.children) {
    let n = 0;
    for (const b of s.querySelectorAll('.touche')) { b.hidden = !b.textContent.toLowerCase().includes(q); if (!b.hidden) n++; }
    s.hidden = !n;
  }
}
recherche.addEventListener('input', filtrer);
let touchesFixes = 0;
function majListe() {
  touches.length = touchesFixes;
  const par = new Map();
  for (const [nom, a] of actions) { if (!par.has(a.categorie)) par.set(a.categorie, []); par.get(a.categorie).push({ nom, action: nom }); }
  liste.replaceChildren(...[...par].map(([c, defs]) => grille(`${c} (${defs.length})`, defs)));
  filtrer();
}

function majTouches() {
  for (const { bouton, def, etatEl } of touches) {
    const a = actions.get(def.action);
    const [t, couleur] = (trame && def.etat?.(trame)) || ['', 'neutre'];
    poser(bouton, 'aria-disabled', a ? null : 'true');
    if (a?.sensible !== undefined) bouton.classList.toggle('sensible', a.sensible);
    poser(bouton, 'data-couleur', couleur);
    poser(etatEl, 'texte', t || (a?.sensible ? 'MAINTENIR' : ''));
  }
}

// ---------- Instruments ----------

const jauges = new Map();
function jauge(parent, nom, ratio, valeur, n = niveau(ratio)) {
  let j = jauges.get(nom);
  if (!j) {
    const el = creer('div', 'jauge'), piste = creer('span', 'piste'), barre = creer('i'), val = creer('span');
    piste.append(barre); el.append(creer('span', '', nom), piste, val); $(parent).append(el);
    jauges.set(nom, (j = { el, barre, val }));
  }
  const ok = Number.isFinite(ratio);
  poser(j.el, 'hidden', !ok);
  if (!ok) return;
  const r = Math.min(1, Math.max(0, ratio));
  j.barre.style.transform = `scaleX(${r.toFixed(3)})`;
  poser(j.el, 'data-niveau', n);
  poser(j.val, 'texte', valeur ?? `${Math.round(r * 100)} %`);
}

const FACES = { 1: ['bulle'], 2: ['avant', 'arriere'], 4: ['avant', 'arriere', 'gauche', 'droite'] };
const NOMS_FACES = { bulle: 'bulle', avant: 'avant', arriere: 'arrière', gauche: 'gauche', droite: 'droite' };
let dessinFaces = -1;
function boucliers(s) {
  visible('boucliers', Boolean(s));
  if (!s) return;
  const noms = FACES[s.faces.length] || [];
  const el = $('boucliers');
  if (dessinFaces !== s.faces.length) { dessinFaces = s.faces.length; el.replaceChildren(...noms.map((n) => creer('i', n)), creer('b')); }
  noms.forEach((n, i) => { el.children[i].style.setProperty(n === 'gauche' || n === 'droite' ? '--h' : '--l', `${Math.round(s.faces[i] * 100)}%`); poser(el.children[i], 'data-niveau', niveau(s.faces[i])); });
  poser(el.lastChild, 'texte', `${Math.round(s.level * 100)} %`);
  poser(el, 'aria-label', `Boucliers ${Math.round(s.level * 100)} %` + noms.map((n, i) => `, ${NOMS_FACES[n]} ${Math.round(s.faces[i] * 100)} %`).join(''));
}

const VOYANTS = { pwr: 'PWR', wpn: 'WPN', thr: 'THR', shld: 'SHLD', cool: 'COOL', qdrv: 'QDRV', radr: 'RADR', prox: 'PROX', hit: 'HIT', misl: 'MISL' };
function alarmes(a) {
  const el = $('alarmes');
  if (!a) { if (el.children.length) el.replaceChildren(); return; }
  if (!el.children.length) el.append(...Object.values(VOYANTS).map((v) => creer('li', '', v)));
  Object.keys(VOYANTS).forEach((k, i) => {
    const s = a[k];
    poser(el.children[i], 'data-niveau', s.startsWith('MAJOR') ? 'majeur' : s.startsWith('MINOR') ? 'mineur' : s === 'OFF' ? 'eteint' : 'normal');
    poser(el.children[i], 'data-clignote', s.endsWith('FLASHING') ? 'oui' : null);
  });
}

const trajet = new Saut();
function voyage(v) {
  const e = trajet.etape(v?.quantum_travel, v?.master_mode?.mode);
  visible('quantum', Boolean(e?.actif));
  if (!e?.actif) return;
  texte('q-etat', e.nom);
  texte('q-cible', e.cible);
  texte('q-detail', [e.arrivee && `Arrivée dans ${e.arrivee}`, e.detail].filter(Boolean).join(' · '));
  visible('q-barre', e.part !== null);
  if (e.part !== null) $('q-barre').value = e.part;
}

let cleArmes = '';
function armes(w) {
  const cle = w ? JSON.stringify([w.weapons, w.countermeasures]) : '';
  if (cle === cleArmes) return;
  cleArmes = cle;
  const lignes = [];
  const ligne = (a, b, pret) => { const li = creer('li'); li.dataset.pret = pret ? 'oui' : 'non'; li.append(creer('span', '', a), creer('span', '', b)); lignes.push(li); };
  for (const x of w?.weapons || []) ligne(x.name, x.ready_to_fire ? 'Prête' : x.is_powered ? 'Bloquée' : 'Éteinte', x.ready_to_fire);
  for (const [type, nom] of [['DECOY', 'Leurres'], ['NOISE', 'Brouilleurs']]) if (w?.countermeasures?.some((c) => c.type === type)) ligne(nom, String(leurres(w, type)), leurres(w, type) > 0);
  $('armes').replaceChildren(...lignes);
  visible('armes', lignes.length > 0);
}

function afficher() {
  const t = trame, v = t?.vehicle, a = t?.actor, i = v?.flight?.instruments;
  texte('vaisseau', v ? v.name || v.class_name : a?.state?.player_name || 'Spectre ORGA');
  texte('lieu', lieuEnClair(t));
  texte('solde', a?.state ? `${nombre(a.state.uec_balance)} aUEC` : '—');
  visible('bloc-crime', (a?.state?.crime_stat || 0) > 0);
  texte('crime', String(a?.state?.crime_stat || 0));

  const [valeur, unite] = vitesse(i?.speed);
  texte('vitesse', valeur);
  texte('vitesse-unite', unite);
  const m = v?.master_mode;
  texte('mode', MODES[m?.mode] || '');
  poser($('mode'), 'data-charge', m && !m.spooled ? 'oui' : null);
  texte('sol', altitude(i?.radar_altitude));
  texte('altitude', altitude(i?.altitude ?? NaN));
  texte('vario', i ? `${i.vertical_speed_indicator > 0.5 ? '+' : ''}${nombre(i.vertical_speed_indicator)} m/s` : '—');
  texte('cap', i ? `${nombre(i.heading)}°` : '—');
  texte('g', i?.g_meter ? dixieme.format(i.g_meter.current) : '—');
  alarmes(v?.annunciators);
  jauge('jauges-vaisseau', 'Coque', v?.health ?? NaN);
  for (const [nom, r] of [['Hydrogène', i?.hydrogen_fuel ?? NaN], ['Quantum', i?.quantum_fuel ?? NaN]]) jauge('jauges-vaisseau', nom, r, null, niveau(r, SEUILS.carburant));
  jauge('jauges-vaisseau', 'Boost', i?.boost?.reserves ?? NaN, null, i?.boost?.critical ? 'critique' : 'normal');
  boucliers(v?.shields);
  voyage(v);
  const vit = a?.vitals;
  for (const [nom, r] of [['Santé', part(vit?.health)], ['Oxygène', part(vit?.oxygen)]]) jauge('jauges-pilote', nom, r, null, niveau(r, SEUILS.corps));
  jauge('jauges-pilote', 'Faim', part(vit?.hunger));
  jauge('jauges-pilote', 'Soif', part(vit?.thirst));
  const c = t?.contrat;
  visible('contrat', Boolean(c));
  if (c) {
    texte('c-titre', c.title);
    const reste = c.ends_at_unix_ms ? (c.ends_at_unix_ms - Date.now()) / 1000 : null;
    texte('c-objectif', [c.current_objective?.text, c.objectives_total ? `${c.objectives_completed}/${c.objectives_total}` : '', reste > 0 ? `reste ${duree(reste)}` : ''].filter(Boolean).join(' · '));
  }
  armes(t?.weapons);
  majTouches();
}

// ---------- Liaison avec le serveur du panneau ----------

let source;
function ouvrir() {
  source = new EventSource('/api/flux');
  const lire = (type, fn) => source.addEventListener(type, (e) => fn(JSON.parse(e.data)));
  lire('lien', (d) => {
    const avant = lien.lien;
    lien = { ...lien, ...d };
    majLien();
    if (local && lien.lien !== avant && ['sans-phrase', 'phrase-refusee'].includes(lien.lien) && !$('reglages').open) ouvrirReglages();
  });
  lire('actions', (d) => {
    actions = new Map(d.actions.map((a) => [a.nom, a]));
    actionsErreur = d.erreur;
    majListe(); majTouches(); majMessage();
  });
  lire('trame', (d) => {
    trame = d;
    if (figeDepuis) { figeDepuis = 0; majMessage(); }
    for (const e of d.evenements) if (EVENEMENTS[e]) annoncer(EVENEMENTS[e]);
    afficher();
  });
  lire('fige', (d) => { figeDepuis = d.age; majMessage(); });
  source.onerror = () => {
    const refuse = source.readyState === EventSource.CLOSED;
    lien = { ...lien, lien: 'panneau' };
    actions = new Map();
    majListe(); majLien();
    if (!refuse) return; // le navigateur réessaie seul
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
afficher();
majLien();
ouvrir();
