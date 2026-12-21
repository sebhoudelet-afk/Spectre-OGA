// Toutes les valeurs que le module Stream Deck officiel de CIG (StarDeck) sait afficher,
// lues au même endroit, dans les mêmes unités et avec les mêmes seuils d'alerte.
// Référence : crates/sc-field-catalog/fields.toml du SDK Star Citizen 5.0.
// Règle du module : une valeur que le jeu n'envoie pas s'affiche « — », jamais 0.
import { nombre, metres, altitude, duree, vitesse, leurres, MODES } from './commun.js';

const dec = [0, 1, 2, 3].map((n) => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: n, maximumFractionDigits: n }));
const VIDE = '—';

const v = (t) => t?.vehicle, ins = (t) => v(t)?.flight?.instruments, vol = (t) => v(t)?.flight?.state, reg = (t) => v(t)?.flight?.settings, q = (t) => v(t)?.quantum_travel;
const corps = (t) => t?.actor?.vitals, qui = (t) => t?.actor?.state, air = (t) => t?.actor?.environment, tir = (t) => t?.weapons, jeu = (t) => t?.game?.debug;
const nomLieu = (l) => l?.display_name?.trim() || l?.id || null, lieux = (t) => qui(t)?.location?.hierarchy || [];

const TRAIN = { RETRACTED: 'Rentré', DEPLOYING: 'Sort…', DEPLOYED: 'Sorti', RETRACTING: 'Rentre…' };
const VOYANT = { NOMINAL: 'Normal', OFF: 'Éteint', MINOR_FLASHING: 'Attention', MINOR_ON: 'Attention', MAJOR_FLASHING: 'Alarme', MAJOR_ON: 'Alarme' };

export const CHAMPS = {};
const ajouter = (id, nom, lire, forme) => { CHAMPS[id] = { id, nom, lire, ...forme }; };
const num = (unite, decimales = 0, plus) => ({ type: 'nombre', unite, decimales, ...plus });
const pour = (plus) => ({ type: 'nombre', unite: '%', decimales: 0, fois: 100, ...plus });
const oui = (on = 'Actif', off = 'Inactif') => ({ type: 'oui', on, off });
const choix = (on, off) => ({ ...oui(on, off), choix: true }); // deux états, mais rien qui s'allume
const dispo = { type: 'dispo' };
const mot = (mots) => ({ type: 'mot', mots });
const texte = { type: 'texte' };

// Vol
ajouter('alt', 'Altitude', (t) => ins(t)?.altitude, { type: 'nombre', ecrire: altitude });
ajouter('radar_alt', 'Hauteur au sol', (t) => ins(t)?.radar_altitude, { type: 'nombre', ecrire: altitude });
ajouter('vsi', 'Vitesse verticale', (t) => ins(t)?.vertical_speed_indicator, num('m/s', 1));
ajouter('speed', 'Vitesse', (t) => ins(t)?.speed, { type: 'nombre', fois: 3.6, ecrire: (x) => vitesse(x / 3.6).join(' ') });
ajouter('atmo_density', "Densité de l'air", (t) => ins(t)?.atmospheric_density, num('kg/m³', 3));
ajouter('heading', 'Cap', (t) => ins(t)?.heading, num('°'));
ajouter('h2_fuel', 'Hydrogène', (t) => ins(t)?.hydrogen_fuel, pour({ bas: [50, 20] }));
ajouter('qt_fuel', 'Carburant quantum', (t) => ins(t)?.quantum_fuel, pour({ bas: [50, 20] }));
ajouter('boost_reserves', 'Réserve de boost', (t) => ins(t)?.boost?.reserves, pour());
ajouter('boost_output', 'Poussée du boost', (t) => ins(t)?.boost?.output, pour());
ajouter('boost_engaged', 'Boost', (t) => ins(t)?.boost?.engaged, oui('Engagé', 'Coupé'));
ajouter('boost_critical', 'Réserve critique', (t) => ins(t)?.boost?.critical, oui('Critique', 'Non'));
ajouter('g_current', 'Force G', (t) => ins(t)?.g_meter?.current, num('G', 1));
ajouter('g_max', 'Pic de G', (t) => ins(t)?.g_meter?.max, num('G', 1));
ajouter('is_landed', 'Situation', (t) => vol(t)?.is_landed, choix('Posé', 'En vol'));
ajouter('gear', "Train d'atterrissage", (t) => vol(t)?.gear, mot(TRAIN));
ajouter('vtol', 'Propulseurs VTOL', (t) => vol(t)?.vtol, mot(TRAIN));
ajouter('transformation', 'Transformation', (t) => vol(t)?.transformation, mot({ RETRACTED: 'Repliée', DEPLOYING: 'Se déploie…', DEPLOYED: 'Déployée', RETRACTING: 'Se replie…' }));

