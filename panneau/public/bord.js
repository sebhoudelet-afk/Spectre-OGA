// Tableau de bord plein écran : lecture seule, aucune action n'est envoyée au jeu.
import { poser, creer, forme, nombre as serre, dixieme, metres, altitude, duree, vitesse, niveau, SEUILS, part, leurres, LIENS, MODES, Saut } from './commun.js';
import { creerInstruments } from './instruments.js';
import { coque, local, installee, associer } from './coque.js';

const el = Object.fromEntries([...document.querySelectorAll('[id]')].map((e) => [e.id, e]));
const texte = (id, v) => poser(el[id], 'texte', v);
const visible = (id, v) => poser(el[id], 'hidden', !v);

let lien = 'connexion', trame = null, fige = 0, suivi = null, sessions = [], lecture = { pret: false, lus: 0, total: 0 };
let vue = null; // vue choisie à la main ; sinon elle suit l'état du jeu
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

// ---------- Décor ----------

let graine = 11;
const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < 130; i++) forme('circle', { cx: Math.round(alea() * 1440), cy: Math.round(alea() * 420), r: (0.5 + alea() * 1.2).toFixed(1), opacity: (0.25 + alea() * 0.7).toFixed(2) }, el.etoiles);
for (let i = 0; i < 46; i++) { const x = alea() * 1440, y = alea() * 507, l = 60 + alea() * 220; forme('line', { x1: x | 0, y1: y | 0, x2: (x + l) | 0, y2: y | 0, opacity: (0.2 + alea() * 0.8).toFixed(2) }, el.trainees); }

const ASTRES = [[/pyro/i, 'pyro'], [/levski|nyx|kaboos|delamar|castra/i, 'nyx'], [/hurston|lorville|everus|stanton1|\bHUR/i, 'hurston'], [/crusader|orison|seraphim|grim ?hex|stanton2|\bCRU/i, 'crusader'],
  [/arccorp|area ?18|baijini|stanton3|\bARC/i, 'arccorp'], [/microtech|babbage|tressler|stanton4|\bMIC/i, 'microtech']];
const astre = (mots) => ASTRES.find(([r]) => r.test(mots))?.[1] ?? 'espace';

// Ruban de cap : 0,3 rem par degré, avec une marge d'un demi-tour de chaque côté.
for (let d = -180; d <= 540; d += 10) {
  const n = (d + 360) % 360;
  const m = creer('span', '', n % 30 ? '' : { 0: 'Nord', 90: 'Est', 180: 'Sud', 270: 'Ouest' }[n] ?? String(n));
  m.style.left = `${d * 0.3}rem`;
  el.ruban.append(m);
}

// ---------- En direct ----------

const VITAUX = [['health', 'Santé', 'Blessé', 'Critique', SEUILS.corps], ['oxygen', 'Oxygène', 'Bas', 'Critique', SEUILS.corps], ['thirst', 'Soif', 'Boire bientôt', 'Boire vite'], ['hunger', 'Faim', 'Manger bientôt', 'Manger vite']].map(([cle, nom, bas, critique, seuils]) => {
  const c = creer('div', 'vital'), tete = creer('div', 'tete'), avis = creer('span'), valeur = creer('span', 'valeur'), piste = creer('span', 'piste'), barre = creer('i');
  tete.append(creer('span', '', nom), avis); piste.append(barre); c.append(tete, valeur, piste); el.vitaux.append(c);
  return { cle, seuils, mots: { bas, critique }, c, avis, valeur, barre };
});
const JAUGES = [['Coque', (v) => v.health], ['Boucliers', (v) => v.shields?.level], ['Hydrogène', (v) => v.flight?.instruments?.hydrogen_fuel, SEUILS.carburant], ['Carb. quantum', (v) => v.flight?.instruments?.quantum_fuel, SEUILS.carburant], ['Boost', (v) => v.flight?.instruments?.boost?.reserves, null]].map(([nom, lire, seuils]) => {
  const c = creer('div', 'jauge'), piste = creer('span', 'piste'), barre = creer('i'), valeur = creer('span');
  piste.append(barre); c.append(creer('span', '', nom), piste, valeur); el.jauges.append(c);
  return { lire, seuils, c, barre, valeur };
});
const VOYANTS = { pwr: ['PWR', 'Énergie'], wpn: ['WPN', 'Armes'], thr: ['THR', 'Propulseurs'], shld: ['SHLD', 'Boucliers'], cool: ['COOL', 'Refroidissement'], qdrv: ['QDRV', 'Moteur quantum'], radr: ['RADR', 'Radar'], prox: ['PROX', 'Proximité'], hit: ['HIT', 'Impact'], misl: ['MISL', 'Missile'] };
const voyants = Object.entries(VOYANTS).map(([cle, [sigle, nom]]) => { const li = creer('li', '', sigle); li.title = nom; el.voyants.append(li); return [cle, nom, li]; });

