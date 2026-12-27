// Les sons de la maquette, pris au dépôt : les huit kits d'usine (mac/sons/kits) et les 64 modèles des fûts
// (mac/moteur/src/batterie/modeles.json), chacun rendu et mesuré pour sa place sur la carte.
//
//   node outils/maquettes_batterie/sons.js      écrit build/maquettes-batterie/sons-donnees.js
const fs = require('node:fs');
const path = require('node:path');
const { rendreCoup, mesurerCoup } = require('./synthe.js');

const RACINE = path.join(__dirname, '..', '..');
const lire = (f) => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8'));
const registre = lire('mac/contrats/reglages/batterie.json');
const modeles = lire('mac/moteur/src/batterie/modeles.json');
const FUTS = ['Kick', 'Snare', 'Hat', 'Open', 'Clap', 'Tom', 'Perc', 'Ride'];
const KITS = ['beton', 'forge', 'neon', 'orage', 'crypte', 'cabane', 'velours', 'poussiere'];

const defauts = {};
const sorte = {}; // ce qui se mélange en ligne droite, en rapport (« exp »), ou pas du tout (un choix)
for (const m of registre.modules) {
  if (m.module === 'fut') continue;
  for (const r of m.reglages) {
    const id = `${m.module.slice(4)}.${r.id}`;
    defauts[id] = r.defaut;
    sorte[id] = r.genre === 'choix' || r.genre === 'bascule' || r.genre === 'entier' ? 'choix' : r.courbe === 'exp' ? 'exp' : 'droit';
  }
}
const noms = registre.modules[0].noms_modeles;
const propre = (reglages) =>
  Object.fromEntries(
    Object.entries(reglages)
      .filter(([k]) => k.startsWith('fut_') && k !== 'fut_couleur.echo' && k !== 'fut_couleur.reverbe')
      .map(([k, v]) => [k.slice(4), Math.round(v * 1000) / 1000]),
  );

const sons = [];
FUTS.forEach((fut, f) => {
  modeles.futs[fut].forEach((m, k) => sons.push({ fut: f, nom: noms[fut][k], kit: null, r: propre(m) }));
});
const kits = KITS.map((id) => {
  const k = lire(`mac/sons/kits/${id}.json`);
  const rangs = k.futs.map((f, i) => {
    sons.push({ fut: i, nom: noms[FUTS[i]][f.reglages['fut.modele'] ?? 0], kit: k.nom, r: propre(f.reglages) });
    return sons.length - 1;
  });
  return { id, nom: k.nom, mots: k.description, futs: rangs };
});

const FS = 48000;
for (const s of sons) {
  const v = { ...defauts, ...s.r };
  const m = mesurerCoup(rendreCoup(v, FS), FS);
  Object.assign(s, { e: m.energie, t: m.duree, c: m.centre, p: m.crete });
}

// Une place par son dans sa famille : court à gauche, long à droite ; sombre en bas, brillant en haut. La moitié vient
// de la valeur, l'autre de son rang, puis les voisins trop proches s'écartent.
for (let f = 0; f < 8; f++) {
  const l = sons.filter((s) => s.fut === f);
  const place = (cle) => {
    const x = l.map((s) => Math.log(Math.max(s[cle], 1e-6)));
    const [a, b] = [Math.min(...x), Math.max(...x)];
    const rang = [...x].sort((u, w) => u - w);
    return x.map((u) => 0.5 * ((u - a) / (b - a || 1)) + 0.5 * (rang.indexOf(u) / (x.length - 1)));
  };
  const px = place('t');
  const py = place('c');
  const P = l.map((_, i) => [0.07 + 0.86 * px[i], 0.09 + 0.82 * py[i]]);
  for (let tour = 0; tour < 400; tour++)
    for (let i = 0; i < P.length; i++)
      for (let j = 0; j < i; j++) {
        const [dx, dy] = [P[i][0] - P[j][0] + 1e-4 * (i - j), 0.55 * (P[i][1] - P[j][1]) + 1e-4];
        const d = Math.hypot(dx, dy);
        if (d < 0.105) {
          const k = (0.5 * (0.105 - d)) / d;
          P[i][0] += k * dx;
          P[j][0] -= k * dx;
          P[i][1] += (k * dy) / 0.55;
          P[j][1] -= (k * dy) / 0.55;
        }
        for (const q of [P[i], P[j]]) {
          q[0] = Math.min(0.95, Math.max(0.05, q[0]));
          q[1] = Math.min(0.92, Math.max(0.08, q[1]));
        }
      }
  l.forEach((s, i) => (s.xy = P[i].map((u) => Math.round(u * 1000) / 1000)));
}

const arrondi = (x, d = 4) => Number(x.toPrecision(d));
const donnees = {
  defauts,
  sorte,
  futs: FUTS,
  kits,
  sons: sons.map((s) => ({ f: s.fut, n: s.nom, k: s.kit, xy: s.xy, e: arrondi(s.e), t: Math.round(s.t), c: Math.round(s.c), r: s.r })),
};
const sortie = path.join(RACINE, 'build', 'maquettes-batterie');
fs.mkdirSync(sortie, { recursive: true });
fs.writeFileSync(path.join(sortie, 'sons-donnees.js'), `const SONS = ${JSON.stringify(donnees)};\n`);
if (require.main === module) {
  for (let f = 0; f < 8; f++) {
    console.log(FUTS[f]);
    for (const s of sons.filter((x) => x.fut === f))
      console.log(`   ${(s.kit ?? '—').padEnd(10)} ${s.nom.padEnd(10)} ${String(Math.round(s.t)).padStart(5)} ms ${String(Math.round(s.c)).padStart(6)} Hz  crête ${s.p.toFixed(2)}  énergie ${(10 * Math.log10(s.e)).toFixed(1)} dB  ${s.xy}`);
  }
  console.log(fs.statSync(path.join(sortie, 'sons-donnees.js')).size, 'octets');
}
