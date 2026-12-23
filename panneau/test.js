'use strict';
// node --test test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { encode, decode, varint, frame, Unframer } = require('./lib/protobuf');
const { demarrerSimulateur } = require('./simulateur');
const { creerPanneau, phraseValide } = require('./serveur');
const { Acces, SENSIBLES, adressesLocales } = require('./lib/securite');
const CATALOGUE = require('./lib/actions-5.0.json').actions;

const DELAIS = { reconnexion: 40, attente: 40, liste: 40, silence: 400, appel: 1000 };

async function attendre(cond, quoi, max = 4000) {
  const fin = Date.now() + max;
  while (!cond()) { if (Date.now() > fin) throw new Error(`jamais atteint : ${quoi}`); await new Promise((r) => setTimeout(r, 10)); }
}

async function monter(t, { sim: optSim = {}, ...opt } = {}) {
  const sim = await demarrerSimulateur({ phrase: 'secret', intervalle: 20, ...optSim });
  const p = creerPanneau({ urlJeu: `http://127.0.0.1:${sim.port}`, phrase: 'secret', delais: DELAIS, ...opt });
  const port = await p.ecouter(0);
  t.after(async () => { await p.fermer(); await sim.fermer(); });
  return { sim, p, port };
}

function requete(port, chemin, { methode = 'GET', corps, entetes = {}, hote = '127.0.0.1' } = {}) {
  return new Promise((ok, ko) => {
    const r = http.request({ host: hote, port, path: chemin, method: methode, headers: { ...(corps ? { 'content-type': 'application/json' } : {}), ...entetes } }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => { const s = Buffer.concat(parts).toString(); let j = null; try { j = JSON.parse(s); } catch { /* pas du JSON */ } ok({ code: res.statusCode, entetes: res.headers, texte: s, json: j }); });
    });
    r.on('error', ko);
    r.end(corps ? JSON.stringify(corps) : undefined);
  });
}
const action = (port, corps, entetes) => requete(port, '/api/action', { methode: 'POST', corps, entetes });

// ---------- Format binaire, contre des octets de référence écrits à la main ----------

test('protobuf : octets de référence', () => {
  assert.equal(varint(150).toString('hex'), '9601'); // exemple de la documentation Protocol Buffers
  // action_name = champ 1 (chaîne), hold_ms = champ 2 (varint)
  assert.equal(encode('TriggerGameActionRequest', { action_name: 'testing', hold_ms: 150 }).toString('hex'), '0a0774657374696e67109601');
  const r = decode('TriggerGameActionResponse', Buffer.from('08041202' + Buffer.from('ok').toString('hex'), 'hex'));
  assert.deepEqual(r, { status: 'RATE_LIMITED', message: 'ok' });
  // vitesse = champ 1, float 32 bits : 1.0 = 0000803f en petit-boutiste
  assert.equal(decode('VehicleFlightInstruments', Buffer.from('0d0000803f', 'hex')).speed, 1);
});

test('protobuf : absents, négatifs, listes compactes ou non, champs futurs', () => {
  const v = decode('VehicleState', Buffer.alloc(0));
  assert.equal(v.lights_enabled, false);
  assert.equal(v.health, null, 'optionnel absent = null, pas 0');
  assert.equal(v.flight, null);
  assert.equal(decode('VehicleState', encode('VehicleState', { health: 0 })).health, 0);
  assert.equal(decode('ActorState', encode('ActorState', { uec_balance: -5 })).uec_balance, -5);
  assert.deepEqual(decode('VehicleShields', Buffer.from('12080000803f0000003f', 'hex')).faces, [1, 0.5]);
  assert.deepEqual(decode('VehicleShields', Buffer.from('150000803f150000003f', 'hex')).faces, [1, 0.5]);
  assert.equal(decode('TriggerGameActionResponse', Buffer.from('08019a06021234', 'hex')).status, 'OK'); // champ 99 inconnu
  assert.equal(decode('TriggerGameActionResponse', Buffer.from('0863', 'hex')).status, 'INCONNU_99');
  assert.throws(() => decode('LocationName', Buffer.from('0a05aa', 'hex')), /tronqué/);
});

test('gRPC : trames coupées ou groupées', () => {
  const tout = Buffer.concat([frame(Buffer.from('abc')), frame(Buffer.alloc(0)), frame(Buffer.from('de'))]);
  const u = new Unframer(), lus = [];
  for (const b of tout) lus.push(...u.push(Buffer.from([b])));
  assert.deepEqual(lus.map(String), ['abc', '', 'de']);
  assert.deepEqual(new Unframer().push(tout).map(String), ['abc', '', 'de']);
});

// ---------- Disposition des touches ----------

test('chaque touche correspond à une action connue du jeu', async () => {
  const { ONGLETS } = await import(pathToFileURL(path.join(__dirname, 'public/touches.js')).href);
  const connues = new Map(CATALOGUE.map((a) => [a.action_name, a]));
  const defs = ONGLETS.flatMap((o) => o.groupes.flatMap((g) => g.touches));
  for (const d of defs) {
    assert.ok(connues.has(d.action), `action inconnue : ${d.action}`);
    if (d.maintien) assert.ok(connues.get(d.action).holdable, `maintien refusé : ${d.action}`);
  }
  const nuit = defs.find((d) => d.action === 'v_light_amplification_toggle').etat;
  const avec = (x) => ({ vehicle: { flight: { settings: { flight_light_amplification: x } } } });
  assert.deepEqual([nuit(avec(false)), nuit(avec(true)), nuit({})], [['COUPÉ', 'neutre'], ['ACTIF', 'actif'], null]);
  const placees = new Set(defs.map((d) => d.action));
  assert.deepEqual(CATALOGUE.filter((a) => a.category === 'player_emotes' && !placees.has(a.action_name)), []);
  for (const s of SENSIBLES) assert.ok(connues.has(s), `action sensible inconnue : ${s}`);
});

