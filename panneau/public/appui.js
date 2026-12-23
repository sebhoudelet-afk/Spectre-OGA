// Appui sur une touche : envoie l'action au jeu. Une action n'est envoyée que par un geste du joueur.
const DUREE_PROTECTION = 1000; // appui maintenu exigé pour les actions sensibles

const STATUTS = {
  MAP_INACTIVE: 'indisponible dans votre situation actuelle',
  RATE_LIMITED: 'appuis trop rapprochés',
  FILTERED: 'bloqué par le jeu (menu ouvert ou séquence en cours)',
  FAILED: 'refusé par le jeu',
  UNKNOWN_ACTION: 'absent de cette version du jeu',
  HOLD_NOT_ALLOWED: 'appui long refusé',
  NON_CONNECTE: 'le jeu est déconnecté',
  CONFIRMATION_REQUISE: 'maintenez la touche pour confirmer',
};

export async function poster(url, corps) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erreur || `Erreur ${r.status}`);
  return j;
}

export class Commandes {
  constructor(annoncer) { this.annoncer = annoncer; this.actions = new Map(); this.connecte = false; this.trame = null; }
  // `def.action` : un nom, ou une fonction de l'état du jeu quand la touche bascule entre deux actions.
  nom(def) { return typeof def.action === 'function' ? def.action(this.trame) : def.action; }
  infos(def) { return this.actions.get(this.nom(def)); }

  async envoyer(def, bouton, confirme) {
    let statut, detail = '';
    try {
      const r = await poster('/api/action', { nom: this.nom(def), maintien: def.maintien || 0, confirme });
      statut = r.statut; detail = r.message;
    } catch (e) { statut = 'ERREUR'; detail = e.message; }
    bouton.dataset.retour = statut === 'OK' ? 'ok' : 'refus';
    setTimeout(() => delete bouton.dataset.retour, statut === 'OK' ? 250 : 900);
    if (statut !== 'OK') this.annoncer(`${def.nom} : ${STATUTS[statut] || detail || 'échec'}.`);
  }

  // Action simple : un appui. Action sensible : appui maintenu une seconde.
  brancher(b, def) {
    const utilisable = () => Boolean(this.infos(def)), sensible = () => this.infos(def)?.sensible;
    const refuser = () => this.annoncer(`${def.nom} : ${this.connecte ? (this.actions.size ? STATUTS.UNKNOWN_ACTION : 'liste des actions non reçue') : STATUTS.NON_CONNECTE}.`);
    let minuteur = 0;
    const debut = (e) => {
      if (!sensible() || minuteur || (e.type === 'pointerdown' && e.button !== 0)) return;
      b.classList.add('appui');
      minuteur = setTimeout(() => { minuteur = 0; b.classList.remove('appui'); this.envoyer(def, b, true); }, DUREE_PROTECTION);
    };
    const relache = () => {
      if (!minuteur) return;
      clearTimeout(minuteur); minuteur = 0; b.classList.remove('appui');
      this.annoncer(`${def.nom} : ${STATUTS.CONFIRMATION_REQUISE}.`);
    };
    b.addEventListener('pointerdown', debut);
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) b.addEventListener(ev, relache);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && sensible()) { e.preventDefault(); if (!e.repeat) debut(e); } });
    b.addEventListener('keyup', (e) => { if (e.key === 'Enter' || e.key === ' ') relache(); });
    b.addEventListener('click', () => { if (!utilisable()) refuser(); else if (!sensible()) this.envoyer(def, b, false); });
  }
}
