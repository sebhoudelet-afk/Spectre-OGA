'use strict';
// Statistiques de carrière, tirées des journaux que le jeu écrit lui-même
// (Game.log et le dossier logbackups). Lecture seule : rien n'est modifié dans le jeu.

const fs = require('node:fs');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { nomVaisseau, nomLieu, nomCible } = require('./noms');

const VERSION = 1; // à augmenter quand l'analyse change : le cache est alors refait
const UTILE = /<(?:AccountLoginCharacterStatus_Character|EndMission|Vehicle Destroyed|Vehicle Control Flow|Quantum Drive Arrived|Player Selected Quantum Target - Local|SHUDEvent_OnNotification|CEntityComponent(?:Shop|Commodity)\w*::)|requested inventory for Location\[/;
const FINS = { Complete: 'reussies', Fail: 'echouees', Abandon: 'abandonnees' };
const CAUSES = { Collision: 'Collision', Combat: 'Combat', SelfDestruct: 'Autodestruction', BoundaryViolation: 'Hors limites', GameRules: 'Retiré par le jeu', ShipItemCritical: 'Panne critique', Ejection: 'Éjection' };

const compter = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
const entre = (l, cle) => { const i = l.indexOf(`${cle}[`); return i < 0 ? '' : l.slice(i + cle.length + 1, l.indexOf(']', i)); };
const titrer = (s) => s.replace(/<EM\d>.*?<\/EM\d>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/[\s:]+$/, '').trim();

// Une instance par journal, donc par session de jeu.
class Analyse {
  constructor() {
    this.debut = 0; this.fin = 0; this.id = '';
    this.titres = new Map(); this.miens = new Set(); this.arrivees = []; this.cibles = new Map(); this.detruits = new Set();
    this.lieu = ''; this.achat = null;
    this.s = {
      reussies: 0, echouees: 0, abandonnees: 0, gains: 0, versements: 0, fret: 0, ventes: 0, achats: 0, amendes: 0, chutes: 0,
      contrats: {}, vaisseaux: {}, lieux: {}, causes: {}, perdus: {}, plans: [],
    };
    this.journal = [];
  }

  heure(iso) { const t = Date.parse(iso); if (t) { this.debut ||= t; this.fin = Math.max(this.fin, t); } return t; }
  noter(t, type, texte, montant) { this.journal.push(montant ? { t, type, texte, montant } : { t, type, texte }); }

  ligne(l) {
    const t = this.heure(l.slice(1, 25)), s = this.s;
    if (l.includes('<SHUDEvent_OnNotification>')) return this.notification(t, l);

    if (l.includes('<AccountLoginCharacterStatus_Character>')) {
      this.id = / - geid (\d+) /.exec(l)?.[1] || this.id;
    } else if (l.includes('requested inventory for Location[')) {
      const n = nomLieu(entre(l, 'for Location'));
      if (n && n !== this.lieu) { this.lieu = n; compter(s.lieux, n); this.noter(t, 'lieu', n); }
    } else if (l.includes('<EndMission>')) {
      if (this.id && entre(l, 'PlayerId') !== this.id) return;
      const fin = FINS[entre(l, 'CompletionType')];
      if (!fin) return;
      const titre = this.titres.get(entre(l, 'MissionId')) || '';
      s[fin]++;
      if (fin === 'reussies' && titre) compter(s.contrats, titre);
      this.noter(t, fin, titre || 'Mission');
    } else if (l.includes('<Vehicle Destroyed>')) {
      const m = /class '(\w+)'.*?owner player \[(\d+)\].*?reason \[(\w+)\] level \[\d\] -> \[2\]/.exec(l);
      if (!m || !this.id || m[2] !== this.id) return;
      const engin = /Vehicle '\w+' \[(\d+)\]/.exec(l)?.[1];
      if (this.detruits.has(engin)) return;
      this.detruits.add(engin);
      const nom = nomVaisseau(m[1]), cause = CAUSES[m[3]] || m[3];
      compter(s.causes, cause); compter(s.perdus, nom);
      this.noter(t, 'perte', `${nom} : ${cause.toLowerCase()}`);
    } else if (l.includes('releasing control token for')) {
      const m = /control token for '(\w+?)_(\d{6,})'/.exec(l);
      if (m) { this.miens.add(m[2]); compter(s.vaisseaux, nomVaisseau(m[1])); }
    } else if (l.includes('<Player Selected Quantum Target - Local>')) {
      const m = /\[(\d{6,})\]\|.*has selected point (\S+)/.exec(l);
      if (m) { this.miens.add(m[1]); this.cibles.set(m[1], nomCible(m[2])); }
    } else if (l.includes('<Quantum Drive Arrived')) {
      const m = /\[(\d{6,})\]\|/.exec(l);
      if (m) this.arrivees.push({ t, id: m[1], vers: this.cibles.get(m[1]) || '' });
    } else this.commerce(t, l);
  }

  commerce(t, l) {
    const s = this.s;
    if (l.includes('RmShopFlowResponse>')) {
      // Le jeu confirme presque toujours ; un refus annule la dernière opération notée.
      if (this.achat && entre(l, 'result') !== 'Success') { s[this.achat.cle] -= this.achat.montant; this.journal = this.journal.filter((e) => e !== this.achat.note); }
      this.achat = null;
      return;
    }
    const fret = l.includes('::SendCommoditySellRequest>');
    const cle = fret ? 'fret' : l.includes('::SendShopSellRequest>') ? 'ventes' : /::Send(?:Shop|StandardItem)BuyRequest>/.test(l) ? 'achats' : null;
    if (!cle) return;
    const montant = Math.round(Number(entre(l, fret ? 'amount' : 'client_price'))) || 0;
    if (!montant) return;
    s[cle] += montant;
    const q = Number(entre(l, 'quantity')) || 1;
    this.noter(t, cle, fret ? `Fret vendu, ${q} SCU` : cle === 'ventes' ? 'Vente en boutique' : 'Achat en boutique', montant);
    this.achat = fret ? null : { cle, montant, note: this.journal.at(-1) };
  }

  notification(t, l) {
    const m = /Added notification "(.*?): " \[\d+\]/.exec(l) || /Added notification "([^"]*)"/.exec(l);
    if (!m) return;
    const texte = m[1], s = this.s;
    let r;
    if (/^(?:Nouvelle mission|Contrat Partagé|Mission terminée)\s?:/.test(texte)) {
      const id = entre(l, 'MissionId: ');
      if (id && !this.titres.has(id)) this.titres.set(id, titrer(texte.slice(texte.indexOf(':') + 1)));
    } else if ((r = /^Attribué (\d+) aUEC/.exec(texte))) {
      s.gains += Number(r[1]); s.versements++; this.noter(t, 'gain', 'Prime de mission', Number(r[1]));
    } else if ((r = /^Amende (\d+) UEC/.exec(texte))) {
      if (Number(r[1])) { s.amendes += Number(r[1]); this.noter(t, 'amende', 'Amende', Number(r[1])); }
    } else if (texte.startsWith('Incapacité')) {
      s.chutes++; this.noter(t, 'chute', 'Mis à terre');
    } else if ((r = /^Plan de fabrication reçu\s?:\s*(.+)$/.exec(texte))) {
      const plan = titrer(r[1]);
      s.plans.push(plan); this.noter(t, 'plan', `Plan reçu : ${plan}`);
    }
  }

  resultat({ complet = false } = {}) {
    // Le journal cite aussi les vaisseaux croisés : on ne garde que ceux que le joueur a pilotés.
    const sauts = this.arrivees.filter((a) => this.miens.has(a.id));
    const o = { debut: this.debut, fin: this.fin, sauts: sauts.length, ...this.s };
    if (complet) {
      o.journal = [...this.journal, ...sauts.map((a) => ({ t: a.t, type: 'saut', texte: a.vers ? `Saut vers ${a.vers}` : 'Saut quantum' }))]
        .sort((a, b) => a.t - b.t).slice(-60);
    }
    return o;
  }
}

