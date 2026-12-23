// Disposition des touches du deck, pour 32 touches (8 x 4) et pour 15 touches (5 x 3).
// Pour déplacer une touche, changez son mot de place dans les tableaux DECKS, plus bas.
// Un point « . » laisse la touche noire. Les mots sont définis dans TOUCHES :
//   champ   valeur affichée (voir champs.js)      action  nom exact de l'action du jeu
//   ton     bleu, violet ou rouge                 maintien  durée d'appui en ms, pour les actions qui l'acceptent
import { PICTO_ACTION } from './pictos.js';

const J = (champ, nom) => ({ type: 'jauge', champ, nom });
const V = (id) => ({ type: 'voyant', champ: `ann_${id}`, nom: id.toUpperCase() });
const B = (champ, nom, action, plus) => ({ type: 'bascule', champ, nom, action, ...plus });
const A = (action, nom, plus) => ({ type: 'action', action, nom, picto: PICTO_ACTION[action], ton: 'bleu', ...plus });
const M = (action, nom, plus) => A(action, nom, { ton: 'violet', ...plus });
const X = (action, nom) => A(action, nom, { ton: 'rouge' });
const E = (id, nom) => A(`emote_${id}`, nom);
const P = (vers, nom) => ({ type: 'page', vers, nom });
const MOT = (champ, nom) => ({ type: 'mot', champ, nom });
const versScm = (t) => (t?.vehicle?.master_mode?.mode === 'NAVIGATION' ? 'v_master_mode_set_scm' : 'v_master_mode_set_nav');

