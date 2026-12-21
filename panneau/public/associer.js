// Accueil d'un nouvel appareil : association avec le code du PC, puis installation.
import { coque, local, systeme, installee } from './coque.js';

const $ = (id) => document.getElementById(id);
const montrer = (id) => { for (const s of ['ios', 'saisie', 'pret']) $(s).hidden = s !== id; };
let code = /^#(\d{6})$/.exec(location.hash)?.[1] ?? '';

// Façon d'installer selon le système ; du texte simple, sans rien télécharger d'ailleurs.
const CONSEILS = {
  mac: ['Pour en faire une appli', 'Dans Safari : menu Fichier, puis « Ajouter au Dock ». Dans Chrome : menu ⋮, « Caster, enregistrer et partager », puis « Installer la page en tant qu’application ».'],
  windows: ['Pour en faire une appli', 'Dans Edge ou Chrome : menu, « Autres outils » ou « Caster, enregistrer et partager », puis « Installer la page en tant qu’application ».'],
  linux: ['Pour en faire une appli', 'Dans Chrome ou Chromium : menu ⋮, « Caster, enregistrer et partager », puis « Installer la page en tant qu’application ».'],
};

async function associer() {
  const r = await fetch('/api/appairer', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) }).catch(() => null);
  const j = await r?.json().catch(() => null);
  if (r?.ok) return true;
  montrer('saisie');
  $('erreur').textContent = j?.erreur || 'Le PC ne répond pas. Vérifiez que l’appli y est ouverte et que cet appareil est sur le même réseau.';
  return false;
}

async function pret() {
  if (installee) { location.replace('bord.html'); return; }
  montrer('pret');
  const [titre, texte] = CONSEILS[systeme] ?? [];
  if (titre) { const h = document.createElement('h2'), p = document.createElement('p'); h.textContent = titre; p.textContent = texte; $('conseil').replaceChildren(h, p); }
}

// Android : l'appli se télécharge depuis le PC ; elle reçoit ensuite l'adresse et le code.
async function accueilAndroid() {
  if (!(await fetch('spectre-orga.apk', { method: 'HEAD' }).catch(() => null))?.ok) return false;
  const h = document.createElement('h2'), liste = document.createElement('ol'), boutons = document.createElement('div');
  h.textContent = 'Installer l’appli Android';
  for (const t of ['Téléchargez l’appli, puis ouvrez le fichier. Android demande une autorisation : acceptez, elle vient de votre PC.', 'Revenez ici et touchez « Ouvrir dans l’appli ».']) { const li = document.createElement('li'); li.textContent = t; liste.append(li); }
  boutons.className = 'boutons';
  for (const [t, lien, classe] of [['Télécharger l’appli', 'spectre-orga.apk', 'bouton principal'], ['Ouvrir dans l’appli', `spectreorga://${location.host}/${code}`, 'bouton']]) { const a = document.createElement('a'); a.textContent = t; a.href = lien; a.className = classe; boutons.append(a); }
  const suite = document.createElement('button'); suite.type = 'button'; suite.textContent = 'Continuer dans le navigateur'; suite.onclick = async () => { if (code ? await associer() : (montrer('saisie'), false)) location.href = 'bord.html'; }; boutons.append(suite);
  $('pret').querySelector('h1').textContent = 'Spectre ORGA'; $('ouvrir').hidden = true;
  $('conseil').replaceChildren(h, liste, boutons); montrer('pret');
  return true;
}

$('formulaire').onsubmit = async (e) => {
  e.preventDefault();
  code = $('code').value.replace(/\D/g, '');
  $('erreur').textContent = '';
  if (await associer()) pret(); else $('code').select();
};
$('sans-installer').onclick = async () => { if (!code) { montrer('saisie'); $('code').focus(); } else if (await associer()) location.replace('bord.html'); };

async function demarrer() {
  if (local) { location.replace('bord.html'); return; }
  if ((await fetch('/api/moi').catch(() => null))?.ok) { pret(); return; }
  // iPhone et iPad : l'appli de l'écran d'accueil a sa propre mémoire, le code doit donc lui servir à elle.
  if (systeme === 'ios' && !installee) { $('appareil').textContent = /iPhone/.test(navigator.userAgent) ? 'iPhone' : 'iPad'; montrer('ios'); return; }
  if (systeme === 'android' && !coque && await accueilAndroid()) return;
  if (code) { if (await associer()) pret(); return; }
  montrer('saisie'); $('code').focus();
}
demarrer();
