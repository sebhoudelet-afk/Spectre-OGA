'use strict';
// Transforme les codes internes du jeu en noms lisibles.

const MARQUES = {
  AEGS: 'Aegis', ANVL: 'Anvil', ARGO: 'ARGO', BANU: 'Banu', CNOU: 'C.O.', CRUS: 'Crusader', DRAK: 'Drake', ESPR: 'Esperia',
  GAMA: 'Gatac', GLSN: 'Gallenson', GREY: "Grey's Market", GRIN: 'Greycat', KRIG: 'Kruger', MISC: 'MISC', MRAI: 'Mirai',
  ORIG: 'Origin', RSI: 'RSI', TMBL: 'Tumbril', VNCL: 'Vanduul', XIAN: 'Aopoa', XNAA: 'Aopoa',
};
// Suffixes de variantes internes : livrées, versions de mission, etc.
const VARIANTES = /_(?:BTALA|Collector.*|Tutorial|Unmanned.*|PU.*|AI.*|NPC.*|Template.*|Exec.*)$/i;

function nomVaisseau(classe) {
  const [marque, ...reste] = String(classe).replace(/_\d{6,}$/, '').replace(VARIANTES, '').split('_');
  if (!MARQUES[marque]) return [marque, ...reste].join(' ');
  const modele = reste.join(' ').replace(/\bMk(\d)/g, 'Mk $1').replace(/\bGS MR\b/, 'MR').replace(/^m60$/, 'M60').replace(/^S65\b/, 'S-65').replace(/\bF7CM\b/, 'F7C-M').replace(/([a-z])([A-Z])/g, '$1 $2');
  return `${MARQUES[marque]} ${modele}`;
}

const LIEUX = {
  Nyx_Levski: 'Levski', GrimHEX: 'Grim HEX', Nyx_Kaboos: 'Kaboos', Stanton1_Lorville: 'Lorville', Stanton2_Orison: 'Orison',
  Stanton3_Area18: 'Area18', Stanton4_NewBabbage: 'New Babbage', RR_HUR_LEO: 'Everus Harbor', RR_CRU_LEO: 'Seraphim Station',
  RR_ARC_LEO: 'Baijini Point', RR_MIC_LEO: 'Port Tressler',
};
// Cibles quantum : mêmes lieux, autres codes.
const CIBLES = [
  [/levski/i, 'Levski'], [/grimhex/i, 'Grim HEX'], [/lorville/i, 'Lorville'], [/newbabbage/i, 'New Babbage'], [/area18/i, 'Area18'], [/orison/i, 'Orison'],
  [/cru-leo/i, 'Seraphim Station'], [/mic-leo/i, 'Port Tressler'], [/hur-leo/i, 'Everus Harbor'], [/arc-leo/i, 'Baijini Point'],
  [/Stanton_1_/, 'Hurston'], [/Stanton_2_/, 'Crusader'], [/Stanton_3_/, 'ArcCorp'], [/Stanton_4_/, 'microTech'],
  [/PartyMember/, 'un membre du groupe'], [/Quantum_Beacon|Bounty_Beacon|^MISSION_/, 'une balise de mission'],
];
const ASTRES = { HUR: 'HUR', CRU: 'CRU', ARC: 'ARC', MIC: 'MIC', S1: 'HUR', S2: 'CRU', S3: 'ARC', S4: 'MIC' };
const SYSTEMES = { stan: 'Stanton', stanton: 'Stanton', nyx: 'Nyx', pyro: 'Pyro', magnus: 'Magnus', castra: 'Castra', terra: 'Terra' };
const porte = (a, b) => `Porte ${SYSTEMES[a.toLowerCase()] || a}-${SYSTEMES[b.toLowerCase()] || b}`;

function nomLieu(code) {
  if (LIEUX[code]) return LIEUX[code];
  const entre = /\(([^)]+)\)/.exec(code);
  if (entre) return entre[1];
  let m = /^RR_([A-Z]+)_L(\d)/.exec(code);
  if (m) return `${m[1]}-L${m[2]}`;
  m = /^RR_JP_([A-Z][a-z]+)([A-Z][a-z]+)/.exec(code);
  if (m) return porte(m[1], m[2]);
  if (/DistributionCentre/.test(code)) return 'Centre de distribution';
  if (/Outpost/i.test(code)) return 'Avant-poste';
  if (/AsteroidCluster/.test(code)) return "Base d'astéroïdes";
  return code.replace(/_/g, ' ').replace(/\s+\d+$/, '');
}

// Renvoie '' quand le code ne dit rien d'utile au joueur.
function nomCible(code) {
  for (const [r, n] of CIBLES) if (r.test(code)) return n;
  let m = /RR_(S\d|[A-Z]{3})_L(\d)/.exec(code);
  if (m) return `${ASTRES[m[1]] || m[1]}-L${m[2]}`;
  m = /ext_([a-z]+)-([a-z]+)_jp/.exec(code);
  if (m) return porte(m[1], m[2]);
  return '';
}

module.exports = { nomVaisseau, nomLieu, nomCible };