const cadransVol = mesures(el.cadrans, ['Altitude', 'Sol', 'Vario', 'Cap', 'G', 'Dehors', 'Air', 'Gravité', 'Pression', 'Radiations']);
const corps = mesures(el['corps-detail'], ['Pouls', 'Température', 'Alcool', 'CrimeStat']);
const etats = mesures(el.etats, ['Train', 'VTOL', 'Portes', 'Armes prêtes', 'Leurres', 'Brouilleurs']);
const TRAIN = { RETRACTED: 'Rentré', RETRACTING: 'Rentre…', DEPLOYED: 'Sorti', DEPLOYING: 'Sort…' };
const PORTES = { OPENED: 'Ouvertes', CLOSED: 'Fermées', OPENING: 'Ouverture…', CLOSING: 'Fermeture…' };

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
  const q = v?.quantum_travel, e = trajet.etape(q, v?.master_mode?.mode);
  visible('saut', Boolean(e?.actif));
  poser(document.body, 'data-quantum', q?.state === 'TRAVELING' ? 'oui' : null);
  if (!e?.actif) return;
  texte('q-etat', `${e.nom} ${e.cible}`);
  texte('q-arrivee', e.arrivee ?? ''); texte('q-detail', e.detail);
  visible('q-barre', e.part !== null);
  if (e.part !== null) el['q-barre'].value = e.part;
}

function vaisseau(v, armes) {
  visible('vaisseau', Boolean(v)); visible('courbe', !v);
  if (!v) return;
  for (const j of JAUGES) { const r = j.lire(v) ?? NaN; remplir(j, r, j.seuils === null ? (v.flight?.instruments?.boost?.critical ? 'critique' : 'normal') : niveau(r, j.seuils)); }
  const f = v.shields?.faces || [], parFace = f.length === 4 ? { avant: f[0], arriere: f[1], gauche: f[2], droite: f[3] } : f.length === 2 ? { avant: f[0], arriere: f[1] } : Object.fromEntries(['avant', 'arriere', 'gauche', 'droite'].map((k) => [k, f[0] ?? 0]));
  for (const p of el.boucliers.querySelectorAll('.face')) {
    const r = parFace[p.dataset.face];
    poser(p, 'visibility', r === undefined ? 'hidden' : null);
    if (r !== undefined) { poser(p, 'stroke-dashoffset', String(Math.round(100 - r * 100))); poser(p, 'data-niveau', niveau(r)); }
  }
  poser(el.boucliers, 'aria-label', `Boucliers ${Math.round((v.shields?.level || 0) * 100)} %`);
  for (const [cle, nom, li] of voyants) {
    const a = v.annunciators?.[cle] || '', n = a === 'OFF' ? 'eteint' : a.startsWith('MINOR') ? 'mineur' : a.startsWith('MAJOR') ? 'majeur' : 'normal';
    poser(li, 'data-niveau', n);
    poser(li, 'aria-label', `${nom} : ${{ eteint: 'éteint', mineur: 'attention', majeur: 'alarme', normal: 'normal' }[n]}`);
  }
  const s = v.flight?.state, d = v.doors, ar = armes?.weapons || [];
  etats([TRAIN[s?.gear] ?? null, TRAIN[s?.vtol] ?? null, d?.open_state === 'CLOSED' && d.lock_state === 'LOCKED' ? 'Verrouillées' : PORTES[d?.open_state] ?? null,
    ar.length ? `${ar.filter((x) => x.ready_to_fire).length} sur ${ar.length}` : null, leurres(armes, 'DECOY'), leurres(armes, 'NOISE')]);
}

function mission(c) {
  poser(el.mission, 'data-vide', c ? null : 'oui');
  texte('m-titre', c?.title || 'Aucune mission suivie');
  texte('m-objectif', c?.current_objective?.text || '');
  const total = Math.min(12, c?.objectives_total || 0), faits = c?.objectives_completed || 0;
  if (el['m-etapes'].children.length !== total) el['m-etapes'].replaceChildren(...Array.from({ length: total }, () => creer('i')));
  [...el['m-etapes'].children].forEach((e, i) => poser(e, 'class', i < faits ? 'fait' : ''));
  const fin = c?.ends_at_unix_ms ? (Number(c.ends_at_unix_ms) - Date.now()) / 1000 : 0;
  texte('m-detail', c ? [c.giver_name, total && `étape ${Math.min(faits + 1, total)} sur ${c.objectives_total}`, fin > 0 && `reste ${duree(fin)}`].filter(Boolean).join(' · ') : 'Suivez un contrat dans le mobiGlas pour le voir ici.');
}

