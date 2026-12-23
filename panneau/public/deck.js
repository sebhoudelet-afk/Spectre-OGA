// Touches à écran et bande tactile.
// Chaque type de touche construit son écran une fois, puis renvoie la fonction qui le met à jour.
import { poser, creer, forme, nombre, dixieme, altitude, duree, vitesse, MODES, Saut } from './commun.js';
import { CHAMPS, lire, boost } from './champs.js';
import { picto } from './pictos.js';

const borne = (x) => Math.min(1, Math.max(0, x || 0));
const mot = (parent, classe, contenu) => { const s = creer('span', classe, contenu); parent.append(s); return s; };
const minutes = (s) => duree(s).replace(' min ', ':').replace(' h ', 'h');
const compact = (s) => s?.replace(' min ', ':').replace(' h ', 'h');

// Écrit un texte et règle sa taille pour qu'il tienne : `max` et `large` en fraction du côté de la touche.
const tailles = new WeakMap();
function caler(el, texte, max, large) {
  if (tailles.get(el) === texte) return;
  tailles.set(el, texte);
  el.textContent = texte;
  const long = Math.max(...texte.split('\n').map((l) => l.length), 1);
  el.style.fontSize = `calc(var(--t) * ${Math.min(max, large / (long * 0.5)).toFixed(3)})`;
}

const NIVEAU_TON = { normal: 'bleu', bas: 'ambre', critique: 'rouge' };
const DETAIL_POSTE = { FLIGHT: 'VOL', COMBAT: 'COMBAT', TURRET: 'TOURELLE', MISSILE: 'MISSILES', SCANNING: 'SCAN', MINING: 'MINAGE', QUANTUM_NAVIGATION: 'QUANTUM', REFUEL: 'RAVIT.', SALVAGE: 'RÉCUP' };
const JEU = { IN_GAME: 'EN JEU', FRONT_END: 'MENU', LOADING: 'CHARGE', PAUSED: 'PAUSE' };
let numero = 0; // identifiants uniques des motifs SVG

class Trace {
  constructor(n, pas) { this.n = n; this.pas = pas; this.points = []; this.dernier = 0; }
  noter(v) { const t = Date.now(); if (t - this.dernier < this.pas) return false; this.dernier = t; this.points.push(v); if (this.points.length > this.n) this.points.shift(); return true; }
  dessin() {
    const p = this.points.filter((v) => v !== null), max = Math.max(...p), min = Math.min(...p), marge = Math.max(max - min, Math.abs(max) * 0.1, 1);
    let d = '', leve = true;
    this.points.forEach((v, i) => { if (v === null) { leve = true; return; } d += `${leve ? 'M' : 'L'}${((i + this.n - this.points.length) / (this.n - 1) * 100).toFixed(1)} ${(27 - (v - min) / marge * 24).toFixed(1)}`; leve = false; });
    return d || null;
  }
}