const TOUCHES = {
  '.': { type: 'vide' },
  // Navigation dans le deck
  'p-vol': P('vol', 'VOL'), 'p-vaisseau': P('vaisseau', 'VAISSEAU'), 'p-pied': P('pied', 'À PIED'), 'p-social': P('social', 'SOCIAL'), 'p-armes': P('armes', 'ARMES'), 'p-scan': P('scan', 'SCAN'), 'p-minage': P('minage', 'MINAGE'), 'p-recup': P('recup', 'RÉCUP'),
  pages: { type: 'pages', nom: 'PAGES' }, suite: { type: 'suite', nom: 'SUITE' }, jeu: { type: 'jeu', nom: 'JEU' },
  // Vol
  boost: { type: 'boost', nom: 'BOOST' }, vitesse: { type: 'courbe', nom: 'VITESSE' }, boucliers: { type: 'pixels', champ: 'shields', nom: 'BOUCLIERS' }, coque: J('hull', 'COQUE'), h2: J('h2_fuel', 'HYDROGÈNE'), qt: J('qt_fuel', 'QUANTUM'),
  mode: { type: 'maitre', nom: 'MODE', action: versScm }, poste: { type: 'poste', nom: 'POSTE', action: 'v_operator_mode_cycle_forward' }, saut: { type: 'quantum', nom: 'QUANTUM', action: 'v_toggle_qdrive_engagement' },
  hit: V('hit'), prox: V('prox'), shld: V('shld'), wpn: V('wpn'), misl: V('misl'), radr: V('radr'),
  train: B('gear', 'TRAIN', 'v_toggle_landing_system'), vtol: B('vtol', 'VTOL', 'v_vtol_toggle'), phares: B('lights', 'PHARES', 'v_lights'), nuit: B('light_amp', 'NUIT', 'v_light_amplification_toggle'),
  decouple: B('ifcs_coupled', 'DÉCOUPLÉ', 'v_ifcs_vector_decoupling_toggle', { inverse: true }), regul: B('ifcs_cruise', 'RÉGUL', 'v_ifcs_throttle_swap_mode'),
  ping: A('v_invoke_ping', 'PING'), atc: A('v_atc_request', 'ATC'), fret: A('v_atc_loading_area_request', 'ATC FRET'), appel: A('v_target_hail', 'APPEL'), sortie: A('v_emergency_exit', 'SORTIE'),
  // Vaisseau
  energie: B('pwr_all', 'ÉNERGIE', 'v_power_toggle'), 'alim-boucliers': B('pwr_shields', 'BOUCLIERS', 'v_power_toggle_shields'), 'alim-moteurs': B('pwr_engines', 'MOTEURS', 'v_power_toggle_thrusters'), 'alim-armes': B('pwr_weapons', 'ARMES', 'v_power_toggle_weapons'),
  portes: B('doors_open', 'PORTES', 'v_toggle_all_doors'), verrous: B('doors_lock', 'VERROUS', 'v_toggle_all_doorlocks'), transfo: B('transformation', 'TRANSFO', 'v_transform_cycle'), limiteur: B('ifcs_speed_limiter', 'LIMITEUR', 'v_ifcs_speed_limiter_toggle'),
  gsafe: B('ifcs_g_safe', 'G-SAFE', 'v_ifcs_toggle_gforce_safety'), anticoll: B('ifcs_prox_assist', 'ANTICOLL', 'v_ifcs_proximity_assist_toggle'), stabilite: B('ifcs_stability', 'STABILITÉ', 'v_ifcs_stability_toggle'),
  gravite: B('ifcs_gravity_comp', 'GRAVITÉ', 'v_ifcs_gravity_compensation_toggle'), vent: B('ifcs_wind_comp', 'VENT', 'v_ifcs_wind_compensation_toggle'), esp: B('ifcs_esp', 'ESP', 'v_ifcs_toggle_esp'),
  pret: A('v_flightready', 'PRÊT AU VOL'), amarrage: A('v_toggle_docking_request', 'AMARRAGE'), ejection: X('v_eject', 'ÉJECTION'), destruct: X('v_self_destruct', 'DESTRUCT'),
  // À pied
  sante: { type: 'liquide', champ: 'health', nom: 'SANTÉ' }, pouls: { type: 'pouls', nom: 'POULS' }, oxy: { type: 'anneau', champ: 'oxygen', nom: 'OXY' }, soif: { type: 'liquide', champ: 'thirst', nom: 'SOIF', eau: true }, faim: J('hunger', 'FAIM'),
  corps: MOT('body_temp', 'CORPS'), rad: { type: 'arc', champ: 'ambient_radiation', nom: 'RAD' }, position: MOT('locomotion', 'POSITION'), air: MOT('breathable', 'AIR'), dehors: MOT('ext_temp', 'DEHORS'), zone: MOT('armistice_zone', 'ZONE'), solde: MOT('uec', 'SOLDE'),
  pilote: { type: 'pilote', nom: 'CRIMESTAT' }, mission: { type: 'mission', nom: 'MISSION' },
  mobiglas: A('mobiglas', 'MOBIGLAS'), carte: A('v_starmap', 'CARTE'), lampe: A('toggle_flashlight', 'LAMPE'), casque: A('toggleEquipHelmet', 'CASQUE'), sac: A('pc_pit_inventory', 'SAC'), visiere: A('visor_wipe', 'VISIÈRE'),
  // Social
  saluer: E('wave', 'SALUER'), bonjour: E('greet', 'BONJOUR'), salut: E('salute', 'SALUT'), oui: E('agree', 'OUI'), non: E('disagree', 'NON'), pointer: E('point', 'POINTER'), viens: E('come', 'VIENS'),
  attends: E('wait', 'ATTENDS'), garde: E('attention', 'GARDE'), repos: E('atease', 'REPOS'), decollage: E('launch', 'DÉCOLLAGE'), bravo: E('clap', 'BRAVO'), acclamer: E('cheer', 'ACCLAMER'), danser: E('dance', 'DANSER'),
  rire: E('laugh', 'RIRE'), reverence: E('bow', 'RÉVÉRENCE'), muscles: E('flex', 'MUSCLES'), siffler: E('whistle', 'SIFFLER'), assis: E('sit', 'ASSIS'), dormir: E('sleep', 'DORMIR'), pleurer: E('cry', 'PLEURER'),
  colere: E('angry', 'COLÈRE'), ennui: E('bored', 'ENNUI'), surprise: E('gasp', 'SURPRISE'), rate: E('failure', 'RATÉ'), jubiler: E('gloat', 'JUBILER'),
  provoquer: E('taunt', 'PROVOQUER'), menacer: E('threaten', 'MENACER'), grossier: E('rude', 'GROSSIER'), poule: E('chicken', 'POULE'), seduire: E('flirt', 'SÉDUIRE'), blabla: E('blah', 'BLABLA'), roter: E('burp', 'ROTER'), casent: E('smell', 'ÇA SENT'),
  tete: M('headtrack_enabled', 'SUIVI TÊTE'), recentrer: M('headtrack_recenter_device', 'RECENTRER'), vr: M('hmd_toggle', 'CASQUE VR'), 'vr-centre': M('hmd_recenter', 'RECENTR VR'), cinema: M('hmd_theater_mode_toggle', 'CINÉMA VR'),
  foip: M('foip_cyclechannel', 'CANAL FOIP'), visage: M('foip_viewownplayer', 'VISAGE', { maintien: 3000 }),
  // Armes
  pretes: { type: 'compte', nom: 'PRÊTES', champ: 'wpn_ready_count', sur: 'wpn_total_count' }, leurres: { type: 'compte', nom: 'LEURRES', champ: 'wpn_decoys' }, brouilleurs: { type: 'compte', nom: 'BROUILLEURS', champ: 'wpn_noise' },
  cardans: B('wpn_gimbal', 'CARDANS', 'v_weapon_gimbals_state_toggle'), decale: B('wpn_stagger', 'DÉCALÉ', 'v_weapon_staggered_fire_toggle'), lignes: B('wpn_prec_lines', 'LIGNES', 'v_weapon_pip_prec_line_toggle'), mire: B('wpn_single_pip', 'MIRE UNIQ', 'v_weapon_pip_combination_type_toggle'),
  retard: B('wpn_lag_pip', 'RETARD', 'v_weapon_pip_toggle_lead_lag'), fondu: B('wpn_pip_fade', 'FONDU', 'v_weapon_pip_fade_toggle'), loupe: B('wpn_magnified', 'LOUPE', 'v_weapon_ui_scale_toggle'),
  tourelle1: M('v_enter_remote_turret_1', 'TOURELLE 1'), tourelle2: M('v_enter_remote_turret_2', 'TOURELLE 2'), tourelle3: M('v_enter_remote_turret_3', 'TOURELLE 3'),
  // Scan et minage
  scanner: M('v_scanning_trigger_scan', 'SCANNER', { maintien: 2000 }), 'faisceau-': M('v_dec_scan_focus_level', 'FAISCEAU −'), 'faisceau+': M('v_inc_scan_focus_level', 'FAISCEAU +'), 'ping-long': M('v_invoke_ping', 'PING LONG', { maintien: 2000 }),
  module1: M('v_mining_use_consumable1', 'MODULE 1'), module2: M('v_mining_use_consumable2', 'MODULE 2'), module3: M('v_mining_use_consumable3', 'MODULE 3'), modif: M('v_mining_use_permanent_modifier', 'MODIF'), laser: M('v_toggle_mining_laser_type', 'LASER'), larguer: X('v_jettison_volatile_cargo', 'LARGUER'),
  // Récupération
  tetes: M('v_salvage_focus_all_heads', 'TÊTES'), 'tete-g': M('v_salvage_focus_left', 'TÊTE G'), 'tete-d': M('v_salvage_focus_right', 'TÊTE D'), fracture: M('v_salvage_focus_fracture', 'FRACTURE'), desinteg: M('v_salvage_focus_disintegrate', 'DÉSINTÉG'),
  module: M('v_salvage_cycle_modifiers_focused', 'MODULE'), 'module-g': M('v_salvage_cycle_modifiers_left', 'MOD G'), 'module-d': M('v_salvage_cycle_modifiers_right', 'MOD D'), 'module-s': M('v_salvage_cycle_modifiers_structural', 'MOD STRUCT'),
  cardan: M('v_salvage_toggle_gimbal_mode', 'CARDAN'), 'cardan-raz': M('v_salvage_reset_gimbal', 'RAZ CARDAN'), axe: M('v_salvage_toggle_beam_spacing_axis', 'AXE'), 'ecart-': M('v_salvage_decrease_beam_spacing', 'ÉCART −'), 'ecart+': M('v_salvage_increase_beam_spacing', 'ÉCART +'),
  'tract-': M('tractor_beam_vehicle_decrease_distance', 'TRACT −'), 'tract+': M('tractor_beam_vehicle_increase_distance', 'TRACT +'),
};
const lire = (texte) => texte.trim().split(/\s+/).map((mot) => TOUCHES[mot] ?? (() => { throw new Error(`Touche inconnue dans disposition.js : ${mot}`); })());
const page = (nom, ...feuilles) => ({ nom, feuilles: feuilles.map(lire) });