test('deck : 32 ou 15 touches par écran, champs et actions connus, pictogrammes dessinés', async () => {
  const lib = (f) => import(pathToFileURL(path.join(__dirname, 'public', f)).href);
  const { DECKS, MINI, pageAuto } = await lib('disposition.js'), { CHAMPS } = await lib('champs.js'), { PICTO_ACTION, NOMS_PICTOS } = await lib('pictos.js');
  const connues = new Map(CATALOGUE.map((a) => [a.action_name, a])), code = fs.readFileSync(path.join(__dirname, 'public/deck.js'), 'utf8');
  const touchesDe = (n) => [...DECKS[n].colonne, ...Object.values(DECKS[n].pages).flatMap((p) => p.feuilles.flat())];
  for (const n of [15, 32]) for (const [id, p] of Object.entries(DECKS[n].pages)) p.feuilles.forEach((f, i) => {
    const ecran = [...DECKS[n].colonne, ...f];
    assert.equal(ecran.length, n, `${n} touches, page ${id}, écran ${i + 1}`);
    assert.equal(ecran.some((d) => d.type === 'suite'), p.feuilles.length > 1, `${n} touches, page ${id} : « Suite » seulement s'il y a une suite`);
    if (n === 15) assert.equal(ecran[0].type, 'pages', `15 touches, page ${id} : la première touche change de page`);
  });
  const actionsDe = (n) => new Set(touchesDe(n).map((d) => d.action).filter((a) => typeof a === 'string')), en15 = actionsDe(15), en32 = actionsDe(32);
  assert.deepEqual([[...en32].filter((a) => !en15.has(a)), [...en15].filter((a) => !en32.has(a))], [[], []], 'mêmes commandes avec 15 et 32 touches');
  for (const n of [15, 32]) for (const id of Object.keys(DECKS[n].pages)) if (id !== 'liste') assert.ok(touchesDe(n).some((d) => d.vers === id), `${n} touches : aucune touche n'ouvre ${id}`);
  const toutes = [...touchesDe(32), ...touchesDe(15), ...Object.values(MINI).flat()];
  const nav = { vehicle: { master_mode: { mode: 'NAVIGATION' } } };
  for (const d of toutes) {
    assert.match(code, new RegExp(`\\n  ${d.type}(\\(|:)`), `type inconnu : ${d.type}`);
    for (const c of [d.champ, d.sur].filter(Boolean)) assert.ok(CHAMPS[c], `champ inconnu : ${c}`);
    if (d.vers) assert.ok(DECKS[32].pages[d.vers] && DECKS[15].pages[d.vers], `page inconnue : ${d.vers}`);
    for (const a of typeof d.action === 'function' ? [d.action(null), d.action(nav)] : [d.action].filter(Boolean)) {
      assert.ok(connues.has(a), `action inconnue : ${a}`);
      if (d.maintien) assert.ok(connues.get(a).holdable, `maintien refusé : ${a}`);
    }
  }
  const emotes = en32;
  assert.deepEqual(CATALOGUE.filter((a) => a.category === 'player_emotes' && !emotes.has(a.action_name)), [], 'toutes les émotes sont placées');
  for (const [a, p] of Object.entries(PICTO_ACTION)) assert.ok(connues.has(a) && NOMS_PICTOS.has(p), `${a} : ${p}`);
  const etat = (operator_mode, vehicle) => ({ actor: { state: { operator_mode } }, vehicle });
  assert.deepEqual([null, etat('FLIGHT'), etat('FLIGHT', {}), etat('MINING', {}), etat('SALVAGE', {}), etat('SCANNING', {})].map(pageAuto), [null, 'pied', 'vol', 'minage', 'recup', 'scan']);
});

test('affichage : unités lisibles, valeurs absentes, seuils', async () => {
  const c = await import(pathToFileURL(path.join(__dirname, 'public/commun.js')).href);
  const net = (x) => JSON.parse(JSON.stringify(x).replace(/[\u202f\u00a0]/g, ' '));
  assert.deepEqual(net([0, 216, 250000, 1.2e8, undefined].map(c.vitesse)), [['0', 'km/h'], ['778', 'km/h'], ['250', 'km/s'], ['120', 'Mm/s'], ['—', 'km/h']], 'comme le cockpit : 216 m/s = 778 km/h');
  assert.deepEqual(net([3150, 3.4e38, NaN].map(c.altitude)), ['3 150 m', '—', '—'], 'nombre démesuré du jeu loin de tout sol');
  assert.equal(c.leurres({ countermeasures: [{ type: 'DECOY', amount: 12 }, { type: 'NOISE', amount: 7 }, { type: 'DECOY', amount: 5 }] }, 'DECOY'), 17, 'tous les lanceurs comptent');
  assert.equal(c.leurres(null, 'DECOY'), null);
  assert.deepEqual(net([-0.2, 950, 12600, 4.2e10, NaN].map(c.metres)), ['0 m', '950 m', '12,6 km', '42,0 Gm', '—']);
  assert.deepEqual([5, 65, 3725, -3].map(c.duree), ['5 s', '1 min 05', '1 h 02', '0 s']);
  assert.deepEqual([0.1, 0.2, 0.5].map((r) => c.niveau(r)), ['critique', 'bas', 'normal']);
  assert.ok(Number.isNaN(c.part(null)) && Number.isNaN(c.part({ current: 1, max: 0 })));
  assert.equal(c.lieuEnClair(null), '');
  assert.equal(c.lieuEnClair({ game: { state: 'LOADING' } }), 'Chargement');
});

test('catalogue : les 138 valeurs, sans jamais inventer un zéro', async () => {
  const { CHAMPS, lire, boost } = await import(pathToFileURL(path.join(__dirname, 'public/champs.js')).href);
  const ids = Object.keys(CHAMPS), vue = fs.readFileSync(path.join(__dirname, 'public/instruments.js'), 'utf8');
  assert.equal(ids.length, 138);
  assert.deepEqual(ids.filter((id) => !/^(speed$|ann_|ff_|boost_)/.test(id) && !vue.includes(`'${id}'`)), [], 'valeur absente de la vue Instruments');
  for (const vide of [null, {}, { vehicle: null, actor: null, game: {} }]) for (const id of ids) assert.equal(lire(id, vide).texte, '—', id);

  const t = { actor: { vitals: { oxygen: { current: 0.42, max: 1 }, pressure: 1, body_temperature: { current: 34.9, max: 42 }, intoxication_level: 0 }, state: { uec_balance: 0, crime_stat: 0, location: { hierarchy: [{ id: 'S', display_name: 'Stanton' }, { id: 'nb', display_name: ' New Babbage ' }], armistice_zone: false } } },
    vehicle: { shields: { level: 1, faces: [0.5, 1] }, power: { powerplants: true }, flight: { instruments: { speed: 216, radar_altitude: 3.4e38, hydrogen_fuel: 0.2, boost: { engaged: true, output: 0.3, reserves: 0.9, critical: false } }, settings: { ifcs_core: { enabled: false, active: false }, ifcs_coupled: { enabled: true, active: false } }, state: { gear: 'DEPLOYING' } } },
    weapons: { weapons: [{ ready_to_fire: true }, { ready_to_fire: false }], countermeasures: [{ type: 'DECOY', amount: 9 }, { type: 'DECOY', amount: 9 }] }, turret: { light_amplification: true } };
  const l = (id) => { const { texte, niveau, etat } = lire(id, t); return [texte.replace(/\u00a0/g, ' '), niveau, etat]; };
  assert.deepEqual(l('speed'), ['778 km/h', 'normal', null]);
  assert.deepEqual(l('oxygen'), ['42 %', 'bas', null], 'oxygène envoyé entre 0 et 1');
  assert.deepEqual(l('pressure'), ['1 013 hPa', 'normal', null]);
  assert.deepEqual(l('body_temp'), ['34,9 °C', 'critique', null]);
  assert.deepEqual(l('h2_fuel'), ['20 %', 'critique', null]);
  assert.deepEqual(l('radar_alt'), ['—', 'normal', null]);
  assert.deepEqual(l('uec'), ['—', 'normal', null], 'solde pas encore reçu');
  assert.deepEqual(l('crime_stat'), ['0', 'normal', null], 'zéro veut dire casier vierge');
  assert.deepEqual([l('location')[0], l('location_system')[0], l('shield_back')[0], l('shield_left')[0]], ['New Babbage', 'Stanton', '100 %', '—']);
  assert.deepEqual([l('ifcs_core'), l('ifcs_coupled'), l('gear')], [['Absent', 'normal', 'absent'], ['Inactif', 'normal', 'non'], ['Sort…', 'normal', 'mouvement']]);
  assert.deepEqual([l('wpn_ready_count')[0], l('wpn_total_count')[0], l('wpn_decoys')[0], l('pwr_all')[0], l('light_amp')[0]], ['1', '2', '18', 'Partiel', 'Allumée']);
  assert.deepEqual(boost(t), { nom: 'Montée', part: 0.3, niveau: 'normal' });
});