const ECRANS = {
  vide: () => () => {},

  page(e, def, c) {
    const ici = mot(e, 'ici'), nom = mot(e, 'gros'), points = mot(e, 'points');
    caler(nom, def.nom, 0.22, 0.76);
    for (let i = 0; i < 8; i++) points.append(creer('i'));
    return () => { const p = c.page(), ouverte = p.id === def.vers; poser(c.boite, 'data-allumee', ouverte ? 'oui' : null); poser(c.boite, 'aria-pressed', String(ouverte)); poser(ici, 'texte', p.nom); [...points.children].forEach((x, i) => poser(x, 'class', i === p.rang ? 'la' : '')); };
  },

  // Deck de 15 touches : ouvre la liste des pages, puis y ramène.
  pages(e, def, c) {
    const ici = mot(e, 'ici'), nom = mot(e, 'gros'), points = mot(e, 'points');
    for (let i = 0; i < 8; i++) points.append(creer('i'));
    return () => { const p = c.page(); poser(c.boite, 'data-allumee', p.liste ? 'oui' : null); poser(c.boite, 'aria-pressed', String(p.liste)); poser(ici, 'texte', p.liste ? 'RETOUR' : 'PAGES'); caler(nom, p.nom, 0.22, 0.76); [...points.children].forEach((x, i) => poser(x, 'class', i === p.rang ? 'la' : '')); c.dire(p.liste ? `revenir à ${p.nom}` : p.nom); };
  },

  suite(e, def, c) {
    const ici = mot(e, 'ici'), nom = mot(e, 'gros', def.nom), points = mot(e, 'points'); caler(nom, def.nom, 0.22, 0.76);
    return () => { const { feuille, feuilles } = c.page(); poser(ici, 'texte', `${feuille + 1}/${feuilles}`); if (points.children.length !== feuilles) points.replaceChildren(...Array.from({ length: feuilles }, () => creer('i'))); [...points.children].forEach((x, i) => poser(x, 'class', i === feuille ? 'la' : '')); c.dire(`écran ${feuille + 1} sur ${feuilles}`); };
  },

  jauge(e, def, c) {
    mot(e, 'nom', def.nom); const val = mot(e, 'val'), rail = mot(e, 'rail'), b = creer('i'); rail.append(b);
    return (t) => { const x = lire(def.champ, t); caler(val, x.texte, 0.29, 0.8); b.style.transform = `scaleX(${borne(x.valeur / 100)})`; c.niveau(x.niveau); c.vide(x.valeur === null); c.dire(x.texte); };
  },

  boost(e, def, c) {
    const nom = mot(e, 'nom', def.nom), val = mot(e, 'val'), pile = mot(e, 'pile'), crans = Array.from({ length: 12 }, () => { const i = creer('i'); pile.prepend(i); return i; });
    return (t) => {
      const b = boost(t), r = borne(b?.part);
      caler(nom, b && b.nom !== 'Prêt' ? b.nom.toUpperCase() : def.nom, 0.125, 0.52); caler(val, b ? `${Math.round(r * 100)}%` : '—', 0.22, 0.52);
      crans.forEach((i, k) => poser(i, 'class', b && r > k / 12 + 0.01 ? 'plein' : ''));
      c.niveau(b?.niveau); c.vide(!b); c.dire(b ? `${b.nom}, ${Math.round(r * 100)} %` : '—');
    };
  },

  courbe(e, def, c) {
    mot(e, 'coin g', 'VIT'); const u = mot(e, 'coin d'), val = mot(e, 'val'), svg = forme('svg', { viewBox: '0 0 100 30', preserveAspectRatio: 'none', class: 'trace', 'aria-hidden': 'true' }, e), aire = forme('path', { class: 'aire' }, svg), trait = forme('path', { class: 'trait' }, svg), tr = new Trace(48, 250);
    return (t) => {
      const v = t?.vehicle?.flight?.instruments?.speed, ok = Number.isFinite(v), [n, unite] = ok ? vitesse(v) : ['—', ''];
      caler(val, n, 0.3, 0.76); poser(u, 'texte', unite);
      if (tr.noter(ok ? v : null)) { const d = tr.dessin(); poser(trait, 'd', d); poser(aire, 'd', d && !d.slice(1).includes('M') ? `${d}V30H${d.slice(1).split(' ')[0]}Z` : null); }
      c.vide(!ok); c.dire(ok ? `${n} ${unite}` : '—');
    };
  },

  pixels(e, def, c) {
    const id = `points-${++numero}`, svg = forme('svg', { viewBox: '0 0 100 100', class: 'plein-ecran', 'aria-hidden': 'true' }, e), defs = forme('defs', {}, svg), m = forme('pattern', { id, width: 5, height: 5, patternUnits: 'userSpaceOnUse' }, defs);
    forme('rect', { x: 0.8, y: 0.8, width: 3.4, height: 3.4, rx: 0.5, fill: '#fff' }, m);
    const mq = forme('mask', { id: `${id}-m` }, defs); forme('rect', { width: 100, height: 100, fill: `url(#${id})` }, mq);
    const g = forme('g', { mask: `url(#${id}-m)` }, svg); forme('rect', { width: 100, height: 100, class: 'creux' }, g); const p = forme('rect', { width: 100, class: 'eau' }, g);
    mot(e, 'nom', def.nom); const val = mot(e, 'val');
    return (t) => { const x = lire(def.champ, t), h = Math.round(borne(x.valeur / 100) * 20) * 5; caler(val, x.texte, 0.29, 0.8); poser(p, 'y', String(100 - h)); poser(p, 'height', String(h)); c.niveau(x.niveau); c.vide(x.valeur === null); c.dire(x.texte); };
  },

  liquide(e, def, c) {
    const svg = forme('svg', { viewBox: '0 0 100 100', class: 'plein-ecran', 'aria-hidden': 'true' }, e), g = forme('g', {}, svg);
    forme('path', { class: 'eau', d: 'M-100 4q12.5-8 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0v110h-200z' }, g); forme('path', { class: 'bord', d: 'M-100 4q12.5-8 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0' }, g);
    if (def.eau) poser(c.boite, 'data-eau', 'oui');
    mot(e, 'nom', def.nom); const val = mot(e, 'val');
    return (t) => { const x = lire(def.champ, t); caler(val, x.texte, 0.31, 0.82); poser(svg, 'data-plein', x.valeur > 0 ? 'oui' : null); g.style.transform = `translateY(${(98 - borne(x.valeur / 100) * 94).toFixed(1)}px)`; c.niveau(x.niveau); c.vide(x.valeur === null); c.dire(x.texte); };
  },

  anneau(e, def, c) {
    const svg = forme('svg', { viewBox: '0 0 100 100', class: 'plein-ecran', 'aria-hidden': 'true' }, e), n = 24;
    const crans = Array.from({ length: n }, (_, i) => forme('rect', { x: 46, y: 4, width: 8, height: 9.5, rx: 1.4, transform: `rotate(${i * 360 / n} 50 50)`, class: 'cran' }, svg));
    mot(e, 'nom', def.nom); const val = mot(e, 'val');
    return (t) => { const x = lire(def.champ, t); caler(val, x.texte, 0.23, 0.56); crans.forEach((r, i) => poser(r, 'data-plein', x.valeur > i / n * 100 + 0.5 ? 'oui' : null)); c.niveau(x.niveau); c.vide(x.valeur === null); c.dire(x.texte); };
  },

  pouls(e, def, c) {
    mot(e, 'nom', def.nom); const val = mot(e, 'val'), svg = forme('svg', { viewBox: '0 0 100 40', preserveAspectRatio: 'none', class: 'trace ekg', 'aria-hidden': 'true' }, e), d = 'M0 22h14l4-5 4 5h6l3 5 5-24 5 32 4-13h8l5-6 5 6h37';
    forme('path', { d, class: 'fond' }, svg); const p = forme('path', { d, pathLength: 100, class: 'trait' }, svg);
    return (t) => { const h = lire('heart_rate', t).valeur, ok = h > 0; caler(val, ok ? nombre(h) : '—', 0.3, 0.7); if (ok) p.style.animationDuration = `${(120 / Math.max(30, Math.round(h / 5) * 5)).toFixed(2)}s`; c.vide(!ok); c.dire(ok ? `${nombre(h)} battements par minute` : '—'); };
  },

  arc(e, def, c) {
    const svg = forme('svg', { viewBox: '0 0 100 100', class: 'plein-ecran', 'aria-hidden': 'true' }, e), n = 13;
    const leds = Array.from({ length: n }, (_, i) => { const a = (150 + 240 * i / (n - 1)) * Math.PI / 180; return forme('circle', { cx: (50 + 38 * Math.cos(a)).toFixed(1), cy: (54 + 38 * Math.sin(a)).toFixed(1), r: 4, class: 'led', 'data-zone': i < 4 ? 'vert' : i < 9 ? 'ambre' : 'rouge' }, svg); });
    const val = mot(e, 'val'); mot(e, 'nom', def.nom);
    return (t) => { const x = lire(def.champ, t); caler(val, x.texte, 0.24, 0.5); leds.forEach((l, i) => poser(l, 'data-plein', x.valeur !== null && x.valeur >= i / n ? 'oui' : null)); c.niveau(x.niveau); c.vide(x.valeur === null); c.dire(x.texte); };
  },

  mot(e, def, c) {
    mot(e, 'nom', def.nom); const val = mot(e, 'val mots');
    return (t) => {
      const x = lire(def.champ, t), s = x.texte.toUpperCase();
      caler(val, s.length > 9 && s.includes(' ') ? s.replace(' ', '\n') : s, 0.24, 0.8);
      const bon = { breathable: true, armistice_zone: true }[def.champ] === x.valeur, soigner = def.champ === 'breathable' && x.valeur === false;
      poser(c.boite, 'data-bon', bon ? 'oui' : null); c.niveau(soigner ? 'bas' : x.niveau); c.vide(x.valeur === null); c.dire(x.texte);
    };
  },

  compte(e, def, c) {
    mot(e, 'nom', def.nom); const val = mot(e, 'val');
    return (t) => { const x = lire(def.champ, t), total = def.sur ? lire(def.sur, t).valeur : null, s = x.valeur === null ? '—' : total === null ? x.texte : `${x.texte}/${total}`; caler(val, s, 0.4, 0.76); c.niveau(x.valeur === 0 ? 'bas' : 'normal'); c.vide(x.valeur === null); c.dire(s.replace('/', ' sur ')); };
  },

  voyant(e, def, c) {
    caler(mot(e, 'gros'), def.nom, 0.27, 0.72);
    return (t) => {
      const s = t?.vehicle?.annunciators?.[def.champ.slice(4)] || '', n = s.startsWith('MAJOR') ? 'rouge' : s.startsWith('MINOR') ? 'ambre' : s === 'NOMINAL' ? 'menthe' : 'eteint';
      c.ton(n); poser(c.boite, 'data-clignote', s.endsWith('FLASHING') ? 'oui' : null); c.dire(`${CHAMPS[def.champ].nom}, ${lire(def.champ, t).texte}`);
    };
  },

  bascule(e, def, c) {
    mot(e, 'lampe'); const cap = mot(e, 'capuchon'), nom = creer('span'), manque = mot(e, 'manque'); cap.append(nom);
    caler(nom, def.nom, 0.19, 0.52);
    return (t) => {
      const x = lire(def.champ, t), etat = def.inverse ? { oui: 'non', non: 'oui' }[x.etat] ?? x.etat : x.etat;
      poser(c.boite, 'data-etat', etat); const b = !t?.vehicle ? '' : etat === 'absent' ? 'ABSENT' : etat === null ? 'SANS INFO' : '';
      poser(manque, 'texte', b); poser(manque, 'hidden', !b);
      c.dire(def.inverse && etat ? { oui: 'actif', non: 'inactif', absent: 'absent' }[etat] : x.texte);
    };
  },

  action(e, def, c) {
    if (def.picto) e.append(picto(def.picto));
    caler(mot(e, def.picto ? 'legende' : 'gros'), def.nom, def.picto ? 0.125 : 0.2, def.picto ? 0.74 : 0.7); c.ton(def.ton);
    return () => {};
  },

  maitre(e, def, c) {
    mot(e, 'nom', def.nom); const val = mot(e, 'gros'), puces = mot(e, 'choix'), l = [['NAVIGATION', 'NAV'], ['SCM', 'SCM'], ['STEALTH', 'FURT']].map(([k, n]) => [k, mot(puces, '', n)]);
    return (t) => {
      const m = t?.vehicle?.master_mode, k = MODES[m?.mode] ? m.mode : null;
      caler(val, k ? MODES[k] : '—', 0.27, 0.7); c.ton({ NAVIGATION: 'bleu', SCM: 'ambre', STEALTH: 'violet' }[k] ?? 'eteint');
      for (const [cle, p] of l) poser(p, 'data-la', cle === k ? 'oui' : null);
      poser(c.boite, 'data-pulse', k && !m.spooled ? 'oui' : null); c.dire(k ? `${MODES[k]}${m.spooled ? '' : ', en charge'}` : '—');
    };
  },

  poste(e, def, c) {
    mot(e, 'nom', def.nom); const val = mot(e, 'gros');
    return (t) => { const m = DETAIL_POSTE[t?.actor?.state?.operator_mode]; caler(val, m ?? '—', 0.24, 0.72); c.ton(m ? 'menthe' : 'eteint'); c.dire(m ? m.toLowerCase() : '—'); };
  },

  quantum(e, def, c) {
    const etat = mot(e, 'etape'), val = mot(e, 'val'), but = mot(e, 'but'), svg = forme('svg', { viewBox: '0 0 100 14', class: 'trajet', 'aria-hidden': 'true' }, e), trajet = new Saut();
    forme('path', { d: 'M8 7h78', class: 'fil' }, svg); forme('circle', { cx: 91, cy: 7, r: 4.5, class: 'fil' }, svg); const nef = forme('path', { d: 'M-5-5L6 0-5 5-2 0z', class: 'nef' }, svg);
    return (t) => {
      const q = trajet.etape(t?.vehicle?.quantum_travel, t?.vehicle?.master_mode?.mode), eta = compact(q?.arrivee), s = eta ?? (q?.actif && q.part !== null ? `${Math.round(q.part * 100)}%` : q ? 'QT' : '—');
      caler(etat, q ? q.nom.toUpperCase() : def.nom, 0.12, 0.74); caler(val, s, 0.27, 0.72);
      caler(but, (q?.cible.replace(/^\S+ /, '') || (q && !q.actif ? 'Sans cible' : '') || '').toUpperCase(), 0.11, 0.74);
      poser(nef, 'transform', `translate(${(8 + 74 * borne(q?.part)).toFixed(1)} 7)`);
      c.ton(q ? 'violet' : 'eteint'); poser(c.boite, 'data-pulse', q?.actif && !eta ? 'oui' : null); c.dire(q ? `${q.nom} ${q.cible} ${eta ? `arrivée dans ${eta}` : q.detail}` : 'pas de moteur');
    };
  },

  jeu(e, def, c) {
    const img = creer('img'), nom = mot(e, 'nom'), val = mot(e, 'gros'); img.src = 'icone.svg'; img.alt = ''; e.prepend(img);
    const vues = ['embleme', 'fps', 'serveur']; let vue = 0;
    c.boite.addEventListener('click', () => { vue = (vue + 1) % vues.length; poser(c.boite, 'data-vue', vues[vue]); c.rafraichir(); });
    poser(c.boite, 'data-vue', vues[0]);
    return (t) => {
      const l = c.lien(), etat = l !== 'connecte' ? { panneau: 'ARRÊTÉ', 'hors-ligne': 'FERMÉ', connexion: 'LIAISON' }[l] ?? 'PHRASE' : JEU[t?.game?.state] ?? 'EN JEU', d = t?.game?.debug;
      if (vues[vue] === 'embleme') { caler(nom, etat, 0.14, 0.78); poser(val, 'texte', ''); tailles.delete(val); }
      else { const x = vues[vue] === 'fps' ? d?.fps : d?.server?.fps; caler(nom, vues[vue] === 'fps' ? 'IMAGES/S' : 'SERVEUR', 0.125, 0.76); caler(val, Number.isFinite(x) ? nombre(x) : '—', 0.36, 0.7); }
      c.ton(l === 'connecte' ? (t?.actor ? 'bleu' : 'ambre') : ['hors-ligne'].includes(l) ? 'eteint' : l === 'connexion' ? 'ambre' : 'rouge'); c.dire(etat.toLowerCase());
    };
  },

  pilote(e, def, c) {
    const ecu = badge(e), nom = mot(e, 'legende');
    return (t) => { const s = t?.actor?.state, n = s?.crime_stat ?? null; ecu(n); caler(nom, n === null ? '—' : n ? 'RECHERCHÉ' : 'EN RÈGLE', 0.13, 0.76); c.ton(tonCrime(n)); c.dire(n === null ? '—' : String(n)); };
  },

  mission(e, def, c) {
    mot(e, 'nom', def.nom); const val = mot(e, 'gros'), pas = mot(e, 'losanges'), reste = mot(e, 'legende');
    return (t) => {
      const m = t?.contrat, total = m?.objectives_total || 0, fin = m?.ends_at_unix_ms ? (Number(m.ends_at_unix_ms) - Date.now()) / 1000 : 0;
      caler(val, m ? `${m.objectives_completed}/${total}` : '—', 0.25, 0.7); losanges(pas, m?.objectives_completed, Math.min(5, total)); caler(reste, fin > 0 ? minutes(fin) : m ? '' : 'AUCUNE', 0.13, 0.72); c.vide(!m); c.dire(m ? `${m.title}, ${m.objectives_completed} sur ${total}` : 'aucune');
    };
  },
};

