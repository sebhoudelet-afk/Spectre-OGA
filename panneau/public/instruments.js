// Vue Instruments : les 138 valeurs du module Stream Deck officiel sur une seule page.
// Lecture seule. En vol, les grands cadrans montrent le vaisseau ; à pied, le personnage.
import { poser, creer, forme, nombre, dixieme, altitude, duree, vitesse, niveau, SEUILS, part, MODES, Saut } from './commun.js';
import { CHAMPS, VOYANTS, AXES, lire, boost } from './champs.js';

const court = (s, n = 24) => (s && s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s || '');
const borne = (x) => Math.min(1, Math.max(0, x));
const log = (x, repere, max) => Math.log(1 + Math.max(0, x) / repere) / Math.log(1 + max / repere);

// ---------- Dessin des cadrans, dans un carré de 200 x 200 ----------

const CX = 100, CY = 98, R = 70;
const surArc = (p, r = R) => { const a = (135 + 270 * p) * Math.PI / 180; return [CX + r * Math.cos(a), CY + r * Math.sin(a)]; };
const chemin = (p1, p2, r = R) => { const [x1, y1] = surArc(p1, r), [x2, y2] = surArc(p2, r); return `M${x1.toFixed(1)} ${y1.toFixed(1)}A${r} ${r} 0 ${(p2 - p1) * 270 > 180 ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`; };

function cadran(parent, titre) {
  const boite = creer('div', 'cadran'), svg = forme('svg', { viewBox: '0 0 200 200', 'aria-hidden': 'true' }), oral = creer('p', 'oral');
  boite.append(creer('h2', '', titre), svg, oral);
  parent.append(boite);
  const mot = (x, y, classe, ancre) => { const t = forme('text', { x, y, class: classe, 'text-anchor': ancre || 'middle' }, svg); return (v) => poser(t, 'texte', v); };
  // Texte lu par les lecteurs d'écran, sans annonce à chaque rafraîchissement.
  return { boite, svg, mot, dire: (v) => poser(oral, 'texte', v), niveau: (n) => poser(boite, 'data-niveau', n === 'normal' ? null : n) };
}

// Arc de 270° avec valeur au centre. `zones` marque les plages d'alerte, `reperes` les graduations.
function arc(parent, titre, { zones = [], reperes = [], zero = 0 } = {}) {
  const c = cadran(parent, titre);
  forme('path', { d: chemin(0, 1), class: 'fond' }, c.svg);
  for (const [a, b, grave] of zones) forme('path', { d: chemin(a, b, R + 11), class: grave ? 'zone-rouge' : 'zone-ambre' }, c.svg);
  for (const [p, nom] of reperes) {
    const [x1, y1] = surArc(p, R + 7), [x2, y2] = surArc(p, R + 12), [x, y] = surArc(p, (p < 0.3 || p > 0.7 ? R + 15 : R + 21) + (zones.length ? 6 : 0));
    forme('line', { x1, y1, x2, y2, class: 'repere' }, c.svg);
    if (nom) c.mot(x, y + 4, 'mini', p < 0.3 ? 'end' : p > 0.7 ? 'start' : 'middle')(nom);
  }
  const plein = forme('path', { d: chemin(0, 1), pathLength: 100, class: 'plein' }, c.svg), pic = forme('path', { class: 'pic' }, c.svg);
  const grand = c.mot(CX, 108, 'grand'), unite = c.mot(CX, 130, 'moyen'), sous = c.mot(CX, 162, 'moyen fort'), bas = c.mot(CX, 184, 'petit');
  return (d) => {
    const p = Number.isFinite(d.part) ? borne(d.part) : zero, a = Math.min(zero, p), l = Math.abs(p - zero);
    poser(plein, 'stroke-dasharray', `${(l * 100).toFixed(1)} 200`); poser(plein, 'stroke-dashoffset', (-a * 100).toFixed(1));
    poser(pic, 'd', Number.isFinite(d.pic) ? `M${surArc(borne(d.pic), R - 9).join(' ')}L${surArc(borne(d.pic), R + 9).join(' ')}` : null);
    grand(d.grand ?? '—'); unite(d.unite ?? ''); sous(d.sous ?? ''); bas(d.bas ?? '');
    poser(c.boite, 'data-long', (d.grand ?? '').length > 5 ? 'oui' : null);
    c.niveau(d.niveau ?? 'normal');
    c.dire([d.grand ?? 'pas de valeur', d.unite, d.sous, d.bas].filter(Boolean).join(' '));
  };
}

