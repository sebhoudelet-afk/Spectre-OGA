// Disposition du panneau. Pour ajouter ou déplacer une touche, modifiez ce fichier.
//   nom      texte de la touche
//   action   nom exact de l'action du jeu (voir l'onglet « Toutes »)
//   maintien durée d'appui en millisecondes, pour les actions qui l'acceptent
//   etat     lit la télémétrie et renvoie [texte, couleur] ou null
//            couleurs : actif (vert), neutre, transit (ambre), alerte (rouge)

const vol = (t) => t.vehicle?.flight;
const reglage = (cle, oui = 'ACTIF', non = 'COUPÉ') => (t) => {
  const r = vol(t)?.settings?.[cle];
  if (r === undefined || r === null) return null;
  if (typeof r === 'boolean') return r ? [oui, 'actif'] : [non, 'neutre'];
  return r.active ? [oui, 'actif'] : [non, 'neutre'];
};
const piece = (cle, sorti, rentre) => (t) => ({
  DEPLOYED: [sorti, 'actif'], RETRACTED: [rentre, 'neutre'],
  DEPLOYING: ['EN COURS', 'transit'], RETRACTING: ['EN COURS', 'transit'],
}[vol(t)?.state?.[cle]] ?? null);
const energie = (cle) => (t) => {
  const p = t.vehicle?.power;
  return p ? (p[cle] ? ['ALLUMÉ', 'actif'] : ['ÉTEINT', 'alerte']) : null;
};
const modeMaitre = (mode) => (t) => {
  const m = t.vehicle?.master_mode;
  if (!m || m.mode !== mode) return null;
  return m.spooled ? ['ENGAGÉ', 'actif'] : ['CHARGE', 'transit'];
};
const modePoste = (mode) => (t) => (t.actor?.state?.operator_mode === mode ? ['ENGAGÉ', 'actif'] : null);
const arme = (cle, oui = 'ACTIF', non = 'COUPÉ') => (t) => {
  const s = t.weapons?.settings;
  return s ? (s[cle] ? [oui, 'actif'] : [non, 'neutre']) : null;
};
const portes = (champ, valeur, texte) => (t) => (t.vehicle?.doors?.[champ] === valeur ? [texte, 'neutre'] : null);
const quantum = (t) => ({
  OFF: ['ÉTEINT', 'alerte'], IDLE: ['PRÊT', 'neutre'], ALIGNING: ['ALIGNEMENT', 'transit'],
  TRAVELING: ['EN TRANSIT', 'actif'], COOLDOWN: ['REFROIDIT', 'transit'],
}[t.vehicle?.quantum_travel?.state] ?? null);

const emotes = {
  wave: 'Saluer', salute: 'Salut militaire', greet: 'Bonjour', agree: 'Oui', disagree: 'Non', point: 'Pointer',
  come: 'Viens', wait: 'Attends', attention: 'Garde-à-vous', atease: 'Repos', launch: 'Décollage', clap: 'Applaudir',
  cheer: 'Acclamer', dance: 'Danser', laugh: 'Rire', bow: "S'incliner", flex: 'Muscles', whistle: 'Siffler',
  sit: "S'asseoir", sleep: 'Dormir', cry: 'Pleurer', angry: 'Colère', bored: 'Ennui', gasp: 'Surprise', failure: 'Raté',
  gloat: 'Jubiler', taunt: 'Provoquer', threaten: 'Menacer', rude: 'Geste grossier', chicken: 'Poule', flirt: 'Séduire',
  blah: 'Blabla', burp: 'Roter', smell: 'Ça sent',
};

