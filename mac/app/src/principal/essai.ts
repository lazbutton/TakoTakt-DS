// TakoTakt Atelier : le mode d'essai de l'app. Aucun son, aucune fenêtre visible.
//
//   ATELIER_ESSAI=1          fenêtre cachée, moteur lancé avec --sans-son, pas d'icône dans le Dock
//   ATELIER_DONNEES=dossier  où l'app garde ses données (jamais celles de l'utilisateur)
//   ATELIER_VOLUMES=dossier  le faux /Volumes de l'essai (sans lui : aucun volume, jamais le vrai)
//   ATELIER_CAPTURE=x.png    la fenêtre photographiée par capturePage, une fois dessinée
//   ATELIER_RESULTAT=x.json  ce que l'essai a vu : l'état du moteur, son processus, le texte affiché
//   ATELIER_FICHIER=x        macOS donne ce fichier à l'app avant qu'elle ne soit prête (un double-clic qui la lance)
//   ATELIER_WIFI=5009        le port où l'app écoute les DS, à la boucle locale seulement (sans lui : un port libre)
//   ATELIER_AQUARIUM=8431    celui où elle sert la page de l'iPad, de même
//   ATELIER_DOSSIER=dossier  ce qui tient lieu d'iCloud Drive (sans lui : pas d'iCloud, et Documents est dans les données)
//   ATELIER_APPAREIL=nom     le nom de ce Mac, que prend un morceau changé des deux côtés
//   ATELIER_ECRANS=[[x,y,l,h]]  les écrans de l'essai : la fenêtre s'y retrouve comme au dernier lancement (sans lui :
//                            toujours 1440 × 900, à la taille d'origine)
//   ATELIER_RESTE=1          l'app reste ouverte après, et obéit à l'essai (voir Ordre)
//
// Pour des captures à une image par pixel, quel que soit l'écran, Electron se lance avec
// --force-device-scale-factor=1 --force-color-profile=srgb (essais/app/lancer.ts le fait) : sur macOS
// ces réglages ne se prennent qu'à la ligne de commande.
//
// Sans ATELIER_RESTE, l'app se ferme d'elle-même une fois le résultat écrit. Avec, elle attend des
// ordres par le canal que Node ouvre entre un processus et celui qui le lance : pas de prise, pas de
// réseau ; si l'essai s'arrête, le canal se ferme et l'app avec.
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { app, ipcMain, type BrowserWindow } from 'electron';

import { CANAUX } from '../pont/api';
import { repondreAuxDialogues } from './dialogues';
import { cliquerMenu } from './menus';
import { estEnPleinEcran, mettreEnPleinEcran } from './fenetre';
import { enEssai, env } from './mode';
import type { Moteur } from './moteur';

/** À appeler avant que l'app ne soit prête. */
export function preparerEssai(): void {
  if (!enEssai()) return;
  const donnees = env('ATELIER_DONNEES');
  if (donnees !== undefined) app.setPath('userData', donnees);
  app.dock?.hide();
  // Une erreur qui échappe ouvrirait une boîte de dialogue à l'écran : ici elle fait échouer l'essai.
  process.on('uncaughtException', (e) => {
    console.error(e);
    app.exit(70);
  });
  const fichier = env('ATELIER_FICHIER');
  if (fichier === undefined) return;
  // Une fois principal.ts lu en entier, et avant que l'app ne soit prête : sinon l'essai ne dirait pas ce qu'il croit dire.
  process.nextTick(() => {
    if (app.isReady()) throw new Error('ATELIER_FICHIER: the app is already ready');
    donnerUnFichier(fichier);
  });
}

/** Ce que fait macOS d'un double-clic dans le Finder ; rend vrai si l'app s'en charge. */
function donnerUnFichier(chemin: string): boolean {
  let prise = false;
  app.emit('open-file', { preventDefault: () => (prise = true) }, chemin);
  return prise;
}

/** Le dossier des volumes : celui de l'essai, ou un dossier qui n'existe pas. */
export function volumesDeLEssai(): string {
  return env('ATELIER_VOLUMES') ?? join(app.getPath('userData'), 'pas-de-volumes');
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
  /** Il reste de quoi enregistrer : le point dans le bouton rouge. (Un morceau qui s'enregistre seul ne le met jamais.) */
  modifie: boolean;
  fenetreVisible: boolean;
  largeur: number;
  hauteur: number;
}

