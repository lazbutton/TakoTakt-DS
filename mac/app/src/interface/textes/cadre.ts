// TakoTakt Atelier : les textes du cadre (S05) : la barre du haut, les pistes, les onglets, le dock, ce
// que l'app annonce. Un réglage, une piste, un choix portent déjà leur nom dans le registre.
import { NOMBRES } from '../../gen/registre';
import type { CodeErreurProjet } from '../../modele';

const s = (n: number): string => (n > 1 ? 's' : '');

export const CADRE = {
  sansTitre: 'Untitled',
  barre: {
    projet: (nom: string) => `Song: ${nom}`,
    deLaDs: 'from the DS',
    annuler: 'Undo',
    refaire: 'Redo',
    lire: 'Play',
    arreter: 'Stop',
    position: 'Position: bar, beat, step',
    swing: 'swing',
    accord: 'The chord playing, then the next one',
    dans: (temps: number) => `in ${temps} beat${s(temps)}`,
    cpu: 'CPU',
    charge: (moteur: string, decrochages: number) => `${moteur}. Dropouts: ${decrochages}`,
    voix: (n: number, sur: number) =>
      `${n} of ${sur} voices${sur > NOMBRES.voix ? `: ${NOMBRES.voix} on the DS, ${NOMBRES.voix} in Atelier` : ''}`,
    sortie: 'Output',
    exporter: 'Export',
  },
  menu: {
    nom: 'Song',
    nouveau: 'New song',
    ouvrir: 'Open…',
    enregistrer: 'Save',
    enregistrerSous: 'Save as…',
    importer: 'Import from the DS…',
  },
  pistes: {
    nom: 'Tracks',
    couper: (piste: string) => `Mute ${piste}`,
    seule: (piste: string) => `Solo ${piste}`,
    parLaScene: { joue: 'The scene plays it, though it is muted', coupe: 'The scene mutes it' },
    sonDs: 'DS sound',
    son: 'New sound',
    kit: 'New kit',
    mixage: 'Mixer',
    vide: 'Empty',
    importer: 'Import from the DS',
  },
  onglets: {
    nom: 'Track pages',
    noms: { son: 'Sound', modulation: 'Modulation', effets: 'Effects', pas: 'Steps', sonotheque: 'Library' },
    precedent: 'Previous sound',
    suivant: 'Next sound',
    choisir: (son: string) => `${son}: choose a sound`,
    cote: 'The DS sound, or the Atelier one',
    cotes: ['DS', 'ATELIER'],
    varier: 'Vary',
    garder: 'Keep',
  },
  /** Le mot d'un écran dont la place est vide. */
  vides: {
    son: 'Sound settings will go here',
    modulation: 'Modulation will go here',
    effets: 'Effects will go here',
    pas: 'Steps will go here',
    sonotheque: 'Sounds will go here',
    batterie: 'Drum settings will go here',
    mixage: 'The mixer will go here',
  },
  depart: {
    ouvrir: 'Open a song',
    importer: 'Import from the DS',
  },
  dock: {
    macro: (n: number) => `Macro ${n}`,
    pads: 'Drums',
  },
  annonces: {
    fermer: 'Close',
    enregistre: (nom: string) => `“${nom}” is saved`,
    /** Un morceau du dossier que les appareils partagent (S651). */
    separe: (nom: string) => `Changed on two devices, both kept. This one: “${nom}”`,
    /** Une coque : le dossier partagé ne répond pas, ou n'est plus là ; le morceau continue dans celui de l'app. */
    replie: (nom: string) => `The shared folder is not answering. Saved on this device: “${nom}”`,
    relu: (nom: string) => `“${nom}” changed on another device`,
    exporte: (fichier: string) => `“${fichier}” is exported`,
    pistesExportees: (dossier: string) => `Tracks exported to “${dossier}”, before the master`,
    exportRate: (pourquoi: string) => `Export failed${pourquoi === '' ? '' : `: ${pourquoi}`}`,
    exportCoupe: 'Export was cut off: the engine stopped',
    importes: (n: number, dossier: string) => `${n} song${s(n)} imported into “${dossier}”`,
    sortie: 'The audio output won’t open',
    projetDs: 'The engine can’t read this DS song',
    verrous: 'Too many locks: past 8192, a step plays without its own',
  },
  /** Un fichier .atelier que l'app ne peut pas lire. */
  projets: {
    illisible: 'This file is not a song',
    format: 'This file is not a song',
    version: 'This song comes from a newer app',
    contenu: 'This song is damaged',
    import: 'This is not a DS song the app can read',
  } satisfies Record<CodeErreurProjet, string>,
} as const;