test('saut quantum : les étapes suivent le pilote, pas seulement l’état du jeu', async () => {
  const { Saut } = await import(pathToFileURL(path.join(__dirname, 'public/commun.js')).href), s = new Saut();
  const e = (q, mode = 'NAVIGATION') => s.etape(q, mode)?.nom, d = { display_name: 'Hurston' }, vol = (eta, reste) => ({ state: 'TRAVELING', destination: d, eta_seconds: eta, remaining_distance_m: reste });
  assert.equal(e(null), undefined);
  assert.deepEqual([e({ state: 'IDLE', spool_ratio: 0.4 }), e({ state: 'IDLE', spool_ratio: 0.4 }, 'SCM'), e({ state: 'IDLE', spool_ratio: 1, calibration_ratio: 0 }), e({ state: 'IDLE', spool_ratio: 1, calibration_ratio: 0.5 }), e({ state: 'IDLE', spool_ratio: 1, calibration_ratio: 1 }), e({ state: 'ALIGNING' })],
    ['Charge', 'En veille', 'Chargé', 'Calibrage', 'Prêt à sauter', 'Alignement']);
  assert.deepEqual([e({ state: 'TRAVELING' }), e(vol(100, 1000)), e(vol(25, 250)), e(vol(10, 100)), e({ state: 'TRAVELING' }), e({ state: 'COOLDOWN' })], ['Accélération', 'En transit', 'Approche', 'Arrivée', 'Refroidissement', 'Refroidissement']);
  const second = s.etape(vol(40, 400), 'NAVIGATION');
  assert.deepEqual([second.nom, second.part, second.cible, second.arrivee], ['En transit', 0, 'vers Hurston', '40 s'], 'un nouveau saut repart de zéro');
});

// ---------- Bout en bout avec le faux jeu ----------

test('lecture en direct puis action : le vaisseau réagit', async (t) => {
  const { sim, p, port } = await monter(t);
  const trames = [];
  p.lien.on('trame', (x) => trames.push(x));
  await attendre(() => p.lien.actions.length === 191 && trames.length > 2, 'liste et trames');
  const v = trames.at(-1).vehicle.state;
  assert.equal(v.flight.state.gear, 'RETRACTED');
  assert.ok(v.flight.instruments.speed > 100);
  assert.equal(v.shields.faces.length, 4);
  assert.equal((await action(port, { nom: 'v_toggle_landing_system' })).json.statut, 'OK');
  await attendre(() => trames.at(-1).vehicle.state.flight.state.gear === 'DEPLOYING', 'train en mouvement');
  assert.deepEqual(sim.recues, [{ nom: 'v_toggle_landing_system', ms: 0 }]);
});

test('page : chaque valeur du catalogue arrive jusqu’au navigateur', async (t) => {
  const { CHAMPS, lire } = await import(pathToFileURL(path.join(__dirname, 'public/champs.js')).href);
  const { port } = await monter(t), vues = [];
  const r = http.get({ host: '127.0.0.1', port, path: '/api/flux' }, (res) => { let b = ''; res.on('data', (c) => { b += c; const l = b.split('\n\n'); b = l.pop(); for (const e of l) if (e.startsWith('event: trame')) vues.push(JSON.parse(e.slice(e.indexOf('data: ') + 6))); }); });
  t.after(() => r.destroy());
  await attendre(() => vues.length > 2, 'trames dans le navigateur');
  const vides = Object.keys(CHAMPS).filter((id) => lire(id, vues.at(-1)).texte === '—');
  // Le vaisseau simulé ne se transforme pas, n'a pas de tourelle et n'est pas en saut.
  assert.deepEqual(vides, ['transformation', 'qt_dest', 'qt_eta', 'qt_dist', 'turret_light_amp']);
});

test('refus du jeu transmis, jamais relancés', async (t) => {
  const { sim, p, port } = await monter(t);
  await attendre(() => p.lien.actions.length, 'liste');
  const [a, b] = await Promise.all([action(port, { nom: 'v_lights' }), action(port, { nom: 'v_lights' })]);
  assert.deepEqual([a.json.statut, b.json.statut].sort(), ['OK', 'RATE_LIMITED']);
  assert.equal((await action(port, { nom: 'v_salvage_focus_left' })).json.statut, 'MAP_INACTIVE');
  assert.equal((await action(port, { nom: 'v_attack1' })).json.statut, 'UNKNOWN_ACTION');
  assert.equal(sim.recues.length, 1);
});

test('durée de maintien : bornée à 10 s, ignorée si non permise', async (t) => {
  const { sim, p, port } = await monter(t);
  await attendre(() => p.lien.actions.length, 'liste');
  await action(port, { nom: 'v_invoke_ping', maintien: 99999 });
  await action(port, { nom: 'v_lights', maintien: 2000 });
  await action(port, { nom: 'v_scanning_trigger_scan', maintien: 'abc' });
  assert.deepEqual(sim.recues, [{ nom: 'v_invoke_ping', ms: 10000 }, { nom: 'v_lights', ms: 0 }, { nom: 'v_scanning_trigger_scan', ms: 0 }]);
});

test('actions sensibles : refusées sans confirmation explicite', async (t) => {
  const { sim, p, port } = await monter(t);
  await attendre(() => p.lien.actions.length, 'liste');
  for (const confirme of [undefined, false, 'oui', 1]) assert.equal((await action(port, { nom: 'v_self_destruct', confirme })).json.statut, 'CONFIRMATION_REQUISE');
  assert.equal(sim.recues.length, 0);
  assert.equal((await action(port, { nom: 'v_self_destruct', confirme: true })).json.statut, 'OK');
});

test('sans appui, le panneau ne déclenche rien', async (t) => {
  const { sim, p } = await monter(t);
  let n = 0;
  p.lien.on('trame', () => n++);
  await attendre(() => n > 15, 'plusieurs trames');
  assert.deepEqual(sim.recues, []);
});

