// Fonctions partagées par le panneau de commandes et la vue Infos.

// N'écrit dans la page que si la valeur change : 10 mises à jour par seconde.
const cache = new WeakMap();
export function poser(el, cle, valeur) {
  let c = cache.get(el);
  if (!c) cache.set(el, (c = {}));
  if (c[cle] === valeur) return;
  c[cle] = valeur;
  if (cle === 'texte') el.textContent = valeur;
  else if (cle === 'hidden') el.hidden = valeur;
  else if (valeur === null) el.removeAttribute(cle);
  else el.setAttribute(cle, valeur);
}
export function creer(balise, classe, contenu) {
  const e = document.createElement(balise);
  if (classe) e.className = classe;
  if (contenu) e.textContent = contenu;
  return e;
}

const SVG = 'http://www.w3.org/2000/svg';
export function forme(nom, attributs, parent) {
  const f = document.createElementNS(SVG, nom);
  for (const [k, v] of Object.entries(attributs)) f.setAttribute(k, v);
  parent?.append(f);
  return f;
}

const entier = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
export const dixieme = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const nombre = (v) => (Number.isFinite(v) ? entier.format(Object.is(Math.round(v), -0) ? 0 : v) : '—');
export const metres = (v) => (!Number.isFinite(v) ? '—' : Math.abs(v) >= 1e9 ? `${dixieme.format(v / 1e9)} Gm` : Math.abs(v) >= 1e6 ? `${dixieme.format(v / 1e6)} Mm` : Math.abs(v) >= 1e4 ? `${dixieme.format(v / 1e3)} km` : `${nombre(v)} m`);
export const duree = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h} h ${String(m).padStart(2, '0')}` : m ? `${m} min ${String(s % 60).padStart(2, '0')}` : `${s} s`; };
// Le jeu envoie des m/s, mais son cockpit affiche des km/h : on montre la même chose que lui.
// Renvoie [valeur, unité] : en quantum, des km/h seraient illisibles.
export const vitesse = (v) => (v >= 1e7 ? [nombre(v / 1e6), 'Mm/s'] : v >= 1e5 ? [nombre(v / 1e3), 'km/s'] : [nombre(v * 3.6), 'km/h']);
// Loin de tout sol, le jeu peut envoyer un nombre démesuré au lieu de rien.
export const altitude = (v) => (Math.abs(v) < 1e6 ? metres(v) : '—');
// Seuils d'alerte [bas, critique], repris du module Stream Deck officiel quand il en a.
export const SEUILS = { corps: [0.5, 0.25], carburant: [0.5, 0.2] };
export const niveau = (r, [bas, critique] = [0.35, 0.15]) => (r <= critique ? 'critique' : r <= bas ? 'bas' : 'normal');
// Un vaisseau a souvent plusieurs lanceurs du même type.
export const leurres = (armes, type) => (armes ? (armes.countermeasures || []).filter((c) => c.type === type).reduce((a, c) => a + c.amount, 0) : null);
export const part = (g) => (g && g.max > 0 ? g.current / g.max : NaN);

export const LIENS = {
  'hors-ligne': ['Jeu fermé', "Star Citizen n'est pas joignable. Lancez le jeu et vérifiez que Game Telemetry est sur Oui."],
  'sans-phrase': ['Phrase requise', 'Collez la phrase secrète du jeu pour relier le panneau.'],
  'phrase-refusee': ['Phrase refusée', 'Le jeu refuse la phrase secrète. Recopiez-la depuis les options du jeu.'],
  'attente-phrase-jeu': ['Phrase absente', "Le jeu n'a pas encore créé de phrase secrète. Ouvrez ses options pour la générer."],
  connexion: ['Connexion', ''],
  connecte: ['Connecté', ''],
  panneau: ['Panneau arrêté', 'Le programme du panneau ne répond plus sur le PC. Relancez-le.'],
};
export const MODES = { NAVIGATION: 'NAV', SCM: 'SCM', STEALTH: 'FURTIF' };

// Étape du saut telle que le pilote la vit : la charge et le calibrage se font pendant que
// le jeu annonce encore « prêt ». Retient la durée et la distance de départ entre deux trames.
export class Saut {
  etape(q, mode) {
    if (q?.state !== 'TRAVELING') { this.duree = 0; this.trajet = 0; this.vu = false; }
    if (!q || q.state === 'UNSPECIFIED') return null;
    const cible = q.destination?.display_name || q.destination?.id || '', reste = q.remaining_distance_m, eta = q.eta_seconds;
    const e = (nom, plus, lien = 'vers') => ({ nom, cible: cible && `${lien} ${cible}`, detail: '', part: null, arrivee: null, actif: true, ...plus }), pour = (r) => `${Math.round((r || 0) * 100)} %`;
    if (q.state === 'OFF') return e('Moteur éteint', { actif: false });
    if (q.state === 'IDLE') {
      if (mode === 'SCM' || mode === 'STEALTH') return e('En veille', { detail: 'Passez en NAV', actif: false });
      if (!(q.spool_ratio >= 0.999)) return e('Charge', { part: q.spool_ratio || 0, detail: pour(q.spool_ratio), actif: q.spool_ratio > 0 });
      if (q.calibration_ratio >= 0.999) return e('Prêt à sauter', { part: 1 });
      if (q.calibration_ratio > 0) return e('Calibrage', { part: q.calibration_ratio, detail: pour(q.calibration_ratio) });
      return e('Chargé', { part: 1, detail: cible ? '' : 'Choisissez une destination', actif: Boolean(cible) });
    }
    if (q.state === 'ALIGNING') return e('Alignement', { part: Math.min(q.spool_ratio || 0, q.calibration_ratio || 0), detail: `Charge ${pour(q.spool_ratio)}, calibrage ${pour(q.calibration_ratio)}` });
    const chiffre = Number.isFinite(eta);
    if (q.state === 'COOLDOWN' || (!chiffre && this.vu) || (chiffre && eta <= 0)) return e('Refroidissement');
    if (chiffre) { this.vu = true; this.duree = Math.max(this.duree, eta); }
    if (Number.isFinite(reste)) this.trajet = Math.max(this.trajet, reste);
    const fin = chiffre ? eta / this.duree : 1;
    const [nom, lien] = fin <= 0.1 ? ['Arrivée', 'à'] : fin <= 0.25 ? ['Approche', 'de'] : [chiffre || Number.isFinite(reste) ? 'En transit' : 'Accélération', 'vers'];
    return e(nom, { part: this.trajet && Number.isFinite(reste) ? 1 - reste / this.trajet : null, detail: Number.isFinite(reste) ? `Reste ${metres(reste)}` : '', arrivee: chiffre ? duree(Math.ceil(eta)) : null }, lien);
  }
}
const JEU = { FRONT_END: 'Menu principal', LOADING: 'Chargement' };

export function lieuEnClair(trame) {
  const lieu = trame?.actor?.state?.location;
  const noms = (lieu?.hierarchy || []).map((l) => l.display_name || l.id);
  const loi = lieu?.jurisdiction?.display_name;
  return JEU[trame?.game?.state] ?? [noms.slice(-2).reverse().join(', '), !noms.includes(loi) && loi, lieu?.armistice_zone && "zone d'armistice"].filter(Boolean).join(' · ');
}
