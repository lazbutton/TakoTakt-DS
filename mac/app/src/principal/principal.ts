// TakoTakt Atelier : le processus principal d'Electron. Il ouvre la fenêtre, lance le moteur sonore
// et l'arrête en partant.
//
// Le mode d'essai (ATELIER_ESSAI=1) : fenêtre cachée, moteur sans carte son, données dans un dossier
// donné, et une photo de la fenêtre par capturePage. Voir essai.ts et essais/app/.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { app, BrowserWindow, ipcMain, session } from 'electron';

import { CANAUX, type EtatMoteur } from '../pont/api';
import { enEssai, preparerEssai, suivreEssai } from './essai';
import { Moteur } from './moteur';

const ICI = dirname(fileURLToPath(import.meta.url));
// La teinte « facade » des maquettes : le fond de la fenêtre avant que l'interface ne se dessine.
const FOND = '#12121A';

preparerEssai();

/** atelier-moteur : celui qu'on nomme, sinon celui de la compilation, à côté de l'app (build/moteur/). */
function programmeMoteur(): string {
  return process.env['ATELIER_MOTEUR'] ?? join(ICI, '..', '..', 'moteur', 'atelier-moteur');
}

let fenetre: BrowserWindow | null = null;

const moteur = new Moteur({
  programme: programmeMoteur(),
  versionApp: app.getVersion(),
  sansSon: enEssai(),
  change: (etat: EtatMoteur) => fenetre?.webContents.send(CANAUX.moteurChange, etat),
});

function ouvrirFenetre(): BrowserWindow {
  const f = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1180,
    minHeight: 760,
    useContentSize: true,
    show: false,
    backgroundColor: FOND,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 20, y: 18 },
    webPreferences: {
      preload: join(ICI, '..', 'pont', 'pont.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false,
    },
  });
  // La fenêtre ne va nulle part ailleurs et n'ouvre rien.
  f.webContents.on('will-navigate', (e) => e.preventDefault());
  f.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  if (!enEssai()) f.once('ready-to-show', () => f.show());
  void f.loadFile(join(ICI, '..', 'interface', 'index.html'));
  return f;
}

app.on('web-contents-created', (_, contenu) => {
  contenu.on('will-attach-webview', (e) => e.preventDefault());
});

void app.whenReady().then(async () => {
  // Aucune connexion réseau, aucune permission : l'app ne lit que ses propres fichiers.
  session.defaultSession.webRequest.onBeforeRequest((details, suite) => {
    const permis = details.url.startsWith('file://') || details.url.startsWith('devtools://');
    suite({ cancel: !permis });
  });
  session.defaultSession.setPermissionRequestHandler((_c, _p, suite) => suite(false));

  ipcMain.handle(CANAUX.moteurEtat, () => moteur.etat);

  fenetre = ouvrirFenetre();
  fenetre.on('closed', () => (fenetre = null));
  suivreEssai(fenetre, moteur);
  await moteur.lancer();
});

// Fermer la fenêtre ferme l'app (c'est un instrument, pas un éditeur de documents) ; le moteur
// s'arrête avant que l'app ne parte.
app.on('window-all-closed', () => app.quit());

let arrete = false;
app.on('before-quit', (e) => {
  if (arrete) return;
  e.preventDefault();
  void moteur.arreter().finally(() => {
    arrete = true;
    app.quit();
  });
});
