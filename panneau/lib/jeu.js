'use strict';
// Client du service officiel sc.game.telemetry.v1.GameTelemetryService.
// Il lit le flux en continu et n'envoie une action que lorsque trigger() est
// appelé, donc uniquement après un appui du joueur. Aucune relance automatique
// d'action : une action refusée reste refusée.

const http2 = require('node:http2');
const { EventEmitter } = require('node:events');
const { schema, encode, decode, frame, Unframer } = require('./protobuf');

const GRPC = { OK: 0, UNKNOWN: 2, DEADLINE: 4, EXHAUSTED: 8, UNIMPLEMENTED: 12, UNAVAILABLE: 14, UNAUTHENTICATED: 16 };

class GrpcError extends Error {
  constructor(code, message) { super(message || `erreur gRPC ${code}`); this.code = code; }
}

// États de liaison exposés à l'interface :
// hors-ligne | sans-phrase | phrase-refusee | attente-phrase-jeu | connexion | connecte
class LienJeu extends EventEmitter {
  constructor({ url = 'http://127.0.0.1:2942', phrase = '', delais = {} } = {}) {
    super();
    this.url = url;
    this.phrase = phrase;
    this.delais = { reconnexion: 2000, attente: 4000, silence: 30000, liste: 5000, appel: 5000, ...delais };
    this.etat = 'hors-ligne';
    this.actions = [];
    this.actionsErreur = null;
    this.session = null;
    this.arrete = true;
    this.timers = new Set();
  }

  demarrer() { this.arrete = false; this._connecter(); }

  arreter() {
    this.arrete = true;
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this._fermer();
  }

  changerPhrase(phrase) {
    this.phrase = phrase;
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this._fermer();
    if (!this.arrete) this._connecter();
  }

  _etat(e) { if (e !== this.etat) { this.etat = e; this.emit('etat', e); } }

  _plusTard(fn, ms) {
    const t = setTimeout(() => { this.timers.delete(t); fn(); }, ms);
    this.timers.add(t);
    return t;
  }

  _annuler(t) { clearTimeout(t); this.timers.delete(t); }

  _fermer() {
    const s = this.session;
    this.session = null;
    if (s && !s.destroyed) s.destroy();
    if (this.actions.length || this.actionsErreur) {
      this.actions = []; this.actionsErreur = null; this.emit('actions', this.actions);
    }
  }

  _connecter() {
    if (this.arrete) return;
    if (!this.phrase) { this._etat('sans-phrase'); return; }
    const session = http2.connect(this.url);
    this.session = session;
    let fini = false;
    let veille = null;

    const terminer = (err) => {
      if (fini) return;
      fini = true;
      this._annuler(veille);
      if (this.session !== session) return; // remplacée entre-temps
      this._fermer();
      if (this.arrete) return;
      const code = err instanceof GrpcError ? err.code : null;
      if (code === GRPC.UNAUTHENTICATED) {
        // Réessayer avec la même phrase échouerait encore : on attend le joueur.
        this._etat('phrase-refusee');
        return;
      }
      this._etat(code === GRPC.UNAVAILABLE ? 'attente-phrase-jeu' : 'hors-ligne');
      this._plusTard(() => this._connecter(), code === null ? this.delais.reconnexion : this.delais.attente);
    };

    const surveiller = () => {
      this._annuler(veille);
      veille = this._plusTard(() => terminer(new Error('flux silencieux')), this.delais.silence);
    };

    session.on('error', terminer);
    session.on('close', () => terminer(new Error('connexion fermée')));
    session.on('connect', () => { this._etat('connexion'); surveiller(); });

    this._appel(session, 'TelemetryStream', {}, {
      message: (m) => {
        if (this.session !== session) return;
        if (this.etat !== 'connecte') { this._etat('connecte'); this._listerActions(session); }
        surveiller();
        this.emit('trame', m);
      },
      fin: (err) => terminer(err || new Error('flux terminé')),
    });
  }

  // La liste reste vide tant que le joueur n'est pas entré dans l'univers.
  async _listerActions(session) {
    if (this.session !== session) return;
    let liste = [], erreur = null;
    try {
      liste = (await this._unaire(session, 'ListTriggerableActions', {})).actions;
    } catch (e) { erreur = e.message; }
    if (this.session !== session) return;
    const cle = (l) => l.map((a) => a.action_name).join();
    if (cle(liste) !== cle(this.actions) || erreur !== this.actionsErreur) {
      this.actions = liste;
      this.actionsErreur = erreur;
      this.emit('actions', liste);
    }
    if (!liste.length) this._plusTard(() => this._listerActions(session), this.delais.liste);
  }

  async trigger(nom, holdMs) {
    if (this.etat !== 'connecte' || !this.session) return { status: 'NON_CONNECTE', message: '' };
    const req = { action_name: nom };
    if (holdMs) req.hold_ms = holdMs;
    try {
      return await this._unaire(this.session, 'TriggerGameAction', req);
    } catch (e) {
      return { status: 'ERREUR', message: e.message };
    }
  }

  _unaire(session, methode, requete) {
    return new Promise((resolve, reject) => {
      let rep = null;
      this._appel(session, methode, requete, {
        delai: this.delais.appel,
        message: (m) => { rep = m; },
        fin: (err) => (err ? reject(err) : rep ? resolve(rep) : reject(new Error('réponse vide'))),
      });
    });
  }

  _appel(session, methode, requete, { message, fin, delai }) {
    const rpc = schema.rpcs[methode];
    let clos = false;
    let statut = null;
    let req;
    const terminer = (err) => {
      if (clos) return;
      clos = true;
      if (req && !req.destroyed) req.close(http2.constants.NGHTTP2_CANCEL);
      fin(err);
    };
    const lireStatut = (h) => {
      if (h['grpc-status'] === undefined) return;
      let texte = String(h['grpc-message'] || '');
      try { texte = decodeURIComponent(texte); } catch { /* texte laissé tel quel */ }
      statut = { code: Number(h['grpc-status']), texte };
    };
    try {
      req = session.request({
        ':method': 'POST',
        ':path': `/${schema.service}/${methode}`,
        'content-type': 'application/grpc',
        te: 'trailers',
        authorization: `Bearer ${this.phrase}`,
      });
    } catch (e) { queueMicrotask(() => terminer(e)); return; }

    if (delai) req.setTimeout(delai, () => terminer(new GrpcError(GRPC.DEADLINE, 'le jeu ne répond pas')));
    const trames = new Unframer();
    req.on('response', (h) => {
      lireStatut(h);
      if (h[':status'] !== 200 && !statut) terminer(new Error(`réponse HTTP ${h[':status']}`));
    });
    req.on('trailers', lireStatut);
    req.on('data', (c) => {
      if (clos) return;
      try { for (const m of trames.push(c)) message(decode(rpc.response, m)); } catch (e) { terminer(e); }
    });
    req.on('error', terminer);
    req.on('close', () => {
      if (statut && statut.code !== GRPC.OK) terminer(new GrpcError(statut.code, statut.texte));
      else terminer(statut ? null : new Error('appel interrompu'));
    });
    req.end(frame(encode(rpc.request, requete)));
  }
}

module.exports = { LienJeu, GrpcError, GRPC };
