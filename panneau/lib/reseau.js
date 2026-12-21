'use strict';
// Accès des autres appareils : le serveur écoute sur les adresses du réseau local,
// et répond aux applis qui cherchent le PC de jeu sur le Wi-Fi.

const dgram = require('node:dgram');
const os = require('node:os');
const { adressesLocales } = require('./securite');

const APPEL = 'SPECTRE-ORGA ?';

class Reseau {
  // creerServeur() doit rendre un serveur HTTP neuf, prêt à écouter.
  constructor({ creerServeur, adresses = adressesLocales, verifierMs = 10000 }) {
    this.creerServeur = creerServeur;
    this.adresses = adresses;
    this.verifierMs = verifierMs;
    this.ecoutes = new Map(); // adresse -> serveur
    this.port = 0;
    this.radio = null;
    this.timer = null;
    this.souci = null;
  }

  get actif() { return Boolean(this.timer); }

  async ouvrir(port) {
    if (this.actif) return;
    this.port = port;
    this.timer = setInterval(() => this._suivre(), this.verifierMs); // la box peut changer l'adresse du PC
    this.timer.unref();
    this._annoncer();
    await this._suivre();
  }

  async _suivre() {
    const voulues = this.adresses();
    for (const [ip, s] of this.ecoutes) if (!voulues.includes(ip)) { this.ecoutes.delete(ip); s.close(); s.closeAllConnections(); }
    await Promise.all(voulues.filter((ip) => !this.ecoutes.has(ip)).map((ip) => new Promise((ok) => {
      const s = this.creerServeur();
      this.ecoutes.set(ip, s);
      s.once('error', (e) => { this.ecoutes.delete(ip); this.souci = e.code; ok(); });
      s.listen(this.port, ip, () => { this.souci = null; ok(); });
    })));
  }

  // Réponse volontairement pauvre : le nom du PC et le port, rien du jeu.
  _annoncer() {
    const radio = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    this.radio = radio;
    radio.on('error', () => { try { radio.close(); } catch { /* déjà fermé */ } if (this.radio === radio) this.radio = null; });
    radio.on('message', (m, de) => { if (m.toString() === APPEL) radio.send(JSON.stringify({ appli: 'spectre-orga', nom: os.hostname(), port: this.port }), de.port, de.address); });
    radio.bind(this.port);
    radio.unref();
  }

  async fermer() {
    clearInterval(this.timer);
    this.timer = null;
    if (this.radio) { this.radio.close(); this.radio = null; }
    await Promise.all([...this.ecoutes.values()].map((s) => new Promise((ok) => { s.close(ok); s.closeAllConnections(); })));
    this.ecoutes.clear();
  }
}

module.exports = { Reseau, APPEL };
