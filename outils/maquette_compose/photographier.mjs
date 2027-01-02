// Refait les planches de la maquette : mac/maquettes/compose/*.png, 1440 × 900. Fenêtre cachée, sans un son.
//
//   python3 outils/a_son_tour.py planches -- mac/app/node_modules/.bin/electron outils/maquette_compose/photographier.mjs
//
// Chaque planche dit ce qu'on fait à la page avant la photo. Elles se regardent ; la maquette, elle, se joue (index.html).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { app, BrowserWindow } from 'electron';

const ICI = dirname(fileURLToPath(import.meta.url));
const OU = join(ICI, '..', '..', 'mac', 'maquettes', 'compose');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('force-device-scale-factor', '1');

/** Ce qu'on fait, puis ce qu'on attend avant la photo (ms). Tout se passe sur le même morceau neuf. */
const PLANCHES = [
  ['01-compose', 'U.sx = 1300; U.sy = 480; jouer();', 2600],
  ['02-accord', 'U.pop = 1; U.avec = false; lisse.set("pop", 0);', 700],
  ['03-accord-aussi-intro', 'U.avec = true;', 400],
  // demandée juste après une barre : la photo la prend pendant qu'elle attend
  ['04-drop-attend', 'U.pop = null; while (position() % 16 > 1.5) await new Promise((ok) => setTimeout(ok, 8)); choisir(1, 3);', 620],
  ['05-drop-melodie', 'choisir(3, 3);', 3600],
  ['06-accords', 'choisir(0, 2);', 3600],
  ['07-batterie', 'choisir(4, 3);', 3600],
  ['08-arrange', 'U.propose = arranger(U.M, U.section); U.propose.t0 = maintenant;', 1100],
  ['09-tirer-les-accords', 'U.propose = null; choisir(1, 1); U.tire = { de: 0 }; U.sx = 905; U.sy = 190;', 2600],
  ['10-a-l-arret', 'U.tire = null; arreter(); U.sx = 720; U.sy = 640;', 1400],
  ['11-une-molette', 'U.sx = 1180; U.sy = 284; U.molette = "cutoff";', 900],
];

// Pas d'« await » ici, au premier niveau : Electron n'est prêt qu'une fois ce fichier lu jusqu'au bout.
void app.whenReady().then(async () => {
  const f = new BrowserWindow({ width: 1440, height: 900, show: false, useContentSize: true, webPreferences: { offscreen: true, backgroundThrottling: false } });
  f.webContents.setAudioMuted(true);
  f.webContents.setFrameRate(60);
  await f.loadFile(join(ICI, 'index.html'));
  await f.webContents.insertCSS('main { display: none } canvas { width: 1440px !important } body { overflow: hidden }');
  const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
  await attendre(3000);
  await f.webContents.executeJavaScript('tailler(); 0');
  mkdirSync(OU, { recursive: true });
  for (const [nom, faire, ms] of PLANCHES) {
    await f.webContents.executeJavaScript(`(async () => { ${faire} })()`);
    await attendre(ms);
    const image = await f.webContents.capturePage({ x: 0, y: 0, width: 1440, height: 900 });
    writeFileSync(join(OU, `${nom}.png`), image.toPNG());
    console.log(nom, JSON.stringify(image.getSize()));
  }
  app.quit();
});
