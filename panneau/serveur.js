'use strict';
// Panneau de bord Star Citizen : passerelle entre le jeu et le navigateur.
//   node serveur.js            accès depuis ce PC uniquement
//   node serveur.js --reseau   ouvre l'accès aux autres appareils pour cette fois, code affiché ici
//   node serveur.js --demo     sans le jeu, avec un vaisseau simulé (--a-pied : sans vaisseau)
//   node serveur.js --discret  sans fenêtre, s'arrête seul quand plus aucune page n'est ouverte
// PANNEAU_DONNEES : dossier des réglages et historiques (par défaut, celui du programme)

const http = require('node:http');
const net = require('node:net');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { LienJeu } = require('./lib/jeu');
const { Acces, SENSIBLES, adressesLocales, estLocal, jetonDe } = require('./lib/securite');
const { Reseau } = require('./lib/reseau');
const { qrSvg } = require('./lib/qr');
const { dossierJeu } = require('./lib/dossier');
const { Journaux } = require('./lib/journaux');
const { Suivi } = require('./lib/suivi');
const { MiseAJour } = require('./lib/miseajour');
const { version: VERSION, apk: APK, depot: DEPOT } = require('./version.json');

const PUBLIC = path.join(__dirname, 'public');
const DONNEES = process.env.PANNEAU_DONNEES || __dirname;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json; charset=utf-8', '.apk': 'application/vnd.android.package-archive' };
const ENVOI_MS = 100; // 10 rafraîchissements par seconde vers l'écran

const phraseValide = (p) => typeof p === 'string' && /^[\x21-\x7e]([\x20-\x7e]{0,126}[\x21-\x7e])?$/.test(p);

// Un an : l'appareil associé n'a plus besoin de code.
const retenu = (jeton) => ({ 'set-cookie': `panneau=${jeton}; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000` });

function lireConfig(fichier) {
  try { return JSON.parse(fs.readFileSync(fichier, 'utf8')); } catch { return {}; }
}