const ROSE = [['N', 0], ['E', 90], ['S', 180], ['O', 270]];
const DIRECTIONS = ['Nord', 'Nord-est', 'Est', 'Sud-est', 'Sud', 'Sud-ouest', 'Ouest', 'Nord-ouest'];
function rose(parent) {
  const c = cadran(parent, 'Cap'), g = forme('g', {}, c.svg);
  for (let d = 0; d < 360; d += 10) { const a = (d - 90) * Math.PI / 180, r = d % 30 === 0 ? 72 : 77; forme('line', { x1: 100 + r * Math.cos(a), y1: 100 + r * Math.sin(a), x2: 100 + 84 * Math.cos(a), y2: 100 + 84 * Math.sin(a), class: d % 30 ? 'repere fin' : 'repere' }, g); }
  for (const [nom, d] of ROSE) forme('text', { x: 100, y: 46, class: 'petit fort', 'text-anchor': 'middle', transform: `rotate(${d} 100 100)` }, g).textContent = nom;
  forme('path', { d: 'M100 6l8 14h-16z', class: 'curseur' }, c.svg);
  const grand = c.mot(100, 110, 'grand'), dir = c.mot(100, 128, 'petit');
  return (t) => { const h = lire('heading', t), n = h.valeur; poser(g, 'transform', `rotate(${n === null ? 0 : (-n).toFixed(1)} 100 100)`); grand(h.texte); dir(n === null ? '' : DIRECTIONS[Math.round(n / 45) % 8]); c.dire(h.texte); };
}

function altimetre(parent) {
  const c = cadran(parent, 'Altitude');
  forme('line', { x1: 20, x2: 20, y1: 20, y2: 172, class: 'rail' }, c.svg); forme('path', { d: 'M8 174h24M8 182l6-8M18 182l6-8M28 182l4-6', class: 'repere' }, c.svg);
  for (const h of [10, 100, 1000, 10000]) { const y = 172 - 152 * log(h, 5, 1e5); forme('line', { x1: 14, x2: 26, y1: y, y2: y, class: 'repere fin' }, c.svg); }
  const nef = forme('path', { d: 'M22 0l14-7v14z', class: 'curseur' }, c.svg);
  forme('line', { x1: 184, x2: 184, y1: 24, y2: 172, class: 'rail' }, c.svg); forme('line', { x1: 176, x2: 192, y1: 98, y2: 98, class: 'repere' }, c.svg);
  const vario = forme('rect', { x: 180, width: 8, class: 'aiguille' }, c.svg);
  c.mot(106, 30, 'petit')('Au-dessus de la mer'); const mer = c.mot(106, 68, 'grand reduit');
  c.mot(106, 98, 'petit')('Au-dessus du sol'); const sol = c.mot(106, 128, 'fort haut'); const vsi = c.mot(106, 168, 'moyen');
  return (t) => {
    const m = lire('alt', t), s = lire('radar_alt', t), z = lire('vsi', t), i = t?.vehicle?.flight?.instruments;
    mer(i && m.valeur === null ? 'Espace' : m.texte); sol(s.texte); vsi(z.valeur === null ? '—' : `${z.valeur > 0.05 ? '+' : ''}${z.texte}`);
    poser(nef, 'transform', `translate(0 ${(172 - 152 * borne(log(s.valeur ?? 0, 5, 1e5))).toFixed(1)})`); poser(nef, 'visibility', s.valeur === null ? 'hidden' : null);
    const l = 72 * borne(log(Math.abs(z.valeur ?? 0), 3, 300)); poser(vario, 'height', l.toFixed(1)); poser(vario, 'y', (z.valeur > 0 ? 98 - l : 98).toFixed(1));
    c.dire(`${m.texte}, sol ${s.texte}, ${z.texte}`);
  };
}