test('phrase fausse : une seule tentative, puis reprise avec la bonne', async (t) => {
  const { sim, p, port } = await monter(t, { phrase: 'mauvaise' });
  await attendre(() => p.lien.etat === 'phrase-refusee', 'refus');
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(sim.appels, 1, 'aucune rafale de phrases fausses');
  assert.equal((await requete(port, '/api/phrase', { methode: 'POST', corps: { phrase: ' secret ' } })).code, 200);
  await attendre(() => p.lien.etat === 'connecte', 'connexion');
  sim.regenerer('nouvelle');
  await attendre(() => p.lien.etat === 'phrase-refusee', 'phrase régénérée');
  assert.equal(p.lien.actions.length, 0);
});

test('phrase absente côté panneau ou côté jeu', async (t) => {
  const { sim, p } = await monter(t, { phrase: '', sim: { sansPhrase: true } });
  assert.equal(p.lien.etat, 'sans-phrase');
  assert.equal(sim.appels, 0);
  p.lien.changerPhrase('secret');
  await attendre(() => p.lien.etat === 'attente-phrase-jeu', 'attente');
  sim.sansPhrase = false;
  await attendre(() => p.lien.etat === 'connecte', 'reprise seule');
  for (const x of ['', ' a', 'é', 'a\nb', 'x'.repeat(129)]) assert.equal(phraseValide(x), false, JSON.stringify(x));
  for (const x of ['a', 'My Secret 123', 'x'.repeat(128)]) assert.equal(phraseValide(x), true);
});

test('jeu fermé puis relancé, et flux muet : reconnexion automatique', async (t) => {
  const { sim, p, port } = await monter(t);
  await attendre(() => p.lien.etat === 'connecte', 'connexion');
  sim.muet = true;
  await attendre(() => p.lien.etat !== 'connecte', 'silence détecté');
  sim.muet = false;
  await attendre(() => p.lien.etat === 'connecte', 'reprise après silence');
  await sim.fermer();
  await attendre(() => p.lien.etat === 'hors-ligne', 'jeu fermé');
  assert.equal((await action(port, { nom: 'v_lights' })).json.statut, 'NON_CONNECTE');
  const sim2 = await demarrerSimulateur({ phrase: 'secret', port: sim.port });
  t.after(() => sim2.fermer());
  await attendre(() => p.lien.etat === 'connecte', 'reprise après relance');
});

test('liste vide avant l\'entrée dans l\'univers, puis remplie', async (t) => {
  const { sim, p } = await monter(t, { sim: { actions: [] } });
  await attendre(() => p.lien.etat === 'connecte', 'connexion');
  assert.equal(p.lien.actions.length, 0);
  sim.actions = CATALOGUE;
  await attendre(() => p.lien.actions.length === 191, 'liste remplie');
});

// ---------- Sécurité ----------

test('un autre site ou un autre nom d\'hôte ne peut rien déclencher', async (t) => {
  const { sim, p, port } = await monter(t);
  await attendre(() => p.lien.actions.length, 'liste');
  const c = { nom: 'v_lights' };
  assert.equal((await action(port, c, { origin: 'https://exemple.com' })).code, 403);
  assert.equal((await action(port, c, { 'sec-fetch-site': 'cross-site' })).code, 403);
  assert.equal((await action(port, c, { host: 'pirate.exemple:80' })).code, 403);
  assert.equal((await action(port, c, { 'content-type': 'text/plain' })).code, 400);
  assert.equal((await requete(port, '/api/flux', { entetes: { host: 'pirate.exemple' } })).code, 403);
  assert.equal(sim.recues.length, 0);
  assert.equal((await action(port, c, { origin: `http://127.0.0.1:${port}` })).json.statut, 'OK');
});

test('fichiers : seul le dossier public est servi', async (t) => {
  const { port } = await monter(t);
  for (const f of ['/', '/infos.html', '/infos.js', '/infos.css', '/commun.js', '/bord.html', '/deck.js', '/disposition.js', '/pictos.js', '/appui.js', '/theme.css', '/reglages.js', '/i', '/spectre-orga.apk']) assert.equal((await requete(port, f)).code, 200, f);
  for (const f of ['/../serveur.js', '/..%2fserveur.js', '/config.local.json', '/serveur.js', '/lib/jeu.js', '/version.json', '/miseajour/prete.json']) assert.equal((await requete(port, f)).code, 404, f);
});

test('tablette : code exigé, essais limités, jeton requis', () => {
  const a = new Acces({ reseau: true, blocageMs: 50 });
  const distante = (cookie) => ({ socket: { remoteAddress: '192.168.1.50' }, headers: { cookie } });
  assert.match(a.code, /^\d{6}$/);
  assert.equal(a.autorise(distante()), false);
  const faux = a.code === '000000' ? '111111' : '000000';
  assert.equal(a.appairer(''), null); assert.equal(a.appairer('é'.repeat(6)), null);
  const jeton = a.appairer(a.code);
  assert.equal(a.autorise(distante(`panneau=${jeton}`)), true);
  assert.equal(a.autorise(distante(`panneau=${'0'.repeat(64)}`)), false);
  for (let i = 0; i < 5; i++) a.appairer(faux);
  assert.equal(a.appairer(a.code), null, 'bloqué après 5 échecs');
  assert.equal(new Acces({}).appairer('000000'), null, 'aucun appairage hors mode réseau');
});

test('appareils : code à usage unique, mémoire entre deux lancements, oubli', (t) => {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'spectre-')), fichier = path.join(dossier, 'appareils.json');
  t.after(() => fs.rmSync(dossier, { recursive: true }));
  const req = (jeton) => ({ socket: { remoteAddress: '192.168.1.50' }, headers: { cookie: `panneau=${jeton}` } });
  const a = new Acces({ reseau: true, fichier });
  a.fermerCode();
  assert.equal(a.appairer('000000'), null, 'sans code ouvert, personne n’entre');
  const { code } = a.ouvrirCode();
  const jeton = a.appairer(code, 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0)');
  assert.ok(a.autorise(req(jeton)));
  assert.equal(a.appairer(code), null, 'un code ne sert qu’une fois');
  a.ouvrirCode(-1);
  assert.equal(a.appairer(a.code), null, 'code périmé');
  assert.ok(!fs.readFileSync(fichier, 'utf8').includes(jeton), 'seule l’empreinte est gardée sur le PC');

  const b = new Acces({ reseau: true, fichier });
  assert.equal(b.appareils[0].nom, 'iPhone');
  assert.ok(b.autorise(req(jeton)), 'reconnu après relance');
  b.reseau = false;
  assert.equal(b.autorise(req(jeton)), false, 'accès coupé');
  b.reseau = true;
  assert.ok(b.oublier(b.appareils[0].id));
  assert.equal(new Acces({ reseau: true, fichier }).autorise(req(jeton)), false, 'oublié pour de bon');
});