const tonCrime = (n) => (n === null ? 'eteint' : n >= 3 ? 'rouge' : n ? 'ambre' : 'menthe');
function badge(parent) {
  const svg = forme('svg', { viewBox: '0 0 48 48', class: 'ecu', 'aria-hidden': 'true' }, parent);
  forme('path', { d: 'M24 3l18 7v12c0 12-8 19-18 23C14 41 6 34 6 22V10z', class: 'fil' }, svg); forme('path', { d: 'M24 9l12 5v8c0 8-5 13-12 16-7-3-12-8-12-16v-8z', class: 'aplat' }, svg);
  const n = forme('text', { x: 24, y: 29.5, 'text-anchor': 'middle' }, svg);
  return (v) => poser(n, 'texte', v === null || v === undefined ? '' : String(v));
}
function losanges(el, faits = 0, total = 0) {
  if (el.children.length !== total) el.replaceChildren(...Array.from({ length: total }, () => creer('i')));
  [...el.children].forEach((i, k) => poser(i, 'class', k < faits ? 'fait' : ''));
}

const PASSAGES = new Set(['page', 'pages', 'suite']), APPUYABLES = new Set([...PASSAGES, 'jeu']); // les passages changent d'écran, sans toucher au jeu
const NOMS_ENTIERS = { VIT: 'Vitesse', RÉGUL: 'Régulateur', ANTICOLL: 'Anticollision', TRANSFO: 'Transformation', RÉCUP: 'Récupération', DESTRUCT: 'Autodestruction', NUIT: 'Vision nocturne', SAC: 'Inventaire', OXY: 'Oxygène', RAD: 'Radiations' };