// Aides au pilotage : « Absent » quand le vaisseau n'a pas l'aide
for (const [id, nom, cle] of [['ifcs_coupled', 'Vol couplé', 'ifcs_coupled'], ['ifcs_esp', 'Aide à la visée (ESP)', 'ifcs_esp'], ['ifcs_gravity_comp', 'Compensation gravité', 'ifcs_gravity_compensation'],
  ['ifcs_g_safe', 'Limite de G (G-Safe)', 'ifcs_g_safe'], ['ifcs_cruise', 'Régulateur', 'ifcs_cruise_mode'], ['ifcs_speed_limiter', 'Limiteur de vitesse', 'ifcs_speed_limiter'],
  ['ifcs_prox_assist', 'Anticollision', 'ifcs_proximity_assist'], ['ifcs_prox_assist_landing', 'Anticollision au sol', 'ifcs_proximity_assist_landing'], ['ifcs_stability', 'Stabilité', 'ifcs_stability'],
  ['ifcs_core', 'Ordinateur de vol', 'ifcs_core'], ['ifcs_wind_comp', 'Compensation vent', 'ifcs_wind_compensation'], ['ifcs_command_behaviour', 'Gouvernes auto', 'ifcs_command_behaviour']]) ajouter(id, nom, (t) => reg(t)?.[cle], dispo);
for (const [id, nom, cle] of [['ifcs_spacebrake_boost', 'Boost au freinage', 'ifcs_spacebreak_enables_boost'], ['ifcs_g_safe_boost_off', 'G-Safe coupé au boost', 'ifcs_g_safe_disabled_by_boost'],
  ['hud_adv_scm', 'HUD avancé en SCM', 'advanced_hud_enabled_scm'], ['hud_adv_nav', 'HUD avancé en NAV', 'advanced_hud_enabled_nav'], ['hud_labels', 'Étiquettes du HUD', 'advanced_hud_labels'],
  ['course_prediction', 'Trajectoire prévue', 'course_prediction'], ['flight_light_amp', 'Vision nocturne cockpit', 'flight_light_amplification']]) ajouter(id, nom, (t) => reg(t)?.[cle], oui());

// Défense
ajouter('hull', 'Coque', (t) => v(t)?.health, pour());
ajouter('shields', 'Boucliers', (t) => v(t)?.shields?.level, pour());
for (const [i, [id, nom]] of [['shield_front', 'Bouclier avant'], ['shield_back', 'Bouclier arrière'], ['shield_left', 'Bouclier gauche'], ['shield_right', 'Bouclier droit']].entries()) ajouter(id, nom, (t) => v(t)?.shields?.faces?.[i], pour());
ajouter('master_mode', 'Mode principal', (t) => v(t)?.master_mode?.mode, mot({ ...MODES, UNSPECIFIED: 'SMP' }));
ajouter('master_spooled', 'Changement de mode', (t) => v(t)?.master_mode?.spooled, choix('Prêt', 'En charge'));

// Quantum
ajouter('qt_state', 'Moteur quantum', (t) => q(t)?.state, mot({ OFF: 'Éteint', IDLE: 'Prêt', ALIGNING: 'Alignement', TRAVELING: 'En transit', COOLDOWN: 'Refroidissement' }));
ajouter('qt_spool', 'Charge', (t) => q(t)?.spool_ratio, pour());
ajouter('qt_calib', 'Calibrage', (t) => q(t)?.calibration_ratio, pour());
ajouter('qt_dest', 'Destination', (t) => nomLieu(q(t)?.destination), texte);
ajouter('qt_eta', 'Arrivée dans', (t) => q(t)?.eta_seconds, { type: 'nombre', ecrire: (x) => duree(Math.ceil(x)) });
ajouter('qt_dist', 'Distance restante', (t) => q(t)?.remaining_distance_m, { type: 'nombre', ecrire: metres });

