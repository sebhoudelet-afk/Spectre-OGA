'use strict';
// Rassemble ce que montre le dépôt public : la présentation, l'aide, les images et les notices, jamais le code.
//   node applis/vitrine.js <dossier>
const fs = require('node:fs'), path = require('node:path');
const RACINE = path.join(__dirname, '..');
const LOGO = ['applis/icones/logo-orga.png', 'docs/images/logo-orga.png'];

// La présentation sans la partie réservée à qui modifie le code.
function presentation() {
  const t = fs.readFileSync(path.join(RACINE, 'README.md'), 'utf8').replace(/\r\n/g, '\n'), debut = t.indexOf('\n## Pour modifier\n'), fin = t.indexOf('\n## Auteur\n');
  if (debut < 0 || fin < debut) throw new Error('README.md : parties « Pour modifier » et « Auteur » introuvables');
  return (t.slice(0, debut) + t.slice(fin)).replaceAll(LOGO[0], LOGO[1]);
}

function vitrine(vers) {
  fs.mkdirSync(path.join(vers, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(vers, 'README.md'), presentation());
  for (const f of ['AIDE.md', 'LICENCE-SDK-STAR-CITIZEN.txt', '.gitattributes']) fs.copyFileSync(path.join(RACINE, f), path.join(vers, f));
  fs.cpSync(path.join(RACINE, 'docs/images'), path.join(vers, 'docs/images'), { recursive: true });
  fs.copyFileSync(path.join(RACINE, LOGO[0]), path.join(vers, LOGO[1]));
  for (const d of ['Linux', 'Mac']) {
    fs.mkdirSync(path.join(vers, d), { recursive: true });
    for (const f of ['installer.sh', 'LISEZMOI.txt']) fs.copyFileSync(path.join(RACINE, d, f), path.join(vers, d, f));
  }
}

module.exports = { presentation };
if (require.main === module) {
  if (!process.argv[2]) { console.error('Usage : node applis/vitrine.js <dossier>'); process.exitCode = 1; } else vitrine(path.resolve(process.argv[2]));
}