function defense(parent) {
  const c = cadran(parent, 'Boucliers et coque');
  forme('path', { d: 'M100 52l8 23 6 15 28 23v9l-27-5-3 14 10 8v6l-22-4-22 4v-6l10-8-3-14-27 5v-9l28-23 6-15z', class: 'coque' }, c.svg);
  const faces = [['shield_front', 'M46 46a76 76 0 0 1 108 0', 100, 42], ['shield_back', 'M154 154a76 76 0 0 1-108 0', 100, 167], ['shield_left', 'M40 147a76 76 0 0 1 0-94', 47, 105], ['shield_right', 'M160 53a76 76 0 0 1 0 94', 153, 105]]
    .map(([id, d, x, y]) => { forme('path', { d, class: 'fond' }, c.svg); return { id, trait: forme('path', { d, pathLength: 100, class: 'plein' }, c.svg), mot: c.mot(x, y, 'petit fort') }; });
  const coque = c.mot(100, 106, 'fort haut'); c.mot(100, 122, 'mini')('coque');
  return (t) => {
    const n = t?.vehicle?.shields?.faces?.length || 0, h = lire('hull', t), total = lire('shields', t);
    coque(h.texte);
    for (const f of faces) {
      const l = lire(n === 1 ? 'shield_front' : f.id, t), r = l.valeur === null ? 0 : l.valeur / 100;
      poser(f.trait, 'stroke-dasharray', `${(borne(r) * 100).toFixed(1)} 200`); poser(f.trait, 'data-niveau', l.valeur === null ? null : niveau(r));
      f.mot(l.valeur === null || (n === 1 && f.id !== 'shield_front') ? '' : l.texte);
    }
    c.niveau(h.valeur === null ? 'normal' : niveau(h.valeur / 100));
    c.dire(`Boucliers ${total.texte}, coque ${h.texte}`);
  };
}

function carburant(parent) {
  const c = cadran(parent, 'Carburant');
  const cuves = [['h2_fuel', 'Hydrogène', 56], ['qt_fuel', 'Quantum', 144]].map(([id, nom, x]) => {
    const pas = Array.from({ length: 10 }, (_, i) => forme('rect', { x: x - 26, y: 126 - i * 12, width: 52, height: 9, rx: 1.5, class: 'pas' }, c.svg));
    const g = c.mot(x, 164, 'fort haut'); c.mot(x, 186, 'petit')(nom);
    return { id, pas, g };
  });
  return (t) => {
    const l = cuves.map((k) => {
      const f = lire(k.id, t);
      k.pas.forEach((p, i) => poser(p, 'data-niveau', f.valeur !== null && f.valeur > i * 10 ? f.niveau : null));
      k.g(f.texte); return f.texte;
    });
    c.dire(`Hydrogène ${l[0]}, quantum ${l[1]}`);
  };
}

// ---------- Courbes de la dernière minute ----------

class Trace {
  constructor() { this.points = []; this.dernier = 0; }
  noter(v) { const t = Date.now(); if (t - this.dernier < 500) return false; this.dernier = t; this.points.push(v); if (this.points.length > 120) this.points.shift(); return true; }
  dessin(L, H, bas, haut) {
    const p = this.points.filter((v) => v !== null), max = Math.max(haut, ...p), min = Math.min(bas, ...p);
    let d = '', leve = true;
    this.points.forEach((v, i) => { if (v === null) { leve = true; return; } d += `${leve ? 'M' : 'L'}${((i + 120 - this.points.length) / 119 * L).toFixed(1)} ${(H - (v - min) / (max - min || 1) * H).toFixed(1)}`; leve = false; });
    return d || null;
  }
}

