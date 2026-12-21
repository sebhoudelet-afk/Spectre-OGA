'use strict';
// Retrouve le dossier LIVE du jeu : réglage du joueur, puis journal du lanceur officiel, puis emplacements habituels.
// Lecture seule.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const valable = (d) => fs.existsSync(path.join(d, 'Game.log')) || fs.existsSync(path.join(d, 'logbackups'));

// Dossiers LIVE cités dans le journal du lanceur, le plus récent d'abord. Il peut être gros : la fin suffit.
function duLanceur(fichier, octets = 4 << 20) {
  let texte;
  try {
    const f = fs.openSync(fichier, 'r'), taille = fs.fstatSync(f).size, n = Math.min(taille, octets), b = Buffer.alloc(n);
    fs.readSync(f, b, 0, n, taille - n); fs.closeSync(f);
    texte = b.toString('utf8');
  } catch { return []; }
  const vus = [...texte.matchAll(/[A-Za-z]:\\+[^"<>|*?,\r\n]{0,150}?StarCitizen\\+LIVE(?![\w-])/g)].map((m) => m[0].replace(/\\+/g, '\\'));
  return [...new Set(vus.reverse())];
}

function dossierJeu(config = {}, { env = process.env, maison = os.homedir(), existe = valable } = {}) {
  const LINUX = 'drive_c/Program Files/Roberts Space Industries/StarCitizen/LIVE';
  return [
    config.dossierJeu,
    ...(env.APPDATA ? duLanceur(path.join(env.APPDATA, 'rsilauncher/logs/log.log')) : []),
    'C:\\Program Files\\Roberts Space Industries\\StarCitizen\\LIVE',
    ...['Games/star-citizen', '.wine'].map((d) => path.join(maison, d, LINUX)),
  ].filter(Boolean).find(existe);
}

module.exports = { dossierJeu, duLanceur };
