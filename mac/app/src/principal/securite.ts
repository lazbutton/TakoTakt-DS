// TakoTakt Atelier : ce que la fenêtre n'a pas le droit de faire. Elle montre les fichiers de
// l'interface et rien d'autre : aucune connexion, aucune permission, aucune navigation, aucun
// téléchargement. La page ajoute sa propre règle (la CSP d'interface/index.html).
import { realpathSync } from 'node:fs';
import { sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { app, type Session, type WebContents, type WebFrameMain } from 'electron';

import { enDeveloppement } from './mode';

/** Avant que l'app ne soit prête : aucun nom de domaine ne se résout, même pour Chromium lui-même. */
export function couperLeReseau(): void {
  app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND');
  app.commandLine.appendSwitch('disable-background-networking');
  // WebRTC échappe à la CSP et à webRequest : la règle d'au-dessus l'empêche de joindre une adresse en TCP, sa politique
  // (fermerLaPage) en UDP. Mais une page qui le crée, même sans s'en servir, ferait encore écouter et répondre l'app sur
  // le réseau local, en mDNS (port 5353).
  app.commandLine.appendSwitch('disable-features', 'WebRtcHideLocalIpsWithMdns');
}

/** Ce fichier est-il de l'interface ? */
function deLInterface(url: string, dossier: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'file:' && u.host === '' && realpathSync(fileURLToPath(u)).startsWith(dossier + sep);
  } catch {
    return false;
  }
}

export function fermerLaSession(session: Session, interfaceDossier: string): void {
  const dossier = realpathSync(interfaceDossier);
  session.webRequest.onBeforeRequest((details, suite) => {
    const outils = enDeveloppement() && details.url.startsWith('devtools://');
    suite({ cancel: !outils && !deLInterface(details.url, dossier) });
  });
  session.setPermissionRequestHandler((_c, _p, suite) => suite(false));
  session.setPermissionCheckHandler(() => false);
  session.setDevicePermissionHandler(() => false);
  session.on('will-download', (e) => e.preventDefault());
}

/** La page ne va nulle part ailleurs et n'ouvre rien. (La grande fenêtre reçoit ensuite le droit d'en ouvrir une, la
 * mini : mini.ts.) */
export function fermerLaPage(contenu: WebContents): void {
  contenu.on('will-navigate', (e) => e.preventDefault());
  contenu.on('will-frame-navigate', (e) => e.preventDefault());
  contenu.on('will-redirect', (e) => e.preventDefault());
  contenu.on('will-attach-webview', (e) => e.preventDefault());
  contenu.setWindowOpenHandler(() => ({ action: 'deny' }));
  contenu.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
}

/** Une demande ne compte que si elle vient de notre page, dans le cadre principal de notre fenêtre. */
export function vientDeLaPage(cadre: WebFrameMain | null, contenu: WebContents | undefined, page: string): boolean {
  if (cadre === null || contenu === undefined || contenu.isDestroyed()) return false;
  if (cadre !== contenu.mainFrame) return false;
  try {
    return fileURLToPath(cadre.url) === page;
  } catch {
    return false;
  }
}
