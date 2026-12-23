'use strict';
// Mises à jour depuis les versions publiées sur GitHub.
// Une version n'est installée que si son empreinte SHA-256 est celle que GitHub annonce,
// jamais si elle est plus ancienne, et jamais pendant que quelqu'un se sert de l'appli.

const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const VERSION = /^v?(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/;
const TAILLE_MAX = 300 * 1048576;

function plusRecente(a, b) {
  const [x, y] = [a, b].map((v) => (VERSION.exec(v) || [0, 0, 0, 0]).slice(1).map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

const empreinteDe = (fichier) => new Promise((ok) => {
  const h = crypto.createHash('sha256'), f = fs.createReadStream(fichier);
  f.on('data', (d) => h.update(d)); f.on('end', () => ok(h.digest('hex'))); f.on('error', () => ok(null));
});

class MiseAJour extends EventEmitter {
  constructor({ version, depot, dossier, installable = false, auto = true, api = 'https://api.github.com', site = 'https://github.com', delaiMs = 15000, premiereMs = 20000, toutesMs = 6 * 36e5, lancer = null }) {
    super();
    Object.assign(this, { version, depot, dossier, installable, auto, api, site, delaiMs, premiereMs, toutesMs });
    this.lancer = lancer || ((exe, args) => new Promise((ok, ko) => { const p = spawn(exe, args, { cwd: path.dirname(exe), detached: true, stdio: 'ignore' }); p.once('error', ko); p.once('spawn', () => { p.unref(); ok(); }); }));
    this.etat = 'attente';
    this.publiee = null; // dernière version vue sur GitHub : { version, windows, android }
    this.part = 0;
    this.verifieA = null;
    this.travail = null;
    this.fiche = path.join(dossier, 'prete.json');
  }

  resume() {
    const nouvelle = this.publiee && plusRecente(this.publiee.version, this.version) ? this.publiee.version : null;
    return { version: this.version, depot: this.depot, etat: this.etat, nouvelle, part: this.part, verifieA: this.verifieA, auto: this.auto, installable: this.installable };
  }

  // Adresse GitHub de l'appli Android, seulement si elle est vraiment publique.
  get android() { return this.publiee?.android?.url ?? null; }

  _passer(etat) { this.etat = etat; this.emit('etat'); }

  demarrer() {
    this.premiere = setTimeout(() => { if (this.auto) this.chercher(); }, this.premiereMs);
    this.reguliere = setInterval(() => { if (this.auto) this.chercher(); }, this.toutesMs);
    this.premiere.unref(); this.reguliere.unref();
  }

  arreter() { clearTimeout(this.premiere); clearInterval(this.reguliere); this.coupure?.abort(); }

  regler(auto) { this.auto = auto; this.emit('etat'); if (auto && ['attente', 'disponible'].includes(this.etat)) this.chercher(); }

  chercher() { return (this.travail ??= this._chercher().finally(() => { this.travail = null; })); }

  async _chercher() {
    if (this.etat === 'installe') return;
    this._passer('cherche');
    let r;
    try {
      r = await fetch(`${this.api}/repos/${this.depot}/releases/latest`, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'Spectre-ORGA' }, signal: AbortSignal.timeout(this.delaiMs) });
      if (r.status === 404) { this.publiee = null; this.verifieA = Date.now(); this._passer('absente'); return; } // rien de publié, ou dépôt privé
      if (!r.ok) throw new Error(`GitHub : ${r.status}`);
      this.publiee = this._lire(await r.json());
    } catch { this._passer('erreur'); return; }
    this.verifieA = Date.now();
    if (!this.publiee) { this._passer('absente'); return; }
    if (!plusRecente(this.publiee.version, this.version)) { this._passer('a-jour'); return; }
    const prete = this.lirePrete();
    if (prete?.essayee && prete.version === this.publiee.version) { this._passer('echec'); return; }
    if (!this.installable || !this.publiee.windows || !this.auto) { this._passer('disponible'); return; }
    await this.telecharger();
  }

  _lire(j) {
    const v = VERSION.exec(j?.tag_name || '');
    if (!v || j.draft || j.prerelease) return null;
    const version = v.slice(1).map(Number).join('.');
    const fichier = (fin) => {
      const nom = `Spectre-ORGA-${version}-${fin}`, a = (Array.isArray(j.assets) ? j.assets : []).find((x) => x?.name === nom), sha = /^sha256:([a-f0-9]{64})$/.exec(a?.digest || '')?.[1];
      // Uniquement un fichier de ce dépôt, avec une empreinte à comparer.
      return sha && a.size > 0 && a.size <= TAILLE_MAX && String(a.browser_download_url).startsWith(`${this.site}/${this.depot}/releases/download/`) ? { nom, url: a.browser_download_url, taille: a.size, sha } : null;
    };
    return { version, windows: fichier('Windows.exe'), android: fichier('Android.apk') };
  }

  async telecharger() {
    const { version, windows: f } = this.publiee, cible = path.join(this.dossier, f.nom), partiel = `${cible}.partiel`;
    fs.mkdirSync(this.dossier, { recursive: true });
    for (const x of fs.readdirSync(this.dossier)) if (x !== f.nom && x !== 'prete.json') fs.rmSync(path.join(this.dossier, x), { force: true });
    if (await empreinteDe(cible) !== f.sha) {
      this.part = 0; this._passer('telecharge');
      const coupure = this.coupure = new AbortController(), sortie = fs.createWriteStream(partiel), h = crypto.createHash('sha256');
      let lus = 0, veille, dit = 0;
      const attendre = () => { clearTimeout(veille); veille = setTimeout(() => coupure.abort(), this.delaiMs * 2); }; // réseau muet
      try {
        attendre();
        const r = await fetch(f.url, { headers: { 'user-agent': 'Spectre-ORGA' }, signal: coupure.signal });
        if (!r.ok) throw new Error(`GitHub : ${r.status}`);
        for await (const d of r.body) {
          attendre(); lus += d.length; h.update(d);
          if (lus > f.taille) break;
          if (!sortie.write(d)) await new Promise((ok, ko) => { sortie.once('drain', ok); sortie.once('error', ko); });
          this.part = lus / f.taille;
          if (Date.now() - dit > 500) { dit = Date.now(); this.emit('etat'); }
        }
        await new Promise((ok, ko) => { sortie.once('error', ko); sortie.end(ok); });
      } catch { sortie.destroy(); fs.rmSync(partiel, { force: true }); this._passer('erreur'); return; } finally { clearTimeout(veille); this.coupure = null; }
      if (lus !== f.taille || h.digest('hex') !== f.sha) { fs.rmSync(partiel, { force: true }); this._passer('refusee'); return; }
      fs.renameSync(partiel, cible);
    }
    this._noter({ version, nom: f.nom, sha: f.sha, essayee: false });
    this._passer('prete');
  }

  _noter(p) { fs.writeFileSync(this.fiche, JSON.stringify(p)); }

  // Version déjà téléchargée, gardée d'un lancement à l'autre.
  lirePrete() {
    try {
      const p = JSON.parse(fs.readFileSync(this.fiche, 'utf8'));
      return this.installable && plusRecente(p.version, this.version) && p.nom === `Spectre-ORGA-${p.version}-Windows.exe` && fs.existsSync(path.join(this.dossier, p.nom)) ? p : null;
    } catch { return null; }
  }

  // Après une mise à jour réussie, l'installateur ne sert plus.
  nettoyer() { if (!this.lirePrete()) fs.rmSync(this.dossier, { recursive: true, force: true }); }

  // Vrai si l'installateur est parti. Tout seul, on n'essaie chaque version qu'une fois.
  async installer({ relancer, seul = false }) {
    if (seul && !this.auto) return false;
    if (!seul && this.publiee?.windows && this.lirePrete()?.version !== this.publiee.version) await this.telecharger();
    const p = this.lirePrete();
    if (!p || (seul && p.essayee)) return false;
    const exe = path.join(this.dossier, p.nom);
    if (await empreinteDe(exe) !== p.sha) { fs.rmSync(this.dossier, { recursive: true, force: true }); this._passer('refusee'); return false; }
    this._noter({ ...p, essayee: true });
    try { await this.lancer(exe, ['/S', ...(relancer ? ['/RELANCER'] : [])]); } catch { this._passer('echec'); return false; }
    this._passer('installe');
    return true;
  }
}

module.exports = { MiseAJour, plusRecente };