// Construit une touche. `outils` : { commandes, page(), aller(id), suite(), lien(), rafraichir(), lecture }
export function creerTouche(def, outils) {
  const pressable = !outils.lecture && (def.action || APPUYABLES.has(def.type)), boite = creer(pressable ? 'button' : 'div', `tc tc-${PASSAGES.has(def.type) ? 'page' : def.type}`), ecran = creer('span', 'ecran');
  boite.append(ecran);
  if (pressable) boite.type = 'button'; else if (def.type !== 'vide') boite.setAttribute('role', 'img');
  const nom = NOMS_ENTIERS[def.nom] ?? def.nom;
  const c = {
    boite, page: outils.page, lien: outils.lien, rafraichir: outils.rafraichir,
    niveau: (n) => poser(boite, 'data-niveau', n && n !== 'normal' ? n : null), ton: (t) => poser(boite, 'data-ton', t), vide: (v) => poser(boite, 'data-vide', v ? 'oui' : null),
    dire: (v) => poser(boite, 'aria-label', `${nom} : ${v}`),
  };
  const maj = ECRANS[def.type](ecran, def, c);
  if (pressable && PASSAGES.has(def.type)) boite.addEventListener('click', () => (def.type === 'suite' ? outils.suite() : outils.aller(def.vers ?? 'liste')));
  if (pressable && def.action) { boite.append(creer('span', 'charge')); outils.commandes.brancher(boite, def); }
  if (def.type === 'action' || def.type === 'page') boite.setAttribute('aria-label', def.type === 'page' ? `Page ${nom}` : nom);
  return { el: boite, maj(t) {
    maj(t);
    if (!pressable || !def.action) return;
    const a = outils.commandes.infos(def);
    poser(boite, 'aria-disabled', a ? null : 'true'); boite.classList.toggle('sensible', Boolean(a?.sensible));
  } };
}

