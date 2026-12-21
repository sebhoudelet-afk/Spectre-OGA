'use strict';
// Mesures que le jeu n'enregistre nulle part : distance, records, temps par vaisseau,
// évolution du solde. Elles s'accumulent tant que le panneau tourne.

const fs = require('node:fs');

const PAUSE = 30 * 60000; // au-delà, c'est une nouvelle session
const vide = (t) => ({ debut: t, fin: t, vol: 0, pied: 0, distance: 0, quantum: 0, vitesseMax: 0, gMax: 0, sauts: 0, morts: 0, vaisseaux: {}, soldes: [] });
const jour = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

class Suivi {
  constructor({ fichier = null } = {}) {
    this.fichier = fichier;
    this.session = null;
    this.total = { depuis: 0, vol: 0, distance: 0, vitesseMax: 0, gMax: 0, vaisseaux: {} };
    this.jours = {}; // dernier solde connu de chaque jour
    this.dernier = 0; this.quantumAvant = null; this.sale = false; this.ecritA = 0;
    try { const d = JSON.parse(fs.readFileSync(fichier, 'utf8')); Object.assign(this.total, d.total); this.jours = d.jours || {}; this.session = d.session || null; } catch { /* premier lancement */ }
  }

  trame(t, maintenant = Date.now()) {
    if (t.game?.state && t.game.state !== 'IN_GAME') { this.dernier = 0; return; }
    if (!t.actor) { this.dernier = 0; return; }
    if (!this.session || maintenant - this.session.fin > PAUSE) this.session = vide(maintenant);
    const s = this.session, g = this.total;
    g.depuis ||= maintenant;
    // Une coupure ne doit pas compter comme du temps de vol.
    const dt = this.dernier ? Math.min(1000, Math.max(0, maintenant - this.dernier)) : 0;
    this.dernier = maintenant; s.fin = maintenant; this.sale = true;

    const v = t.vehicle?.state ?? null, i = v?.flight?.instruments, q = v?.quantum_travel?.state ?? null;
    if (v) {
      const nom = v.name || v.class_name;
      s.vol += dt; g.vol += dt;
      if (nom) { s.vaisseaux[nom] = (s.vaisseaux[nom] || 0) + dt; g.vaisseaux[nom] = (g.vaisseaux[nom] || 0) + dt; }
      if (i && Number.isFinite(i.speed)) {
        const metres = i.speed * dt / 1000;
        if (q === 'TRAVELING') s.quantum += metres;
        else { s.vitesseMax = Math.max(s.vitesseMax, i.speed); g.vitesseMax = Math.max(g.vitesseMax, i.speed); }
        s.distance += metres; g.distance += metres;
      }
      const charge = i?.g_meter?.current;
      if (Number.isFinite(charge)) { s.gMax = Math.max(s.gMax, charge); g.gMax = Math.max(g.gMax, charge); }
    } else s.pied += dt;
    if (this.quantumAvant === 'TRAVELING' && q && q !== 'TRAVELING') s.sauts++;
    this.quantumAvant = q;
    for (const e of t.events?.events || []) if (e.type === 'ACTOR_DEAD') s.morts++;

    const solde = t.actor.state?.uec_balance;
    if (Number.isFinite(solde) && solde !== 0) { // 0 : le serveur ne l'a pas encore envoyé
      this.jours[jour(maintenant)] = solde;
      const [a, b] = s.soldes.slice(-2);
      // Un palier ne demande que ses deux extrémités.
      if (a && b && a[1] === solde && b[1] === solde) b[0] = maintenant; else s.soldes.push([maintenant, solde]);
      if (s.soldes.length > 400) s.soldes.splice(1, 1);
    }
    if (maintenant - this.ecritA > 30000) this.enregistrer(maintenant);
  }

  etat() { return { session: this.session, total: this.total, jours: this.jours }; }

  enregistrer(maintenant = Date.now()) {
    this.ecritA = maintenant;
    if (!this.fichier || !this.sale) return;
    this.sale = false;
    try { fs.writeFileSync(this.fichier, JSON.stringify({ total: this.total, jours: this.jours, session: this.session })); } catch { /* disque occupé : on réessaiera */ }
  }
}

module.exports = { Suivi };
