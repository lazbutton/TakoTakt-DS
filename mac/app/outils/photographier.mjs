// TakoTakt Atelier : photographie les maquettes pour en faire les références (mac/maquettes/).
//
//   make -C mac maquettes          (refait les maquettes, puis « npm run maquettes »)
//   make -C mac maquettes-grille   (celles de la nouvelle interface : « npm run maquettes -- grille »)
//   make -C mac maquettes-compo    (celles de Compo, repensé : « npm run maquettes -- compo »)
//
// Trois jeux. Celles de Compo (mac/PLAN-COMPO.md) sont dans build/maquettes-compo/apercu/, écrites par
// outils/maquettes_compo.py avec planches.json, qui dit le nom et la taille de chacune : elles vont dans
// mac/maquettes/compo/. Les deux autres jeux : Les maquettes d'avant sont les pages de build/maquettes-mac/apercu/, écrites par
// outils/maquettes_mac.py, et vont dans mac/maquettes/. Celles de la nouvelle interface sont dans
// build/maquettes-grille/apercu/, écrites par outils/maquettes_grille.py, et vont dans mac/maquettes/grille/.
// Elles sont photographiées par la fenêtre cachée d'Electron, à une image par pixel : le même moteur
// de rendu que l'app, donc une comparaison juste. Leur police vient de Google Fonts ; ici elle est
// remplacée par les mêmes fichiers Inter que l'app embarque : rien ne passe par le réseau.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { app, BrowserWindow, session } from 'electron';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const RACINE = join(APP, '..', '..');
const GRILLE = process.argv.slice(2).includes('grille');
const COMPO = process.argv.slice(2).includes('compo');
const JEU = COMPO ? 'maquettes-compo' : GRILLE ? 'maquettes-grille' : 'maquettes-mac';
const APERCUS = join(RACINE, 'build', JEU, 'apercu');
const TRAVAIL = join(APP, '..', 'build', COMPO || GRILLE ? `${JEU}-photos` : 'maquettes');
const SORTIE = join(APP, '..', 'maquettes', COMPO ? 'compo' : GRILLE ? 'grille' : '');
const POLICES = join(APP, 'node_modules', '@fontsource-variable', 'inter', 'files');

// Les planches et leur hauteur (W, H et HS de outils/maquettes_mac*.py).
const LARGEUR = 1440;
const PLANCHES_D_AVANT = [
  ['Main', 900],
  ['Modulation', 900],
  ['Effets', 900],
  ['Sonotheque', 900],
  ['Batterie', 900],
  ['Pas', 900],
  ['Mixage', 900],
  ['Importer', 900],
  ['Style', 1672],
];
// La nouvelle interface (ECRANS et HS de outils/maquettes_grille.py) : le mode simple, les contrôleurs, le
// mode complet, puis la planche du système.
const PLANCHES_DE_LA_GRILLE = [
  ...['Main', 'ComposerMelodie', 'ComposerBasse', 'ComposerArpege', 'ComposerAccords'],
  ...['Accord', 'Sons', 'Jouer', 'Exporter', 'Depart'],
  ...['Duo', 'ComposerDuo', 'JouerDuo', 'Apc', 'Minilab', 'Bcr', 'Manettes'],
  ...['ComposerComplet', 'JouerComplet', 'Mixer', 'SonsComplet', 'Importer'],
  ...['Sculpter', 'SculpterSource', 'SculpterFiltres', 'SculpterMouvement', 'SculpterEffets', 'SculpterFut'],
]
  .map((nom) => [nom, 900])
  .concat([['Systeme', 1300]]);
// Compo : [nom, largeur, hauteur], telles que le générateur les a écrites.
const PLANCHES_DE_COMPO = COMPO
  ? JSON.parse(readFileSync(join(RACINE, 'build', JEU, 'planches.json'), 'utf8')).map(([nom, l, h]) => [nom, h, l])
  : [];
const PLANCHES = COMPO ? PLANCHES_DE_COMPO : GRILLE ? PLANCHES_DE_LA_GRILLE : PLANCHES_D_AVANT;

// Les deux mêmes @font-face que src/interface/polices.css.
const feuille = readFileSync(join(APP, 'src', 'interface', 'polices.css'), 'utf8').replaceAll(
  "url('../../node_modules/@fontsource-variable/inter/files/",
  `url('${pathToFileURL(POLICES).href}/`,
);
if (!feuille.includes('file://')) throw new Error('polices.css ne nomme plus les fichiers attendus');
const LIEN = /<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/;

app.dock?.hide();
app.setPath('userData', join(TRAVAIL, 'donnees'));

async function photographier(nom, hauteur, largeur = LARGEUR) {
  const page = readFileSync(join(APERCUS, `${nom}.html`), 'utf8');
  if (!LIEN.test(page)) throw new Error(`${nom} : le lien vers la police n'est plus celui attendu`);
  const locale = join(TRAVAIL, `${nom}.html`);
  writeFileSync(locale, page.replace(LIEN, `<style>\n${feuille}</style>`));
  const fenetre = new BrowserWindow({
    width: largeur,
    height: hauteur,
    useContentSize: true,
    show: false,
    frame: false,
    enableLargerThanScreen: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  await fenetre.loadFile(locale);
  const manquent = await fenetre.webContents.executeJavaScript(`(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode().catch(() => undefined)));
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    return [...document.images].filter((i) => i.naturalWidth === 0).map((i) => i.src);
  })()`);
  if (manquent.length > 0) {
    throw new Error(
      `${nom} : image absente (${manquent.join(', ')}). Les captures de la DS : make -C essais interface, puis ./interface dans essais/`,
    );
  }
  const image = await fenetre.webContents.capturePage(
    { x: 0, y: 0, width: largeur, height: hauteur },
    { stayHidden: true },
  );
  const taille = image.getSize();
  const png = image.toPNG();
  const vraie = { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
  if (vraie.width !== largeur || vraie.height !== hauteur) {
    throw new Error(
      `${nom} : photo de ${vraie.width} × ${vraie.height} (${taille.width} × ${taille.height} points), attendu ${largeur} × ${hauteur}. ` +
        'Se lance par « npm run maquettes », qui force une image par pixel.',
    );
  }
  writeFileSync(join(SORTIE, `${nom}.png`), png);
  fenetre.destroy();
  console.log(`${nom}.png`);
}

app.on('window-all-closed', () => undefined);

void app.whenReady().then(async () => {
  mkdirSync(TRAVAIL, { recursive: true });
  mkdirSync(SORTIE, { recursive: true });
  session.defaultSession.webRequest.onBeforeRequest((details, suite) =>
    suite({ cancel: !details.url.startsWith('file://') }),
  );
  const voulues = process.argv.slice(2).filter((a) => PLANCHES.some(([n]) => n === a));
  try {
    for (const [nom, hauteur, largeur] of PLANCHES) {
      if (voulues.length === 0 || voulues.includes(nom)) await photographier(nom, hauteur, largeur);
    }
    app.exit(0);
  } catch (e) {
    console.error(`photographier : ${e instanceof Error ? e.message : e}`);
    app.exit(1);
  }
});
