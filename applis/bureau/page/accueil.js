// Page d'accueil de l'appli : rouvre le dernier PC, ou aide à le trouver.
const { invoke } = window.__TAURI__.core;
const $ = (id) => document.getElementById(id);
let actif = true;

async function essayer(titre, commande, valeurs) {
  $('titre').textContent = titre; $('souci').textContent = '';
  for (const b of document.querySelectorAll('button')) b.disabled = true;
  try { await invoke(commande, valeurs); actif = false; } catch (e) {
    $('souci').textContent = e; choisir();
  } finally { for (const b of document.querySelectorAll('button')) b.disabled = false; }
}

let recherche = false;
async function choisir() {
  $('titre').textContent = 'Où est votre PC de jeu ?';
  $('choix').hidden = false;
  if (recherche) return;
  recherche = true;
  while (actif) {
    const pcs = await invoke('chercher').catch(() => []);
    $('etat').textContent = pcs.length ? '' : "Aucun trouvé pour l'instant. Sur le PC de jeu, ouvrez l'appli et autorisez l'accès dans « Mes appareils ».";
    $('pcs').replaceChildren(...pcs.map((p) => { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = `${p.nom} · ${p.adresse.split(':')[0]}`; b.onclick = () => essayer(`Connexion à ${p.nom}…`, 'rejoindre', { adresse: p.adresse }); li.append(b); return li; }));
    await new Promise((r) => setTimeout(r, 1500));
  }
}

$('ici').onclick = () => essayer('Démarrage…', 'ici');
$('formulaire').onsubmit = (e) => { e.preventDefault(); essayer('Connexion…', 'rejoindre', { adresse: $('adresse').value }); };

const s = await invoke('situation');
$('ce-pc').hidden = !s.heberge;
if (location.hash === '#choix' || !s.connu) choisir();
else if (s.connu.startsWith('localhost')) essayer('Ouverture…', 'ici');
else essayer(`Connexion à ${s.connu.split(':')[0]}…`, 'rejoindre', { adresse: s.connu });
