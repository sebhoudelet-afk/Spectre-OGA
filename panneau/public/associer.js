// Accueil d'un nouvel appareil : association avec le code du PC, puis installation.
// Le QR code des Réglages mène à /i : le téléchargement de l'appli démarre tout seul.
import { coque, local, systeme, installee } from './coque.js';

const $ = (id) => document.getElementById(id);
const montrer = (id) => { for (const s of ['ios', 'saisie', 'pret']) $(s).hidden = s !== id; };
const installer = location.pathname === '/i';
let code = /^#(\d{6})$/.exec(location.hash)?.[1] ?? '';
let cle = /^#([a-f0-9]{64})$/.exec(location.hash)?.[1] ?? ''; // clé d'un appareil déjà associé : son icône, ou l'appli Android
let associe = false;

// Façon d'installer selon le système ; du texte simple, sans rien télécharger d'ailleurs.
const CONSEILS = {
  mac: ['Pour en faire une appli', 'Dans Safari : menu Fichier, puis « Ajouter au Dock ». Dans Chrome : menu ⋮, « Caster, enregistrer et partager », puis « Installer la page en tant qu’application ».'],
  windows: ['Pour en faire une appli', 'Dans Edge ou Chrome : menu, « Autres outils » ou « Caster, enregistrer et partager », puis « Installer la page en tant qu’application ».'],
  linux: ['Pour en faire une appli', 'Dans Chrome ou Chromium : menu ⋮, « Caster, enregistrer et partager », puis « Installer la page en tant qu’application ».'],
};

async function envoyer(chemin, corps = {}) {
  const r = await fetch(chemin, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) }).catch(() => null);
  return { ...(await r?.json().catch(() => null)), ok: Boolean(r?.ok) };
}

async function associer() {
  const r = await envoyer('/api/appairer', { code });
  if (r.ok) return true;
  montrer('saisie');
  $('erreur').textContent = r.erreur || 'Le PC ne répond pas. Vérifiez que l’appli y est ouverte et que cet appareil est sur le même réseau.';
  return false;
}

// iPhone et iPad : l'appli de l'écran d'accueil a sa propre mémoire. Son adresse porte donc la clé de cet appareil,
// et l'icône peut être posée n'importe quand, sans nouveau code.
async function icone() {
  if (!cle) cle = (await envoyer('/api/icone')).cle ?? '';
  if (cle) history.replaceState(null, '', `/i#${cle}`);
  $('appareil').textContent = /iPhone/.test(navigator.userAgent) ? 'iPhone' : 'iPad';
  $('ios-pas').hidden = $('ios-texte').hidden = !cle;
  $('ios-souci').textContent = cle ? '' : 'Pour poser l’icône, fermez puis rouvrez Spectre ORGA sur le PC de jeu, et rechargez cette page.';
  montrer('ios');
}

function pret() {
  if (installee) { location.replace('bord.html'); return; }
  if (systeme === 'ios') { icone(); return; }
  montrer('pret');
  const [titre, texte] = CONSEILS[systeme] ?? [];
  if (titre) { const h = document.createElement('h2'), p = document.createElement('p'); h.textContent = titre; p.textContent = texte; $('conseil').replaceChildren(h, p); }
}

// Android : l'appli se télécharge depuis GitHub ou le PC ; elle reçoit ensuite l'adresse, et le code ou la clé.
async function accueilAndroid() {
  if (!(await fetch('spectre-orga.apk', { method: 'HEAD' }).catch(() => null))?.ok) return false;
  const apk = (await fetch('lien-android').then((r) => r.json()).catch(() => null))?.lien ?? '/telecharger';
  const passe = code || cle || (associe && (await envoyer('/api/icone')).cle) || '';
  const h = document.createElement('h2'), liste = document.createElement('ol'), boutons = document.createElement('div');
  h.textContent = 'Installer l’appli Android';
  for (const t of [`${installer ? 'Le téléchargement démarre. Ouvrez ensuite le fichier' : 'Téléchargez l’appli, puis ouvrez le fichier'}. Android demande une autorisation : acceptez.`, 'Revenez ici et touchez « Ouvrir dans l’appli ».', 'L’appli propose de poser son icône sur l’écran d’accueil : acceptez, le QR code ne servira plus.']) { const li = document.createElement('li'); li.textContent = t; liste.append(li); }
  boutons.className = 'boutons';
  for (const [t, lien, classe] of [['Ouvrir dans l’appli', `spectreorga://${location.host}/${passe}`, installer], [installer ? 'Télécharger de nouveau' : 'Télécharger l’appli', apk, !installer]].sort((x, y) => y[2] - x[2])) { const a = document.createElement('a'); a.textContent = t; a.href = lien; a.className = `bouton${classe ? ' principal' : ''}`; boutons.append(a); }
  const suite = document.createElement('button'); suite.type = 'button'; suite.textContent = 'Continuer dans le navigateur'; suite.onclick = async () => { if (associe || (code ? await associer() : (montrer('saisie'), false))) location.href = 'bord.html'; }; boutons.append(suite);
  $('pret').querySelector('h1').textContent = 'Spectre ORGA'; $('ouvrir').hidden = true;
  $('conseil').replaceChildren(h, liste, boutons); montrer('pret');
  if (installer) location.assign(apk);
  return true;
}

$('formulaire').onsubmit = async (e) => {
  e.preventDefault();
  code = $('code').value.replace(/\D/g, '');
  $('erreur').textContent = '';
  if (await associer()) pret(); else $('code').select();
};

async function demarrer() {
  if (local) { location.replace('bord.html'); return; }
  if (cle && !(await envoyer('/api/entrer', { cle })).ok) cle = '';
  associe = Boolean(cle) || Boolean((await fetch('/api/moi').catch(() => null))?.ok);
  // Venu installer l'appli Android : même un navigateur déjà associé passe par l'installation.
  if (associe && !(installer && systeme === 'android' && !installee)) { pret(); return; }
  if (systeme === 'android' && !coque && await accueilAndroid()) return;
  if (code) { if (await associer()) pret(); return; }
  montrer('saisie'); $('code').focus();
}
demarrer();
