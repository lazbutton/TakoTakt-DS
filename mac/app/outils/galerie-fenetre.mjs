// TakoTakt Atelier : la fenêtre cachée de la galerie. Lancée par outils/galerie.ts, à qui elle obéit par
// des messages : ouvrir une vue, exécuter du code dans la page, y faire un geste (par le protocole de
// débogage du navigateur : de vrais événements, sans fenêtre visible ni focus volé), la photographier.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { app, BrowserWindow, session } from 'electron';

const DOSSIER = process.env.ATELIER_GALERIE;
if (DOSSIER === undefined || process.send === undefined) throw new Error('se lance par outils/galerie.ts');

app.dock?.hide();
app.setPath('userData', join(DOSSIER, 'donnees', String(process.pid)));
app.on('window-all-closed', () => undefined);
// Celui qui l'a lancée est parti : elle part aussi.
process.on('disconnect', () => app.exit(0));

/** @type {BrowserWindow | null} */
let fenetre = null;
const erreurs = [];

const ordres = {
  async ouvrir({ vue, largeur, hauteur }) {
    fenetre?.destroy();
    fenetre = new BrowserWindow({
      width: largeur,
      height: hauteur,
      useContentSize: true,
      show: false,
      frame: false,
      enableLargerThanScreen: true,
      backgroundColor: '#12121A',
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
    });
    const page = fenetre.webContents;
    page.on('console-message', (e) => {
      if (e.level === 'warning' || e.level === 'error') erreurs.push(e.message);
    });
    await fenetre.loadFile(join(DOSSIER, 'galerie', 'index.html'), { hash: vue });
    page.debugger.attach('1.3');
    // La page se croit au premier plan : le focus et ses anneaux marchent comme pour de vrai.
    await page.debugger.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
    await page.executeJavaScript(`new Promise((ok) => {
      const voir = () => (document.documentElement.dataset.prete === 'oui' ? ok(true) : setTimeout(voir, 10));
      voir();
    })`);
    return fenetre.isVisible();
  },
  executer: ({ code }) => fenetre.webContents.executeJavaScript(code),
  commande: ({ nom, parametres }) => fenetre.webContents.debugger.sendCommand(nom, parametres),
  async photographier({ ou, largeur, hauteur }) {
    // Ce qu'on vient de changer n'est à l'écran qu'à l'image suivante.
    await fenetre.webContents.executeJavaScript(
      'new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))',
    );
    const image = await fenetre.webContents.capturePage(
      { x: 0, y: 0, width: largeur, height: hauteur },
      { stayHidden: true },
    );
    const png = image.toPNG();
    const vraie = [png.readUInt32BE(16), png.readUInt32BE(20)];
    if (vraie[0] !== largeur || vraie[1] !== hauteur) throw new Error(`photo de ${vraie.join(' × ')}`);
    writeFileSync(ou, png);
  },
  erreurs: () => erreurs.splice(0),
};

process.on('message', ({ n, ordre, ...reste }) => {
  Promise.resolve()
    .then(() => ordres[ordre](reste))
    .then(
      (rendu) => process.send({ n, rendu }),
      (e) => process.send({ n, erreur: e instanceof Error ? e.message : String(e) }),
    );
});

void app.whenReady().then(() => {
  session.defaultSession.webRequest.onBeforeRequest((d, suite) => suite({ cancel: !d.url.startsWith('file://') }));
  process.send({ n: 0, rendu: null });
});
