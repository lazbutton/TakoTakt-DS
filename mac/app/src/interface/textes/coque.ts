// TakoTakt Atelier : les textes de la coque (S02) : l'état du moteur, les échecs des fichiers, les
// boîtes de dialogue. Du texte seul : le processus principal les lit aussi.
import type { RaisonFichier, RaisonMoteur } from '../../pont/api';

export const COQUE = {
  moteur: {
    /** Ce qui l'a fait tomber, pendant qu'il repart. */
    tombe: {
      introuvable: 'The engine won’t start',
      arrete: 'The engine stopped',
      muet: 'The engine stopped answering',
      depart: 'The engine did not start',
      protocole: 'The engine lost the app',
    } satisfies Record<RaisonMoteur, string>,
    relance: 'Restarting…',
    reparti: 'Back after a stop',
    muet: 'The engine is not responding',
    relancer: 'Restart',
  },
  fichiers: {
    annule: '',
    absent: 'The file is gone',
    interdit: 'macOS denies access to this file',
    trop_grand: 'The file is too big',
    lecture: 'The file can’t be read',
    ecriture: 'The file could not be written; the old one is intact',
    carte_ds: 'The app never writes to the DS card',
    attend: 'The folder is not answering. Your song is safe in the app, and will go there',
    moteur: 'The engine did not answer',
    illisible: 'This is not a DS song the app can read',
    refuse: 'Request refused',
  } satisfies Record<RaisonFichier, string>,
  dialogues: {
    projet: 'TakoTakt Atelier song',
    son: 'WAV audio',
    sample: 'Audio',
    ouvrir: 'Open',
    enregistrer: 'Save',
    exporter: 'Export',
    choisir: 'Choose',
    dossierDs: 'A folder of DS songs (.sds)',
    dossierProjets: 'Folder for the imported songs',
    dossierSons: 'A folder of your sounds. It is only read, never changed.',
    nonEnregistre: (nom: string) => `Save “${nom}”?`,
    sinonPerdu: 'Otherwise your changes are lost.',
    nePasEnregistrer: 'Don’t save',
    annuler: 'Cancel',
    dossierPistes: 'Folder for the tracks',
  },
} as const;
