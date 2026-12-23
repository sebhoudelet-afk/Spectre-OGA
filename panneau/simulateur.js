'use strict';
// Faux jeu : sert le même service gRPC que Star Citizen, avec un vaisseau simulé.
// Utilisé par le mode démo et par les tests. Aucune donnée réelle.

const http2 = require('node:http2');
const { schema, encode, decode, frame, Unframer } = require('./lib/protobuf');
const CATALOGUE = require('./lib/actions-5.0.json').actions;
const { EventEmitter } = require('node:events');

const dispo = (active) => ({ enabled: true, active });
const INDISPONIBLES = /^(v_salvage_|tractor_beam_|v_enter_remote_turret_|v_set_salvage_mode|v_set_refuel_mode)/;

function creerMonde({ aPied = false } = {}) {
  const e = {
    depart: Date.now(), sequence: 0, phares: false, gear: 'RETRACTED', vtol: 'RETRACTED', mode: 'NAVIGATION', modeA: 0,
    poste: 'FLIGHT', quantum: 'IDLE', quantumA: 0, porte: 'CLOSED', verrou: 'LOCKED', mort: false, evenements: ['ACTOR_ENTER_SEAT'],
    nuit: false, boucliersOn: true, armesOn: true, moteursOn: true, general: true,
    r: { ifcs_core: true, ifcs_coupled: true, ifcs_esp: true, ifcs_gravity_compensation: true, ifcs_g_safe: true, ifcs_cruise_mode: false, ifcs_speed_limiter: false, ifcs_proximity_assist_landing: true, ifcs_proximity_assist: true, ifcs_stability: true, ifcs_wind_compensation: true, ifcs_command_behaviour: true },
    w: { gimbals_locked: false, staggered_fire: false, use_lag_pips: false, use_single_pips: true, use_fading_pips: false, precision_lines: true, magnified_ui: false },
  };
  const bascule = (o, k) => () => { o[k] = !o[k]; };
  const mecanique = (k) => () => {
    const sort = e[k] === 'RETRACTED' || e[k] === 'RETRACTING';
    e[k] = sort ? 'DEPLOYING' : 'RETRACTING';
    setTimeout(() => { e[k] = sort ? 'DEPLOYED' : 'RETRACTED'; }, 1500).unref();
  };
  const effets = {
    v_lights: bascule(e, 'phares'), v_toggle_landing_system: mecanique('gear'), v_vtol_toggle: mecanique('vtol'),
    v_light_amplification_toggle: bascule(e, 'nuit'),
    v_master_mode_set_nav: () => { e.mode = 'NAVIGATION'; e.modeA = Date.now(); },
    v_master_mode_set_scm: () => { e.mode = 'SCM'; e.modeA = Date.now(); },
    v_toggle_qdrive_engagement: () => { e.quantum = e.quantum === 'IDLE' ? 'PREPARATION' : 'IDLE'; e.quantumA = Date.now(); },
    v_power_toggle: bascule(e, 'general'), v_power_toggle_thrusters: bascule(e, 'moteursOn'),
    v_power_toggle_shields: bascule(e, 'boucliersOn'), v_power_toggle_weapons: bascule(e, 'armesOn'),
    v_open_all_doors: () => { e.porte = 'OPENED'; }, v_close_all_doors: () => { e.porte = 'CLOSED'; },
    v_lock_all_doors: () => { e.verrou = 'LOCKED'; }, v_unlock_all_doors: () => { e.verrou = 'UNLOCKED'; },
    v_toggle_all_doors: () => { e.porte = e.porte === 'OPENED' ? 'CLOSED' : 'OPENED'; }, v_toggle_all_doorlocks: () => { e.verrou = e.verrou === 'LOCKED' ? 'UNLOCKED' : 'LOCKED'; },
    v_ifcs_throttle_swap_mode: bascule(e.r, 'ifcs_cruise_mode'), v_operator_mode_cycle_forward: () => { const l = ['FLIGHT', 'COMBAT', 'SCANNING', 'MINING', 'QUANTUM_NAVIGATION']; e.poste = l[(l.indexOf(e.poste) + 1) % l.length]; },
    v_set_flight_mode: () => { e.poste = 'FLIGHT'; }, v_set_guns_mode: () => { e.poste = 'COMBAT'; },
    v_set_quantum_mode: () => { e.poste = 'QUANTUM_NAVIGATION'; }, v_set_scan_mode: () => { e.poste = 'SCANNING'; },
    v_set_mining_mode: () => { e.poste = 'MINING'; },
    v_self_destruct: () => { e.mort = true; e.evenements.push('ACTOR_DEAD'); setTimeout(() => { e.mort = false; e.evenements.push('ACTOR_RESPAWN'); }, 5000).unref(); },
    v_ifcs_toggle_gforce_safety: bascule(e.r, 'ifcs_g_safe'), v_ifcs_vector_decoupling_toggle: bascule(e.r, 'ifcs_coupled'),
    v_ifcs_proximity_assist_toggle: bascule(e.r, 'ifcs_proximity_assist'), v_ifcs_stability_toggle: bascule(e.r, 'ifcs_stability'),
    v_ifcs_gravity_compensation_toggle: bascule(e.r, 'ifcs_gravity_compensation'), v_ifcs_wind_compensation_toggle: bascule(e.r, 'ifcs_wind_compensation'),
    v_ifcs_toggle_esp: bascule(e.r, 'ifcs_esp'), v_ifcs_command_toggle: bascule(e.r, 'ifcs_command_behaviour'), v_ifcs_speed_limiter_toggle: bascule(e.r, 'ifcs_speed_limiter'),
    v_weapon_gimbals_state_toggle: bascule(e.w, 'gimbals_locked'), v_weapon_staggered_fire_toggle: bascule(e.w, 'staggered_fire'),
    v_weapon_pip_toggle_lead_lag: bascule(e.w, 'use_lag_pips'), v_weapon_pip_combination_type_toggle: bascule(e.w, 'use_single_pips'),
    v_weapon_pip_fade_toggle: bascule(e.w, 'use_fading_pips'), v_weapon_pip_prec_line_toggle: bascule(e.w, 'precision_lines'), v_weapon_ui_scale_toggle: bascule(e.w, 'magnified_ui'),
  };

  function quantum(s) {
    const t = (Date.now() - e.quantumA) / 1000;
    if (e.quantum === 'PREPARATION' && t > 8) { e.quantum = 'ALIGNING'; e.quantumA = Date.now(); return quantum(s); }
    if (e.quantum === 'ALIGNING' && t > 4) { e.quantum = 'TRAVELING'; e.quantumA = Date.now(); return quantum(s); }
    if (e.quantum === 'TRAVELING' && t > 20) { e.quantum = 'COOLDOWN'; e.quantumA = Date.now(); return quantum(s); }
    if (e.quantum === 'COOLDOWN' && t > 6) e.quantum = 'IDLE';
    // Comme le jeu : la charge et le calibrage se font à l'état « prêt ».
    const q = { state: e.quantum === 'PREPARATION' ? 'IDLE' : e.quantum, spool_ratio: e.quantum === 'COOLDOWN' ? 0 : 1, calibration_ratio: e.quantum === 'ALIGNING' ? 1 : 0 };
    if (['PREPARATION', 'ALIGNING', 'TRAVELING'].includes(e.quantum)) q.destination = { id: 'Stanton1', display_name: 'Hurston' };
    if (e.quantum === 'PREPARATION') { q.spool_ratio = Math.min(1, t / 3); q.calibration_ratio = Math.min(1, Math.max(0, (t - 3) / 4)); }
    if (e.quantum === 'TRAVELING') { q.eta_seconds = 20 - t; q.remaining_distance_m = 4.2e10 * (1 - t / 20); }
    return q;
  }

  function trame() {
    const s = (Date.now() - e.depart) / 1000, onde = (p, d = 0) => (Math.sin(s / p + d) + 1) / 2;
    const q = quantum(s), faces = e.boucliersOn ? [0.55 + 0.45 * onde(5), 1, 0.2 + 0.5 * onde(7, 1), 0.9] : [0, 0, 0, 0];
    const t = {
      header: { sequence: ++e.sequence, game_time_unix_ms: Date.now() },
      game: { state: 'IN_GAME', game_mode: 'SC_Default', debug: { fps: 78 + 14 * onde(6), frame_time_ms: 12.1, main_thread_ms: 9.8, render_thread_ms: 7.2, gpu_ms: 11.4, vram: { used_mb: 9800, budget_mb: 15200 }, network: { ping_ms: 31 + 12 * onde(3), packet_loss_percent: 0.2, bits_per_second_in: 1.4e6, bits_per_second_out: 9.6e4 }, server: { fps: 24 + 4 * onde(9), min_frame_time_ms: 21, max_frame_time_ms: 58, hitch_count: 2 }, shard_name: 'Démo' } },
      actor: {
        vitals: { health: { current: e.mort ? 0 : 96, max: 100 }, oxygen: { current: 100, max: 100 }, hunger: { current: 62, max: 100 }, thirst: { current: 31, max: 100 }, body_temperature: { current: 36.8 + 0.3 * onde(12), max: 42 }, heart_rate: 72 + 8 * onde(3), gravity: 0.94, pressure: 0.88 },
        state: {
          locomotion: e.mort ? 'ON_FOOT' : 'SEATED', crew_role: e.mort ? 'UNSPECIFIED' : 'PILOT', seat_name: 'Pilote', uec_balance: 1833056 + 12500 * Math.floor(s / 20), operator_mode: e.poste, player_name: 'PiloteDemo', crime_stat: 0,
          location: { hierarchy: [{ id: 'Stanton', display_name: 'Stanton' }, { id: 'Stanton4', display_name: 'microTech' }, { id: 'NewBabbage', display_name: 'New Babbage' }], jurisdiction: { id: 'mt', display_name: 'microTech' }, armistice_zone: false },
          tracked_contract: { revision: 1, details: e.sequence % 40 === 1 ? { contract_id: 'demo', title: 'Livraison locale', giver_name: 'Covalex', current_objective: { text: 'Livrer 3/5 caisses à New Babbage' }, objectives_completed: 1, objectives_total: 3, ends_at_unix_ms: e.depart + 2.4e6 } : null },
        },
        environment: { external_temperature: -24, breathable_atmosphere: true, ambient_radiation_rate: 0.04 },
      },
    };
    if (!e.mort && !aPied) {
      t.vehicle = { state: {
        name: 'Vaisseau de démonstration', class_name: 'DEMO_Ship', manufacturer: 'Simulateur', type: 'SPACESHIP', lights_enabled: e.phares, health: 0.87,
        doors: { open_state: e.porte, lock_state: e.verrou },
        annunciators: { pwr: e.general ? 'NOMINAL' : 'OFF', wpn: e.armesOn ? 'NOMINAL' : 'OFF', thr: e.moteursOn ? 'NOMINAL' : 'OFF', shld: !e.boucliersOn ? 'OFF' : faces[2] < 0.35 ? 'MINOR_FLASHING' : 'NOMINAL', cool: 'MINOR_ON', qdrv: 'NOMINAL', radr: 'NOMINAL', prox: 'NOMINAL', hit: 'NOMINAL', misl: 'NOMINAL' },
        flight: {
          state: { is_landed: false, gear: e.gear, vtol: e.vtol },
          settings: { ...Object.fromEntries(Object.entries(e.r).map(([k, v]) => [k, dispo(v)])), flight_light_amplification: e.nuit, advanced_hud_enabled_nav: true, advanced_hud_labels: true, ifcs_g_safe_disabled_by_boost: true },
          instruments: { speed: q.state === 'TRAVELING' ? 1.2e8 : 180 + 60 * onde(9), hydrogen_fuel: 0.74, quantum_fuel: 0.28, g_meter: { current: 1 + 2.5 * onde(4), max: 6.1 }, boost: s % 30 < 8 ? { engaged: true, output: Math.min(1, s % 30 / 2), reserves: 1 - s % 30 / 10 } : { engaged: false, reserves: Math.min(1, 0.2 + (s % 30 - 8) / 12) }, altitude: 12400 + 300 * onde(11), radar_altitude: 3150 + 300 * onde(11), vertical_speed_indicator: 14 * Math.cos(s / 11), atmospheric_density: 0.4, heading: (s * 3) % 360 },
        },
        power: { powerplants: e.general, engines: e.moteursOn, weapons: e.armesOn, coolers: true, life_support: true, gravity_generators: true, sensors: true, shield_generators: e.boucliersOn, shield_emitters: e.boucliersOn },
        shields: { level: faces.reduce((x, y) => x + y) / 4, faces }, master_mode: { mode: e.mode, spooled: Date.now() - e.modeA > 2000 }, quantum_travel: q,
      } };
      t.weapons = { settings: e.w, preset_name: 'Toutes', weapons: [{ name: 'Répéteur laser gauche', is_powered: e.armesOn, ready_to_fire: e.armesOn && e.poste === 'COMBAT', contained_in_preset: true }, { name: 'Répéteur laser droit', is_powered: e.armesOn, ready_to_fire: e.armesOn && e.poste === 'COMBAT', contained_in_preset: true }], countermeasures: [{ type: 'DECOY', amount: 24 }, { type: 'DECOY', amount: 24 }, { type: 'NOISE', amount: 6 }] };
      const effort = (p) => ({ resistance: 0.2 + 0.3 * onde(p), damping: 0.1 + 0.2 * onde(p, 2) });
      t.force_feedback = { angular: { x: effort(4), y: effort(6), z: effort(5) }, linear: { x: effort(7), y: effort(3), z: effort(8) }, stick_shaker: 0 };
    }
    return t;
  }
  return { etat: e, effets, trame };
}