// Lit à partir d'une position et renvoie la nouvelle position (fin de la dernière ligne complète).
async function lire(fichier, position, analyse) {
  let reste = Buffer.alloc(0), lu = position;
  for await (const morceau of fs.createReadStream(fichier, { start: position, highWaterMark: 1 << 20 })) {
    const b = reste.length ? Buffer.concat([reste, morceau]) : morceau;
    const coupe = b.lastIndexOf(10) + 1;
    reste = b.subarray(coupe);
    if (!coupe) continue;
    lu += coupe;
    const texte = b.toString('utf8', 0, coupe);
    if (!analyse.debut) analyse.heure(/<(20\d\d-[\d:T.-]+Z)>/.exec(texte)?.[1]);
    for (const l of texte.split('\n')) if (l.charCodeAt(0) === 60 && UTILE.test(l)) analyse.ligne(l);
    const d = texte.lastIndexOf('\n<20');
    if (d >= 0) analyse.heure(texte.slice(d + 2, d + 26));
  }
  return lu;
}

class Journaux extends EventEmitter {
  constructor({ dossier, cache = null, intervalle = 3000 }) {
    super();
    Object.assign(this, { dossier, cache, intervalle, archives: {}, enCours: null, pret: false, lus: 0, total: 0, revision: 0, arrete: true, minuterie: null });
    try {
      const c = JSON.parse(fs.readFileSync(cache, 'utf8'));
      if (c.version === VERSION && c.dossier === dossier) this.archives = c.archives;
    } catch { /* premier lancement, ou cache à refaire */ }
  }