function pouls(parent) {
  const c = cadran(parent, 'Pouls'), grand = c.mot(100, 74, 'grand'), u = c.mot(100, 98, 'moyen'), g = forme('g', { transform: 'translate(10 120)' }, c.svg), trait = forme('path', { class: 'trait' }, g), tr = new Trace();
  forme('line', { x1: 0, x2: 180, y1: 58, y2: 58, class: 'grille' }, g); c.mot(10, 196, 'mini', 'start')('il y a 1 min'); c.mot(190, 196, 'mini', 'end')('maintenant');
  return (t) => { const h = lire('heart_rate', t), n = h.valeur > 0 ? h.valeur : null; grand(n ? nombre(n) : '—'); u(n ? 'battements/min' : ''); if (tr.noter(n)) poser(trait, 'd', tr.dessin(180, 54, 50, 120)); c.dire(h.texte); };
}

// ---------- Tableaux de valeurs ----------

let lignes = []; // [id, élément valeur, li, courbe, tourelle seulement]
function ligne(ul, id, { courbe, tourelle } = {}) {
  const li = creer('li'), nom = creer('span', '', CHAMPS[id].nom), val = creer('b');
  li.append(nom);
  if (courbe) { const s = forme('svg', { viewBox: '0 0 100 20', preserveAspectRatio: 'none', 'aria-hidden': 'true' }), p = forme('path', { class: 'trait' }, s); li.classList.add('avec-courbe'); li.append(s); courbe = { p, bornes: courbe, tr: new Trace() }; }
  li.append(val); ul.append(li);
  lignes.push([id, val, li, courbe, tourelle]);
}
function groupe(colonne, titre, ids, classe) {
  const s = creer('section', classe), ul = creer('ul', 'valeurs');
  if (titre) s.append(creer('h2', '', titre));
  s.append(ul); colonne.append(s);
  for (const id of ids) ligne(ul, ...[id].flat());
  return { s, ul };
}

const DEBIT = (b) => (b >= 1e6 ? `${dixieme.format(b / 1e6)} Mbit/s` : `${nombre(b / 1e3)} kbit/s`);