test('dossier du jeu : réglage, puis journal du lanceur, sans se tromper de version', (t) => {
  const { dossierJeu } = require('./lib/dossier'), base = fs.mkdtempSync(path.join(os.tmpdir(), 'spectre-'));
  t.after(() => fs.rmSync(base, { recursive: true }));
  fs.mkdirSync(path.join(base, 'rsilauncher/logs'), { recursive: true });
  fs.writeFileSync(path.join(base, 'rsilauncher/logs/log.log'), ['G:\\\\vieux\\\\StarCitizen\\\\LIVE', 'C:\\\\Mes jeux\\\\StarCitizen\\\\LIVE', 'C:\\\\Mes jeux\\\\StarCitizen\\\\PTU'].map((d) => `{ "t": "Launching from (${d})" }`).join('\n'));
  const chercher = (config, existants) => dossierJeu(config, { env: { APPDATA: base }, maison: base, existe: (d) => existants.includes(d) });
  const live = 'C:\\Mes jeux\\StarCitizen\\LIVE', vieux = 'G:\\vieux\\StarCitizen\\LIVE';
  assert.equal(chercher({}, [live, vieux]), live, 'le plus récent');
  assert.equal(chercher({}, [vieux]), vieux, 'un dossier disparu est ignoré');
  assert.equal(chercher({ dossierJeu: 'D:\\choisi' }, ['D:\\choisi', live]), 'D:\\choisi');
  assert.equal(chercher({}, []), undefined);
});

test('QR code : octets et dessin conformes', () => {
  const { qr, qrSvg } = require('./lib/qr');
  const m = qr('http://192.168.1.97:8642/a#123456');
  assert.equal(m.length, 29);
  // Empreinte d'un dessin relu par un vrai lecteur (OpenCV).
  assert.equal(require('node:crypto').createHash('sha256').update(m.map((l) => l.map(Number).join('')).join('')).digest('hex').slice(0, 16), 'e1413e4acc6611b6');
  assert.equal(qrSvg('abc').taille, 29);
  assert.throws(() => qr('x'.repeat(107)));
});

const ip = adressesLocales()[0];
test('tablette : parcours complet par l\'adresse réseau du PC', { skip: !ip && 'aucun réseau local' }, async (t) => {
  const { sim, p, port } = await monter(t, { reseau: true });
  await attendre(() => p.lien.actions.length, 'liste');
  const poste = (chemin, corps, entetes) => requete(port, chemin, { methode: 'POST', corps, entetes, hote: ip });
  assert.equal((await requete(port, '/', { hote: ip })).code, 200, 'la page de saisie du code est accessible');
  assert.equal((await poste('/api/action', { nom: 'v_lights' })).code, 401);
  assert.equal((await requete(port, '/api/flux', { hote: ip })).code, 401);
  assert.equal((await poste('/api/appairer', { code: p.acces.code === '123456' ? '654321' : '123456' })).code, 403);
  assert.equal(sim.recues.length, 0);
  const r = await poste('/api/appairer', { code: p.acces.code });
  assert.equal(r.code, 200);
  assert.match(r.entetes['set-cookie'][0], /HttpOnly; SameSite=Strict/);
  const cookie = r.entetes['set-cookie'][0].split(';')[0];
  assert.equal((await poste('/api/action', { nom: 'v_lights' }, { cookie })).json.statut, 'OK');
  assert.equal((await poste('/api/phrase', { phrase: 'x' }, { cookie })).code, 403, 'la phrase secrète ne se règle que depuis le PC');
});

test('appareils : ouvrir l’accès, associer, retirer, couper, depuis le PC seulement', { skip: !ip && 'aucun réseau local' }, async (t) => {
  const { p, port } = await monter(t);
  const pc = (chemin, corps) => requete(port, chemin, corps ? { methode: 'POST', corps } : {}).then((r) => r.json);
  const loin = (chemin, { corps, cookie } = {}) => requete(port, chemin, { hote: ip, methode: corps ? 'POST' : 'GET', corps, entetes: cookie ? { cookie } : {} });
  assert.deepEqual([(await pc('/api/appareils')).reseau, (await pc('/api/appareils')).qr], [false, null]);
  const e = await pc('/api/reseau', { actif: true });
  assert.ok(e.reseau && e.adresses.includes(`http://${ip}:${port}`) && e.qr.taille > 20);
  assert.deepEqual([e.qr, e.installer], ['a', 'i'].map((x) => require('./lib/qr').qrSvg(`${e.adresses[0]}/${x}#${e.code}`)), 'un QR code pour associer, un pour installer');
  assert.equal((await loin('/a')).code, 200, 'l’adresse courte du QR code répond');
  assert.equal((await loin('/api/moi')).code, 401);
  const cookie = (await loin('/api/appairer', { corps: { code: e.code } })).entetes['set-cookie'][0].split(';')[0];
  assert.equal((await loin('/api/moi', { cookie })).code, 200);
  for (const [chemin, corps] of [['/api/appareils'], ['/api/reseau', { actif: true }], ['/api/code', {}], ['/api/oublier', { id: 'x' }], ['/api/maj', { installer: true }]]) assert.equal((await loin(chemin, { corps, cookie })).code, 403, chemin);
  const apres = await pc('/api/appareils');
  assert.deepEqual([apres.code, apres.appareils.length], [null, 1], 'le code a servi');
  // Icône d'iPhone ou d'iPad : une mémoire neuve entre avec la clé, autant de fois qu'il faut, jusqu'à « Retirer ».
  assert.equal((await loin('/api/icone', { corps: {} })).code, 401, 'pas de clé sans association');
  assert.equal((await requete(port, '/api/icone', { methode: 'POST', corps: {} })).code, 400, 'inutile sur le PC');
  const { cle } = (await loin('/api/icone', { corps: {}, cookie })).json, entrer = (c) => loin('/api/entrer', { corps: { cle: c } });
  for (const c of [undefined, '', 12, '0'.repeat(64), e.code]) assert.equal((await entrer(c)).code, 403, String(c));
  for (let i = 0; i < 2; i++) { const r = await entrer(cle); assert.match(r.entetes['set-cookie'][0], /HttpOnly; SameSite=Strict/); assert.equal((await loin('/api/moi', { cookie: r.entetes['set-cookie'][0].split(';')[0] })).code, 200); }
  assert.equal((await pc('/api/appareils')).appareils.length, 1, 'l’icône n’est pas un deuxième appareil');
  await pc('/api/oublier', { id: apres.appareils[0].id });
  assert.equal((await loin('/api/moi', { cookie })).code, 401);
  assert.equal((await entrer(cle)).code, 403, 'retiré : son icône n’entre plus');
  await pc('/api/reseau', { actif: false });
  await assert.rejects(loin('/'), /ECONNREFUSED|ETIMEDOUT|ECONNRESET/);
  assert.equal(p.partage.actif, false);
});