  demarrer() { this.arrete = false; this._tour(); }
  arreter() { this.arrete = true; clearTimeout(this.minuterie); }

  async _tour() {
    try { await this._lire(); } catch (e) { this.emit('souci', e); }
    if (!this.arrete) this.minuterie = setTimeout(() => this._tour(), this.intervalle);
  }

  async _lire() {
    const change = [await this._archives(), await this._actuel()].some(Boolean);
    if (change || !this.pret) { this.pret = true; this.revision++; this.emit('maj'); }
  }

  async _archives() {
    const dossier = path.join(this.dossier, 'logbackups');
    let noms = [];
    try { noms = (await fs.promises.readdir(dossier)).filter((n) => /^Game.*\.log$/i.test(n)); } catch { return false; }
    const neufs = [];
    for (const n of noms) {
      if (this.archives[n]) continue; // une archive ne change plus
      neufs.push(n);
    }
    if (!neufs.length) return false;
    this.lus = 0; this.total = neufs.length;
    for (const n of neufs) {
      if (this.arrete) return false;
      const a = new Analyse();
      await lire(path.join(dossier, n), 0, a);
      this.archives[n] = a.resultat({ complet: true });
      this.lus++;
      if (!this.pret) this.emit('progres');
    }
    if (this.cache) await fs.promises.writeFile(this.cache, JSON.stringify({ version: VERSION, dossier: this.dossier, archives: this.archives }));
    return true;
  }

  async _actuel() {
    const fichier = path.join(this.dossier, 'Game.log');
    let info;
    try { info = await fs.promises.stat(fichier); } catch { const avait = Boolean(this.enCours); this.enCours = null; return avait; }
    // Au lancement, le jeu archive l'ancien journal et en commence un nouveau.
    if (!this.enCours || info.size < this.enCours.position || info.birthtimeMs !== this.enCours.ne) this.enCours = { position: 0, ne: info.birthtimeMs, analyse: new Analyse() };
    if (info.size === this.enCours.position) return false;
    const avant = JSON.stringify(this.enCours.analyse.s) + this.enCours.analyse.journal.length + this.enCours.analyse.arrivees.length;
    const nouveau = !this.enCours.position;
    this.enCours.position = await lire(fichier, this.enCours.position, this.enCours.analyse);
    const a = this.enCours.analyse;
    // Le journal grossit sans cesse : on ne prévient que si une statistique a bougé, ou chaque minute.
    const bouge = nouveau || avant !== JSON.stringify(a.s) + a.journal.length + a.arrivees.length || a.fin - (this.enCours.annonce || 0) > 60000;
    if (bouge) this.enCours.annonce = a.fin;
    return bouge;
  }

  // Sessions de la plus ancienne à la plus récente. Seule la dernière garde son journal détaillé.
  etat() {
    const sessions = Object.values(this.archives).filter((s) => s.debut);
    if (this.enCours?.analyse.debut) sessions.push(this.enCours.analyse.resultat({ complet: true }));
    sessions.sort((a, b) => a.debut - b.debut);
    return {
      pret: this.pret, lus: this.lus, total: this.total, revision: this.revision,
      sessions: sessions.map((s, i) => { if (i === sessions.length - 1) return s; const { journal, ...r } = s; return r; }),
    };
  }
}

module.exports = { Journaux, Analyse, lire };
