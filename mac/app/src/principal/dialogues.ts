// TakoTakt Atelier : les boîtes de dialogue de macOS. En mode d'essai, aucune ne s'ouvre : les
// réponses viennent de l'essai, dans l'ordre (repondreAuxDialogues) ; sans réponse, c'est « annulé ».
import { dialog, type BrowserWindow, type FileFilter } from 'electron';

import { COQUE } from '../interface/textes/coque';
import { enEssai } from './mode';

const T = COQUE.dialogues;
const PROJET: FileFilter = { name: T.projet, extensions: ['atelier'] };
const SON: FileFilter = { name: T.son, extensions: ['wav'] };

let reponses: string[] = [];

/** Les essais : les chemins que « choisira » l'utilisateur, un par boîte. */
export function repondreAuxDialogues(chemins: string[]): void {
  reponses = chemins;
}

async function choisir(ouvrir: () => Promise<string | undefined>): Promise<string | null> {
  if (enEssai()) return reponses.shift() ?? null;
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

export const demanderDossierSds = (f: BrowserWindow): Promise<string | null> =>
  choisir(async () => {
    const r = await dialog.showOpenDialog(f, {
      message: T.dossierDs,
      buttonLabel: T.choisir,
      properties: ['openDirectory'],
    });
    return r.filePaths[0];
  });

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