export const ONGLETS = [
  { nom: 'Vol', groupes: [
    { nom: 'Décollage et approche', touches: [
      { nom: 'Prêt au vol', action: 'v_flightready' },
      { nom: 'Train', action: 'v_toggle_landing_system', etat: piece('gear', 'SORTI', 'RENTRÉ') },
      { nom: 'VTOL', action: 'v_vtol_toggle', etat: piece('vtol', 'SORTI', 'RENTRÉ') },
      { nom: 'Configuration', action: 'v_transform_cycle', etat: piece('transformation', 'DÉPLOYÉ', 'REPLIÉ') },
      { nom: 'Contrôle ATC', action: 'v_atc_request' },
      { nom: 'Zone de fret', action: 'v_atc_loading_area_request' },
      { nom: 'Amarrage', action: 'v_toggle_docking_request' },
      { nom: 'Phares', action: 'v_lights', etat: (t) => (t.vehicle ? (t.vehicle.lights_enabled ? ['ALLUMÉS', 'actif'] : ['ÉTEINTS', 'neutre']) : null) },
      { nom: 'Vision nocturne', action: 'v_light_amplification_toggle', etat: reglage('flight_light_amplification') },
    ] },
    { nom: 'Mode et quantum', touches: [
      { nom: 'NAV', action: 'v_master_mode_set_nav', etat: modeMaitre('NAVIGATION') },
      { nom: 'SCM', action: 'v_master_mode_set_scm', etat: modeMaitre('SCM') },
      { nom: 'Saut quantum', action: 'v_toggle_qdrive_engagement', etat: quantum },
      { nom: 'Appeler la cible', action: 'v_target_hail' },
    ] },
    { nom: 'Assistances', touches: [
      { nom: 'G-Safe', action: 'v_ifcs_toggle_gforce_safety', etat: reglage('ifcs_g_safe') },
      { nom: 'Découplage', action: 'v_ifcs_vector_decoupling_toggle', etat: (t) => { const c = vol(t)?.settings?.ifcs_coupled; return c ? (c.active ? ['COUPLÉ', 'neutre'] : ['DÉCOUPLÉ', 'transit']) : null; } },
      { nom: 'Proximité', action: 'v_ifcs_proximity_assist_toggle', etat: reglage('ifcs_proximity_assist') },
      { nom: 'Stabilité', action: 'v_ifcs_stability_toggle', etat: reglage('ifcs_stability') },
      { nom: 'Gravité', action: 'v_ifcs_gravity_compensation_toggle', etat: reglage('ifcs_gravity_compensation') },
      { nom: 'Vent', action: 'v_ifcs_wind_compensation_toggle', etat: reglage('ifcs_wind_compensation') },
      { nom: 'Visée ESP', action: 'v_ifcs_toggle_esp', etat: reglage('ifcs_esp') },
      { nom: 'Tenue assiette', action: 'v_ifcs_command_toggle', etat: reglage('ifcs_command_behaviour') },
      { nom: 'Limiteur', action: 'v_ifcs_speed_limiter_toggle', etat: reglage('ifcs_speed_limiter') },
      { nom: 'Limiteur −', action: 'v_ifcs_speed_limiter_down', maintien: 400 },
      { nom: 'Limiteur +', action: 'v_ifcs_speed_limiter_up', maintien: 400 },
      { nom: 'HUD avancé', action: 'v_flight_advanced_hud_toggle' },
      { nom: 'RAZ G max', action: 'v_ifcs_reset_gmeter_max' },
    ] },
  ] },
  { nom: 'Vaisseau', groupes: [
    { nom: 'Énergie', touches: [
      { nom: 'Général', action: 'v_power_toggle', etat: energie('powerplants') },
      { nom: 'Propulseurs', action: 'v_power_toggle_thrusters', etat: energie('engines') },
      { nom: 'Boucliers', action: 'v_power_toggle_shields', etat: energie('shield_generators') },
      { nom: 'Armes', action: 'v_power_toggle_weapons', etat: energie('weapons') },
    ] },
    { nom: 'Mode du poste', touches: [
      { nom: 'Vol', action: 'v_set_flight_mode', etat: modePoste('FLIGHT') },
      { nom: 'Canons', action: 'v_set_guns_mode', etat: modePoste('COMBAT') },
      { nom: 'Quantum', action: 'v_set_quantum_mode', etat: modePoste('QUANTUM_NAVIGATION') },
      { nom: 'Scan', action: 'v_set_scan_mode', etat: modePoste('SCANNING') },
      { nom: 'Minage', action: 'v_set_mining_mode', etat: modePoste('MINING') },
      { nom: 'Récupération', action: 'v_set_salvage_mode', etat: modePoste('SALVAGE') },
      { nom: 'Ravitaille\u00ADment', action: 'v_set_refuel_mode', etat: modePoste('REFUEL') },
    ] },
    { nom: 'Portes et tourelles', touches: [
      { nom: 'Ouvrir tout', action: 'v_open_all_doors', etat: portes('open_state', 'OPENED', 'OUVERTES') },
      { nom: 'Fermer tout', action: 'v_close_all_doors', etat: portes('open_state', 'CLOSED', 'FERMÉES') },
      { nom: 'Verrouiller', action: 'v_lock_all_doors', etat: portes('lock_state', 'LOCKED', 'VERROUILLÉ') },
      { nom: 'Déverrouiller', action: 'v_unlock_all_doors', etat: portes('lock_state', 'UNLOCKED', 'LIBRE') },
      { nom: 'Tourelle 1', action: 'v_enter_remote_turret_1' },
      { nom: 'Tourelle 2', action: 'v_enter_remote_turret_2' },
      { nom: 'Tourelle 3', action: 'v_enter_remote_turret_3' },
    ] },
    { nom: 'Urgence', touches: [
      { nom: "Sortie d'urgence", action: 'v_emergency_exit' },
      { nom: 'Éjection', action: 'v_eject' },
      { nom: 'Auto\u00ADdestruction', action: 'v_self_destruct' },
    ] },
  ] },
  { nom: 'Armes', groupes: [
    { nom: 'Visée', touches: [
      { nom: 'Cardans', action: 'v_weapon_gimbals_state_toggle', etat: arme('gimbals_locked', 'VERROUILLÉS', 'LIBRES') },
      { nom: 'Tir décalé', action: 'v_weapon_staggered_fire_toggle', etat: arme('staggered_fire') },
      { nom: 'Repère avance', action: 'v_weapon_pip_toggle_lead_lag', etat: arme('use_lag_pips', 'RETARD', 'AVANCE') },
      { nom: 'Repère unique', action: 'v_weapon_pip_combination_type_toggle', etat: arme('use_single_pips', 'UNIQUE', 'PAR ARME') },
      { nom: 'Fondu repères', action: 'v_weapon_pip_fade_toggle', etat: arme('use_fading_pips') },
      { nom: 'Lignes précises', action: 'v_weapon_pip_prec_line_toggle', etat: arme('precision_lines') },
      { nom: 'Loupe viseur', action: 'v_weapon_ui_scale_toggle', etat: arme('magnified_ui') },
    ] },
  ] },
  { nom: 'Métiers', groupes: [
    { nom: 'Radar et scan', touches: [
      { nom: 'Ping', action: 'v_invoke_ping' },
      { nom: 'Ping chargé', action: 'v_invoke_ping', maintien: 2000 },
      { nom: 'Scanner', action: 'v_scanning_trigger_scan', maintien: 2000 },
      { nom: 'Faisceau −', action: 'v_dec_scan_focus_level' },
      { nom: 'Faisceau +', action: 'v_inc_scan_focus_level' },
    ] },
    { nom: 'Minage', touches: [
      { nom: 'Type de laser', action: 'v_toggle_mining_laser_type' },
      { nom: 'Module 1', action: 'v_mining_use_consumable1' },
      { nom: 'Module 2', action: 'v_mining_use_consumable2' },
      { nom: 'Module 3', action: 'v_mining_use_consumable3' },
      { nom: 'Modificateur', action: 'v_mining_use_permanent_modifier' },
      { nom: 'Larguer volatil', action: 'v_jettison_volatile_cargo' },
    ] },
    { nom: 'Récupération', touches: [
      { nom: 'Toutes têtes', action: 'v_salvage_focus_all_heads' },
      { nom: 'Tête gauche', action: 'v_salvage_focus_left' },
      { nom: 'Tête droite', action: 'v_salvage_focus_right' },
      { nom: 'Fracture', action: 'v_salvage_focus_fracture' },
      { nom: 'Désintégration', action: 'v_salvage_focus_disintegrate' },
      { nom: 'Module suivant', action: 'v_salvage_cycle_modifiers_focused' },
      { nom: 'Écart −', action: 'v_salvage_decrease_beam_spacing' },
      { nom: 'Écart +', action: 'v_salvage_increase_beam_spacing' },
      { nom: 'Axe écart', action: 'v_salvage_toggle_beam_spacing_axis' },
      { nom: 'Cardan', action: 'v_salvage_toggle_gimbal_mode' },
      { nom: 'Tracteur −', action: 'tractor_beam_vehicle_decrease_distance' },
      { nom: 'Tracteur +', action: 'tractor_beam_vehicle_increase_distance' },
    ] },
  ] },
  { nom: 'Perso', groupes: [
    { nom: 'Équipement', touches: [
      { nom: 'mobiGlas', action: 'mobiglas' },
      { nom: 'Carte', action: 'v_starmap' },
      { nom: 'Inventaire', action: 'pc_pit_inventory' },
      { nom: 'Casque', action: 'toggleEquipHelmet' },
      { nom: 'Lampe', action: 'toggle_flashlight' },
      { nom: 'Essuyer visière', action: 'visor_wipe' },
    ] },
    { nom: 'Caméra', touches: [
      { nom: 'Suivi de tête', action: 'headtrack_enabled' },
      { nom: 'Recentrer tête', action: 'headtrack_recenter_device' },
      { nom: 'Casque VR', action: 'hmd_toggle' },
      { nom: 'Recentrer VR', action: 'hmd_recenter' },
      { nom: 'Mode cinéma VR', action: 'hmd_theater_mode_toggle' },
      { nom: 'Canal FOIP', action: 'foip_cyclechannel' },
      { nom: 'Voir mon visage', action: 'foip_viewownplayer', maintien: 3000 },
    ] },
    { nom: 'Emotes', touches: Object.entries(emotes).map(([id, nom]) => ({ nom, action: `emote_${id}` })) },
  ] },
];
