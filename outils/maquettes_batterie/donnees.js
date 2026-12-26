// Ce que montrent les planches de la batterie, en données : le morceau, sa mise en page à six tailles de fenêtre, et
// l'état de chaque planche. L'app s'en fait un projet et une mise en page pour se comparer à elles, sans lire ce dossier.
//
//   node outils/maquettes_batterie/toile.js --photos    refait les photos
//   node outils/maquettes_batterie/donnees.js           les copie dans mac/maquettes/batterie/, et y écrit donnees.json
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
require('./sons.js');

const ICI = __dirname;
const RACINE = path.join(ICI, '..', '..');
const BUILD = path.join(RACINE, 'build', 'maquettes-batterie');
const SORTIE = path.join(RACINE, 'mac', 'maquettes', 'batterie');

// Les mêmes fichiers que la page, dans leur ordre, sans écran ni son.
const SCRIPTS = ['synthe.js', 'base.js', 'musique.js', 'etat.js', 'ecrans.js', 'suite.js'];
const lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8').replace(/\nif \(typeof module !== 'undefined'\)[^\n]*\n/, '\n');
const code = [fs.readFileSync(path.join(BUILD, 'sons-donnees.js'), 'utf8'), ...SCRIPTS.map(lire), lire('planches.js').split('// --- La planche des contrôleurs')[0], '({ E, SONS, FUTS, SCENES, PISTES, PLANCHES, disposer, morceau })'].join('\n');
const M = vm.runInNewContext(code, { console, performance }, { filename: 'maquette.js' });

const { doc } = M.E;
const ms = 15000 / doc.tempo;
const arrondi = (x, d = 0) => Math.round(x * 10 ** d) / 10 ** d;

const futs = doc.futs.map((d, f) => {
  const son = M.SONS.sons[d.parts[0][0]];
  return {
    nom: M.FUTS[f],
    son: son.n,
    de: son.k,
    longueur: d.long,
    niveau_db: d.niveau,
    pano: d.pano,
    reverbe: d.off.space,
    coupe: d.muet,
    frappes: doc.motif[f].flatMap((h, pas) =>
      h === null ? [] : [{ pas, force: arrondi(100 * h.v), ...(h.r > 1 ? { fois: h.r } : {}), ...(h.c < 1 ? { chance: arrondi(100 * h.c) } : {}), ...(h.t ? { decalage_ms: arrondi(h.t * ms) } : {}), ...(h.n ? { hauteur: h.n } : {}) }],
    ),
  };
});

const TAILLES = [[1180, 760], [1440, 900], [1680, 1050], [1920, 1080], [2560, 1345], [2560, 1440]];
// Un pad de 32 suffit dans un kit : à 1920 × 1080, deux mesures tiennent, comme dans la grille d'aujourd'hui (la maquette
// jouable, elle, attend 34).
const PAD_ETROIT = 32;
const tailles = TAILLES.map(([w, h]) => {
  const voir = [4, 2, 1].find((n) => n === 1 || ((Z) => Z.nm === n && Z.pw >= PAD_ETROIT)(M.disposer(w, h, { voir: n })));
  const page = (vue) => {
    const Z = M.disposer(w, h, { voir, ...vue });
    return {
      pad: [Z.pw, Z.lh],
      ecart_des_lignes: Z.le,
      lignes: { y: Z.yl, hauteur: Z.hl },
      numeros_y: Z.yn,
      loupe: { y: Z.yo, hauteur: Z.ho },
      pied: { y: Z.yb, hauteur: Z.mesureH },
    };
  };
  const Z = M.disposer(w, h, { voir });
  return {
    fenetre: [w, h],
    zone: { x: Z.centre.x, y: Z.centre.y, largeur: Z.centre.w, hauteur: Z.centre.h },
    panneau: { x: Z.son.x, y: Z.son.y, largeur: Z.son.w, hauteur: Z.son.h },
    marges: [Z.px, Z.py],
    mesures: Z.nm,
    pads_des_futs: Z.TL,
    pas_x: Z.x0,
    pas_largeur: Z.gl,
    niveaux: { x: Z.xf, largeur: Z.FL },
    tete: Z.tete,
    lignes: page({}),
    forme: page({ ecran: 'forme' }),
  };
});

fs.mkdirSync(SORTIE, { recursive: true });
const photos = M.PLANCHES.map((p) => p.nom);
for (const nom of photos) fs.copyFileSync(path.join(BUILD, 'photos', `${nom}.png`), path.join(SORTIE, `${nom}.png`));

const donnees = {
  quoi: "Le morceau des planches de la batterie (outils/maquettes_batterie/), et leur mise en page. Les pas se comptent de 0, une force est une vélocité sur 100, une hauteur est en demi-tons, une longueur en pas. Les mesures sont en pixels depuis le coin de la zone, sauf « zone » et « panneau », depuis celui de la fenêtre.",
  tempo: doc.tempo,
  swing: doc.swing,
  tonalite: 'F minor',
  kit: 'kits/beton',
  energie: doc.energie - 50,
  relance: doc.fill,
  grondement: doc.grondement,
  pousse_la_basse: doc.pousse,
  futs,
  pistes: M.PISTES.map((p, k) => ({ place: k + 1, nom: p.nom, son: p.son, volume_db: p.vol, echo: p.echo, reverbe: p.rev, pano: p.pano, coupee: k === 1 })),
  scenes: M.SCENES.map((s) => ({ nom: s.nom, mesures: s.mesures, futs: s.futs, energie: s.energie - 50 })),
  tailles,
  planches: M.PLANCHES.map((p) => ({ nom: p.nom, titre: p.titre, taille: [p.w ?? 1440, p.h ?? 900] })),
};
fs.writeFileSync(path.join(SORTIE, 'donnees.json'), `${JSON.stringify(donnees, null, 1)}\n`);
console.log(photos.length, 'planches,', fs.statSync(path.join(SORTIE, 'donnees.json')).size, 'octets de données');