test('recherche du PC sur le réseau : répond au bon appel, et à rien d’autre', async (t) => {
  const { Reseau, APPEL } = require('./lib/reseau'), dgram = require('node:dgram');
  const r = new Reseau({ creerServeur: () => http.createServer(), adresses: () => [] }), port = 20000 + process.pid % 20000;
  await r.ouvrir(port);
  const s = dgram.createSocket('udp4'), recus = [];
  s.on('message', (m) => recus.push(JSON.parse(m)));
  t.after(async () => { s.close(); await r.fermer(); });
  s.send('autre chose', port, '127.0.0.1');
  s.send(APPEL, port, '127.0.0.1');
  await attendre(() => recus.length, 'réponse');
  await new Promise((ok) => setTimeout(ok, 50));
  assert.deepEqual(recus, [{ appli: 'spectre-orga', nom: os.hostname(), port }]);
});

// ---------- Mises à jour, contre un faux GitHub ----------

const { MiseAJour, plusRecente } = require('./lib/miseajour');

async function fauxGitHub(t, { version = '1.2.0', contenu = Buffer.from('installateur '.repeat(9000)), ...reste } = {}) {
  const g = { version, contenu, demandes: [], publique: true, sha: null, site: null, ...reste };
  const s = http.createServer((req, res) => {
    g.demandes.push(req.url);
    const nom = (fin) => `Spectre-ORGA-${g.version}-${fin}`, base = `http://127.0.0.1:${s.address().port}`;
    if (!g.publique) { res.writeHead(404); return res.end('{}'); }
    if (req.url === '/repos/moi/appli/releases/latest') {
      const digest = `sha256:${g.sha ?? require('node:crypto').createHash('sha256').update(g.contenu).digest('hex')}`;
      return res.end(JSON.stringify({ tag_name: `v${g.version}`, assets: ['Windows.exe', 'Android.apk'].map((f) => ({ name: nom(f), size: g.contenu.length, digest, browser_download_url: `${g.site ?? base}/moi/appli/releases/download/v${g.version}/${nom(f)}` })) }));
    }
    res.end(g.contenu);
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  t.after(() => { s.close(); s.closeAllConnections(); });
  const dossier = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'spectre-maj-')), 'miseajour'), lances = [];
  t.after(() => fs.rmSync(path.dirname(dossier), { recursive: true, force: true }));
  const url = `http://127.0.0.1:${s.address().port}`;
  const creer = (opt) => new MiseAJour({ version: '1.1.0', depot: 'moi/appli', dossier, installable: true, api: url, site: url, delaiMs: 1000, lancer: async (exe, args) => { lances.push([path.basename(exe), ...args]); }, ...opt });
  return { g, creer, dossier, lances, url };
}

test('versions : comparées par nombre, et partout les mêmes', () => {
  assert.deepEqual([['1.10.0', '1.9.9'], ['v1.1.0', '1.1.0'], ['1.0.9', '1.1.0'], ['2.0.0', '1.99.99'], ['n’importe quoi', '1.0.0']].map(([a, b]) => plusRecente(a, b)), [true, false, false, true, false]);
  const lire = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), { version, apk } = require('./version.json');
  if (!fs.existsSync(path.join(__dirname, '../applis'))) return; // copie installée
  assert.equal(JSON.parse(lire('applis/bureau/tauri.conf.json')).version, version);
  assert.match(lire('applis/bureau/Cargo.toml'), new RegExp(`^version = "${version}"`, 'm'));
  assert.ok(!plusRecente(apk, version), 'l’appli Android n’est pas en avance');
});

test('mise à jour : cherche, vérifie, télécharge, installe une fois', async (t) => {
  const { g, creer, dossier, lances } = await fauxGitHub(t), m = creer(), etats = [];
  m.on('etat', () => etats.push(m.etat));
  await m.chercher();
  assert.deepEqual([...new Set(etats)], ['cherche', 'telecharge', 'prete']);
  assert.deepEqual([m.resume().nouvelle, m.android.endsWith('/v1.2.0/Spectre-ORGA-1.2.0-Android.apk')], ['1.2.0', true]);
  assert.deepEqual(fs.readdirSync(dossier).sort(), ['Spectre-ORGA-1.2.0-Windows.exe', 'prete.json']);
  const avant = g.demandes.length;
  await m.chercher();
  assert.equal(g.demandes.length, avant + 1, 'déjà téléchargée : pas une deuxième fois');

  // PC éteint entre-temps : au lancement suivant, la version prête se pose sans rien demander à GitHub.
  const n = creer();
  assert.equal(await n.installer({ relancer: true, seul: true }), true);
  assert.deepEqual(lances, [['Spectre-ORGA-1.2.0-Windows.exe', '/S', '/RELANCER']]);
  // L'installation n'a pas abouti : jamais de boucle, le joueur décide.
  const o = creer();
  assert.equal(await o.installer({ relancer: true, seul: true }), false);
  await o.chercher();
  assert.equal(o.etat, 'echec');
  assert.equal(await o.installer({ relancer: true }), true);
  assert.equal(lances.length, 2);
  // Une version encore plus récente repart de zéro.
  g.version = '1.3.0';
  const p = creer(); await p.chercher();
  assert.deepEqual([p.etat, p.lirePrete().version, p.lirePrete().essayee], ['prete', '1.3.0', false]);
  // Mise à jour réussie : le ménage est fait.
  creer({ version: '1.3.0' }).nettoyer();
  assert.equal(fs.existsSync(dossier), false);
});

test('mise à jour : jamais un fichier douteux, plus ancien ou venu d’ailleurs', async (t) => {
  const { g, creer, dossier, lances } = await fauxGitHub(t);
  const essai = async (opt, reglage) => { Object.assign(g, { version: '1.2.0', publique: true, sha: null, site: null }, reglage); const m = creer(opt); await m.chercher(); return m; };
  assert.equal((await essai({}, { publique: false })).etat, 'absente', 'dépôt privé ou rien de publié');
  assert.equal((await essai({}, { version: '1.0.0' })).etat, 'a-jour');
  assert.equal((await essai({}, { version: '1.1.0' })).etat, 'a-jour');
  const faux = await essai({}, { sha: 'a'.repeat(64) });
  assert.deepEqual([faux.etat, fs.readdirSync(dossier), await faux.installer({ relancer: true })], ['refusee', [], false], 'empreinte différente');
  const ailleurs = await essai({}, { site: 'https://exemple.com' });
  assert.deepEqual([ailleurs.etat, ailleurs.android], ['disponible', null], 'adresse hors du dépôt ignorée');
  assert.equal((await essai({ installable: false })).etat, 'disponible', 'copie de travail : signalée, pas remplacée');
  assert.equal((await essai({ auto: false })).etat, 'disponible', 'automatique coupé : rien n’est téléchargé');
  assert.equal((await essai({ api: 'http://127.0.0.1:9' })).etat, 'erreur');
  const m = await essai({});
  assert.equal(m.etat, 'prete');
  fs.appendFileSync(path.join(dossier, 'Spectre-ORGA-1.2.0-Windows.exe'), 'x');
  assert.equal(await m.installer({ relancer: true }), false, 'fichier modifié sur le disque');
  assert.deepEqual(lances, []);
});

