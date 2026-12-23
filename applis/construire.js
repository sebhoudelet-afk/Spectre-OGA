'use strict';
// Fabrique les applis à partir du dossier panneau :
//   node construire.js windows   compile l'appli, la pose à la racine du projet et fait l'installateur
//                                (--deja-compile pour ne refaire que l'installateur)
//   node construire.js serveur   rassemble le serveur et Node dans sortie/serveur (utilisé pour Linux)
//   node android/construire.js   appli Android
const fs = require('node:fs'), path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const { presentation } = require('./vitrine');

const ICI = __dirname, RACINE = path.join(ICI, '..'), SORTIE = path.join(ICI, 'sortie');
const VERSION = require('../panneau/version.json').version;

// Les applis distribuées ne livrent pas le code source : commentaires et noms d'origine sont retirés.
// ESBUILD : chemin d'un esbuild déjà présent. Sinon npx prend cette version précise.
function compacter(panneau) {
  const js = (d) => fs.readdirSync(path.join(panneau, d)).filter((f) => /\.(js|css)$/.test(f)).map((f) => `${d}/${f}`);
  const passer = (fichiers, ...options) => {
    const a = [...fichiers, '--minify', '--charset=utf8', '--legal-comments=none', '--log-level=warning', '--allow-overwrite', '--outbase=.', '--outdir=.', ...options], o = { cwd: panneau, stdio: 'inherit' };
    if (process.env.ESBUILD) execFileSync(process.env.ESBUILD, a, o); else execFileSync('npx', ['--yes', 'esbuild@0.28.2', ...a], { ...o, shell: process.platform === 'win32' });
  };
  passer(['serveur.js', 'simulateur.js', ...js('lib')], '--platform=node', '--format=cjs');
  passer(js('public'), '--format=esm');
  for (const f of fs.readdirSync(path.join(panneau, 'lib')).filter((x) => x.endsWith('.json'))) { const c = path.join(panneau, 'lib', f); fs.writeFileSync(c, JSON.stringify(JSON.parse(fs.readFileSync(c, 'utf8')))); }
  for (const f of fs.readdirSync(path.join(panneau, 'public')).filter((x) => x.endsWith('.html'))) { const c = path.join(panneau, 'public', f); fs.writeFileSync(c, fs.readFileSync(c, 'utf8').replace(/<!--[\s\S]*?-->/g, '')); }
}

// Uniquement les fichiers du programme : jamais la phrase secrète, les appareils ni l'historique du joueur.
function copierServeur(vers) {
  fs.rmSync(vers, { recursive: true, force: true });
  const panneau = path.join(RACINE, 'panneau');
  for (const f of ['serveur.js', 'simulateur.js', 'version.json', 'lib', 'public']) fs.cpSync(path.join(panneau, f), path.join(vers, 'panneau', f), { recursive: true });
  compacter(path.join(vers, 'panneau'));
  const intrus = fs.readdirSync(vers, { recursive: true }).filter((f) => /local\.json|\.log$|\.keystore|mot-de-passe|\.fenetre/.test(f));
  if (intrus.length) throw new Error(`Fichier personnel dans le paquet : ${intrus}`);
  fs.copyFileSync(path.join(RACINE, 'LICENCE-SDK-STAR-CITIZEN.txt'), path.join(vers, 'LICENCE-SDK-STAR-CITIZEN.txt'));
  fs.writeFileSync(path.join(vers, 'README.md'), presentation());
  const node = path.join(vers, process.platform === 'win32' ? 'node.exe' : 'node');
  fs.copyFileSync(process.execPath, node);
  if (process.platform !== 'win32') fs.chmodSync(node, 0o755);
  const licence = [path.join(path.dirname(process.execPath), 'LICENSE'), path.join(path.dirname(process.execPath), '..', 'LICENSE')].find((f) => fs.existsSync(f));
  fs.writeFileSync(path.join(vers, 'LICENCE-NODE.txt'), licence ? fs.readFileSync(licence) : `Node.js ${process.version}, licence MIT : https://github.com/nodejs/node/blob/main/LICENSE\n`);
}

