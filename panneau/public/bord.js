// Page principale : le deck à touches, la session, les instruments et la carrière.
import { poser, creer, forme, nombre as serre, dixieme, metres, duree, vitesse, LIENS } from './commun.js';
import { creerInstruments } from './instruments.js';
import { creerTouche, creerBande } from './deck.js';
import { DECKS, pageAuto } from './disposition.js';
import { Commandes } from './appui.js';
import { creerReglages } from './reglages.js';
import { coque, local, systeme, installee, associer } from './coque.js';

const el = Object.fromEntries([...document.querySelectorAll('[id]')].map((e) => [e.id, e]));
const texte = (id, v) => poser(el[id], 'texte', v);
const visible = (id, v) => poser(el[id], 'hidden', !v);

let lien = 'connexion', trame = null, fige = 0, suivi = null, sessions = [], lecture = { pret: false, lus: 0, total: 0 };
let vue = 'deck';
let jours = 0; // période de la carrière, 0 = tout

const JOUR = 864e5;
const heureCourte = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const dateCourte = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const dateLongue = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
// Espace ordinaire entre les milliers : l'espace fine disparaît en gras.
const nombre = (v) => serre(v).replace(/\u202f/g, '\u00a0');
const deux = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const argent = (v) => (Math.abs(v) >= 1e6 ? `${deux.format(v / 1e6)} M` : nombre(v));
const signe = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${argent(Math.abs(v))}`;
const heures = (ms) => (ms >= 36e5 ? `${dixieme.format(ms / 36e5)} h` : `${Math.round(ms / 6e4)} min`);
const somme = (l, k) => l.reduce((a, s) => a + s[k], 0);
const fusion = (l, k) => { const o = {}; for (const s of l) for (const [n, v] of Object.entries(s[k])) o[n] = (o[n] || 0) + v; return Object.entries(o).sort((a, b) => b[1] - a[1]); };

// Liste de mesures « nom, valeur » : les cases vides disparaissent.
function mesures(conteneur, noms) {
  const cases = noms.map((n) => { const d = creer('div'), v = creer('dd'); d.append(creer('dt', '', n), v); conteneur.append(d); return [d, v]; });
  return (valeurs) => valeurs.forEach((v, i) => { poser(cases[i][0], 'hidden', v === null || v === undefined); if (v !== null && v !== undefined) poser(cases[i][1], 'texte', v); });
}

// ---------- Deck ----------

const commandes = new Commandes(annoncer);
let finMessage = 0;
function annoncer(t) { texte('message', t); visible('message', true); clearTimeout(finMessage); finMessage = setTimeout(() => visible('message', false), 4000); }

// Nombre de touches : chaque appareil garde le sien.
const COLONNES = { 32: [8, 6, 5, 4], 15: [5, 3] }, ORDRE = ['vol', 'vaisseau', 'pied', 'social', 'armes', 'scan', 'minage', 'recup']; // ORDRE : points au bas des touches de page
const souvenir = (v) => { try { if (v) localStorage.setItem('touches', v); return localStorage.getItem('touches'); } catch { return null; } };
let taille = souvenir() === '15' ? 15 : 32, seul = false; // seul : plein écran d'un appareil tactile, sans le bandeau
let page = 'vol', derniere = 'vol', feuille = 0, auto = null, touches = [], noires = []; // derniere : la page elle-même, même quand la liste des pages est ouverte
const outils = {
  commandes, aller: ouvrirPage, suite: () => ouvrirPage(page, (feuille + 1) % DECKS[taille].pages[page].feuilles.length), lien: () => lien, rafraichir: () => majTouches(),
  page: () => ({ id: derniere, nom: DECKS[taille].pages[derniere].nom, rang: ORDRE.indexOf(derniere), liste: page === 'liste', feuille, feuilles: DECKS[taille].pages[page].feuilles.length }),
};
const majBande = creerBande(el.bande);
const pages = new Map(); // construites à la première ouverture, puis gardées

function ouvrirPage(id, f = 0) {
  if (id === 'liste' && page === 'liste') id = derniere; // deuxième appui : retour
  const place = [...el.touches.children].indexOf(document.activeElement), deck = DECKS[taille], cle = `${taille} ${id} ${f}`;
  page = id; feuille = f; if (id !== 'liste') derniere = id;
  if (!pages.has(cle)) pages.set(cle, [...deck.colonne, ...deck.pages[id].feuilles[f]].map((d) => creerTouche(d, outils)));
  touches = pages.get(cle);
  el.touches.replaceChildren(...touches.map((t) => t.el), ...noires);
  if (place >= 0) (touches[place]?.el.matches('button') ? touches[place].el : el.touches.querySelector('button')).focus();
  majTouches();
}
// Touches noires qui complètent la dernière rangée.
function garnir(n) {
  if (n === noires.length) return;
  for (const x of noires) x.remove();
  noires = Array.from({ length: n }, () => creerTouche({ type: 'vide' }, outils).el); el.touches.append(...noires);
}
function majTouches() { for (const t of touches) t.maj(trame); }
const SORTIE = 48; // côté du bouton « Quitter le plein écran », en pixels
function changerTaille(n) { taille = n; souvenir(String(n)); ouvrirPage(derniere); ranger(); }

// Taille des touches : la plus grande qui tienne, selon le nombre de touches et la forme de l'écran.
function mesurer(L, H) {
  const cadre = !seul && L >= 900 && H >= 640, m = cadre ? 24 : L < 600 ? 10 : 16, bande = L >= 700 && H >= 440, haut = H >= 420, petite = Math.min(104, Math.round(L / 3.9)), formats = COLONNES[taille];
  let choix = null;
  for (const n of formats) {
    const r = Math.ceil(taille / n), large = (L - (cadre ? 3.6 : 2) * m) / (n + (n - 1) * 0.09), fixe = 2 * m + (haut && !bande ? petite : 0), rangees = r + (r - 1) * 0.09 + (cadre ? 0.36 : 0) + (bande ? n * 0.109 + 0.1 : haut ? 0.1 : 0);
    const t = Math.min(large, (H - fixe) / rangees); if (!choix || t > choix.t) choix = { n, t, vide: H - fixe - t * rangees };
  }
  // Téléphone : de grosses touches qu'on fait défiler valent mieux que de toutes petites.
  if (choix.t < 72 && L < 700) { const n = L < H ? formats.at(-1) : formats[0]; choix = { n, t: (L - 2 * m) / (n * 1.09 - 0.09), vide: 0 }; }
  const { n, vide } = choix, t = Math.floor(choix.t), largeur = t * n + Math.round(t * 0.09) * (n - 1);
  return { cadre, m, bande, haut, petite, n, t, largeur, place: Math.max(vide, haut ? 0 : L - largeur) / 2 >= SORTIE }; // la bande, elle, prend toute la largeur
}
function ranger() {
  const L = el.deck.clientWidth, racine = document.documentElement;
  if (!L) return;
  // Plein écran : le bouton de sortie se pose à côté des touches s'il y a la place, sinon une bande lui est réservée en haut.
  const H = el.deck.clientHeight + (racine.dataset.plein === 'bande' ? SORTIE : 0);
  let mesure = mesurer(L, H);
  if (seul) { racine.dataset.plein = mesure.place ? 'coin' : 'bande'; if (!mesure.place) mesure = mesurer(L, H - SORTIE); }
  const { cadre, m, bande, haut, petite, n, t, largeur } = mesure, colonne = DECKS[taille].colonne.length > 0 && n > 4; garnir(n > 4 ? n * Math.ceil(taille / n) - taille : 0);
  const s = bande ? Math.floor(largeur / 10) : petite;
  for (const [k, v] of [['--t', `${t}px`], ['--s', `${haut ? s : 0}px`], ['--m', `${m}px`], ['--colonnes', n]]) el.boitier.style.setProperty(k, v);
  poser(el.boitier, 'data-cadre', cadre ? 'oui' : null); poser(el.boitier, 'data-large', colonne ? 'oui' : null); poser(el.boitier, 'data-touches', String(taille)); poser(el.bande, 'hidden', !haut);
}

function afficherDeck() {
  const a = trame?.actor, v = trame?.vehicle, suivante = pageAuto(trame);
  // La page suit la situation, seulement quand celle-ci change : une page ouverte à la main reste.
  if (suivante && suivante !== auto) ouvrirPage(suivante);
  auto = suivante ?? auto;
  texte('joueur', a?.state?.player_name || 'Spectre ORGA');
  texte('nef', v ? v.name || v.class_name : a?.state?.location?.hierarchy?.at(-1)?.display_name || '');
  const solde = a?.state?.uec_balance || null, depart = suivi?.session?.soldes?.[0]?.[1];
  visible('bloc-solde', solde !== null);
  if (solde !== null) { texte('solde', nombre(solde)); texte('solde-ecart', Number.isFinite(depart) && solde !== depart ? signe(solde - depart) : ''); }
  if (!el.instruments.hidden) instruments(trame);
  if (!el.deck.hidden) { majTouches(); majBande(trame, lien); }
}

// ---------- Session ----------

const sessionMesures = mesures(el['s-mesures'], ['Durée', 'Aux commandes', 'Sauts quantum', 'Distance', 'Vitesse max', 'G max', 'Missions réussies', 'Primes', 'Ventes', 'Achats', 'Mis à terre', 'Vaisseaux perdus']);
let filAffiche = '';
function afficherSession() {
  const s = sessions.at(-1), enJeu = lien === 'connecte' && Boolean(trame?.actor), m = enJeu ? suivi?.session : null;
  texte('session-titre', enJeu || !s ? 'Cette session' : `Dernière session, ${dateCourte.format(s.debut)}`);
  texte('fil-titre', enJeu || !s ? 'Journal de la session' : 'Journal de la dernière session');
  sessionMesures(s ? [heures((enJeu ? Date.now() : s.fin) - s.debut), m?.vol ? heures(m.vol) : null, Math.max(s.sauts, m?.sauts || 0), m?.distance ? metres(m.distance) : null, m?.vitesseMax ? vitesse(m.vitesseMax).join(' ') : null, m?.gMax ? dixieme.format(m.gMax) : null,
    s.reussies, s.gains ? argent(s.gains) : null, s.fret + s.ventes ? argent(s.fret + s.ventes) : null, s.achats ? argent(s.achats) : null, s.chutes, Object.values(s.perdus).reduce((a, b) => a + b, 0)] : Array(12).fill(null));

  const MOTS = { reussies: 'Réussie : ', echouees: 'Échouée : ', abandonnees: 'Abandonnée : ' }, SORTIES = ['achats', 'amende'], journal = s?.journal || [];
  const cle = `${s?.debut} ${journal.length} ${journal.at(-1)?.t}`;
  if (cle === filAffiche) return;
  filAffiche = cle;
  el.fil.replaceChildren(...[...journal].reverse().map((e) => {
    const li = creer('li'), q = creer('time', '', heureCourte.format(e.t));
    if (['perte', 'chute', 'echouees', 'amende'].includes(e.type)) li.dataset.grave = 'oui';
    li.append(q, creer('span', '', (MOTS[e.type] || '') + e.texte));
    if (e.montant) li.append(creer('b', '', signe(SORTIES.includes(e.type) ? -e.montant : e.montant)));
    return li;
  }));
  if (!journal.length) el.fil.append(creer('li', 'vide', 'Rien à signaler pour le moment.'));
}

// ---------- Graphiques ----------

function bulle(x, y, titre, detail) {
  el.bulle.replaceChildren(creer('strong', '', titre), detail);
  el.bulle.hidden = false;
  const b = el.bulle.getBoundingClientRect();
  el.bulle.style.left = `${Math.min(innerWidth - b.width - 8, Math.max(8, x - b.width / 2))}px`;
  el.bulle.style.top = `${Math.max(8, y - b.height - 12)}px`;
}
const cacherBulle = () => { el.bulle.hidden = true; };

// Souris ou flèches du clavier : même lecture point par point.
function lisible(zone, nom, n, viser, quitter) {
  let i = n - 1;
  zone.tabIndex = 0; zone.setAttribute('role', 'img'); zone.setAttribute('aria-label', `${nom} Flèches gauche et droite pour lire les valeurs.`);
  const fin = () => { cacherBulle(); quitter(); };
  zone.onkeydown = (e) => { if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault(); i = Math.min(n - 1, Math.max(0, i + (e.key === 'ArrowLeft' ? -1 : 1))); viser(i); };
  zone.onfocus = () => { if (zone.matches(':focus-visible')) viser(i); };
  zone.onblur = zone.onpointerleave = fin;
}

// Temps de jeu réparti par jour ; une session à cheval sur minuit compte pour les deux.
function parJour(liste, depuis) {
  const j0 = new Date(depuis), fin = Date.now(), jrs = [];
  j0.setHours(0, 0, 0, 0);
  for (let d = new Date(j0); d <= fin; d.setDate(d.getDate() + 1)) jrs.push({ t: d.getTime(), ms: 0, n: 0, missions: 0 });
  for (const s of liste) {
    jrs.forEach((j, i) => {
      const bout = jrs[i + 1]?.t ?? j.t + JOUR, ms = Math.min(s.fin, bout) - Math.max(s.debut, j.t);
      if (ms > 0) { j.ms += ms; if (s.debut >= j.t) { j.n++; j.missions += s.reussies; } }
    });
  }
  return jrs;
}

function colonnes(zone, jrs) {
  const max = Math.max(...jrs.map((j) => j.ms)) / 36e5, pas = [0.5, 1, 2, 3, 4, 6].find((p) => p * 2 >= max) ?? 12, haut = pas * 2;
  const axes = [0, 1, 2].map((k) => { const a = creer('div', 'axe'); a.style.bottom = `calc(1.75rem + (100% - 1.75rem) * ${k / 2} * .9)`; a.append(creer('span', '', `${deux.format(k * pas)} h`)); return a; });
  const c = creer('div', 'colonnes'), record = jrs.reduce((m, j) => (j.ms > m.ms ? j : m), jrs[0]), espace = Math.max(1, Math.ceil(jrs.length / 8));
  const viser = (i) => {
    const d = c.children[i], j = jrs[i], r = d.getBoundingClientRect();
    for (const x of c.children) x.classList.toggle('vise', x === d);
    bulle(r.left + r.width / 2, r.top + r.height * (1 - j.ms / 36e5 / haut * 0.9), j.ms ? heures(j.ms) : 'Pas de jeu', `${dateLongue.format(j.t)}${j.n ? `\n${j.n} session${j.n > 1 ? 's' : ''}, ${j.missions} mission${j.missions > 1 ? 's' : ''} réussie${j.missions > 1 ? 's' : ''}` : ''}`);
  };
  jrs.forEach((j, i) => {
    const d = creer('div'), b = creer('i');
    b.style.height = `${j.ms / 36e5 / haut * 90}%`;
    d.append(b);
    if ((jrs.length - 1 - i) % espace === 0) d.append(creer('small', '', dateCourte.format(j.t)));
    if (j === record && j.ms) { const m = creer('b', '', heures(j.ms)); m.style.bottom = `${j.ms / 36e5 / haut * 90}%`; d.append(m); }
    d.onpointerenter = () => viser(i);
    c.append(d);
  });
  zone.replaceChildren(...axes, c);
  lisible(zone, `Temps de jeu par jour. Maximum ${heures(record.ms)} le ${dateLongue.format(record.t)}.`, jrs.length, viser, () => { for (const x of c.children) x.classList.remove('vise'); });
}

// Évolution du solde, en escalier : il ne change qu'à chaque transaction.
function courbeSolde(zone, points) {
  const L = zone.clientWidth, H = zone.clientHeight, rem = parseFloat(getComputedStyle(document.documentElement).fontSize), g = 4.5 * rem, b = 1.75 * rem, dr = rem, h = 1.5 * rem;
  if (L < 80 || H < 60) return;
  const vs = points.map((p) => p[1]), min = Math.min(...vs), max = Math.max(...vs), t0 = points[0][0], t1 = Math.max(points.at(-1)[0], t0 + 1);
  const x = (t) => g + (L - g - dr) * (t - t0) / (t1 - t0), y = (v) => h + (H - h - b) * (1 - (v - min) / (max - min || 1));
  const svg = forme('svg', { viewBox: `0 0 ${L} ${H}` });
  for (const v of [min, (min + max) / 2, max]) { forme('line', { class: 'grille', x1: g, x2: L - dr, y1: y(v), y2: y(v) }, svg); forme('text', { x: 0, y: y(v) + 4 }, svg).textContent = argent(v); }
  let d = `M${x(t0)} ${y(vs[0])}`;
  points.slice(1).forEach(([t, v]) => { d += `H${x(t)}V${y(v)}`; });
  forme('path', { class: 'aire', d: `${d}V${H - b}H${g}Z` }, svg); forme('path', { class: 'trait', d }, svg);
  forme('text', { x: g, y: H - 4 }, svg).textContent = heureCourte.format(t0);
  forme('text', { x: L - dr, y: H - 4, 'text-anchor': 'end' }, svg).textContent = heureCourte.format(t1);
  const ligne = forme('line', { class: 'viseur', y1: h, y2: H - b, visibility: 'hidden' }, svg), rond = forme('circle', { class: 'point', r: 5, cx: x(t1), cy: y(vs.at(-1)) }, svg);
  const viser = (i) => {
    const [t, v] = points[i], r = zone.getBoundingClientRect();
    for (const [k, w] of [['x1', x(t)], ['x2', x(t)], ['visibility', 'visible']]) ligne.setAttribute(k, w);
    rond.setAttribute('cx', x(t)); rond.setAttribute('cy', y(v));
    bulle(r.left + x(t), r.top + y(v), `${nombre(v)} aUEC`, heureCourte.format(t));
  };
  zone.replaceChildren(svg);
  zone.onpointermove = (e) => { const p = e.clientX - zone.getBoundingClientRect().left; viser(points.reduce((m, q, i) => (Math.abs(x(q[0]) - p) < Math.abs(x(points[m][0]) - p) ? i : m), 0)); };
  lisible(zone, `Solde de ${nombre(vs[0])} à ${nombre(vs.at(-1))} aUEC.`, points.length, viser, () => { ligne.setAttribute('visibility', 'hidden'); rond.setAttribute('cx', x(t1)); rond.setAttribute('cy', y(vs.at(-1))); });
}

let courbeAffichee = '';
function afficherCourbe(force) {
  if (el.session.hidden) return;
  const zone = el['courbe-zone'], points = trame?.actor ? suivi?.session?.soldes || [] : [], bouge = new Set(points.map((p) => p[1])).size > 1;
  const cle = bouge ? `solde ${points.length} ${points.at(-1)[1]} ${Math.floor(points.at(-1)[0] / 3e4)}` : `jours ${sessions.length} ${Math.floor((sessions.at(-1)?.fin || 0) / 6e5)}`;
  if (!force && (cle === courbeAffichee || !el.bulle.hidden)) return;
  courbeAffichee = cle;
  texte('courbe-titre', bouge ? 'Solde pendant la session' : 'Temps de jeu, 14 derniers jours');
  zone.onpointermove = null;
  if (bouge) courbeSolde(zone, points); else if (sessions.length) colonnes(zone, parJour(sessions, Date.now() - 13 * JOUR));
}

// ---------- Carrière ----------

// Au-delà de n lignes, le reste est regroupé : le total reste juste.
function rangs(ul, lignes, { n = 7, format = nombre } = {}) {
  const max = Math.max(...lignes.map((l) => Math.abs(l[1])), 1), tete = lignes.length > n ? lignes.slice(0, n - 1) : lignes, reste = lignes.slice(tete.length);
  const faire = ([nom, v, classe]) => { const li = creer('li', classe), p = creer('span', 'barre'), b = creer('i'); b.style.width = `${Math.abs(v) / max * 100}%`; p.append(b); const t = creer('span', '', nom); t.title = nom; li.append(t, p, creer('span', '', format(v))); return li; };
  ul.replaceChildren(...tete.map(faire));
  if (reste.length) { const li = creer('li', 'reste'); li.append(creer('span', '', `${reste.length} autres`), creer('span'), creer('span', '', format(reste.reduce((a, l) => a + l[1], 0)))); ul.append(li); }
  if (!lignes.length) ul.append(creer('li', 'vide', 'Rien sur cette période.'));
}

const chiffres = mesures(el.chiffres, ['Temps de jeu', 'Sessions', 'Missions réussies', 'Sauts quantum', 'Primes de mission', 'Fret vendu', 'Vaisseaux perdus', 'Mis à terre']);
const records = mesures(el['c-records'], ['Vitesse max', 'G max', 'Distance', 'Aux commandes']);

function afficherCarriere() {
  if (el.carriere.hidden) return;
  if (!sessions.length) { texte('c-source', lecture.pret ? 'Aucun journal de jeu trouvé.' : `Lecture des journaux : ${lecture.lus} sur ${lecture.total}`); return; }
  const limite = new Date(); limite.setHours(0, 0, 0, 0); limite.setDate(limite.getDate() - jours + 1);
  const depuis = jours ? limite.getTime() : sessions[0].debut, l = sessions.filter((s) => s.fin >= depuis);
  texte('c-source', `Du ${dateCourte.format(depuis)} à aujourd'hui, d'après les journaux du jeu`);
  const jeu = l.reduce((a, s) => a + s.fin - Math.max(s.debut, depuis), 0), perdus = fusion(l, 'perdus'), nPerdus = perdus.reduce((a, p) => a + p[1], 0);
  chiffres([`${nombre(jeu / 36e5)} h`, nombre(l.length), nombre(somme(l, 'reussies')), nombre(somme(l, 'sauts')), argent(somme(l, 'gains')), argent(somme(l, 'fret')), nombre(nPerdus), nombre(somme(l, 'chutes'))]);
  colonnes(el['c-jours'], parJour(l, depuis));

  rangs(el['c-argent'], [['Fret vendu', somme(l, 'fret')], ['Primes de mission', somme(l, 'gains')], ['Ventes boutique', somme(l, 'ventes')], ['Achats boutique', -somme(l, 'achats'), 'sortie'], ['Amendes', -somme(l, 'amendes'), 'sortie']].filter((x) => x[1]), { format: signe });

  const etatsM = [['reussies', 'réussie'], ['abandonnees', 'abandonnée'], ['echouees', 'échouée']].map(([k, n]) => [k, n, somme(l, k)]).map(([k, n, v]) => [k, v > 1 ? `${n}s` : n, v]), total = etatsM.reduce((a, e) => a + e[2], 0);
  const parts = creer('div', 'parts'), legende = creer('p', 'legende'), contrats = creer('ul', 'rangs');
  for (const [k, n, v] of etatsM) {
    if (!v) continue;
    const i = creer('i'); i.dataset.part = k; i.style.flex = String(v); i.title = `${v} ${n}, ${Math.round(v / total * 100)} %`; parts.append(i);
    const s = creer('span'), c = creer('i'); c.dataset.part = k; s.append(c, `${v} ${n}`); legende.append(s);
  }
  const faits = fusion(l, 'contrats');
  contrats.append(...faits.slice(0, 4).map(([n, v]) => { const li = creer('li'), t = creer('span', '', n); t.title = n; li.append(t, creer('span', '', nombre(v))); return li; }));
  el['c-missions'].replaceChildren(...(total ? [parts, legende, contrats] : [creer('p', 'vide', 'Aucune mission terminée sur cette période.')]));

  rangs(el['c-vaisseaux'], fusion(l, 'vaisseaux'), { format: (v) => `${nombre(v)} fois` });
  rangs(el['c-lieux'], fusion(l, 'lieux'), { format: (v) => `${nombre(v)} fois` });
  rangs(el['c-pertes'], fusion(l, 'causes'), { n: 5 });
  if (nPerdus) { const li = creer('li', 'reste'); li.append(creer('span', '', 'Le plus perdu'), creer('span', '', perdus[0][0]), creer('span', '', nombre(perdus[0][1]))); el['c-pertes'].append(li); }

  const t = suivi?.total, plans = [...new Set(l.flatMap((s) => s.plans))];
  records(t?.vitesseMax ? [vitesse(t.vitesseMax).join(' '), dixieme.format(t.gMax), metres(t.distance), heures(t.vol)] : [null, null, null, null]);
  texte('c-plans', `${t?.vitesseMax ? `Records relevés par l'appli depuis le ${dateCourte.format(t.depuis).replace(/\.$/, '')}. ` : 'Vos records de vitesse et de G se rempliront dès votre prochain vol. '}${plans.length ? `${plans.length} plan${plans.length > 1 ? 's' : ''} de fabrication reçu${plans.length > 1 ? 's' : ''}\u00a0: ${plans.join(', ')}.` : ''}`);
}

// ---------- Vues et liaison ----------

const VUES = ['deck', 'session', 'instruments', 'carriere', 'reglages'], reglages = creerReglages(el, { taille, changerTaille }), instruments = creerInstruments(el.instruments);
function choisirVue(v) {
  vue = v;
  for (const n of VUES) { visible(n, n === v); poser(el[`b-${n}`], 'aria-pressed', String(n === v)); }
  reglages.ouvrir(v === 'reglages'); cacherBulle(); afficherDeck(); if (v === 'carriere') afficherCarriere(); else if (v === 'session') afficherCourbe(true);
}
for (const n of VUES) el[`b-${n}`].onclick = () => choisirVue(n);
for (const b of document.querySelectorAll('[data-jours]')) b.onclick = () => { jours = Number(b.dataset.jours); for (const x of document.querySelectorAll('[data-jours]')) x.setAttribute('aria-pressed', String(x === b)); afficherCarriere(); };
// Plein écran. Sur ordinateur, celui du système ou du navigateur. Sur téléphone et tablette, la vue ouverte prend en plus
// la place du bandeau : c'est tout ce qui reste à gagner dans une appli installée, et sur iPhone, où Safari garde ses barres.
const tactile = ['ios', 'android'].includes(systeme), retenir = (v) => { try { if (v !== undefined) localStorage.setItem('plein', v ? 'oui' : ''); return localStorage.getItem('plein') === 'oui'; } catch { return false; } };
const agrandi = () => document.fullscreenElement ?? document.webkitFullscreenElement ?? null;
function agrandir(oui) {
  const r = document.documentElement;
  try { (oui ? r.requestFullscreen ?? r.webkitRequestFullscreen : document.exitFullscreen ?? document.webkitExitFullscreen)?.call(oui ? r : document)?.catch?.(() => {}); } catch { /* refusé : la vue garde quand même toute la page */ }
}
function isoler(oui) {
  if (oui === seul) return;
  seul = oui; if (oui) document.documentElement.dataset.plein = 'bande'; else delete document.documentElement.dataset.plein;
  visible('sortir', oui); cacherBulle(); ranger(); if (installee) retenir(oui);
}
el.plein.onclick = () => {
  if (coque && !tactile) { location.assign('spectre://plein-ecran'); return; }
  if (tactile) isoler(true);
  if (!installee) agrandir(!agrandi());
};
el.sortir.onclick = () => { isoler(false); if (agrandi()) agrandir(false); el.plein.focus({ preventScroll: true }); };
if (coque === 'bureau') el.mini.href = 'spectre://mini';
visible('appareils', local); visible('mini', local || coque === 'bureau'); visible('autre-pc', Boolean(coque));
visible('plein', tactile || coque || document.fullscreenEnabled && !installee);
addEventListener('keydown', (e) => { if (e.key === 'F11' && coque === 'bureau') { e.preventDefault(); el.plein.click(); } });
// Sortie par un geste du système : le bandeau revient aussi.
document.onfullscreenchange = document.onwebkitfullscreenchange = () => { texte('plein-texte', agrandi() ? 'Quitter le plein écran' : 'Plein écran'); if (tactile && !agrandi()) isoler(false); };

function signaler() {
  poser(el.liaison, 'data-etat', lien); texte('liaison-texte', LIENS[lien]?.[0] || '');
  poser(el.boitier, 'class', `boitier grain${fige ? ' fige' : ''}`);
  // Jeu fermé : les touches éteintes et la bande le disent déjà.
  const t = lien === 'hors-ligne' ? '' : LIENS[lien]?.[1] || (fige ? `Données figées depuis ${duree(fige / 1000)}.` : '');
  texte('avis-texte', t); visible('avis', Boolean(t)); visible('avis-lien', local && ['sans-phrase', 'phrase-refusee'].includes(lien));
}
function horloge() { texte('heure', heureCourte.format(Date.now())); }

async function chargerCarriere() {
  const r = await fetch('/api/carriere').catch(() => null);
  if (!r?.ok) return;
  const c = await r.json();
  lecture = c; sessions = c.sessions.filter((s) => s.fin > s.debut);
  afficherSession(); afficherCarriere(); afficherCourbe();
}

function ouvrir() {
  const source = new EventSource('/api/flux');
  const lire = (type, fn) => source.addEventListener(type, (e) => { fn(JSON.parse(e.data)); signaler(); });
  const couper = () => { trame = null; fige = 0; commandes.trame = null; afficherDeck(); afficherSession(); };
  lire('lien', (d) => { lien = d.lien; commandes.connecte = lien === 'connecte'; if (lien !== 'connecte') couper(); });
  lire('actions', (d) => { commandes.actions = new Map(d.actions.map((a) => [a.nom, a])); majTouches(); });
  lire('maj', (d) => reglages.maj(d));
  lire('trame', (d) => { const entree = !trame?.actor && d.actor; trame = commandes.trame = d; fige = 0; afficherDeck(); if (entree) afficherSession(); });
  lire('fige', (d) => { fige = d.age; });
  lire('suivi', (d) => { suivi = d; afficherSession(); afficherCourbe(); });
  lire('carriere', (d) => { lecture = d; if (d.pret) chargerCarriere(); else afficherCarriere(); });
  source.onerror = () => {
    lien = 'panneau'; commandes.connecte = false; commandes.actions = new Map(); couper(); signaler();
    if (source.readyState !== EventSource.CLOSED) return; // le navigateur réessaie seul
    source.close();
    if (local) setTimeout(ouvrir, 2000); else associer();
  };
}

new ResizeObserver(() => afficherCourbe(true)).observe(el['courbe-zone']);
new ResizeObserver(ranger).observe(el.deck);
ouvrirPage(page);
const demandee = location.hash.replace('#vue-', '');
choisirVue(VUES.includes(demandee) ? demandee : 'deck');
if (tactile && installee && retenir()) isoler(true); // l'appli rouvre comme on l'a laissée
horloge(); setInterval(horloge, 5000);
signaler(); ouvrir();