async function demarrerSimulateur({ phrase = 'demo', port = 0, intervalle = 50, actions = CATALOGUE, sansPhrase = false, aPied = false } = {}) {
  const monde = creerMonde({ aPied });
  const recues = []; // actions exécutées, pour les tests
  const derniers = new Map();
  const sim = { monde, recues, actions, phrase, sansPhrase, muet: false, appels: 0 };
  const flux = new Set();

  const refuser = (s, code, msg) => { s.respond({ ':status': 200, 'content-type': 'application/grpc', 'grpc-status': String(code), 'grpc-message': encodeURIComponent(msg) }, { endStream: true }); };
  const terminer = (s, code, msg = '') => { s.once('wantTrailers', () => s.sendTrailers({ 'grpc-status': String(code), 'grpc-message': encodeURIComponent(msg) })); s.end(); };

  function declencher({ action_name: nom, hold_ms: ms }) {
    const a = sim.actions.find((x) => x.action_name === nom);
    if (!a) return 'UNKNOWN_ACTION';
    if (ms && !a.holdable) return 'HOLD_NOT_ALLOWED';
    if (Date.now() < (derniers.get(nom) || 0)) return 'RATE_LIMITED';
    if (monde.etat.mort) return 'FILTERED';
    if (INDISPONIBLES.test(nom)) return 'MAP_INACTIVE';
    derniers.set(nom, Date.now() + 200 + (ms || 0));
    recues.push({ nom, ms: ms || 0 });
    monde.effets[nom]?.();
    return 'OK';
  }

  const serveur = http2.createServer();
  const sessions = new Set();
  serveur.on('session', (s) => { sessions.add(s); s.on('close', () => sessions.delete(s)); s.on('error', () => {}); });
  serveur.on('stream', (s, h) => {
    sim.appels++;
    s.on('error', () => {});
    const methode = h[':path'].split('/').pop();
    if (sim.sansPhrase) return refuser(s, 14, 'no passphrase');
    if (h.authorization !== `Bearer ${sim.phrase}`) return refuser(s, 16, 'invalid passphrase');
    if (h[':path'] !== `/${schema.service}/${methode}` || !schema.rpcs[methode]) return refuser(s, 12, 'unknown method');
    const trames = new Unframer();
    let requete = null;
    s.on('data', (c) => { for (const m of trames.push(c)) requete = decode(schema.rpcs[methode].request, m); });
    s.on('end', () => {
      if (s.destroyed) return;
      if (!requete) return refuser(s, 3, 'missing request');
      s.respond({ ':status': 200, 'content-type': 'application/grpc' }, { waitForTrailers: true });
      const repondre = (type, o) => { s.write(frame(encode(type, o))); terminer(s, 0); };
      if (methode === 'ListTriggerableActions') return repondre('ListTriggerableActionsResponse', { actions: sim.actions });
      if (methode === 'TriggerGameAction') return repondre('TriggerGameActionResponse', { status: declencher(requete), message: '' });
      flux.add(s);
      s.on('close', () => flux.delete(s));
    });
  });
  const minuterie = setInterval(() => {
    if (sim.muet || !flux.size) return;
    const t = monde.trame();
    if (monde.etat.evenements.length) t.events = { events: monde.etat.evenements.splice(0).map((type) => ({ type })) };
    const b = frame(encode('TelemetryStreamResponse', t));
    for (const s of flux) if (!s.destroyed) s.write(b);
  }, intervalle);

  // Comme le jeu : régénérer la phrase ferme les flux ouverts.
  sim.regenerer = (p) => { sim.phrase = p; for (const s of flux) terminer(s, 16, 'passphrase changed'); flux.clear(); };
  sim.fermer = () => new Promise((ok) => { clearInterval(minuterie); for (const s of sessions) s.destroy(); serveur.close(ok); });
  await new Promise((ok, ko) => { serveur.once('error', ko); serveur.listen(port, '127.0.0.1', ok); });
  sim.port = serveur.address().port;
  return sim;
}