/** Ce qu'un essai demande à l'app ouverte (« demander » de essais/app/lancer.ts). */
export type Ordre =
  /** Exécute ce code dans la page ; rend sa valeur (une promesse est attendue). */
  | { faire: 'page'; code: string }
  /** L'état, comme dans ATELIER_RESULTAT. */
  | { faire: 'etat' }
  /** Photographie la fenêtre dans ce fichier. */
  | { faire: 'capture'; chemin: string }
  /** Ce que répondront les prochaines boîtes de dialogue : un chemin, « enregistrer », « abandonner », ou « retenir » :
   * elle reste ouverte jusqu'à l'ordre suivant. */
  | { faire: 'dialogues'; chemins: string[] }
  /** Choisit cette entrée du menu de macOS (son identifiant). */
  | { faire: 'menu'; id: string }
  /** macOS donne ce fichier à l'app ouverte. */
  | { faire: 'fichier'; chemin: string }
  /** Une commande du protocole de débogage : de vraies touches (Input.dispatchKeyEvent), Tab comprise. */
  | { faire: 'commande'; nom: string; parametres: object }
  /** Donne cette taille à ce que montre la fenêtre. */
  | { faire: 'taille'; largeur: number; hauteur: number }
  /** Joue le plein écran, où une fenêtre cachée ne va pas ; sans « oui », dit si elle y est. */
  | { faire: 'plein-ecran'; oui?: boolean }
  /** Tue la page (pas l'app). */
  | { faire: 'tuer-la-page' }
  /** Ferme la fenêtre, comme le bouton rouge. */
  | { faire: 'fermer' }
  /** Quitte l'app, comme ⌘Q. */
  | { faire: 'quitter' };

async function voir(fenetre: BrowserWindow, moteur: Moteur): Promise<ResultatEssai> {
  const etat = moteur.etat;
  const [largeur, hauteur] = fenetre.getContentSize();
  return {
    moteur: {
      etat: etat.etat,
      version: etat.etat === 'pret' ? etat.version : null,
      reglages: etat.etat === 'pret' ? etat.reglages : null,
      pid: moteur.pid,
      prise: moteur.dossierDePrise,
    },
    texte: (await fenetre.webContents.executeJavaScript('document.body.innerText')) as string,
    modifie: fenetre.isDocumentEdited(),
    fenetreVisible: fenetre.isVisible(),
    largeur: largeur ?? 0,
    hauteur: hauteur ?? 0,
  };
}

async function photographier(fenetre: BrowserWindow, chemin: string): Promise<void> {
  await fenetre.webContents.executeJavaScript(
    'new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))',
  );
  const image = await fenetre.webContents.capturePage(undefined, { stayHidden: true });
  await writeFile(chemin, image.toPNG());
}

async function obeir(ordre: Ordre, fenetre: BrowserWindow, moteur: Moteur): Promise<unknown> {
  switch (ordre.faire) {
    case 'page':
      return fenetre.webContents.executeJavaScript(ordre.code) as Promise<unknown>;
    case 'etat':
      return voir(fenetre, moteur);
    case 'capture':
      return photographier(fenetre, ordre.chemin);
    case 'dialogues':
      return repondreAuxDialogues(ordre.chemins);
    case 'menu':
      return cliquerMenu(ordre.id);
    case 'fichier':
      return donnerUnFichier(ordre.chemin);
    case 'commande': {
      const d = fenetre.webContents.debugger;
      if (!d.isAttached()) {
        d.attach('1.3');
        // La page se croit au premier plan : le focus va et vient comme pour de vrai.
        await d.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
      }
      return d.sendCommand(ordre.nom, ordre.parametres) as Promise<unknown>;
    }
    case 'taille':
      return fenetre.setContentSize(ordre.largeur, ordre.hauteur);
    case 'plein-ecran':
      if (ordre.oui !== undefined) mettreEnPleinEcran(fenetre, ordre.oui);
      return estEnPleinEcran(fenetre);
    case 'tuer-la-page':
      return fenetre.webContents.forcefullyCrashRenderer();
    case 'fermer':
      return fenetre.close();
    case 'quitter':
      return app.quit();
  }
}

/** Une fois l'interface dessinée et le moteur fixé : la photo, le résultat, puis la fermeture ou les ordres. */
export function suivreEssai(fenetre: BrowserWindow, moteur: Moteur): void {
  if (!enEssai()) return;
  const prete = new Promise<void>((ok) => ipcMain.once(CANAUX.interfacePrete, () => ok()));
  const commencer = async (): Promise<void> => {
    await prete;
    // Le moteur fixé (là, ou l'app y a renoncé), et la page qui l'affiche : son état arrive à la
    // fenêtre par un message, et App.svelte le note sur la racine de la page (data-moteur).
    await fenetre.webContents.executeJavaScript(
      `new Promise((ok) => {
        const voir = () => (/^(pret|absent)$/.test(document.documentElement.dataset.moteur) ? ok(true) : setTimeout(voir, 20));
        voir();
      })`,
    );
    const capture = env('ATELIER_CAPTURE');
    if (capture !== undefined) await photographier(fenetre, capture);
    const ou = env('ATELIER_RESULTAT');
    if (ou !== undefined) await writeFile(ou, JSON.stringify(await voir(fenetre, moteur), null, 2));
    if (env('ATELIER_RESTE') !== '1') {
      app.quit();
      return;
    }
    if (process.send === undefined) return;
    process.on('message', (m: { n: number; ordre: Ordre }) => {
      void obeir(m.ordre, fenetre, moteur).then(
        (valeur) => process.send?.({ n: m.n, valeur }),
        (e: unknown) => process.send?.({ n: m.n, erreur: String(e) }),
      );
    });
    process.on('disconnect', () => app.quit());
    process.send({ pret: true });
  };
  void commencer().catch((e: unknown) => {
    console.error(e);
    app.exit(70);
  });
}