// ---------- Bande tactile ----------
// Cinq écrans ; un appui passe à l'onglet suivant.

const ETAPE_JEU = (t, lien) => (lien !== 'connecte' ? { 'hors-ligne': 'JEU FERMÉ', connexion: 'LIAISON…', panneau: 'ARRÊTÉ' }[lien] ?? 'PHRASE REQUISE' : { IN_GAME: 'EN JEU', FRONT_END: 'MENU', LOADING: 'CHARGEMENT', PAUSED: 'EN PAUSE' }[t?.game?.state] ?? 'EN JEU');
const lieux = (t) => (t?.actor?.state?.location?.hierarchy || []).map((l) => l.display_name?.trim() || l.id);

function segment(bande, nom, onglets, remplir) {
  const s = creer('button', 'seg'), tete = mot(s, 'seg-tete'), titre = mot(tete, 'seg-nom', nom), puces = mot(tete, 'puces'), corps = mot(s, 'seg-corps'); s.type = 'button';
  const l = onglets.map((o) => mot(puces, '', o)); bande.append(s);
  let choisi = null, prefere = 0, dernier = null;
  const parts = remplir(corps, (v) => poser(titre, 'texte', v));
  const maj = (t, lien) => {
    dernier = [t, lien];
    // L'onglet choisi à la main tient jusqu'au prochain changement de situation.
    const p = parts.prefere?.(t) ?? 0; if (p !== prefere) { prefere = p; choisi = null; }
    const i = choisi ?? prefere; l.forEach((x, k) => poser(x, 'data-la', k === i ? 'oui' : null)); poser(s, 'data-onglet', onglets[i]);
    poser(s, 'aria-label', `${nom}, ${onglets[i]} : ${parts.maj(t, i, lien) ?? ''}`);
  };
  s.addEventListener('click', () => { choisi = ((choisi ?? prefere) + 1) % onglets.length; maj(...dernier); });
  return maj;
}

