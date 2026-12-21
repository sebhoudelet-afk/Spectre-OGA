// Gestion des autres appareils, depuis le PC de jeu uniquement.
import './coque.js';
import { poser, creer } from './commun.js';

const el = Object.fromEntries([...document.querySelectorAll('[id]')].map((e) => [e.id, e]));
const visible = (id, v) => poser(el[id], 'hidden', !v);
const jour = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' });
let connus = null; // appareils déjà là : sert à annoncer le nouveau venu
let demande = false;

async function appeler(chemin, corps) {
  const r = await fetch(chemin, corps ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) } : undefined).catch(() => null);
  const e = await r?.json().catch(() => null);
  if (!r?.ok) { poser(el.souci, 'texte', e?.erreur || "L'appli ne répond plus sur ce PC. Relancez-la."); return; }
  afficher(e);
}

function afficher(e) {
  const nouveau = connus && e.appareils.find((a) => !connus.includes(a.id));
  if (nouveau) poser(el['fini-titre'], 'texte', `${nouveau.nom} associé`);
  connus = e.appareils.map((a) => a.id);
  visible('ferme', !e.reseau);
  visible('ajout', e.reseau && e.qr);
  visible('fini', e.reseau && !e.code);
  if (e.reseau && !e.code && !el['fini-titre'].textContent) poser(el['fini-titre'], 'texte', 'Associer un appareil');
  visible('liste', e.reseau || e.appareils.length > 0); visible('couper', e.reseau);
  if (e.qr) {
    poser(el.qr, 'viewBox', `0 0 ${e.qr.taille} ${e.qr.taille}`); poser(el['qr-trait'], 'd', e.qr.chemin);
    poser(el.adresse, 'texte', e.adresses[0].replace('http://', '')); poser(el['code-pc'], 'texte', `${e.code.slice(0, 3)} ${e.code.slice(3)}`);
    poser(el.reste, 'texte', e.reste ? `Ce code sert une seule fois. Il change dans ${Math.max(1, Math.round(e.reste / 60000))} min.` : '');
  }
  el.appareils.replaceChildren(...e.appareils.map((a) => {
    const li = creer('li'), d = creer('div'), b = creer('button', '', 'Retirer');
    d.append(creer('strong', a.ouvert ? 'ouvert' : '', a.nom), creer('br'), creer('small', '', a.ouvert ? 'Connecté en ce moment' : `Associé le ${jour.format(a.depuis)}`));
    b.type = 'button'; b.setAttribute('aria-label', `Retirer ${a.nom}`); b.onclick = () => appeler('/api/oublier', { id: a.id });
    li.append(d, b); return li;
  }));
  if (!e.appareils.length) el.appareils.append(creer('li', 'discret', "Aucun pour l'instant."));
  poser(el.souci, 'texte', e.reseau && !e.adresses.length ? (e.souci === 'EADDRINUSE' ? 'Un autre programme occupe déjà ce port sur le réseau.' : "Ce PC n'est relié à aucun réseau pour le moment.") : '');
  // À l'ouverture de la page, un code est prêt sans rien demander.
  if (e.reseau && !e.code && !demande) { demande = true; appeler('/api/code', {}); }
}

el.activer.onclick = () => { demande = true; appeler('/api/reseau', { actif: true }); };
el.couper.onclick = () => appeler('/api/reseau', { actif: false });
el.autre.onclick = () => { poser(el['fini-titre'], 'texte', ''); appeler('/api/code', {}); };
appeler('/api/appareils');
setInterval(() => { if (!document.hidden) appeler('/api/appareils'); }, 2000);