export function creerInstruments(racine) {
  const miennes = lignes = [];
  const vol = creer('div', 'cadrans-rang'), pied = creer('div', 'cadrans-rang'), alarmes = creer('ul', 'alarmes'), tables = creer('div', 'tables');
  racine.append(vol, pied, alarmes, tables);

  // En vol
  const cap = rose(vol);
  const vit = arc(vol, 'Vitesse', { reperes: [100, 300, 1000, 3000].map((k) => [log(k, 60, 6000), nombre(k)]) });
  const alti = altimetre(vol);
  const g = arc(vol, 'Force G', { zero: 3 / 12, zones: [[0, 2 / 12], [9 / 12, 1]], reperes: [-3, 0, 3, 6, 9].map((k) => [(k + 3) / 12, String(k).replace('-', '−')]) });
  const bst = arc(vol, 'Boost');
  const def = defense(vol), carb = carburant(vol), saut = arc(vol, 'Quantum'), trajet = new Saut();

  // À pied
  const jauges = [['health', 'Santé', SEUILS.corps, ['Blessé', 'Critique']], ['oxygen', 'Oxygène', SEUILS.corps, ['Bas', 'Critique']], ['thirst', 'Soif', undefined, ['Boire bientôt', 'Boire vite']], ['hunger', 'Faim', undefined, ['Manger bientôt', 'Manger vite']]]
    .map(([id, nom, seuils, mots]) => ({ id, seuils, mots, f: arc(pied, nom, { zones: [[0, (seuils ?? [0, 0.15])[1], true], [(seuils ?? [0, 0.15])[1], (seuils ?? [0.35])[0]]] }) }));
  const coeur = pouls(pied);
  const chaleur = arc(pied, 'Température du corps', { zero: 4 / 9, zones: [[0, 2 / 9, true], [2 / 9, 2.5 / 9], [5 / 9, 6 / 9], [6 / 9, 1, true]], reperes: [[2 / 9, '35'], [4 / 9, '37'], [6 / 9, '39']] });
  const dehors = arc(pied, 'Dehors', { zero: 0.5, zones: [[0, 0.4], [0.7, 1]], reperes: [[0.4, '−20'], [0.5, '0'], [0.7, '40']] });
  const radio = arc(pied, 'Radiations', { zones: [[0.15, 0.35], [0.35, 1, true]], reperes: [[0.15, '0,3'], [0.35, '0,7']] });

  const lampes = VOYANTS.map(({ id, nom, sigle }) => { const li = creer('li'), etat = creer('small'); li.append(creer('b', '', sigle), creer('span', '', nom), etat); alarmes.append(li); return { id, li, etat }; });

  const col = Array.from({ length: 6 }, () => { const d = creer('div', 'colonne'); tables.append(d); return d; });
  groupe(col[0], 'Pilote', ['player_name', 'health', 'oxygen', 'thirst', 'hunger', 'heart_rate', 'body_temp', 'intoxication', 'crime_stat', 'uec']);
  groupe(col[0], 'Autour de vous', ['ext_temp', 'breathable', 'ambient_radiation', 'pressure', 'atmo_density', 'gravity']);
  groupe(col[1], 'Position', ['location', 'location_system', 'jurisdiction', 'armistice_zone']);
  groupe(col[1], 'Poste', ['crew_role', 'seat_name', 'operator_mode', 'locomotion']);
  groupe(col[1], 'Saut quantum', ['qt_state', 'qt_dest', 'qt_eta', 'qt_dist', 'qt_spool', 'qt_calib']);
  const contrat = groupe(col[1], 'Mission suivie', []), cTitre = creer('p', 'fort'), cDetail = creer('p', 'discret'); contrat.ul.remove(); contrat.s.append(cTitre, cDetail);
  groupe(col[2], 'Vaisseau', ['veh_name', 'veh_manufacturer', 'veh_type', 'veh_class', 'master_mode', 'master_spooled', 'is_landed', 'gear', 'vtol', 'transformation', 'doors_open', 'doors_lock', 'lights', 'light_amp', ['flight_light_amp', { tourelle: true }], ['turret_light_amp', { tourelle: true }]]);
  groupe(col[3], 'Aides au pilotage', ['ifcs_core', 'ifcs_coupled', 'ifcs_stability', 'ifcs_g_safe', 'ifcs_gravity_comp', 'ifcs_wind_comp', 'ifcs_command_behaviour', 'ifcs_prox_assist', 'ifcs_prox_assist_landing', 'ifcs_esp', 'ifcs_cruise', 'ifcs_speed_limiter', 'ifcs_spacebrake_boost', 'ifcs_g_safe_boost_off', 'course_prediction', 'hud_adv_scm', 'hud_adv_nav', 'hud_labels']);
  groupe(col[4], 'Énergie', ['pwr_all', 'pwr_plants', 'pwr_engines', 'pwr_weapons', 'pwr_shields', 'pwr_shield_emitters', 'pwr_coolers', 'pwr_sensors', 'pwr_life_support', 'pwr_gravity_gen'], 'deux');
  const armes = groupe(col[4], 'Armes', ['wpn_preset_name', 'wpn_ready_count', 'wpn_decoys', 'wpn_noise', 'wpn_gimbal', 'wpn_stagger', 'wpn_prec_lines', 'wpn_single_pip', 'wpn_lag_pip', 'wpn_pip_fade', 'wpn_magnified']), rampe = creer('ul', 'valeurs rampe'); armes.s.append(rampe);
  const perf = groupe(col[5], 'Jeu et réseau', [['fps', { courbe: [0, 60] }], ['ping', { courbe: [0, 100] }], ['server_fps', { courbe: [0, 30] }], 'frame_ms', 'main_ms', 'render_ms', 'gpu_ms', 'vram', 'packet_loss']);
  const debit = creer('li'), debitV = creer('b'); debit.append(creer('span', '', 'Débit'), debitV); perf.ul.append(debit);
  const eteint = creer('p', 'discret', "Éteint dans le jeu. Pour l'allumer : Options, Comms, FOIP, VR & Head Tracking, tout en bas, « Game Telemetry Debug Info » sur Oui."); perf.s.append(eteint);
  const manche = groupe(col[5], 'Retour de force du manche', []);
  const tete = creer('li', 'effort'); tete.append(creer('span'), creer('small', '', 'Résistance'), creer('small', '', 'Amorti')); manche.ul.append(tete);
  const axes = AXES.map(([id, nom]) => {
    const li = creer('li', 'effort'), barres = ['res', 'damp'].map((s) => { const p = creer('span', 'piste'), b = creer('i'); p.append(b); return { id: `ff_${id}_${s}`, p, b }; });
    li.append(creer('span', '', nom), ...barres.map((b) => b.p)); manche.ul.append(li); return barres;
  });
  for (const id of ['ff_gunfire', 'ff_stick_shaker']) ligne(manche.ul, id);

  let cleArmes = '';
  return function afficher(t) {
    const v = t?.vehicle, a = t?.actor, enVol = Boolean(v) || !a;
    poser(vol, 'hidden', !enVol); poser(pied, 'hidden', enVol); poser(alarmes, 'hidden', !v?.annunciators);
    if (enVol) {
      const ms = v?.flight?.instruments?.speed, [val, u] = vitesse(ms), m = v?.master_mode;
      cap(t); alti(t); def(t); carb(t);
      vit({ part: Number.isFinite(ms) ? log(ms * 3.6, 60, 6000) : NaN, grand: val, unite: Number.isFinite(ms) ? u : '', sous: v ? MODES[m?.mode] || '' : '', bas: m && !m.spooled ? 'Changement de mode…' : '' });
      const f = lire('g_current', t), pic = lire('g_max', t);
      g({ part: f.valeur === null ? NaN : (f.valeur + 3) / 12, pic: pic.valeur === null ? NaN : (pic.valeur + 3) / 12, grand: f.valeur === null ? '—' : dixieme.format(f.valeur), unite: f.valeur === null ? '' : 'G', sous: pic.valeur === null ? '' : `Pic ${dixieme.format(pic.valeur)}`, niveau: f.valeur > 6 || f.valeur < -1 ? 'bas' : 'normal' });
      const b = boost(t);
      bst({ part: b?.part, grand: b ? `${Math.round(b.part * 100)} %` : '—', sous: b?.nom, niveau: b?.niveau });
      const e = trajet.etape(v?.quantum_travel, m?.mode);
      saut({ part: e?.part ?? NaN, grand: e?.arrivee ?? (e?.part !== null && e?.part !== undefined ? `${Math.round(e.part * 100)} %` : '—'), unite: e?.arrivee ? e.detail.replace('Reste ', '') : '', sous: e?.nom ?? (v ? 'Pas de moteur' : ''), bas: e ? (e.cible ? court(e.cible, 28) : e.arrivee ? '' : court(/%/.test(e.detail) ? '' : e.detail, 30)) : '' });
    } else {
      for (const j of jauges) { const r = part(a.vitals?.[j.id]), n = niveau(r, j.seuils); j.f({ part: r, grand: Number.isFinite(r) ? `${Math.round(r * 100)} %` : '—', sous: { bas: j.mots[0], critique: j.mots[1] }[n], niveau: n }); }
      coeur(t);
      const T = lire('body_temp', t), D = lire('ext_temp', t), R2 = lire('ambient_radiation', t), respire = lire('breathable', t);
      chaleur({ part: T.valeur === null ? NaN : (T.valeur - 33) / 9, grand: T.valeur === null ? '—' : dixieme.format(T.valeur), unite: T.valeur === null ? '' : '°C', niveau: T.niveau });
      dehors({ part: D.valeur === null ? NaN : (D.valeur + 100) / 200, grand: D.valeur === null ? '—' : nombre(D.valeur), unite: D.valeur === null ? '' : '°C', bas: respire.valeur === false ? 'Casque requis' : respire.valeur ? 'Air respirable' : '', niveau: D.niveau });
      radio({ part: R2.valeur === null ? NaN : R2.valeur / 2, grand: R2.texte, niveau: R2.niveau });
    }

    for (const l of lampes) { const s = v?.annunciators?.[l.id.slice(4)] || '', x = lire(l.id, t); poser(l.li, 'data-niveau', s === 'OFF' ? 'eteint' : x.niveau); poser(l.li, 'data-clignote', s.endsWith('FLASHING') ? 'oui' : null); poser(l.etat, 'texte', x.texte); }

    for (const [id, val, li, courbe, tourelle] of miennes) {
      if (tourelle) poser(li, 'hidden', !t?.turret);
      const x = lire(id, t), total = id === 'wpn_ready_count' ? lire('wpn_total_count', t).valeur : null;
      poser(val, 'texte', total === null ? x.texte : `${x.texte} sur ${total}`);
      poser(li, 'data-etat', x.valeur === null && x.etat === null ? 'vide' : x.etat); poser(li, 'data-niveau', x.niveau === 'normal' ? null : x.niveau);
      if (['texte', 'mot'].includes(CHAMPS[id].type)) poser(li, 'title', x.valeur === null ? null : x.texte);
      if (courbe && courbe.tr.noter(x.valeur)) poser(courbe.p, 'd', courbe.tr.dessin(100, 20, ...courbe.bornes));
    }

    const d = t?.game?.debug;
    poser(perf.ul, 'hidden', !d); poser(eteint, 'hidden', Boolean(d) || !t);
    if (d) poser(debitV, 'texte', d.network ? `${DEBIT(d.network.bits_per_second_in)}, ${DEBIT(d.network.bits_per_second_out)}` : '—');
    for (const paire of axes) for (const b of paire) { const x = lire(b.id, t); b.b.style.transform = `scaleX(${borne((x.valeur ?? 0) / 100).toFixed(3)})`; poser(b.p, 'title', `${CHAMPS[b.id].nom} : ${x.texte}`); }

    const c = t?.contrat, fin = c?.ends_at_unix_ms ? (Number(c.ends_at_unix_ms) - Date.now()) / 1000 : 0;
    poser(cTitre, 'texte', c?.title || 'Aucune');
    poser(cDetail, 'texte', c ? [c.current_objective?.text, c.objectives_total && `étape ${Math.min(c.objectives_completed + 1, c.objectives_total)} sur ${c.objectives_total}`, fin > 0 && `reste ${duree(fin)}`, c.giver_name].filter(Boolean).join(' · ') : '');

    // Armes identiques regroupées : « 2 × Répéteur ».
    const parc = new Map();
    for (const w of t?.weapons?.weapons || []) { const k = parc.get(w.name) || { n: 0, pretes: 0, sousTension: 0, groupe: 0 }; k.n++; k.pretes += w.ready_to_fire; k.sousTension += w.is_powered; k.groupe += w.contained_in_preset; parc.set(w.name, k); }
    const cle = JSON.stringify([...parc]);
    if (cle !== cleArmes) {
      cleArmes = cle;
      rampe.replaceChildren(...[...parc].map(([nom, k]) => {
        const li = creer('li'); li.dataset.etat = k.pretes ? 'oui' : 'non'; li.title = `${nom}${k.groupe ? ', dans le groupe actif' : ''}`;
        li.append(creer('span', '', `${k.n > 1 ? `${k.n} × ` : ''}${nom}`), creer('b', '', k.pretes === k.n ? 'Prête' + (k.n > 1 ? 's' : '') : k.pretes ? `${k.pretes} prête${k.pretes > 1 ? 's' : ''}` : k.sousTension ? 'Bloquée' + (k.n > 1 ? 's' : '') : 'Éteinte' + (k.n > 1 ? 's' : ''))); return li;
      }));
    }
  };
}