export function creerBande(bande) {
  const ecrire = (el, v, max = 0.27, large = 1.62) => caler(el, v || '—', max, large);
  const trajet = new Saut();
  const majs = [
    segment(bande, 'PILOTE', ['PILOTE', 'LOI', 'POSTE'], (e) => {
      const gros = mot(e, 'g'), petit = mot(e, 'p'), bas = mot(e, 'b'), ecu = badge(e);
      return { maj(t, i) {
        const s = t?.actor?.state, n = s?.crime_stat ?? null, l = s?.location;
        const [a, b, c, ton] = !s ? ['—', '', 'HORS DE L’UNIVERS', 'eteint'] : i === 0 ? [s.player_name, 'CRIMESTAT', n ? `RECHERCHÉ / ${n}` : 'EN RÈGLE', tonCrime(n)]
          : i === 1 ? [l?.jurisdiction?.display_name || 'SANS LOI', 'ZONE', l?.armistice_zone ? 'ARMISTICE' : 'ARMES LIBRES', l?.armistice_zone ? 'menthe' : 'ambre']
            : [lire('seat_name', t).texte === '—' ? lire('locomotion', t).texte : s.seat_name, 'MODE DU POSTE', lire('operator_mode', t).texte, 'bleu'];
        ecrire(gros, a, 0.27, 1.24); poser(petit, 'texte', b); poser(bas, 'texte', String(c).toUpperCase()); poser(bas, 'data-ton', ton); ecu(n); poser(e, 'data-ton', tonCrime(n));
        return `${a}, ${b} ${c}`;
      } };
    }),
    segment(bande, 'NAVIGATION', ['LIEU', 'QT'], (e, titre) => {
      const gros = mot(e, 'g'), petit = mot(e, 'p'), bas = mot(e, 'b'), dist = mot(e, 'd'), svg = forme('svg', { viewBox: '0 0 200 14', class: 'trajet', 'aria-hidden': 'true' }, e);
      forme('path', { d: 'M8 7h176', class: 'fil' }, svg); forme('circle', { cx: 190, cy: 7, r: 5, class: 'fil' }, svg); const nef = forme('path', { d: 'M-6-5L7 0-6 5-3 0z', class: 'nef' }, svg);
      return { prefere: (t) => (trajet.etape(t?.vehicle?.quantum_travel, t?.vehicle?.master_mode?.mode)?.actif ? 1 : 0), maj(t, i) {
        const l = lieux(t), q = trajet.etape(t?.vehicle?.quantum_travel, t?.vehicle?.master_mode?.mode);
        if (i === 0) { titre('NAVIGATION'); ecrire(gros, l.at(-1), 0.27); poser(petit, 'texte', l.length > 1 ? 'SYSTÈME' : ''); poser(bas, 'texte', l.length > 1 ? [l[0], l.length > 2 && l.at(-2)].filter(Boolean).join(' · ').toUpperCase() : ''); poser(bas, 'data-ton', 'bleu'); poser(dist, 'texte', ''); return l.join(', '); }
        titre(q?.cible ? q.cible.toUpperCase() : 'QUANTUM'); ecrire(gros, q ? compact(q.arrivee) ?? (q.part !== null && q.actif ? `${Math.round(q.part * 100)} %` : q.nom.toUpperCase()) : '—', 0.36, q?.actif ? 0.9 : 1.6); poser(petit, 'texte', '');
        poser(bas, 'texte', ''); poser(dist, 'texte', q ? (q.arrivee ? q.detail.replace('Reste ', '') : q.actif ? q.nom : '').toUpperCase() : 'PAS DE MOTEUR'); poser(nef, 'transform', `translate(${(8 + 170 * borne(q?.part)).toFixed(1)} 7)`);
        return q ? `${q.nom} ${q.cible} ${q.arrivee ?? q.detail}` : '';
      } };
    }),
    segment(bande, 'MISSION', ['MISSION', 'OBJECTIF'], (e, titre) => {
      const gros = mot(e, 'g'), long = mot(e, 'long'), compte = mot(e, 'c'), pas = mot(e, 'losanges'), reste = mot(e, 'r');
      return { maj(t, i) {
        const m = t?.contrat, total = m?.objectives_total || 0, fin = m?.ends_at_unix_ms ? (Number(m.ends_at_unix_ms) - Date.now()) / 1000 : 0;
        titre((m?.giver_name || 'MISSION').toUpperCase()); ecrire(gros, i ? '' : m?.title || 'Aucune suivie', 0.24); if (i) { gros.textContent = ''; tailles.delete(gros); }
        poser(long, 'texte', i ? m?.current_objective?.text || 'Suivez un contrat dans le mobiGlas.' : '');
        poser(compte, 'texte', m ? `${m.objectives_completed}/${total}` : ''); losanges(pas, m?.objectives_completed, Math.min(6, total)); poser(reste, 'texte', fin > 0 ? minutes(fin) : '');
        return m ? `${m.title}, ${m.current_objective?.text ?? ''}` : 'aucune';
      } };
    }),
    segment(bande, 'INSTRUMENTS', ['ALT', 'VIT', 'CAP', 'G'], (e, titre) => {
      const svg = forme('svg', { viewBox: '0 0 200 66', class: 'rubans', 'aria-hidden': 'true' }, e), T = (x, y, classe, a) => { const n = forme('text', { x, y, class: classe, 'text-anchor': a }, svg); return (v) => poser(n, 'texte', v); };
      forme('path', { d: 'M2 21h84l10 12-10 12H2zM198 21h-84l-10 12 10 12h84zM88 6h8M91 13h5M91 53h5M88 60h8M104 6h8M104 13h5M104 53h5M104 60h8', class: 'fil' }, svg);
      const nomG = T(7, 37, 'u', 'start'), g = T(84, 39, 'v', 'end'), nomD = T(194, 37, 'u', 'end'), d = T(116, 39, 'v', 'start'), gh = T(84, 12, 'n', 'end'), gb = T(84, 63, 'n', 'end'), dh = T(116, 12, 'n', 'start'), db = T(116, 63, 'n', 'start');
      const brut = (x) => (Number.isFinite(x) ? nombre(x).replace(/\u202f/g, '\u00a0') : ''), signe = (x) => (Number.isFinite(x) ? `${x > 0.05 ? '+' : ''}${dixieme.format(x)}` : '—');
      return { maj(t, i) {
        const n = t?.vehicle?.flight?.instruments, env = t?.actor?.environment;
        let a, b; // [sigle, valeur, au-dessus, au-dessous]
        if (!n) {
          titre('EXTÉRIEUR'); const x = env?.external_temperature, p = lire('pressure', t).valeur ?? NaN;
          a = ['°C', brut(x) || '—', brut(x + 10), brut(x - 10)]; b = ['HPA', brut(p) || '—', brut(p + 50), brut(p - 50)];
        } else {
          titre('INSTRUMENTS');
          const alt = Math.abs(n.altitude) < 1e6 ? n.altitude : n.radar_altitude, loin = !(Math.abs(alt) < 1e6), pasAlt = Math.abs(alt) >= 1e4 ? 1000 : 100, km = Math.abs(alt) >= 1e5, fAlt = (x) => (km ? dixieme.format(x / 1000) : brut(x)), vs = n.vertical_speed_indicator, kmh = n.speed * 3.6, cap = (x) => `${brut((x % 360 + 360) % 360)}°`, G = n.g_meter;
          const vit = vitesse(n.speed), capPaire = ['CAP', cap(n.heading), cap(n.heading + 10), cap(n.heading - 10)], vitPaire = [vit[1], vit[0], vit[1] === 'km/h' ? brut(kmh + 50) : '', vit[1] === 'km/h' ? brut(Math.max(0, kmh - 50)) : ''], vsPaire = ['M/S', signe(vs), signe(vs + 5), signe(vs - 5)];
          a = [loin ? ['ALT', 'ESPACE', '', ''] : [km ? 'KM' : 'ALT', fAlt(alt), fAlt(alt + pasAlt), fAlt(alt - pasAlt)], vitPaire, capPaire, ['G', signe(G?.current), signe(G?.current + 1), signe(G?.current - 1)]][i];
          b = [vsPaire, ['G', signe(G?.current), '', ''], vitPaire, ['PIC', signe(G?.max), '', '']][i];
        }
        nomG(a[0]); g(a[1]); gh(a[2]); gb(a[3]); nomD(b[0]); d(b[1]); dh(b[2]); db(b[3]); poser(svg, 'data-long', a[1].length > 6 || b[1].length > 6 ? 'oui' : null);
        return `${a[0]} ${a[1]}, ${b[0]} ${b[1]}`;
      } };
    }),
    segment(bande, 'JEU', ['ÉTAT', 'PERF', 'RÉSEAU'], (e) => {
      const gros = mot(e, 'g'), l = [0, 1].map(() => { const r = mot(e, 'ligne'); return [mot(r, 'p'), mot(r, 'v')]; });
      return { maj(t, i, lien) {
        const d = t?.game?.debug, etat = ETAPE_JEU(t, lien), sans = 'INFOS DEBUG COUPÉES', f = (x, u) => (Number.isFinite(x) ? `${nombre(x)}${u}` : '—');
        const [a, ...r] = i === 0 ? [etat, ['SERVEUR', d?.server?.fps ? f(d.server.fps, ' images/s') : '—'], ['LIAISON', lien === 'connecte' ? 'OK' : '—']]
          : i === 1 ? [d ? f(d.fps, ' images/s') : '—', d ? ['CARTE GR.', `${dixieme.format(d.gpu_ms ?? 0)} ms`] : [sans, ''], d?.vram ? ['MÉMOIRE', `${dixieme.format(d.vram.used_mb / 1024)} / ${dixieme.format(d.vram.budget_mb / 1024)} Go`] : ['', '']]
            : [d?.network ? f(d.network.ping_ms, ' ms') : '—', d?.network ? ['PERTES', `${dixieme.format(d.network.packet_loss_percent)} %`] : [d ? '' : sans, ''], d ? ['SERVEUR', f(d.server?.fps, ' images/s')] : ['', '']];
        ecrire(gros, a, 0.26, 1.5); poser(gros, 'data-lien', i === 0 ? (lien !== 'connecte' ? (lien === 'hors-ligne' ? 'eteint' : 'ambre') : t?.actor ? 'bleu' : 'ambre') : null);
        r.forEach(([n, v], k) => { poser(l[k][0], 'texte', n); poser(l[k][1], 'texte', v); });
        return `${a}, ${r.map((x) => x.join(' ')).join(', ')}`;
      } };
    }),
  ];
  return (t, lien) => { for (const m of majs) m(t, lien); };
}