function creerPanneau({ urlJeu, phrase = '', reseau = false, demo = false, fichierConfig = null, fichierAppareils = null, delais, journaux = null, suivi = new Suivi(), surVide = null, maj = null, delaiMaj = 60000 } = {}) {
  const lien = new LienJeu({ url: urlJeu, phrase, delais });
  const acces = new Acces({ reseau, fichier: fichierAppareils });
  const partage = new Reseau({ creerServeur: () => nouveauServeur() });
  const clients = new Map(); // flux ouvert -> identifiant de l'appareil, null pour ce PC
  let port = 0;
  let derniere = null; // dernière trame reçue
  let recueA = 0;
  let contrat = null; // détails envoyés une seule fois par révision : on les garde
  let evenements = [];
  let aEnvoyer = false;
  let videDepuis = Date.now();
  const etatCarriere = () => journaux?.etat() ?? { pret: true, lus: 0, total: 0, revision: 0, sessions: [] };
  const avisCarriere = () => ({ pret: journaux ? journaux.pret : true, lus: journaux?.lus ?? 0, total: journaux?.total ?? 0, revision: journaux?.revision ?? 0 });

  const diffuser = (type, donnees) => {
    const bloc = `event: ${type}\ndata: ${JSON.stringify(donnees)}\n\n`;
    for (const c of clients.keys()) c.write(bloc);
  };
  const etatLien = () => ({ lien: lien.etat, demo });
  const etatMaj = () => ({ ...(maj?.resume() ?? { version: VERSION, etat: 'demo', auto: false, installable: false }), apk: APK });
  maj?.on('etat', () => diffuser('maj', etatMaj()));
  const listeActions = () => ({
    erreur: lien.actionsErreur,
    actions: lien.actions.map((a) => ({ nom: a.action_name, categorie: a.category, maintien: a.holdable, sensible: SENSIBLES.has(a.action_name) })),
  });

  lien.on('etat', () => {
    if (lien.etat !== 'connecte') { derniere = null; contrat = null; }
    diffuser('lien', etatLien());
  });
  lien.on('actions', () => diffuser('actions', listeActions()));
  lien.on('trame', (t) => {
    suivi.trame(t);
    const enCours = t.actor?.state?.tracked_contract;
    if (!enCours) contrat = null;
    else if (enCours.details) contrat = { revision: enCours.revision, ...enCours.details };
    if (t.events) evenements.push(...t.events.events.map((e) => e.type));
    derniere = { game: t.game, actor: t.actor, vehicle: t.vehicle?.state ?? null, weapons: t.weapons, turret: t.turret, force_feedback: t.force_feedback, contrat };
    recueA = Date.now();
    aEnvoyer = true;
  });

  const minuterie = setInterval(() => {
    if (!derniere) return;
    if (aEnvoyer) { diffuser('trame', { ...derniere, evenements, age: 0 }); evenements = []; aEnvoyer = false; }
    else if (Date.now() - recueA > 3000) diffuser('fige', { age: Date.now() - recueA });
  }, ENVOI_MS);

  for (const e of ['maj', 'progres']) journaux?.on(e, () => diffuser('carriere', avisCarriere()));
  const seconde = setInterval(() => {
    if (derniere && clients.size) diffuser('suivi', suivi.etat());
    if (clients.size) videDepuis = Date.now();
    // Une mise à jour prête n'attend qu'une minute sans personne, le jeu fermé.
    else if (surVide && Date.now() - videDepuis > (maj?.etat === 'prete' && maj.auto && lien.etat !== 'connecte' ? delaiMaj : 10 * 60000)) { videDepuis = Infinity; Promise.resolve(maj?.installer({ relancer: false, seul: true })).catch(() => {}).then(surVide); }
  }, 1000);

  const retenir = (reglage) => { if (fichierConfig) fs.writeFileSync(fichierConfig, JSON.stringify({ ...lireConfig(fichierConfig), ...reglage }, null, 2)); };

  async function partager(actif) {
    acces.reseau = actif;
    if (actif) { await partage.ouvrir(port); return; }
    acces.fermerCode();
    for (const [c, id] of clients) if (id) c.end();
    await partage.fermer();
  }

  function etatAppareils() {
    const code = acces.reseau && acces.code && Date.now() < acces.expire ? acces.code : null, adresses = [...partage.ecoutes.keys()];
    const qr = (page) => (code && adresses.length ? qrSvg(`http://${adresses[0]}:${port}/${page}#${code}`) : null);
    return {
      reseau: acces.reseau, code, reste: code && acces.expire !== Infinity ? acces.expire - Date.now() : null, souci: partage.souci,
      adresses: adresses.map((ip) => `http://${ip}:${port}`), qr: qr('a'), installer: qr('i'),
      appareils: acces.appareils.map(({ id, nom, depuis }) => ({ id, nom, depuis, ouvert: [...clients.values()].includes(id) })),
    };
  }

  const repondre = (res, code, corps, entetes = {}) => {
    res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...entetes });
    res.end(JSON.stringify(corps));
  };

  async function lireJson(req) {
    if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw new Error('JSON attendu');
    const parts = [];
    let n = 0;
    for await (const c of req) { n += c.length; if (n > 4096) throw new Error('requête trop grande'); parts.push(c); }
    const o = JSON.parse(Buffer.concat(parts).toString('utf8'));
    if (!o || typeof o !== 'object') throw new Error('objet attendu');
    return o;
  }

  async function traiter(req, res) {
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('x-spectre-orga', VERSION);
    res.setHeader('content-security-policy', "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    if (!acces.origineValide(req)) return repondre(res, 403, { erreur: 'Origine refusée' });
    const chemin = new URL(req.url, 'http://x').pathname;

    if (['GET', 'HEAD'].includes(req.method) && !chemin.startsWith('/api/')) {
      // L'appli Android vient de GitHub quand elle y est publique, sinon du PC : c'est le même fichier.
      // La page d'installation prend son adresse directe : passer par ce PC, non chiffré, fait refuser le fichier à certains navigateurs.
      if (chemin === '/lien-android') return repondre(res, 200, { lien: maj?.android ?? '/spectre-orga.apk' });
      if (chemin === '/telecharger') { res.writeHead(302, { location: maj?.android ?? '/spectre-orga.apk', 'cache-control': 'no-store' }); return res.end(); }
      const nom = { '/': 'index.html', '/a': 'associer.html', '/i': 'associer.html' }[chemin] ?? path.basename(chemin); // adresses courtes des QR codes : /a associe, /i installe
      const fichier = path.join(PUBLIC, nom);
      const type = TYPES[path.extname(nom)];
      if (!type || chemin.split('/').length > 2 || !fs.existsSync(fichier)) return repondre(res, 404, { erreur: 'Introuvable' });
      res.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache', ...(nom.endsWith('.apk') ? { 'content-length': fs.statSync(fichier).size, 'content-disposition': `attachment; filename="Spectre-ORGA-${APK}-Android.apk"` } : {}) });
      return req.method === 'HEAD' ? res.end() : fs.createReadStream(fichier).pipe(res);
    }

    if (req.method === 'POST' && chemin === '/api/appairer') {
      const jeton = acces.appairer((await lireJson(req)).code ?? '', req.headers['user-agent']);
      if (!jeton) return repondre(res, 403, { erreur: 'Code refusé : vérifiez-le sur le PC, il change toutes les 10 minutes. Après 5 erreurs, attendez une minute.' });
      return repondre(res, 200, { ok: true }, retenu(jeton));
    }

    // Sur iPhone et iPad, l'appli de l'écran d'accueil ne partage pas la mémoire de Safari : son icône entre avec la clé de l'appareil.
    if (req.method === 'POST' && chemin === '/api/entrer') {
      const { cle } = await lireJson(req);
      if (!acces.reseau || !acces.parJeton(cle)) return repondre(res, 403, { erreur: 'Cet appareil n’est plus associé.' });
      return repondre(res, 200, { ok: true }, retenu(cle));
    }

    if (!acces.autorise(req)) return repondre(res, 401, { erreur: 'Code requis' });

    if (req.method === 'GET' && chemin === '/api/flux') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      res.write(`retry: 1500\nevent: lien\ndata: ${JSON.stringify({ ...etatLien(), local: estLocal(req.socket.remoteAddress) })}\n\n`);
      res.write(`event: maj\ndata: ${JSON.stringify(etatMaj())}\n\n`);
      res.write(`event: actions\ndata: ${JSON.stringify(listeActions())}\n\n`);
      res.write(`event: suivi\ndata: ${JSON.stringify(suivi.etat())}\n\n`);
      res.write(`event: carriere\ndata: ${JSON.stringify(avisCarriere())}\n\n`);
      clients.set(res, estLocal(req.socket.remoteAddress) ? null : acces.appareil(req)?.id ?? null);
      res.on('close', () => clients.delete(res));
      return;
    }

    if (req.method === 'GET' && chemin === '/api/moi') return repondre(res, 200, { ok: true });
    // Clé à mettre dans l'icône : le jeton de cet appareil, que « Retirer » annule donc aussi.
    if (req.method === 'POST' && chemin === '/api/icone') {
      await lireJson(req);
      return acces.appareil(req) ? repondre(res, 200, { cle: jetonDe(req) }) : repondre(res, 400, { erreur: 'Inutile sur ce PC.' });
    }
    if (req.method === 'GET' && chemin === '/api/carriere') return repondre(res, 200, etatCarriere());

    if (req.method === 'POST' && chemin === '/api/action') {
      const { nom, maintien = 0, confirme = false } = await lireJson(req);
      const connue = lien.actions.find((a) => a.action_name === nom);
      if (!connue) return repondre(res, 200, { statut: lien.etat === 'connecte' ? 'UNKNOWN_ACTION' : 'NON_CONNECTE' });
      if (SENSIBLES.has(nom) && confirme !== true) return repondre(res, 200, { statut: 'CONFIRMATION_REQUISE' });
      const ms = Number.isFinite(maintien) ? Math.min(10000, Math.max(0, Math.round(maintien))) : 0;
      const r = await lien.trigger(nom, connue.holdable ? ms : 0);
      return repondre(res, 200, { statut: r.status, message: r.message });
    }

    // Gestion des autres appareils : depuis ce PC uniquement.
    if (['/api/appareils', '/api/reseau', '/api/code', '/api/oublier'].includes(chemin)) {
      if (!estLocal(req.socket.remoteAddress)) return repondre(res, 403, { erreur: 'Les appareils se gèrent depuis le PC de jeu.' });
      if (req.method === 'POST') {
        const corps = await lireJson(req);
        if (chemin === '/api/reseau') { await partager(corps.actif === true); retenir({ reseau: acces.reseau }); }
        if ((chemin === '/api/reseau' || chemin === '/api/code') && acces.reseau) acces.ouvrirCode();
        if (chemin === '/api/oublier' && acces.oublier(String(corps.id))) for (const [c, id] of clients) if (id === corps.id) c.end();
      } else if (chemin !== '/api/appareils') return repondre(res, 405, { erreur: 'Requête refusée' });
      return repondre(res, 200, etatAppareils());
    }

    if (req.method === 'POST' && chemin === '/api/maj') {
      if (!estLocal(req.socket.remoteAddress)) return repondre(res, 403, { erreur: 'Les mises à jour se règlent depuis le PC de jeu.' });
      const corps = await lireJson(req);
      if (!maj) return repondre(res, 400, { erreur: 'Pas de mise à jour en mode démo.' });
      if (typeof corps.auto === 'boolean') { retenir({ majAuto: corps.auto }); maj.regler(corps.auto); }
      if (corps.chercher === true) maj.chercher();
      if (corps.installer === true) {
        if (!maj.installable) return repondre(res, 400, { erreur: 'Cette copie ne se met pas à jour toute seule.' });
        if (!await maj.installer({ relancer: true })) return repondre(res, 400, { erreur: 'La mise à jour n’a pas pu démarrer. Réessayez dans un moment.' });
        if (surVide) setTimeout(surVide, 1500); // le temps que les pages l'affichent
      }
      return repondre(res, 200, etatMaj());
    }

    // Sans fenêtre à fermer, le serveur discret cède la place quand on le lui demande depuis ce PC.
    if (req.method === 'POST' && chemin === '/api/quitter') {
      if (!estLocal(req.socket.remoteAddress) || !surVide) return repondre(res, 403, { erreur: 'Refusé' });
      await lireJson(req);
      res.on('finish', surVide);
      return repondre(res, 200, { ok: true });
    }

    if (req.method === 'POST' && chemin === '/api/phrase') {
      if (!estLocal(req.socket.remoteAddress)) return repondre(res, 403, { erreur: 'La phrase secrète se règle depuis le PC de jeu.' });
      if (demo) return repondre(res, 400, { erreur: 'Inutile en mode démo.' });
      const p = String((await lireJson(req)).phrase ?? '').trim();
      if (!phraseValide(p)) return repondre(res, 400, { erreur: 'Phrase invalide : 1 à 128 caractères, sans accent.' });
      retenir({ phrase: p });
      lien.changerPhrase(p);
      return repondre(res, 200, { ok: true });
    }
    return repondre(res, 404, { erreur: 'Introuvable' });
  }

  const nouveauServeur = () => http.createServer((req, res) => {
    traiter(req, res).catch((e) => { if (!res.headersSent) repondre(res, 400, { erreur: e.message }); else res.end(); });
  });
  const serveur = nouveauServeur();

  return {
    lien, acces, serveur, partage,
    ecouter: async (voulu) => {
      await new Promise((ok, ko) => { serveur.once('error', ko); serveur.listen(voulu, '127.0.0.1', () => { serveur.off('error', ko); ok(); }); });
      port = serveur.address().port;
      if (reseau) await partager(true);
      lien.demarrer(); journaux?.demarrer(); maj?.demarrer();
      return port;
    },
    fermer: async () => {
      await partage.fermer();
      clearInterval(minuterie);
      clearInterval(seconde);
      journaux?.arreter(); maj?.arreter();
      suivi.enregistrer();
      lien.arreter();
      for (const c of clients.keys()) c.end();
      await new Promise((ok) => { serveur.close(ok); serveur.closeAllConnections(); });
    },
  };
}