test('mise à jour : réglée depuis le PC, posée quand plus personne ne regarde', async (t) => {
  const { creer, lances } = await fauxGitHub(t), maj = creer(), dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'spectre-')), fichierConfig = path.join(dossier, 'config.json');
  t.after(() => fs.rmSync(dossier, { recursive: true }));
  let arrets = 0;
  const { p, port, sim } = await monter(t, { maj, fichierConfig, delaiMaj: 300, surVide: () => { arrets++; } });
  const poste = (corps) => requete(port, '/api/maj', { methode: 'POST', corps });
  assert.equal((await requete(port, '/telecharger')).entetes.location, '/spectre-orga.apk', 'rien de public : l’appli vient du PC');
  assert.equal((await requete(port, '/lien-android')).json.lien, '/spectre-orga.apk');
  const flux = http.get({ host: '127.0.0.1', port, path: '/api/flux' }), recus = []; // une page ouverte
  flux.on('response', (r) => r.on('data', (d) => recus.push(String(d)))); flux.on('error', () => {});
  t.after(() => flux.destroy());
  assert.equal((await poste({ auto: false })).json.auto, false);
  assert.equal(JSON.parse(fs.readFileSync(fichierConfig, 'utf8')).majAuto, false, 'choix retenu');
  await poste({ auto: true });
  await attendre(() => maj.etat === 'prete', 'téléchargement');
  assert.ok(recus.join('').includes('"etat":"prete"'), 'la page est prévenue');
  assert.match((await requete(port, '/telecharger')).entetes.location, /releases\/download\/v1\.2\.0\/Spectre-ORGA-1\.2\.0-Android\.apk$/, 'publique : l’appli vient de GitHub');
  assert.equal((await requete(port, '/lien-android')).json.lien, (await requete(port, '/telecharger')).entetes.location, 'même fichier, sans détour par le PC');
  await new Promise((ok) => setTimeout(ok, 1500));
  assert.deepEqual([lances, arrets], [[], 0], 'jamais pendant qu’une page est ouverte');
  flux.destroy();
  await new Promise((ok) => setTimeout(ok, 1800));
  assert.deepEqual([lances, arrets], [[], 0], 'ni pendant que le jeu tourne');
  await sim.fermer();
  await attendre(() => arrets === 1, 'arrêt', 6000);
  assert.deepEqual(lances, [['Spectre-ORGA-1.2.0-Windows.exe', '/S']], 'posée sans rouvrir l’appli');
  assert.equal(p.lien.etat, 'hors-ligne');
});

test('sans mode tablette, le panneau est injoignable depuis le réseau', { skip: !ip && 'aucun réseau local' }, async (t) => {
  const { port } = await monter(t);
  await assert.rejects(requete(port, '/', { hote: ip }), /ECONNREFUSED|ETIMEDOUT/);
});

// ---------- Carrière et session ----------

const { Analyse, Journaux } = require('./lib/journaux');
const { Suivi } = require('./lib/suivi');
const { nomVaisseau, nomLieu, nomCible } = require('./lib/noms');
const os = require('node:os');

const MOI = '100000000001', AUTRE = '200000000002';
const L = (h, s) => `<2026-11-20T${h}.000Z> [Notice] ${s}`;
const JOURNAL = [
  L('10:00:00', `<AccountLoginCharacterStatus_Character> Character: createdAt 1 - updatedAt 2 - geid ${MOI} - accountId 3 - name Pilote - state STATE_CURRENT`),
  L('10:01:00', '<RequestLocationInventory> Player[Pilote] requested inventory for Location[Nyx_Levski] [x]'),
  L('10:02:00', '<RequestLocationInventory> Player[Pilote] requested inventory for Location[Nyx_Levski] [x]'),
  L('10:03:00', '<SHUDEvent_OnNotification> Added notification "Nouvelle mission :  <EM4>[BP]</EM4> Vaisseau en détresse <EM4>300 exp.</EM4>: " [1] to queue. New queue size: 1, MissionId: [aaaa-1], ObjectiveId: [] [x]'),
  L('10:10:00', `<Player Selected Quantum Target - Local> [ItemNavigation][CL][1] | NOT AUTH | MISC_Hull_B_300000000003[300000000003]|CSCItemNavigation::OnPlayerSelectedQuantumTarget|Player has selected point LOC_rs_ext_stan-magnus_jp1 as their destination`),
  L('10:12:00', '<Quantum Drive Arrived - Arrived at Final Destination> [ItemNavigation][CL][1] | NOT AUTH | MISC_Hull_B_300000000003[300000000003]|CSCItemNavigation::OnQuantumDriveArrived|x'),
  L('10:12:30', '<Quantum Drive Arrived - Arrived at Final Destination> [ItemNavigation][CL][1] | NOT AUTH | ARGO_RAFT_400000000004[400000000004]|CSCItemNavigation::OnQuantumDriveArrived|x'),
  L('10:15:00', `<Vehicle Control Flow> CVehicleMovementBase::ClearDriver: Local client node [${MOI}] releasing control token for 'MISC_Hull_B_300000000003' [300000000003] [x]`),
  L('10:20:00', `<EndMission> Ending mission for player. MissionId[aaaa-1] Player[Pilote] PlayerId[${MOI}] CompletionType[Complete] Reason[x] [x]`),
  L('10:20:01', '<SHUDEvent_OnNotification> Added notification "Attribué 50250 aUEC: " [2] to queue. New queue size: 2, MissionId: [0], ObjectiveId: [] [x]'),
  L('10:30:00', `<Vehicle Destroyed> Vehicle 'MISC_Hull_B_300000000003' [300000000003] class 'MISC_Hull_B' (owner player [${MOI}], driver [0]) destroyed: reason [Collision] level [0] -> [2] flags [1] killer 'x' [1]`),
  L('10:31:00', `<Vehicle Destroyed> Vehicle 'ARGO_RAFT_400000000004' [400000000004] class 'ARGO_RAFT' (owner player [${AUTRE}], driver [0]) destroyed: reason [Combat] level [0] -> [2] flags [1] killer 'x' [1]`),
  L('10:40:00', '<CEntityComponentShopUIProvider::SendShopBuyRequest> Sending SShopBuyRequest - playerId[1] shopId[1] shopName[S] kioskId[1] client_price[105.000000] itemClassGUID[g] itemName[Drink] quantity[15]  [x]'),
  L('10:40:01', '<CEntityComponentShopUIProvider::RmShopFlowResponse> Received ShopFlowResponse - playerId[1] result[Success] type[Buying] [x]'),
  L('10:41:00', '<CEntityComponentShopUIProvider::SendShopBuyRequest> Sending SShopBuyRequest - playerId[1] shopId[1] shopName[S] kioskId[1] client_price[999.000000] itemClassGUID[g] itemName[Drink] quantity[1]  [x]'),
  L('10:41:01', '<CEntityComponentShopUIProvider::RmShopFlowResponse> Received ShopFlowResponse - playerId[1] result[InsufficientFunds] type[Buying] [x]'),
  L('10:50:00', '<CEntityComponentCommodityUIProvider::SendCommoditySellRequest> Sending SShopCommoditySellRequest - playerId[1] shopId[1] shopName[S] kioskId[1] amount[200480.000000] resourceGUID[g] autoLoading[0] quantity[56] [x]'),
  '<2026-11-20T11:00:00.000Z> une ligne sans intérêt',
].join('\n') + '\n';

