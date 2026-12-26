// TakoTakt Atelier : les boîtes de dialogue de macOS. En mode d'essai, aucune ne s'ouvre : les
// réponses viennent de l'essai, dans l'ordre (repondreAuxDialogues) ; sans réponse, c'est « annulé ».
import { dialog, type BrowserWindow, type FileFilter } from 'electron';

import { COQUE } from '../interface/textes/coque';
import { EXTENSIONS_DES_SONS, FUTS_SAMPLE } from '../interface/textes/futs-sample';
import type { Reponse } from '../pont/api';
import { enEssai } from './mode';

const T = COQUE.dialogues;
const PROJET: FileFilter = { name: T.projet, extensions: ['atelier'] };
const SON: FileFilter = { name: T.son, extensions: ['wav'] };

let reponses: string[] = [];
/** La réponse qui n'en est pas une : la boîte reste ouverte jusqu'aux réponses suivantes. */
const RETENIR = 'retenir';
let lacher: () => void = () => undefined;

/** Les essais : ce que répondra l'utilisateur, une réponse par boîte (un chemin, « enregistrer », « abandonner »,
 * ou « retenir »). */
export function repondreAuxDialogues(chemins: string[]): void {
  reponses = chemins;
  lacher();
}

async function choisir(ouvrir: () => Promise<string | undefined>): Promise<string | null> {
  if (enEssai()) {
    if (reponses[0] === RETENIR) await new Promise<void>((ok) => (lacher = ok));
    return reponses.shift() ?? null;
  }
  return (await ouvrir()) ?? null;
}

export const demanderProjet = (f: BrowserWindow): Promise<string | null> =>
  choisir(async () => {
    const r = await dialog.showOpenDialog(f, {
      buttonLabel: T.ouvrir,
      filters: [PROJET],
      properties: ['openFile'],
    });
    return r.filePaths[0];
  });

/** Des fichiers de son, un ou plusieurs ; null : annulé. Dans un essai, une seule réponse les dit tous, un par ligne. */
export async function demanderSons(f: BrowserWindow): Promise<string[] | null> {
  const r = await choisir(async () => {
    const { filePaths } = await dialog.showOpenDialog(f, {
      message: FUTS_SAMPLE.boite,
      buttonLabel: T.ouvrir,
      filters: [{ name: FUTS_SAMPLE.sons, extensions: [...EXTENSIONS_DES_SONS] }],
      properties: ['openFile', 'multiSelections'],
    });
    return filePaths.length === 0 ? undefined : filePaths.join('\n');
  });
  return r === null ? null : r.split('\n');
}

export const demanderDossierSds = (f: BrowserWindow): Promise<string | null> =>
  choisir(async () => {
    const r = await dialog.showOpenDialog(f, {
      message: T.dossierDs,
      buttonLabel: T.choisir,
      properties: ['openDirectory'],
    });
    return r.filePaths[0];
  });

export const demanderDossierProjets = (f: BrowserWindow): Promise<string | null> =>
  choisir(async () => {
    const r = await dialog.showOpenDialog(f, {
      message: T.dossierProjets,
      buttonLabel: T.enregistrer,
      properties: ['openDirectory', 'createDirectory'],
    });
    return r.filePaths[0];
  });

/** Le projet ouvert n'est pas enregistré, et va laisser sa place. Échap et la croix : annuler. */
export async function demanderQuoiFaire(f: BrowserWindow, nom: string): Promise<Reponse> {
  const reponses = ['enregistrer', 'abandonner', 'annuler'] as const;
  const r = await choisir(async () => {
    const { response } = await dialog.showMessageBox(f, {
      type: 'warning',
      message: T.nonEnregistre(nom),
      detail: T.sinonPerdu,
      buttons: [T.enregistrer, T.nePasEnregistrer, T.annuler],
      defaultId: 0,
      cancelId: 2,
    });
    return reponses[response];
  });
  return reponses.find((x) => x === r) ?? 'annuler';
}

export const demanderDossierPistes = (f: BrowserWindow): Promise<string | null> =>
  choisir(async () => {
    const r = await dialog.showOpenDialog(f, {
      message: T.dossierPistes,
      buttonLabel: T.exporter,
      properties: ['openDirectory', 'createDirectory'],
    });
    return r.filePaths[0];
  });

const enregistrer = (f: BrowserWindow, nom: string, filtre: FileFilter, bouton: string): Promise<string | null> =>
  choisir(async () => {
    const r = await dialog.showSaveDialog(f, {
      defaultPath: `${nom}.${filtre.extensions[0]}`,
      buttonLabel: bouton,
      filters: [filtre],
      properties: ['createDirectory', 'showOverwriteConfirmation'],
    });
    return r.canceled ? undefined : r.filePath;
  });

export const demanderOuEnregistrer = (f: BrowserWindow, nom: string): Promise<string | null> =>
  enregistrer(f, nom, PROJET, T.enregistrer);

export const demanderOuExporter = (f: BrowserWindow, nom: string): Promise<string | null> =>
  enregistrer(f, nom, SON, T.exporter);