export const DECKS = {
  // 32 touches : la première colonne change de page, chaque tableau remplit les 7 autres.
  32: {
    colonne: lire('p-vol p-vaisseau p-pied p-social'),
    pages: {
      vol: page('VOL', `
        boost   vitesse   boucliers coque     h2        qt        mode
        hit     prox      shld      wpn       misl      radr      poste
        train   vtol      phares    nuit      decouple  regul     saut
        energie ping      atc       fret      appel     sortie    jeu`),
      vaisseau: page('VAISSEAU', `
        alim-boucliers alim-moteurs alim-armes portes  verrous  phares   mode
        gsafe   anticoll  stabilite gravite   vent      esp       poste
        train   vtol      transfo   limiteur  pret      amarrage  saut
        p-armes p-scan    p-minage  p-recup   ejection  destruct  jeu`),
      pied: page('À PIED', `
        sante    pouls    oxy       soif      faim      corps     rad
        pilote   mission  position  air       dehors    zone      poste
        mobiglas carte    lampe     casque    sac       visiere   solde
        saluer   salut    oui       non       viens     p-social  jeu`),
      social: page('SOCIAL', `
        saluer   bonjour  salut     oui       non       pointer   viens
        attends  garde    repos     decollage bravo     acclamer  danser
        rire     reverence muscles  siffler   assis     dormir    pleurer
        colere   ennui    surprise  rate      jubiler   suite     jeu`, `
        provoquer menacer grossier  poule     seduire   blabla    roter
        casent   .        .         .         .         .         .
        tete     recentrer vr       vr-centre cinema    foip      visage
        .        .        .         .         .         suite     jeu`),
      armes: page('ARMES', `
        boost    vitesse  boucliers coque     pretes    leurres   mode
        hit      prox     shld      wpn       misl      radr      poste
        cardans  decale   lignes    mire      retard    fondu     loupe
        alim-armes alim-boucliers brouilleurs tourelle1 tourelle2 tourelle3 jeu`),
      scan: page('SCAN', `
        boost    vitesse  boucliers coque     h2        qt        mode
        hit      prox     shld      wpn       misl      radr      poste
        scanner  faisceau- faisceau+ ping     ping-long nuit      saut
        train    phares   decouple  regul     atc       appel     jeu`),
      minage: page('MINAGE', `
        module1  module2  module3   modif     laser     scanner   mode
        hit      prox     shld      wpn       misl      radr      poste
        boost    vitesse  boucliers coque     h2        qt        saut
        larguer  ping     train     phares    decouple  fret      jeu`),
      recup: page('RÉCUP', `
        tetes    tete-g   tete-d    fracture  desinteg  module    mode
        module-g module-d module-s  cardan    cardan-raz axe      poste
        ecart-   ecart+   tract-    tract+    scanner   ping      saut
        hit      prox     vitesse   boucliers coque     h2        jeu`),
    },
  },
  // 15 touches : « pages » ouvre la liste des pages, « suite » montre l'autre moitié de la page.
  15: {
    colonne: [],
    pages: {
      vol: page('VOL', `
        pages    vitesse  boost     boucliers coque
        mode     hit      misl      train     saut
        h2       qt       poste     phares    suite`, `
        pages    prox     shld      wpn       radr
        vtol     nuit     decouple  regul     energie
        ping     atc      fret      appel     suite`),
      vaisseau: page('VAISSEAU', `
        pages    alim-boucliers alim-moteurs alim-armes energie
        portes   verrous  phares    train     vtol
        pret     amarrage limiteur  transfo   suite`, `
        pages    gsafe    anticoll  stabilite gravite
        vent     esp      mode      poste     saut
        sortie   ejection destruct  jeu       suite`),
      pied: page('À PIED', `
        pages    sante    pouls     oxy       soif
        faim     corps    rad       air       dehors
        mobiglas lampe    casque    visiere   suite`, `
        pages    pilote   mission   position  zone
        solde    poste    carte     sac       saluer
        salut    oui      non       viens     suite`),
      social: page('SOCIAL', `
        pages    saluer   bonjour   salut     oui
        non      pointer  viens     attends   garde
        repos    decollage bravo    acclamer  suite`, `
        pages    danser   rire      reverence muscles
        siffler  assis    dormir    pleurer   colere
        ennui    surprise rate      jubiler   suite`, `
        pages    provoquer menacer  grossier  poule
        seduire  blabla   roter     casent    .
        .        .        .         .         suite`, `
        pages    tete     recentrer foip      visage
        vr       vr-centre cinema   .         .
        .        .        .         .         suite`),
      armes: page('ARMES', `
        pages    vitesse  boost     boucliers coque
        pretes   leurres  brouilleurs mode    hit
        misl     wpn      cardans   decale    suite`, `
        pages    prox     shld      radr      poste
        lignes   mire     retard    fondu     loupe
        tourelle1 tourelle2 tourelle3 alim-armes suite`),
      scan: page('SCAN', `
        pages    scanner  faisceau- faisceau+ ping
        ping-long vitesse boucliers coque     mode
        hit      prox     poste     saut      jeu`),
      minage: page('MINAGE', `
        pages    module1  module2   module3   modif
        laser    scanner  larguer   vitesse   boucliers
        coque    mode     poste     saut      jeu`),
      recup: page('RÉCUP', `
        pages    tetes    tete-g    tete-d    fracture
        desinteg module   cardan    cardan-raz axe
        ecart-   ecart+   poste     mode      suite`, `
        pages    module-g module-d  module-s  tract-
        tract+   scanner  ping      saut      hit
        prox     vitesse  boucliers coque     suite`),
      liste: page('PAGES', `
        pages    p-vol    p-vaisseau p-pied   p-social
        p-armes  p-scan   p-minage  p-recup   .
        .        .        .         .         jeu`),
    },
  },
};

// Mini fenêtre au-dessus du jeu : lecture seule, 12 valeurs selon la situation.
export const MINI = {
  vol: lire('vitesse boucliers coque boost h2 qt mode saut sante oxy soif faim'),
  pied: lire('sante oxy soif faim pouls corps rad air dehors pilote mission solde'),
};

// La page suit le joueur : à pied, en vol, et le métier du poste. null tant qu'il n'est pas dans l'univers.
export function pageAuto(trame) {
  const s = trame?.actor?.state;
  if (!s) return null;
  return trame.vehicle ? { MINING: 'minage', SALVAGE: 'recup', SCANNING: 'scan' }[s.operator_mode] ?? 'vol' : 'pied';
}
