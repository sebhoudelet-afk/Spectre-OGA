'use strict';
// Ouvre une page du panneau comme une application. Démarre le serveur si besoin,
// sans fenêtre : il s'arrête seul dix minutes après la fermeture de la dernière page.
//   node ouvrir.js          tableau de bord sur le deuxième écran : l'appli si elle est là, sinon Chrome ou Edge
//   node ouvrir.js infos    vue Infos, dans le navigateur

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { execFileSync, spawn } = require('node:child_process');

const PORT = 8642;
const URL_BASE = `http://localhost:${PORT}/`;

const repond = () => new Promise((ok) => {
  const r = http.get(`http://127.0.0.1:${PORT}/`, { timeout: 2000 }, (res) => { res.resume(); ok(true); });
  r.on('timeout', () => r.destroy());
  r.on('error', () => ok(false));
});

async function demarrerServeur() {
  if (await repond()) return;
  const journal = fs.openSync(path.join(__dirname, 'panneau.log'), 'w');
  spawn(process.execPath, ['serveur.js', '--discret'], { cwd: __dirname, detached: true, windowsHide: true, stdio: ['ignore', journal, journal] }).unref();
  for (let i = 0; i < 75; i++) {
    if (await repond()) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Le panneau ne démarre pas. Détails dans panneau.log.');
}

function trouver(...chemins) {
  const racines = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
  for (const c of chemins) for (const r of racines) { const f = path.join(r, c); if (fs.existsSync(f)) return f; }
  return null;
}

// Deuxième écran s'il existe, sinon l'écran principal.
function ecran() {
  try {
    const s = execFileSync('powershell', ['-NoProfile', '-Command', "Add-Type -AssemblyName System.Windows.Forms; $e = [Windows.Forms.Screen]::AllScreens | Sort-Object Primary | Select-Object -First 1; '{0} {1} {2} {3}' -f $e.WorkingArea.X, $e.WorkingArea.Y, $e.WorkingArea.Width, $e.WorkingArea.Height"], { encoding: 'utf8', windowsHide: true });
    const v = s.trim().split(/\s+/).map(Number);
    if (v.length === 4 && v.every(Number.isFinite)) return v;
  } catch { /* position par défaut */ }
  return [0, 0, 1280, 800];
}

async function principal() {
  // L'appli de bureau, quand elle est là, fait la même chose dans sa propre fenêtre.
  const appli = path.join(__dirname, '..', 'Spectre ORGA.exe');
  if (process.argv[2] !== 'infos' && fs.existsSync(appli)) { spawn(appli, [], { detached: true, stdio: 'ignore' }).unref(); return; }
  await demarrerServeur();
  const navigateur = trouver('Google\\Chrome\\Application\\chrome.exe', 'Microsoft\\Edge\\Application\\msedge.exe');
  const infos = process.argv[2] === 'infos';
  if (!navigateur) { spawn('cmd', ['/c', 'start', '', URL_BASE + (infos ? 'infos.html' : 'bord.html')], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); return; }
  const [x, y, l, h] = infos ? [] : ecran();
  // Profil à part : sans lui, un navigateur déjà ouvert ignore la position demandée.
  const args = infos ? [`${URL_BASE}infos.html`] : [`--app=${URL_BASE}bord.html`, `--user-data-dir=${path.join(__dirname, '.fenetre')}`, `--window-position=${x},${y}`, `--window-size=${l},${h}`, '--start-maximized', '--no-first-run', '--no-default-browser-check'];
  spawn(navigateur, args, { detached: true, stdio: 'ignore' }).unref();
}

principal().catch((e) => { console.error(`\n  ${e.message}\n`); process.exitCode = 1; });
