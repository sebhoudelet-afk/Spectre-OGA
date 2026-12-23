// Vue Réglages : nombre de touches, installation par QR code, mises à jour.
import { poser, creer } from './commun.js';
import { coque, local, systeme, installee } from './coque.js';

const heure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const appeler = async (chemin, corps) => {
  const r = await fetch(chemin, corps ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) } : undefined).catch(() => null), j = await r?.json().catch(() => null);
  return r?.ok ? j : { erreur: j?.erreur || "L'appli ne répond plus sur ce PC. Relancez-la." };
};
// « 1.10.0 » est plus récent que « 1.9.2 ».
export const plusRecente = (a, b) => { const [x, y] = [a, b].map((v) => String(v ?? '').split('.').map(Number)); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };

export function creerReglages(el, { taille, changerTaille }) {
  const visible = (id, v) => poser(el[id], 'hidden', !v), texte = (id, v) => poser(el[id], 'texte', v);

  // ---------- Nombre de touches ----------
  const choix = [...el.reglages.querySelectorAll('[data-taille]')];
  const marquer = (n) => { for (const b of choix) poser(b, 'aria-pressed', String(Number(b.dataset.taille) === n)); };
  for (const b of choix) {
    b.firstElementChild.append(...Array.from({ length: Number(b.dataset.taille) }, () => creer('i')));
    b.onclick = () => { marquer(Number(b.dataset.taille)); changerTaille(Number(b.dataset.taille)); };
  }
  marquer(taille);

  // ---------- Icône sur l'écran d'accueil ----------
  // Sans elle, il faut retrouver l'adresse ou rescanner le QR code. L'appli Android sait la poser depuis la version 1.2.0.
  const mienne = coque === 'android' ? /SpectreOrga\/([\d.]+)/.exec(navigator.userAgent)?.[1] : null;
  const mobile = !local && !installee && ['ios', 'android'].includes(systeme), dansAppli = Boolean(mienne) && !plusRecente('1.2.0', mienne);
  const quoi = systeme === 'ios' ? ['L’icône Spectre ORGA ouvre le deck en un appui, sans QR code.', 'Ajouter l’icône'] : ['L’appli Android pose son icône sur l’écran d’accueil : plus besoin du QR code.', 'Installer l’appli'];
  visible('i-icone', mobile || dansAppli);
  texte('i-icone-texte', dansAppli ? 'L’icône Spectre ORGA ouvre le deck en un appui depuis l’écran d’accueil.' : quoi[0]); texte('i-icone-lien', dansAppli ? 'Ajouter l’icône' : quoi[1]);
  if (dansAppli) el['i-icone-lien'].href = 'spectre://icone';
  let rappel = mobile; try { rappel &&= localStorage.getItem('icone') !== 'non'; } catch { /* mémoire refusée : le rappel revient */ }
  visible('avis-icone', rappel); texte('avis-icone-texte', quoi[0]); texte('avis-icone-lien', quoi[1]);
  el['avis-icone-non'].onclick = () => { visible('avis-icone', false); try { localStorage.setItem('icone', 'non'); } catch { /* idem */ } };

  // ---------- Installation par QR code ----------
  let ouverte = false, minuterie = 0, connus = null, demande = false;
  function installation(e) {
    if (e.erreur) { texte('i-souci', e.erreur); return; }
    const nouveau = connus && e.appareils.find((a) => !connus.includes(a.id));
    if (nouveau) texte('i-nom', `${nouveau.nom} : relié à ce PC.`);
    connus = e.appareils.map((a) => a.id);
    visible('i-ferme', !e.reseau); visible('i-code', e.reseau && e.installer); visible('i-fini', e.reseau && !e.code && el['i-nom'].textContent); visible('i-pied', e.reseau || e.appareils.length > 0);
    if (e.installer) { poser(el['i-qr'], 'viewBox', `0 0 ${e.installer.taille} ${e.installer.taille}`); poser(el['i-trait'], 'd', e.installer.chemin); }
    texte('i-reste', e.installer && e.reste ? `Ce QR code sert pour un seul appareil et change dans ${Math.max(1, Math.round(e.reste / 60000))} min.` : '');
    texte('i-souci', e.reseau && !e.adresses.length ? (e.souci === 'EADDRINUSE' ? 'Un autre programme occupe déjà ce port sur le réseau.' : "Ce PC n'est relié à aucun réseau pour le moment.") : '');
    // Accès déjà autorisé : le QR code est prêt dès l'ouverture de la page.
    if (e.reseau && !e.code && !demande) { demande = true; appeler('/api/code', {}).then(installation); }
  }
  const relire = async () => { if (ouverte && !document.hidden) installation(await appeler('/api/appareils')); };
  el['i-activer'].onclick = async () => { demande = true; installation(await appeler('/api/reseau', { actif: true })); };
  el['i-autre'].onclick = async () => { texte('i-nom', ''); installation(await appeler('/api/code', {})); };
  visible('i-ailleurs', !local);

  // ---------- Mises à jour ----------
  let page = null; // version des pages affichées : si le PC change de version, on recharge
  const ETATS = {
    attente: () => 'Première vérification dans un instant.',
    cherche: () => 'Recherche en cours…',
    'a-jour': (d) => `À jour. Vérifié à ${heure.format(d.verifieA)}.`,
    absente: () => "Aucune version publique sur GitHub pour l'instant. L'appli réessaiera toute seule.",
    erreur: () => "GitHub ne répond pas. L'appli réessaiera toute seule.",
    refusee: () => 'Fichier abîmé ou incomplet : il n’a pas été installé. L’appli réessaiera toute seule.',
    echec: () => 'L’installation de cette version n’a pas abouti. Vous pouvez la relancer.',
    disponible: (d) => (d.installable ? 'Une nouvelle version est disponible.' : `Une nouvelle version est disponible sur github.com/${d.depot}/releases.`),
    telecharge: (d) => `Téléchargement : ${Math.round(d.part * 100)} %`,
    prete: (d) => (d.auto ? 'Prête. Elle s’installera une fois l’appli fermée, ou à sa prochaine ouverture.' : 'Prête à installer.'),
    installe: () => "Installation… L'appli se rouvre toute seule dans quelques secondes.",
    demo: () => 'Mode démo : pas de mise à jour.',
  };
  function maj(d) {
    if (page && page !== d.version) { location.reload(); return; }
    page = d.version;
    texte('m-version', d.version); texte('m-nouvelle', d.nouvelle || ''); visible('m-bloc-nouvelle', Boolean(d.nouvelle)); texte('m-etat', ETATS[d.etat]?.(d) ?? '');
    visible('m-rail', d.etat === 'telecharge'); el['m-part'].style.transform = `scaleX(${d.part || 0})`;
    const pc = local && d.etat !== 'demo';
    visible('m-boutons', pc); visible('m-installer', d.installable && ['disponible', 'prete', 'echec'].includes(d.etat)); el['m-chercher'].disabled = ['cherche', 'telecharge', 'installe'].includes(d.etat);
    visible('m-reglage', pc); el['m-auto'].checked = d.auto;
    texte('m-explication', !pc ? '' : d.installable ? 'L’appli demande à GitHub s’il existe une version plus récente, au démarrage puis toutes les six heures. Rien d’autre n’est envoyé.'
      : 'Cette copie n’a pas été posée par l’installateur Windows : elle signale les nouvelles versions, mais ne se remplace pas toute seule.');
    // Appli Android plus ancienne que celle fournie par le PC.
    const retard = Boolean(mienne) && plusRecente(d.apk, mienne), seule = retard && !plusRecente('1.1.0', mienne);
    visible('maj-android', retard); visible('maj-lien', seule); texte('maj-texte', seule ? `Version ${d.apk} de l’appli disponible pour cet appareil.` : `Version ${d.apk} de l’appli disponible : visez le QR code des Réglages du PC pour l’installer.`);
  }
  el['m-installer'].onclick = () => appeler('/api/maj', { installer: true }).then((r) => { if (r.erreur) texte('m-etat', r.erreur); });
  el['m-chercher'].onclick = () => appeler('/api/maj', { chercher: true });
  el['m-auto'].onchange = () => appeler('/api/maj', { auto: el['m-auto'].checked });

  return {
    maj,
    ouvrir(oui) {
      if (oui === ouverte) return;
      ouverte = oui; clearInterval(minuterie);
      if (oui && local) { demande = false; relire(); minuterie = setInterval(relire, 2000); }
    },
  };
}