function afficherDirect() {
  const a = trame?.actor, v = trame?.vehicle, i = v?.flight?.instruments, vit = a?.vitals, env = a?.environment, derniere = sessions.at(-1);
  const lieu = a?.state?.location, noms = (lieu?.hierarchy || []).map((l) => l.display_name || l.id), mots = (lieu?.hierarchy || []).map((l) => `${l.id} ${l.display_name}`).reverse();
  const dernierLieu = derniere?.journal?.findLast((e) => e.type === 'lieu')?.texte;
  poser(el.direct, 'data-vue', v ? 'vaisseau' : a ? 'pied' : 'ferme');
  // Du lieu le plus précis au plus large : une station prime sur son système.
  const decor = a ? mots.map(astre).find((x) => x !== 'espace') : dernierLieu && astre(dernierLieu);
  poser(document.body, 'data-astre', decor || 'espace');
  texte('joueur', a?.state?.player_name || 'Spectre ORGA');

  const loi = lieu?.jurisdiction?.display_name;
  const ou = [...noms].reverse();
  texte('titre', v ? v.name || v.class_name : a ? ou[0] || 'Dans l’univers' : dernierLieu || 'Tableau de bord');
  texte('sous-titre', a ? [(v ? ou : ou.slice(1)).slice(0, 2).join(', '), !noms.includes(loi) && loi, lieu?.armistice_zone && "zone d'armistice"].filter(Boolean).join(' · ')
    : dernierLieu ? `Dernière position connue, ${dateLongue.format(derniere.fin)}` : '');

  visible('vitesse-bloc', Boolean(v)); visible('boussole', Boolean(i));
  if (v) {
    const [val, unite] = vitesse(i?.speed), m = v.master_mode;
    texte('vitesse', val); texte('unite', unite); texte('mode', MODES[m?.mode] || '');
    poser(el.mode, 'data-charge', m && !m.spooled ? 'oui' : null);
    if (i) el.ruban.style.transform = `translateX(${(-i.heading * 0.3).toFixed(2)}rem)`;
  }
  cadransVol([i ? altitude(i.altitude ?? NaN) : null, i ? altitude(i.radar_altitude) : null, i ? `${i.vertical_speed_indicator > 0.5 ? '+' : ''}${nombre(i.vertical_speed_indicator)} m/s` : null, i ? `${nombre(i.heading)}°` : null, i?.g_meter ? dixieme.format(i.g_meter.current) : null,
    env && !v ? `${nombre(env.external_temperature)} °C` : null, env && !v ? (env.breathable_atmosphere ? 'Respirable' : 'Casque requis') : null, vit && !v ? `${dixieme.format(vit.gravity)} g` : null,
    vit && !v && vit.pressure > 0 ? `${nombre(vit.pressure * 1013.25)} hPa` : null, env?.ambient_radiation_rate >= 0.05 ? deux.format(env.ambient_radiation_rate) : null]);
  saut(v);
  vaisseau(v, trame?.weapons);
  mission(trame?.contrat);

  visible('corps-vide', !vit); visible('vitaux', Boolean(vit)); visible('corps-detail', Boolean(vit));
  if (vit) {
    for (const x of VITAUX) { const r = part(vit[x.cle]), n = niveau(r, x.seuils); remplir(x, r, n); poser(x.avis, 'texte', x.mots[n] || ''); }
    const crime = a.state?.crime_stat;
    corps([vit.heart_rate > 0 ? `${nombre(vit.heart_rate)} bpm` : null, vit.body_temperature?.current ? `${dixieme.format(vit.body_temperature.current)} °C` : null, vit.intoxication_level > 0 ? `Niveau ${vit.intoxication_level}` : null, crime > 0 ? crime : null]);
  }

  const solde = a?.state?.uec_balance || null, depart = suivi?.session?.soldes?.[0]?.[1];
  visible('bloc-solde', solde !== null);
  if (solde !== null) { texte('solde', nombre(solde)); texte('solde-ecart', Number.isFinite(depart) && solde !== depart ? signe(solde - depart) : ''); }

  if (!el.instruments.hidden) instruments(trame);
  const d = trame?.game?.debug;
  visible('perf', Boolean(d) && el.instruments.hidden);
  if (d) perfs([d.fps && `Jeu ${nombre(d.fps)} images/s`, d.gpu_ms && `Carte graphique ${dixieme.format(d.gpu_ms)} ms`, d.vram?.budget_mb && `Mémoire vidéo ${dixieme.format(d.vram.used_mb / 1024)} sur ${dixieme.format(d.vram.budget_mb / 1024)} Go`,
    d.network && `Ping ${nombre(d.network.ping_ms)} ms`, d.network?.packet_loss_percent > 0 && `Pertes réseau ${dixieme.format(d.network.packet_loss_percent)} %`, d.server?.fps && `Serveur ${nombre(d.server.fps)} images/s`].filter(Boolean));
}
function perfs(l) {
  while (el.perf.children.length < l.length) el.perf.append(creer('span'));
  [...el.perf.children].forEach((s, i) => poser(s, 'texte', l[i] ?? ''));
}