test('journaux : seules les actions du joueur comptent', () => {
  const a = new Analyse();
  for (const l of JOURNAL.trim().split('\n')) a.ligne(l);
  const r = a.resultat({ complet: true });
  assert.deepEqual([r.reussies, r.sauts, r.gains, r.achats, r.fret], [1, 1, 50250, 105, 200480], 'ni le saut d’un autre, ni l’achat refusé');
  assert.deepEqual(r.contrats, { 'Vaisseau en détresse': 1 });
  assert.deepEqual(r.causes, { Collision: 1 }, 'pas la perte d’un autre joueur');
  assert.deepEqual(r.lieux, { Levski: 1 }, 'deux ouvertures d’inventaire = un seul passage');
  assert.deepEqual(r.vaisseaux, { 'MISC Hull B': 1 });
  assert.equal(r.fin - r.debut, 3600000);
  assert.ok(r.journal.some((e) => e.texte === 'Saut vers Porte Stanton-Magnus'));
  assert.ok(!JSON.stringify(r).includes(MOI), 'aucun identifiant de compte conservé');
});

test('journaux : lecture au fil de l’eau, nouvelle session, cache, sans rien écrire chez le jeu', async (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'journaux-')), jeu = path.join(d, 'LIVE'), cache = path.join(d, 'cache.json');
  fs.mkdirSync(path.join(jeu, 'logbackups'), { recursive: true });
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  fs.writeFileSync(path.join(jeu, 'logbackups', 'Game Build(1) 20 Nov 26.log'), JOURNAL);
  fs.writeFileSync(path.join(jeu, 'logbackups', 'PSOCacheGen Build(1).log'), JOURNAL);
  const fichier = path.join(jeu, 'Game.log'), coupe = JOURNAL.indexOf('CompletionType');
  fs.writeFileSync(fichier, JOURNAL.slice(0, coupe)); // ligne à moitié écrite
  const avant = fs.readdirSync(jeu, { recursive: true }).length;
  const j = new Journaux({ dossier: jeu, cache, intervalle: 15 });
  t.after(() => j.arreter());
  j.demarrer();
  await attendre(() => j.pret, 'première lecture');
  assert.deepEqual(j.etat().sessions.map((s) => s.reussies).sort(), [0, 1]);
  fs.appendFileSync(fichier, JOURNAL.slice(coupe));
  await attendre(() => j.etat().sessions.every((s) => s.reussies === 1), 'suite de la ligne coupée');
  fs.writeFileSync(fichier, JOURNAL.split('\n').slice(0, 3).join('\n') + '\n'); // le jeu redémarre
  await attendre(() => j.etat().sessions.some((s) => s.reussies === 0), 'nouveau journal');
  assert.equal(fs.readdirSync(jeu, { recursive: true }).length, avant);
  assert.equal(Object.keys(new Journaux({ dossier: jeu, cache }).archives).length, 1, 'archive relue depuis le cache');
});

test('suivi : distance, temps et records, sans compter les coupures', () => {
  const s = new Suivi(), T = (speed, etat = 'IDLE', solde = 10) => ({ game: { state: 'IN_GAME' }, actor: { state: { uec_balance: solde } }, vehicle: { state: { name: 'Test', flight: { instruments: { speed, g_meter: { current: 2 } } }, quantum_travel: { state: etat } } } });
  s.trame(T(100), 1000); s.trame(T(100), 1500); s.trame(T(100), 2000);
  s.trame(T(100), 62000); // une minute de coupure : une seconde au plus
  assert.equal(s.session.vol, 2000);
  assert.equal(s.session.distance, 200);
  s.trame(T(1e8, 'TRAVELING'), 62500); s.trame(T(50, 'COOLDOWN', 25), 63000);
  assert.equal(s.session.sauts, 1);
  assert.equal(s.session.vitesseMax, 100, 'le quantum ne compte pas comme record');
  assert.equal(s.session.soldes.at(-1)[1], 25);
  s.trame(T(50, 'COOLDOWN', 0), 63000);
  assert.equal(s.session.soldes.at(-1)[1], 25, 'solde 0 : pas encore reçu, pas une perte');
  s.trame({ game: { state: 'FRONT_END' } }, 64000);
  assert.equal(s.session.fin, 63000);
  s.trame(T(10), 63000 + 31 * 60000);
  assert.equal(s.session.sauts, 0, 'nouvelle session après une longue pause');
  assert.equal(s.total.vitesseMax, 100, 'les records restent');
});

test('noms lisibles', () => {
  assert.equal(nomVaisseau('MISC_Prospector_BTALA'), 'MISC Prospector');
  assert.equal(nomVaisseau('DRAK_Cutlass_Black'), 'Drake Cutlass Black');
  assert.equal(nomLieu('RR_MIC_L2'), 'MIC-L2');
  assert.equal(nomLieu('location_ht_a_001 (Shubin Hub EBN-082)'), 'Shubin Hub EBN-082');
  assert.equal(nomCible('LOC_RR_S4_L2'), 'MIC-L2');
  assert.equal(nomCible('990386686417'), '', 'un code muet ne s’affiche pas');
});

test('carrière : servie au PC, protégée par le code sur le réseau', async (t) => {
  const { port } = await monter(t, { reseau: true });
  const r = await requete(port, '/api/carriere');
  assert.equal(r.code, 200);
  assert.deepEqual(r.json.sessions, []);
  const ip = adressesLocales()[0];
  if (ip) assert.equal((await requete(port, '/api/carriere', { hote: ip })).code, 401);
});

test('serveur discret : s’arrête à la demande du PC, jamais depuis le réseau ni un autre site', async (t) => {
  let arrets = 0;
  const { port } = await monter(t, { reseau: true, surVide: () => { arrets++; } });
  const demander = (opt) => requete(port, '/api/quitter', { methode: 'POST', corps: {}, ...opt });
  assert.equal((await demander({ entetes: { origin: 'http://exemple.com' } })).code, 403);
  const ip = adressesLocales()[0];
  if (ip) assert.equal((await demander({ hote: ip })).code, 401);
  assert.equal(arrets, 0);
  assert.equal((await demander()).code, 200);
  await attendre(() => arrets === 1, 'arrêt');
  const normal = await monter(t);
  assert.equal((await requete(normal.port, '/api/quitter', { methode: 'POST', corps: {} })).code, 403, 'un panneau avec fenêtre reste maître de son arrêt');
});
