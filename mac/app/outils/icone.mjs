// TakoTakt Atelier : fabrique l'icône de l'app (« npm run icone »), ressources/icone.icns, à partir du logo
// (composants/Logo.svelte : seize pads, ceux du T allumés) et des teintes de l'interface. Une page rendue par
// Electron, fenêtre cachée, puis les outils du système (sips, iconutil). Rien ne vient d'ailleurs.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { app, BrowserWindow } from 'electron';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const TRAVAIL = join(APP, '..', 'build', 'icone');
const teinte = (nom) => {
  const m = readFileSync(join(APP, 'src', 'interface', 'teintes.css'), 'utf8').match(
    new RegExp(`--${nom}:\\s*(#[0-9a-fA-F]{6})`),
  );
  if (m === null) throw new Error(`teinte ${nom} introuvable`);
  return m[1];
};

// Une icône de macOS : 1024 de côté, un carré arrondi de 824 au milieu, sa marge autour.
function dessin() {
  const COTE = 824;
  const MARGE = (1024 - COTE) / 2;
  const PAD = 138;
  const ECART = 30;
  const depart = (1024 - (4 * PAD + 3 * ECART)) / 2;
  const pads = Array.from({ length: 16 }, (_, i) => {
    const [col, ligne] = [i % 4, Math.floor(i / 4)];
    const allume = i < 4 || col === 1 || col === 2;
    const [x, y] = [depart + col * (PAD + ECART), depart + ligne * (PAD + ECART)];
    return `<rect x="${x}" y="${y}" width="${PAD}" height="${PAD}" rx="36" fill="${teinte(allume ? 'rose' : 'creux')}"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${teinte('releve')}"/>
<stop offset="1" stop-color="${teinte('facade')}"/></linearGradient></defs>
<rect x="${MARGE}" y="${MARGE}" width="${COTE}" height="${COTE}" rx="185" fill="url(#f)"/>${pads}</svg>`;
}

app.disableHardwareAcceleration();
app.dock?.hide();
// Pas d'« await » avant : Electron n'est prêt qu'une fois ce module lu.
async function fabriquer() {
  rmSync(TRAVAIL, { recursive: true, force: true });
  const JEU = join(TRAVAIL, 'icone.iconset');
  mkdirSync(JEU, { recursive: true });
  const fenetre = new BrowserWindow({
    width: 1024,
    height: 1024,
    show: false,
    frame: false,
    transparent: true,
    useContentSize: true,
    webPreferences: { offscreen: true },
  });
  const page = join(TRAVAIL, 'icone.html');
  writeFileSync(
    page,
    `<!doctype html><html><body style="margin:0;overflow:hidden;background:transparent;line-height:0">${dessin()}</body></html>`,
  );
  await fenetre.loadFile(page);
  await fenetre.webContents.executeJavaScript(
    'new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))',
  );
  const image = await fenetre.webContents.capturePage({ x: 0, y: 0, width: 1024, height: 1024 });
  const grande = join(TRAVAIL, 'icone-1024.png');
  writeFileSync(grande, image.toPNG());
  for (const cote of [16, 32, 128, 256, 512]) {
    for (const [suffixe, taille] of [
      ['', cote],
      ['@2x', 2 * cote],
    ]) {
      const sortie = join(JEU, `icon_${cote}x${cote}${suffixe}.png`);
      execFileSync('/usr/bin/sips', ['-z', String(taille), String(taille), grande, '--out', sortie], {
        stdio: 'ignore',
      });
    }
  }
  execFileSync('/usr/bin/iconutil', ['-c', 'icns', JEU, '-o', join(APP, 'ressources', 'icone.icns')]);
  console.log(`icône : ${join(APP, 'ressources', 'icone.icns')} (image : ${grande})`);
  app.quit();
}

void app
  .whenReady()
  .then(fabriquer)
  .catch((e) => {
    console.error(e);
    app.exit(1);
  });