// ---------- Session ----------

const sessionMesures = mesures(el.session, ['Durée', 'Aux commandes', 'Sauts quantum', 'Distance', 'Vitesse max', 'G max', 'Missions réussies', 'Primes', 'Ventes', 'Achats', 'Mis à terre', 'Vaisseaux perdus']);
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
  if (el.courbe.hidden || el.direct.hidden) return;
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

const VUES = ['direct', 'instruments', 'carriere'], instruments = creerInstruments(el.instruments);
function choisirVue() {
  const v = vue ?? (trame?.actor || !sessions.length ? 'direct' : 'carriere'), avant = VUES.find((n) => !el[n].hidden);
  for (const n of VUES) { visible(n, n === v); poser(el[`b-${n}`], 'aria-pressed', String(n === v)); }
  if (v !== avant) { cacherBulle(); afficherDirect(); if (v === 'carriere') afficherCarriere(); else if (v === 'direct') afficherCourbe(true); }
}
for (const n of VUES) el[`b-${n}`].onclick = () => { vue = n; choisirVue(); };
for (const b of document.querySelectorAll('[data-jours]')) b.onclick = () => { jours = Number(b.dataset.jours); for (const x of document.querySelectorAll('[data-jours]')) x.setAttribute('aria-pressed', String(x === b)); afficherCarriere(); };
// Dans l'appli de bureau, la mini fenêtre et le plein écran sont ceux du système.
el.plein.onclick = () => (coque ? location.assign('spectre://plein-ecran') : document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
if (coque === 'bureau') el.mini.href = 'spectre://mini';
visible('appareils', local); visible('mini', local || coque === 'bureau'); visible('autre-pc', Boolean(coque));
visible('plein', coque !== 'android' && (coque || document.fullscreenEnabled) && !(installee && !coque));
addEventListener('keydown', (e) => { if (e.key === 'F11' && coque === 'bureau') { e.preventDefault(); el.plein.click(); } });
document.onfullscreenchange = () => { el.plein.textContent = document.fullscreenElement ? 'Quitter le plein écran' : 'Plein écran'; };

function signaler() {
  poser(el.liaison, 'data-etat', lien); texte('liaison-texte', LIENS[lien]?.[0] || '');
  // Jeu fermé : la carrière reste consultable, pas besoin d'alerte.
  const t = lien === 'hors-ligne' ? '' : LIENS[lien]?.[1] || (fige ? `Données figées depuis ${duree(fige / 1000)}.` : '');
  texte('avis-texte', t); visible('avis', Boolean(t)); visible('avis-lien', local && ['sans-phrase', 'phrase-refusee'].includes(lien));
}
function horloge() { texte('heure', heureCourte.format(Date.now())); }

async function chargerCarriere() {
  const r = await fetch('/api/carriere').catch(() => null);
  if (!r?.ok) return;
  const c = await r.json();
  lecture = c; sessions = c.sessions.filter((s) => s.fin > s.debut);
  choisirVue(); if (!trame) afficherDirect(); afficherSession(); afficherCarriere(); afficherCourbe();
}

function ouvrir() {
  const source = new EventSource('/api/flux');
  const lire = (type, fn) => source.addEventListener(type, (e) => { fn(JSON.parse(e.data)); signaler(); });
  lire('lien', (d) => { lien = d.lien; if (lien !== 'connecte') { trame = null; fige = 0; afficherDirect(); afficherSession(); choisirVue(); } });
  lire('trame', (d) => { const entree = !trame?.actor && d.actor; trame = d; fige = 0; afficherDirect(); if (entree) { choisirVue(); afficherSession(); } });
  lire('fige', (d) => { fige = d.age; });
  lire('suivi', (d) => { suivi = d; afficherSession(); afficherCourbe(); });
  lire('carriere', (d) => { lecture = d; if (d.pret) chargerCarriere(); else afficherCarriere(); });
  source.onerror = () => {
    lien = 'panneau'; trame = null; afficherDirect(); signaler();
    if (source.readyState !== EventSource.CLOSED) return; // le navigateur réessaie seul
    source.close();
    if (local) setTimeout(ouvrir, 2000); else associer();
  };
}

new ResizeObserver(() => afficherCourbe(true)).observe(el['courbe-zone']);
const demandee = location.hash.replace('#vue-', '');
if (VUES.includes(demandee)) { vue = demandee; choisirVue(); }
horloge(); setInterval(horloge, 5000);
afficherDirect(); signaler(); ouvrir();