// Énergie
const RESEAU = [['pwr_plants', 'Générateurs', 'powerplants'], ['pwr_engines', 'Moteurs', 'engines'], ['pwr_weapons', 'Armes', 'weapons'], ['pwr_coolers', 'Refroidisseurs', 'coolers'], ['pwr_life_support', 'Survie', 'life_support'],
  ['pwr_gravity_gen', 'Gravité', 'gravity_generators'], ['pwr_sensors', 'Capteurs', 'sensors'], ['pwr_shields', 'Boucliers', 'shield_generators'], ['pwr_shield_emitters', 'Émetteurs', 'shield_emitters']];
for (const [id, nom, cle] of RESEAU) ajouter(id, nom, (t) => v(t)?.power?.[cle], oui('Marche', 'Arrêt'));
ajouter('pwr_all', 'Tout', (t) => (v(t)?.power ? RESEAU.every(([, , cle]) => v(t).power[cle]) : null), oui('Marche', 'Partiel'));

// Vaisseau
ajouter('veh_name', 'Nom', (t) => v(t)?.name || v(t)?.class_name, texte);
ajouter('veh_class', 'Code', (t) => v(t)?.class_name, texte);
ajouter('veh_manufacturer', 'Constructeur', (t) => v(t)?.manufacturer, texte);
ajouter('veh_type', 'Type', (t) => v(t)?.type, mot({ SPACESHIP: 'Vaisseau', GROUND: 'Véhicule au sol', GRAVLEV: 'Gravitique', BOAT: 'Bateau' }));
ajouter('lights', 'Phares', (t) => v(t)?.lights_enabled, oui('Allumés', 'Éteints'));
ajouter('doors_open', 'Portes', (t) => v(t)?.doors?.open_state, mot({ OPENED: 'Ouvertes', CLOSED: 'Fermées' }));
ajouter('doors_lock', 'Verrous', (t) => v(t)?.doors?.lock_state, mot({ LOCKED: 'Verrouillés', UNLOCKED: 'Ouverts' }));
ajouter('light_amp', 'Vision nocturne', (t) => (t?.turret ? t.turret.light_amplification : reg(t)?.flight_light_amplification), oui('Allumée', 'Éteinte'));
ajouter('turret_light_amp', 'Vision nocturne tourelle', (t) => t?.turret?.light_amplification, oui('Allumée', 'Éteinte'));

// Voyants d'alarme
export const VOYANTS = [['ann_pwr', 'Énergie'], ['ann_wpn', 'Armes'], ['ann_thr', 'Propulseurs'], ['ann_shld', 'Boucliers'], ['ann_cool', 'Refroidissement'], ['ann_qdrv', 'Quantum'], ['ann_radr', 'Radar'], ['ann_prox', 'Proximité'], ['ann_hit', 'Impact'], ['ann_misl', 'Missile']].map(([id, nom]) => {
  const cle = id.slice(4);
  ajouter(id, nom, (t) => v(t)?.annunciators?.[cle], { ...mot(VOYANT), voyant: true });
  return { id, nom, sigle: cle.toUpperCase() };
});

// Pilote
ajouter('health', 'Santé', (t) => corps(t)?.health, { type: 'jauge', bas: [50, 25] });
ajouter('oxygen', 'Oxygène', (t) => corps(t)?.oxygen, { type: 'jauge', bas: [50, 25] });
ajouter('hunger', 'Faim', (t) => corps(t)?.hunger, { type: 'jauge', bas: [35, 15] });
ajouter('thirst', 'Soif', (t) => corps(t)?.thirst, { type: 'jauge', bas: [35, 15] });
ajouter('body_temp', 'Température du corps', (t) => corps(t)?.body_temperature?.current, num('°C', 1, { bas: [35.5, 35], haut: [38, 39] }));
ajouter('heart_rate', 'Pouls', (t) => corps(t)?.heart_rate, num('bpm'));
ajouter('intoxication', 'Alcool et drogues', (t) => corps(t)?.intoxication_level, { type: 'degre', mots: ['Sobre', 'Léger', 'Fort', 'Surdose'] });
ajouter('crime_stat', 'CrimeStat', (t) => qui(t)?.crime_stat, { type: 'nombre', decimales: 0, haut: [1, 3] });
ajouter('uec', 'Solde', (t) => qui(t)?.uec_balance || null, num('aUEC')); // 0 : pas encore reçu
ajouter('player_name', 'Pilote', (t) => qui(t)?.player_name, texte);
ajouter('crew_role', 'Rôle', (t) => qui(t)?.crew_role, mot({ PILOT: 'Pilote', GUNNER: 'Artilleur', CREW: 'Équipage' }));
ajouter('seat_name', 'Siège', (t) => qui(t)?.seat_name, texte);
ajouter('locomotion', 'Déplacement', (t) => qui(t)?.locomotion, mot({ ON_FOOT: 'À pied', EVA: 'En apesanteur', SEATED: 'Assis' }));
ajouter('operator_mode', 'Mode du poste', (t) => qui(t)?.operator_mode, mot({ INACTIVE: 'Aucun', FLIGHT: 'Vol', COMBAT: 'Combat', TURRET: 'Tourelle', MISSILE: 'Missiles', SCANNING: 'Scan', MINING: 'Minage', QUANTUM_NAVIGATION: 'Quantum', REFUEL: 'Ravitaillement', SALVAGE: 'Récupération' }));

