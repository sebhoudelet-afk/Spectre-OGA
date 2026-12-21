// Où tourne la page : dans l'appli de bureau, l'appli Android, un navigateur, ce PC ou un autre appareil.
// L'appli se reconnaît à son nom de navigateur ; elle intercepte les adresses « spectre:// ».
export const coque = /SpectreOrga\/[\d.]+ \((\w+)\)/.exec(navigator.userAgent)?.[1] ?? null;
export const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const pomme = 'standalone' in navigator; // Safari sur iPhone et iPad
export const systeme = pomme && navigator.maxTouchPoints > 1 ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : /Macintosh/.test(navigator.userAgent) ? 'mac' : /Windows/.test(navigator.userAgent) ? 'windows' : 'linux';
export const installee = coque !== null || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

document.documentElement.dataset.coque = coque ?? 'navigateur';
document.documentElement.dataset.ou = local ? 'ici' : 'ailleurs';
// Une appli installée n'a ni onglets ni bouton retour : tout s'ouvre au même endroit.
if (installee || !local) for (const a of document.querySelectorAll('a[target]')) a.removeAttribute('target');

// Un appareil pas encore associé passe par la page d'accueil, qui demande le code.
export const associer = () => location.replace('associer.html');