// Carrière inventée pour le mode démo, toujours la même.
function carriereDemo() {
  let g = 7;
  const alea = (n) => { g = (g * 16807) % 2147483647; return g % n; };
  const VAISSEAUX = ['RSI Aurora Mk 2', 'Drake Cutlass Black', 'MISC Prospector', 'Anvil C8 Pisces', 'MISC Hull B'], LIEUX = ['New Babbage', 'Port Tressler', 'Lorville', 'MIC-L1', 'Area18', 'Grim HEX'];
  const CONTRATS = ['Livraison locale', 'Vaisseau en détresse', 'Transport de fret', 'Petit contrat de minage'], CAUSES = ['Collision', 'Combat', 'Autodestruction'];
  const tirer = (liste, n) => { const o = {}; for (let i = 0; i < n; i++) { const k = liste[Math.min(alea(liste.length), alea(liste.length))]; o[k] = (o[k] || 0) + 1; } return o; };
  const sessions = [], minuit = new Date(); minuit.setHours(0, 0, 0, 0);
  for (let j = 39; j >= 0; j--) {
    if (j && alea(10) < 3) continue;
    const debut = j ? minuit - j * 864e5 + (14 + alea(6)) * 36e5 : Date.now() - 95 * 6e4, reussies = alea(5), perdus = alea(5) === 0 ? 1 : 0;
    sessions.push({
      debut, fin: j ? debut + (40 + alea(220)) * 6e4 : Date.now(), sauts: 1 + alea(5), reussies, echouees: alea(6) === 0 ? 1 : 0, abandonnees: alea(4) === 0 ? 1 : 0,
      gains: reussies * 18500, versements: reussies, fret: alea(3) === 0 ? 140000 + alea(90000) : 0, ventes: alea(4000), achats: alea(60000), amendes: 0, chutes: alea(3) === 0 ? 1 : 0,
      contrats: tirer(CONTRATS, reussies), vaisseaux: tirer(VAISSEAUX, 2 + alea(4)), lieux: tirer(LIEUX, 2 + alea(4)), causes: tirer(CAUSES, perdus), perdus: tirer(VAISSEAUX, perdus), plans: alea(5) === 0 ? ['Répéteur Attrition-1'] : [],
    });
  }
  const il = (min) => Date.now() - min * 6e4;
  // Les totaux de la session en cours suivent son journal.
  Object.assign(sessions.at(-1), { sauts: 1, reussies: 1, echouees: 0, abandonnees: 0, gains: 18500, versements: 1, fret: 343696, ventes: 0, achats: 2400, chutes: 1, contrats: { 'Livraison locale': 1 } });
  sessions.at(-1).journal = [
    { t: il(88), type: 'lieu', texte: 'New Babbage' }, { t: il(71), type: 'saut', texte: 'Saut vers MIC-L1' }, { t: il(66), type: 'lieu', texte: 'MIC-L1' },
    { t: il(52), type: 'reussies', texte: 'Livraison locale' }, { t: il(52), type: 'gain', texte: 'Prime de mission', montant: 18500 }, { t: il(31), type: 'achats', texte: 'Achat en boutique', montant: 2400 },
    { t: il(24), type: 'chute', texte: 'Mis à terre' }, { t: il(9), type: 'fret', texte: 'Fret vendu, 96 SCU', montant: 343696 },
  ];
  return Object.assign(new EventEmitter(), { pret: true, lus: 0, total: 0, revision: 1, demarrer() {}, arreter() {}, etat() { sessions.at(-1).fin = Date.now(); return { pret: true, lus: 0, total: 0, revision: 1, sessions }; } });
}

module.exports = { demarrerSimulateur, carriereDemo };