// Lieu et extérieur
ajouter('location', 'Lieu', (t) => nomLieu(lieux(t).at(-1)), texte);
ajouter('location_system', 'Système', (t) => nomLieu(lieux(t)[0]), texte);
ajouter('jurisdiction', 'Juridiction', (t) => nomLieu(qui(t)?.location?.jurisdiction), texte);
ajouter('armistice_zone', 'Zone', (t) => qui(t)?.location?.armistice_zone, choix('Armistice', 'Libre'));
ajouter('ext_temp', 'Température dehors', (t) => air(t)?.external_temperature, num('°C', 0, { bas: [-20], haut: [40] }));
ajouter('breathable', 'Air', (t) => air(t)?.breathable_atmosphere, choix('Respirable', 'Casque requis'));
ajouter('ambient_radiation', 'Radiations', (t) => air(t)?.ambient_radiation_rate, num('', 2, { haut: [0.3, 0.7] }));
ajouter('gravity', 'Gravité', (t) => corps(t)?.gravity, num('G', 2));
ajouter('pressure', 'Pression', (t) => corps(t)?.pressure, num('hPa', 0, { fois: 1013.25 }));

// Armes
ajouter('wpn_preset_name', 'Groupe actif', (t) => tir(t)?.preset_name?.trim(), texte);
ajouter('wpn_ready_count', 'Prêtes à tirer', (t) => tir(t)?.weapons?.filter((a) => a.ready_to_fire).length, num(''));
ajouter('wpn_total_count', 'Armes montées', (t) => tir(t)?.weapons?.length, num(''));
ajouter('wpn_decoys', 'Leurres', (t) => leurres(tir(t), 'DECOY'), num(''));
ajouter('wpn_noise', 'Brouilleurs', (t) => leurres(tir(t), 'NOISE'), num(''));
for (const [id, nom, cle] of [['wpn_gimbal', 'Cardans bloqués', 'gimbals_locked'], ['wpn_stagger', 'Tir décalé', 'staggered_fire'], ['wpn_prec_lines', 'Lignes de précision', 'precision_lines'], ['wpn_single_pip', 'Mire unique', 'use_single_pips'],
  ['wpn_lag_pip', 'Mire de retard', 'use_lag_pips'], ['wpn_pip_fade', 'Mires en fondu', 'use_fading_pips'], ['wpn_magnified', 'Interface agrandie', 'magnified_ui']]) ajouter(id, nom, (t) => tir(t)?.settings?.[cle], id === 'wpn_gimbal' ? oui('Oui', 'Non') : oui());

// Retour de force du manche
export const AXES = [['ang_x', 'Tangage', 'angular', 'x'], ['ang_y', 'Roulis', 'angular', 'y'], ['ang_z', 'Lacet', 'angular', 'z'], ['lin_x', 'Latéral', 'linear', 'x'], ['lin_y', 'Avance', 'linear', 'y'], ['lin_z', 'Vertical', 'linear', 'z']];
for (const [id, nom, sorte, axe] of AXES) {
  ajouter(`ff_${id}_res`, `${nom}, résistance`, (t) => t?.force_feedback?.[sorte]?.[axe]?.resistance, pour());
  ajouter(`ff_${id}_damp`, `${nom}, amortissement`, (t) => t?.force_feedback?.[sorte]?.[axe]?.damping, pour());
}
ajouter('ff_gunfire', 'Recul des armes', (t) => t?.force_feedback?.gunfire, pour());
ajouter('ff_stick_shaker', 'Vibreur du manche', (t) => t?.force_feedback?.stick_shaker, pour({ haut: [1] }));

