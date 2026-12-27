// La mini-fenêtre du Pupitre, côté app : la seule que la page puisse ouvrir, et sous ce nom seulement (interface/pupitre/).
// La page la dessine elle-même ; ici, on dit ce qu'elle est pour macOS, et on garde sa place dans mini.json.
//
// C'est un panneau : il flotte au-dessus des autres fenêtres, des apps en plein écran et de tous les bureaux, et ne
// prend jamais le clavier. La barre d'espace et les notes restent à la grande fenêtre.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { app, type BrowserWindow, type BrowserWindowConstructorOptions } from 'electron';

import { BORD, LARGEUR, MINI } from '../interface/pupitre/cadre';
import { lesVrais } from './fenetre';
import { enDeveloppement, enEssai } from './mode';
import { placer, relireUnCadre, type Cadre } from './place';

const fichier = (): string => join(app.getPath('userData'), 'mini.json');
/** Elle glisse : sa place s'écrit une fois posée. */
const POSEE = 400;

/** Là où on l'a laissée, remise dans les écrans qui sont là ; la première fois, en bas à droite. */
function ouLaMettre(): Cadre {
  const ecrans = lesVrais();
  const [premier] = ecrans;
  let garde: Cadre | null = null;
  try {
    garde = relireUnCadre(JSON.parse(readFileSync(fichier(), 'utf8')));
  } catch {
    // La première fois, ou un fichier abîmé.
  }
  const largeur = Math.max(garde?.largeur ?? LARGEUR.depart, LARGEUR.min);
  const hauteur = Math.round(largeur / 2);
  if (garde !== null) return placer({ ...garde, largeur, hauteur }, ecrans);
  const { x, y, largeur: l, hauteur: h } = premier ?? { x: 0, y: 0, largeur: 1440, hauteur: 900 };
  return { x: x + l - largeur - BORD, y: y + h - hauteur - BORD, largeur, hauteur };
}

const options = ({ x, y, largeur, hauteur }: Cadre): BrowserWindowConstructorOptions => ({
  x,
  y,
  width: largeur,
  height: hauteur,
  useContentSize: true,
  minWidth: LARGEUR.min,
  minHeight: LARGEUR.min / 2,
  show: !enEssai(),
  type: 'panel',
  alwaysOnTop: true,
  focusable: false,
  // Sans la main au clavier, son premier clic compte quand même.
  acceptFirstMouse: true,
  // Les trois feux ne paraissent que sous la souris.
  frame: false,
  titleBarStyle: 'customButtonsOnHover',
  minimizable: false,
  maximizable: false,
  fullscreenable: false,
  backgroundColor: '#000000',
  title: 'Pupitre',
  webPreferences: {
    devTools: enDeveloppement(),
    spellcheck: false,
    backgroundThrottling: false,
  },
});

/** Permet à cette fenêtre d'ouvrir la mini, et rien d'autre. Après fermerLaPage, qui refuse tout. */
export function laisserOuvrirLaMini(f: BrowserWindow): void {
  let mini: BrowserWindow | null = null;
  f.webContents.setWindowOpenHandler(({ url, frameName }) =>
    url === 'about:blank' && frameName === MINI && mini === null
      ? { action: 'allow', overrideBrowserWindowOptions: options(ouLaMettre()) }
      : { action: 'deny' },
  );
  f.webContents.on('did-create-window', (enfant) => {
    mini = enfant;
    enfant.setAspectRatio(2);
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    const garder = (): void => {
      clearTimeout(minuterie);
      if (enfant.isDestroyed()) return;
      const { x, y, width, height } = enfant.getBounds();
      try {
        writeFileSync(fichier(), JSON.stringify({ x, y, largeur: width, hauteur: height }, null, 2));
      } catch (e) {
        console.warn(`mini.json : ${String(e)}`);
      }
    };
    const bientot = (): void => {
      clearTimeout(minuterie);
      minuterie = setTimeout(garder, POSEE);
    };
    enfant.on('move', bientot);
    enfant.on('resize', bientot);
    enfant.on('close', garder);
    enfant.on('closed', () => {
      clearTimeout(minuterie);
      mini = null;
    });
  });
  // La page partie ou plantée, plus personne ne la dessine.
  const emporter = (): void => {
    if (mini?.isDestroyed() === false) mini.destroy();
  };
  f.webContents.on('render-process-gone', emporter);
  f.on('closed', emporter);
}
