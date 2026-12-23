'use strict';
// Fabrique l'appli Android sans Android Studio : node construire.js
// Demande le SDK Android (build-tools et platform) et un JDK 17 ou plus.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const ICI = __dirname, FICHE = path.join(ICI, '../../panneau/version.json'), fiche = JSON.parse(fs.readFileSync(FICHE, 'utf8')), VERSION = fiche.version;
const NUMERO = VERSION.split('.').reduce((n, x) => n * 100 + Number(x), 0); // 1.1.0 donne 10100 : augmente à chaque version, Android l'exige
const premier = (l, quoi) => l.find((p) => p && fs.existsSync(p)) || (() => { throw new Error(`${quoi} introuvable`); })();
const SDK = premier([process.env.ANDROID_HOME, path.join(process.env.LOCALAPPDATA || '', 'Android/Sdk'), path.join(os.homedir(), 'Android/Sdk'), path.join(os.homedir(), 'Library/Android/sdk')], 'SDK Android');
const recent = (d) => path.join(d, fs.readdirSync(d).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1));
const outils = recent(path.join(SDK, 'build-tools')), jar = path.join(recent(path.join(SDK, 'platforms')), 'android.jar'), exe = process.platform === 'win32' ? '.exe' : '';
const locaux = path.join(process.env.LOCALAPPDATA || '', 'Programs');
const JDK = premier([process.env.JAVA_HOME && fs.existsSync(path.join(process.env.JAVA_HOME, 'bin', `javac${exe}`)) && process.env.JAVA_HOME, path.join(locaux, 'jdk21'), path.join(locaux, 'jdk17'), path.join(os.homedir(), 'tools/jdk-21')], 'JDK');
const lancer = (p, a) => execFileSync(p, a, { stdio: ['ignore', 'inherit', 'inherit'] }), java = (n) => path.join(JDK, 'bin', n + exe);

const T = fs.mkdtempSync(path.join(os.tmpdir(), 'spectre-apk-')), t = (...x) => path.join(T, ...x);
try {
  for (const d of ['gen', 'classes', 'dex']) fs.mkdirSync(t(d));
  lancer(path.join(outils, `aapt2${exe}`), ['compile', '--dir', path.join(ICI, 'res'), '-o', t('res.zip')]);
  lancer(path.join(outils, `aapt2${exe}`), ['link', '-o', t('base.apk'), '-I', jar, '--manifest', path.join(ICI, 'AndroidManifest.xml'), '--java', t('gen'), '--min-sdk-version', '24', '--target-sdk-version', '35', '--version-code', String(NUMERO), '--version-name', VERSION, t('res.zip')]);
  const sources = [path.join(ICI, 'src'), t('gen')].flatMap((d) => fs.readdirSync(d, { recursive: true }).filter((f) => f.endsWith('.java')).map((f) => path.join(d, f)));
  lancer(java('javac'), ['-encoding', 'UTF-8', '--release', '11', '-nowarn', '-Xlint:-options', '-classpath', jar, '-d', t('classes'), ...sources]);
  const classes = fs.readdirSync(t('classes'), { recursive: true }).filter((f) => f.endsWith('.class')).map((f) => t('classes', f));
  lancer(java('java'), ['-cp', path.join(outils, 'lib/d8.jar'), 'com.android.tools.r8.D8', '--release', '--min-api', '24', '--lib', jar, '--output', t('dex'), ...classes]);
  lancer(java('jar'), ['--update', '--no-manifest', '--file', t('base.apk'), '-C', t('dex'), 'classes.dex']);
  lancer(path.join(outils, `zipalign${exe}`), ['-f', '4', t('base.apk'), t('aligne.apk')]);

  // Signature propre à ce projet. À garder : sans elle, une mise à jour ne s'installe plus par-dessus.
  const cle = path.join(ICI, 'signature/spectre-orga.keystore'), mdp = path.join(ICI, 'signature/mot-de-passe.txt');
  if (!fs.existsSync(cle)) {
    fs.mkdirSync(path.dirname(cle), { recursive: true });
    fs.writeFileSync(mdp, crypto.randomBytes(24).toString('hex'));
    execFileSync(java('keytool'), ['-genkeypair', '-keystore', cle, '-storetype', 'PKCS12', '-alias', 'spectre', '-keyalg', 'RSA', '-keysize', '3072', '-validity', '10950', '-dname', 'CN=Spectre ORGA', '-storepass:file', mdp], { stdio: 'ignore' });
  }
  const sortie = path.join(ICI, '../../panneau/public/spectre-orga.apk'), signer = path.join(outils, 'lib/apksigner.jar');
  lancer(java('java'), ['-jar', signer, 'sign', '--ks', cle, '--ks-pass', `file:${mdp}`, '--v4-signing-enabled', 'false', '--out', sortie, t('aligne.apk')]);
  lancer(java('java'), ['-jar', signer, 'verify', '--min-sdk-version', '24', sortie]);
  fs.writeFileSync(FICHE, `${JSON.stringify({ ...fiche, apk: VERSION }, null, 2)}\n`);
  console.log(`Appli Android prête : ${path.normalize(sortie)} (${Math.round(fs.statSync(sortie).size / 1024)} Ko)`);
} finally { fs.rmSync(T, { recursive: true, force: true }); }