// Jeu et réseau : demande l'option « Game Telemetry Debug Info » du jeu
ajouter('fps', 'Images par seconde', (t) => jeu(t)?.fps, num('', 0, { bas: [30] }));
ajouter('frame_ms', "Temps d'image", (t) => jeu(t)?.frame_time_ms, num('ms', 1));
ajouter('main_ms', 'Processeur, principal', (t) => jeu(t)?.main_thread_ms, num('ms', 1));
ajouter('render_ms', 'Processeur, rendu', (t) => jeu(t)?.render_thread_ms, num('ms', 1));
ajouter('gpu_ms', 'Carte graphique', (t) => jeu(t)?.gpu_ms, num('ms', 1));
ajouter('vram', 'Mémoire vidéo', (t) => jeu(t)?.vram?.used_mb, num('Mo'));
ajouter('ping', 'Ping', (t) => jeu(t)?.network?.ping_ms, num('ms'));
ajouter('packet_loss', 'Pertes réseau', (t) => jeu(t)?.network?.packet_loss_percent, num('%', 1));
ajouter('server_fps', 'Images serveur', (t) => jeu(t)?.server?.fps, num(''));

const alerte = (c, x) => {
  const [b, bb = -Infinity] = c.bas || [], [h, hh = Infinity] = c.haut || [];
  return x <= bb || x >= hh ? 'critique' : x <= b || x >= h ? 'bas' : 'normal';
};

// Lit une valeur : { texte, valeur, niveau, etat }.
// `etat` vaut oui, non, absent ou mouvement pour ce qui s'allume ; null sinon.
export function lire(id, trame) {
  const c = CHAMPS[id], x = c.lire(trame), rien = { texte: VIDE, valeur: null, niveau: 'normal', etat: null };
  if (x === null || x === undefined || x === '') return rien;
  if (c.type === 'oui') return { texte: x ? c.on : c.off, valeur: x, niveau: 'normal', etat: c.choix ? null : x ? 'oui' : 'non' };
  if (c.type === 'dispo') return x.enabled ? { texte: x.active ? 'Actif' : 'Inactif', valeur: x.active, niveau: 'normal', etat: x.active ? 'oui' : 'non' } : { ...rien, texte: 'Absent', etat: 'absent' };
  if (c.type === 'texte') return { ...rien, texte: String(x), valeur: x };
  if (c.type === 'mot') {
    if (!c.mots[x]) return rien;
    const niveau = !c.voyant ? 'normal' : x.startsWith('MAJOR') ? 'critique' : x.startsWith('MINOR') ? 'bas' : 'normal';
    return { texte: c.mots[x], valeur: x, niveau, etat: /ING$/.test(x) && c.mots[x].endsWith('…') ? 'mouvement' : ['DEPLOYED', 'OPENED', 'LOCKED'].includes(x) ? 'oui' : ['RETRACTED', 'CLOSED', 'UNLOCKED', 'OFF'].includes(x) ? 'non' : null };
  }
  if (c.type === 'degre') { const i = Math.min(c.mots.length - 1, Math.max(0, Math.trunc(x))); return { texte: c.mots[i], valeur: x, niveau: i >= 3 ? 'critique' : i ? 'bas' : 'normal', etat: null }; }
  const n = c.type === 'jauge' ? (x.max > 0 ? x.current / x.max * 100 : NaN) : x * (c.fois ?? 1);
  if (!Number.isFinite(n)) return rien;
  const t = c.type === 'jauge' ? `${nombre(n)} %` : c.ecrire ? c.ecrire(n) : `${c.decimales ? dec[c.decimales].format(n) : nombre(n)}${c.unite ? (c.unite === '°' ? '°' : ` ${c.unite}`) : ''}`;
  return t === VIDE ? rien : { texte: t.replace(/\u202f/g, '\u00a0'), valeur: n, niveau: alerte(c, n), etat: null };
}

// Boost : la poussée tant qu'il monte, puis la réserve.
export function boost(trame) {
  const b = ins(trame)?.boost;
  if (!b) return null;
  if (b.critical) return { nom: 'Critique', part: b.reserves, niveau: 'critique' };
  if (b.engaged) return b.output < 0.95 ? { nom: 'Montée', part: b.output, niveau: 'normal' } : { nom: 'Actif', part: b.reserves, niveau: 'normal' };
  return { nom: b.reserves < 0.995 ? 'Recharge' : 'Prêt', part: b.reserves, niveau: 'normal' };
}