// Chaque nouvelle version remplace la précédente : seuls nos installateurs d'une autre version partent.
function retirerAnciennes() {
  for (const f of fs.readdirSync(SORTIE)) {
    const v = /^Spectre-ORGA-(\d+\.\d+\.\d+)-(?:Windows\.exe|Android\.apk|Mac\.dmg|Linux\.(?:deb|AppImage))$/.exec(f)?.[1];
    if (v && v !== VERSION) { fs.rmSync(path.join(SORTIE, f)); console.log(`Ancienne version retirée : ${f}`); }
  }
}

// Rust écrit dans l'appli le chemin des fichiers compilés, donc le nom de session Windows : on le remplace.
const sansChemins = [[RACINE, 'spectre-orga'], [os.homedir(), '~']].map(([a, b]) => `--remap-path-prefix=${a}=${b}`).join('\x1f');

function windows() {
  const cible = process.env.CARGO_TARGET_DIR || path.join(ICI, 'bureau/target');
  if (!process.argv.includes('--deja-compile')) execFileSync('cargo', ['build', '--release', ...(process.argv.includes('--hors-ligne') ? ['--offline'] : [])], { cwd: path.join(ICI, 'bureau'), stdio: 'inherit', env: { ...process.env, CARGO_ENCODED_RUSTFLAGS: sansChemins } });
  const exe = path.join(cible, 'release/spectre-orga.exe'), contenu = path.join(SORTIE, 'windows');
  copierServeur(contenu);
  fs.copyFileSync(exe, path.join(contenu, 'Spectre ORGA.exe'));
  try { fs.copyFileSync(exe, path.join(RACINE, 'Spectre ORGA.exe')); } catch (e) { throw new Error(e.code === 'EBUSY' ? 'Fermez Spectre ORGA avant de la refabriquer.' : e.message); }
  const nsis = [path.join(process.env.LOCALAPPDATA, 'tauri/NSIS/makensis.exe'), path.join(process.env['ProgramFiles(x86)'], 'NSIS/makensis.exe')].find((f) => fs.existsSync(f));
  if (!nsis) throw new Error('NSIS introuvable : pas d\'installateur');
  const installateur = path.join(SORTIE, `Spectre-ORGA-${VERSION}-Windows.exe`);
  execFileSync(nsis, ['/V2', '/INPUTCHARSET', 'UTF8', `/DVERSION=${VERSION}`, `/DSORTIE=${installateur}`, `/DCONTENU=${contenu}`, `/DICONE=${path.join(ICI, 'bureau/icons/icon.ico')}`, path.join(ICI, 'bureau/installateur.nsi')], { stdio: 'inherit' });
  fs.rmSync(contenu, { recursive: true });
  if (require('../panneau/version.json').apk !== VERSION) throw new Error('Appli Android en retard : lancez d\'abord node applis/android/construire.js');
  const apk = path.join(RACINE, 'panneau/public/spectre-orga.apk');
  if (fs.existsSync(apk)) fs.copyFileSync(apk, path.join(SORTIE, `Spectre-ORGA-${VERSION}-Android.apk`));
  retirerAnciennes(); // en dernier : si la fabrication échoue, l'ancienne version reste là
  for (const f of fs.readdirSync(SORTIE)) console.log(`${(fs.statSync(path.join(SORTIE, f)).size / 1048576).toFixed(1)} Mo  ${f}`);
}

fs.mkdirSync(SORTIE, { recursive: true });
if (process.argv[2] === 'windows') windows();
else if (process.argv[2] === 'serveur') copierServeur(path.join(SORTIE, 'serveur'));
else { console.error('Usage : node construire.js windows | serveur'); process.exitCode = 1; }