// Windows accepte deux serveurs sur le même port s'ils n'écoutent pas la même adresse.
const dejaLance = (port) => new Promise((ok) => {
  const s = net.connect(port, '127.0.0.1');
  s.once('connect', () => { s.destroy(); ok(true); });
  s.once('error', () => ok(false));
});

async function remplacer(port) {
  const r = await fetch(`http://127.0.0.1:${port}/api/quitter`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).catch(() => null);
  for (let i = 0; r?.ok && i < 50; i++) {
    if (!await dejaLance(port)) return true;
    await new Promise((ok) => setTimeout(ok, 100));
  }
  return false;
}

async function principal() {
  const args = new Set(process.argv.slice(2));
  fs.mkdirSync(DONNEES, { recursive: true });
  const donnee = (nom) => path.join(DONNEES, nom);
  const fichierConfig = donnee('config.local.json');
  const config = lireConfig(fichierConfig);
  const demo = args.has('--demo');
  const reseau = args.has('--reseau');
  const port = Number(process.argv.find((x) => x.startsWith('--port='))?.slice(7)) || 8642;
  const occupe = `Le panneau tourne déjà : http://localhost:${port}\nFermez son autre fenêtre avant de changer de mode.`;
  if (await dejaLance(port) && !await remplacer(port)) { console.error(occupe); process.exit(1); }
  // Copie posée par l'installateur Windows : elle seule sait se remplacer.
  const discret = args.has('--discret'), installee = discret && process.platform === 'win32' && fs.existsSync(path.join(__dirname, '..', 'Désinstaller.exe'));
  const maj = demo ? null : new MiseAJour({ version: VERSION, depot: DEPOT, dossier: donnee('miseajour'), installable: installee, auto: config.majAuto !== false });
  // Version téléchargée la dernière fois, PC éteint avant de l'installer : on la pose maintenant, avant d'afficher quoi que ce soit.
  if (await maj?.installer({ relancer: true, seul: true })) { setTimeout(() => process.exit(0), 20000); return; } // l'installateur ferme l'appli puis la rouvre
  maj?.nettoyer();
  let urlJeu = `http://127.0.0.1:${config.portJeu || 2942}`;
  let phrase = config.phrase || '';
  let journaux = null;
  if (demo) {
    const simulateur = require('./simulateur');
    journaux = simulateur.carriereDemo();
    const sim = await simulateur.demarrerSimulateur({ phrase: 'demo', aPied: args.has('--a-pied') });
    urlJeu = `http://127.0.0.1:${sim.port}`;
    phrase = 'demo';
  }
  const jeu = demo ? null : dossierJeu(config);
  if (jeu) journaux = new Journaux({ dossier: jeu, cache: donnee('carriere.local.json') });
  journaux?.on('souci', (e) => console.error(`  Journaux du jeu : ${e.message}`));
  const suivi = new Suivi({ fichier: demo ? null : donnee('suivi.local.json') });
  const quitter = () => { suivi.enregistrer(); process.exit(0); };
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(s, quitter);
  const panneau = creerPanneau({ urlJeu, phrase, reseau: reseau || (config.reseau === true && !demo), demo, fichierConfig: demo ? null : fichierConfig, fichierAppareils: demo ? null : donnee('appareils.local.json'), journaux, suivi, surVide: discret ? quitter : null, maj });
  if (!reseau) panneau.acces.fermerCode(); // les appareils déjà associés entrent ; un nouveau demande un code depuis ce PC
  try {
    await panneau.ecouter(port);
  } catch (e) {
    console.error(e.code === 'EADDRINUSE' ? occupe : e.message);
    process.exit(1);
  }
  console.log(`\n  Spectre ORGA${demo ? ' (démo, sans le jeu)' : ''}\n`);
  console.log(`  Sur ce PC :   http://localhost:${port}`);
  if (reseau) {
    for (const ip of adressesLocales()) console.log(`  Autres :      http://${ip}:${port}`);
    console.log(`\n  Code à saisir sur l'autre appareil :  ${panneau.acces.code}`);
    console.log('  À utiliser uniquement sur votre réseau privé.');
  }
  console.log('\n  Fermez cette fenêtre pour arrêter le panneau.\n');
  const textes = { 'hors-ligne': 'En attente du jeu...', 'sans-phrase': 'Phrase secrète à coller dans le panneau.', 'phrase-refusee': 'Phrase secrète refusée par le jeu.', 'attente-phrase-jeu': "Le jeu n'a pas encore de phrase secrète.", connecte: 'Connecté au jeu.' };
  const dire = (e) => textes[e] && console.log(`  ${new Date().toLocaleTimeString('fr-FR')}  ${textes[e]}`);
  dire(panneau.lien.etat);
  panneau.lien.on('etat', dire);
  if (args.has('--ouvrir')) spawn('cmd', ['/c', 'start', '', `http://localhost:${port}`], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}

module.exports = { creerPanneau, phraseValide };
if (require.main === module) principal();
