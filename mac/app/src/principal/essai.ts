// TakoTakt Atelier : le mode d'essai de l'app. Aucun son, aucune fenêtre visible.
//
//   ATELIER_ESSAI=1          fenêtre cachée, moteur lancé avec --sans-son, pas d'icône dans le Dock
//   ATELIER_DONNEES=dossier  où l'app garde ses données (jamais celles de l'utilisateur)
//   ATELIER_CAPTURE=x.png    la fenêtre photographiée par capturePage, une fois dessinée
//   ATELIER_RESULTAT=x.json  ce que l'essai a vu : l'état du moteur, son processus, le texte affiché
//   ATELIER_RESTE=1          l'app reste ouverte après (pour l'essai qui la tue)
//
// Pour des captures à une image par pixel, quel que soit l'écran, Electron se lance avec
// --force-device-scale-factor=1 --force-color-profile=srgb (essais/app/lancer.ts le fait) : sur macOS
// ces réglages ne se prennent qu'à la ligne de commande.
//
// Sans ATELIER_RESTE, l'app se ferme d'elle-même une fois le résultat écrit.
import { writeFile } from 'node:fs/promises';

import { app, ipcMain, type BrowserWindow } from 'electron';

import { CANAUX } from '../pont/api';
import type { Moteur } from './moteur';

const env = (nom: string): string | undefined => {
  const v = process.env[nom];
  return v === undefined || v === '' ? undefined : v;
};

export function enEssai(): boolean {
  return env('ATELIER_ESSAI') === '1';
}

/** À appeler avant que l'app ne soit prête. */
export function preparerEssai(): void {
  if (!enEssai()) return;
  const donnees = env('ATELIER_DONNEES');
  if (donnees !== undefined) app.setPath('userData', donnees);
  app.dock?.hide();
}

/** Ce que l'essai écrit dans ATELIER_RESULTAT. */
export interface ResultatEssai {
  moteur: {
    etat: string;
    version: string | null;
    reglages: number | null;
    pid: number | null;
    /** Le dossier de sa prise. */
    prise: string | null;
  };
  texte: string;
  fenetreVisible: boolean;
  largeur: number;
  hauteur: number;
}

/** Une fois l'interface dessinée et le moteur fixé : la photo, le résultat, puis la fermeture. */
export function suivreEssai(fenetre: BrowserWindow, moteur: Moteur): void {
  if (!enEssai()) return;
  const prete = new Promise<void>((ok) => ipcMain.once(CANAUX.interfacePrete, () => ok()));
  const fixe = new Promise<void>((ok) => {
    const voir = (): void => {
      if (moteur.etat.etat === 'attente') setTimeout(voir, 20);
      else ok();
    };
    voir();
  });
  void Promise.all([prete, fixe]).then(async () => {
    // L'état du moteur arrive à la fenêtre par un message : on attend qu'elle l'affiche.
    await fenetre.webContents.executeJavaScript(
      `new Promise((ok) => {
        const voir = () => (document.querySelector('[data-etat]:not([data-etat="attente"])') ? ok(true) : setTimeout(voir, 20));
        voir();
      })`,
    );
    await fenetre.webContents.executeJavaScript(
      'new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))',
    );
    const capture = env('ATELIER_CAPTURE');
    if (capture !== undefined) {
      const image = await fenetre.webContents.capturePage(undefined, { stayHidden: true });
      await writeFile(capture, image.toPNG());
    }
    const etat = moteur.etat;
    const [largeur, hauteur] = fenetre.getContentSize();
    const resultat: ResultatEssai = {
      moteur: {
        etat: etat.etat,
        version: etat.etat === 'pret' ? etat.version : null,
        reglages: etat.etat === 'pret' ? etat.reglages : null,
        pid: moteur.pid,
        prise: moteur.dossierDePrise,
      },
      texte: (await fenetre.webContents.executeJavaScript('document.body.innerText')) as string,
      fenetreVisible: fenetre.isVisible(),
      largeur: largeur ?? 0,
      hauteur: hauteur ?? 0,
    };
    const ou = env('ATELIER_RESULTAT');
    if (ou !== undefined) await writeFile(ou, JSON.stringify(resultat, null, 2));
    if (env('ATELIER_RESTE') !== '1') app.quit();
  });
}
