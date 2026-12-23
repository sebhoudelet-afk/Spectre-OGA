'use strict';
// Protection du panneau : seul le joueur doit pouvoir appuyer sur les boutons.
//  - en local, les pages d'autres sites ouvertes dans le navigateur sont refusées ;
//  - sur le réseau, chaque appareil s'associe une fois avec un code affiché sur le PC.
// Un appareil associé reçoit un jeton ; le PC n'en garde que l'empreinte.

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');

// Actions à conséquence lourde : l'interface impose un appui maintenu,
// et le serveur refuse l'action si la confirmation n'est pas transmise.
const SENSIBLES = new Set([
  'v_self_destruct', 'v_eject', 'v_emergency_exit', 'v_jettison_volatile_cargo',
  'v_power_set_off', 'v_power_toggle', 'v_power_set_thrusters_off', 'v_power_toggle_thrusters',
  'v_toggle_qdrive_engagement',
]);

// Réseau de la maison d'abord : les cartes virtuelles (VPN, machines virtuelles) passent après.
function adressesLocales() {
  const rang = (ip) => (/^192\.168\./.test(ip) ? 0 : /^10\./.test(ip) ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : 3);
  return Object.values(os.networkInterfaces()).flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal && !/^169\.254\./.test(i.address)).map((i) => i.address).sort((a, b) => rang(a) - rang(b));
}

const estLocal = (ip) => ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
const empreinte = (jeton) => crypto.createHash('sha256').update(jeton).digest('hex');
const jetonDe = (req) => /(?:^|;\s*)panneau=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1] ?? null;
const nouveauCode = () => String(crypto.randomInt(0, 1e6)).padStart(6, '0');

// Nom lisible de l'appareil, d'après ce que son navigateur annonce.
function nomAppareil(agent = '') {
  const a = String(agent);
  if (/iPad/.test(a)) return 'iPad';
  if (/iPhone/.test(a)) return 'iPhone';
  if (/Android/.test(a)) return /Mobile/.test(a) ? 'Téléphone Android' : 'Tablette Android';
  if (/Macintosh/.test(a)) return 'Mac ou iPad'; // un iPad se présente comme un Mac
  if (/Windows/.test(a)) return 'PC Windows';
  if (/Linux|X11/.test(a)) return 'PC Linux';
  return 'Appareil';
}

class Acces {
  constructor({ reseau = false, essaisMax = 5, blocageMs = 60000, fichier = null } = {}) {
    this.reseau = reseau;
    this.fichier = fichier;
    this.essaisMax = essaisMax;
    this.blocageMs = blocageMs;
    this.echecs = 0;
    this.bloqueJusqua = 0;
    this.code = null;
    this.expire = 0;
    this.appareils = [];
    try { this.appareils = JSON.parse(fs.readFileSync(fichier, 'utf8')).filter((a) => /^[a-f0-9]{64}$/.test(a.empreinte)); } catch { /* aucun appareil encore */ }
    if (reseau) this.ouvrirCode(Infinity);
  }

  // Un code sert une fois et expire ; en mode tablette (console), il vaut pour toute la partie.
  ouvrirCode(duree = 10 * 60000) {
    this.code = nouveauCode();
    this.expire = Date.now() + duree;
    return { code: this.code, expire: this.expire };
  }

  fermerCode() { this.code = null; this.expire = 0; }

  // Refuse les noms d'hôte étrangers (DNS rebinding) et les requêtes d'autres sites.
  origineValide(req) {
    const hote = String(req.headers.host || '');
    const nom = hote.replace(/:\d+$/, '');
    const permis = ['localhost', '127.0.0.1', ...(this.reseau ? adressesLocales() : [])];
    if (!permis.includes(nom)) return false;
    const origine = req.headers.origin;
    if (origine && origine !== `http://${hote}`) return false;
    // Une page ouverte depuis un lien reste permise : elle ne donne aucun droit.
    const site = req.headers['sec-fetch-site'];
    return !site || site === 'same-origin' || site === 'none' || (req.method === 'GET' && req.headers['sec-fetch-mode'] === 'navigate' && req.headers['sec-fetch-dest'] === 'document' && !req.url.startsWith('/api/'));
  }

  parJeton(jeton) {
    if (typeof jeton !== 'string') return null;
    const e = empreinte(jeton);
    return this.appareils.find((a) => a.empreinte === e) || null;
  }

  appareil(req) { return this.parJeton(jetonDe(req)); }

  autorise(req) { return estLocal(req.socket.remoteAddress) || Boolean(this.reseau && this.appareil(req)); }

  // Renvoie un jeton, ou null si le code est faux, périmé ou les essais bloqués.
  appairer(code, agent) {
    if (!this.reseau || !this.code || Date.now() > this.expire || Date.now() < this.bloqueJusqua) return null;
    const a = Buffer.from(String(code).padEnd(6).slice(0, 6));
    const b = Buffer.from(this.code);
    if (String(code).length !== 6 || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      if (++this.echecs >= this.essaisMax) { this.echecs = 0; this.bloqueJusqua = Date.now() + this.blocageMs; }
      return null;
    }
    this.echecs = 0;
    if (this.expire !== Infinity) this.fermerCode();
    const jeton = crypto.randomBytes(32).toString('hex');
    this.appareils.push({ id: crypto.randomBytes(8).toString('hex'), nom: nomAppareil(agent), depuis: Date.now(), empreinte: empreinte(jeton) });
    this.enregistrer();
    return jeton;
  }

  oublier(id) {
    const n = this.appareils.length;
    this.appareils = this.appareils.filter((a) => a.id !== id);
    if (this.appareils.length !== n) this.enregistrer();
    return this.appareils.length !== n;
  }

  enregistrer() {
    if (this.fichier) try { fs.writeFileSync(this.fichier, JSON.stringify(this.appareils, null, 2)); } catch { /* disque occupé : l'appareil devra refaire l'association */ }
  }
}

module.exports = { Acces, SENSIBLES, adressesLocales, estLocal, jetonDe, nomAppareil };
