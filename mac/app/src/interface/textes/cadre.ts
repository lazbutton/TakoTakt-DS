// TakoTakt Atelier : les textes du cadre (S05) : la barre du haut, les pistes, les onglets, le dock, ce
// que l'app annonce. Un réglage, une piste, un choix portent déjà leur nom dans le registre.
import { NOMBRES } from '../../gen/registre';
import type { CodeErreurProjet } from '../../modele';

const s = (n: number): string => (n > 1 ? 's' : '');

export const CADRE = {
  sansTitre: 'Sans titre',
  barre: {
    projet: (nom: string) => `Projet : ${nom}`,
    deLaDs: 'de la DS',
    annuler: 'Annuler',
    refaire: 'Refaire',
    lire: 'Lire',
    arreter: 'Arrêter',
    position: 'Position : mesure, temps, pas',
    swing: 'swing',
    accord: 'L’accord qui joue, puis le suivant',
    dans: (temps: number) => `dans ${temps} t.`,
    cpu: 'CPU',
    charge: (moteur: string, decrochages: number) => `${moteur}. Décrochages : ${decrochages}`,
    voix: (n: number, sur: number) =>
      `${n} voix sur ${sur}${sur > NOMBRES.voix ? ` : ${NOMBRES.voix} à la DS, ${NOMBRES.voix} à l’Atelier` : ''}`,
    sortie: 'Sortie',
    exporter: 'Exporter',
  },
  menu: {
    nom: 'Le projet',
    nouveau: 'Nouveau projet',
    ouvrir: 'Ouvrir…',
    enregistrer: 'Enregistrer',
    enregistrerSous: 'Enregistrer sous…',
    importer: 'Importer de la DS…',
  },
  pistes: {
    nom: 'Pistes',
    couper: (piste: string) => `Couper ${piste}`,
    seule: (piste: string) => `${piste} : écoute seule`,
    parLaScene: { joue: 'La scène la fait jouer, bien qu’elle soit coupée', coupe: 'La scène la coupe' },
    sonDs: 'Son de la DS',
    son: 'Son neuf',
    kit: 'Kit neuf',
    mixage: 'Mixage',
    vide: 'Vide',
    importer: 'Importer de la DS',
  },
  onglets: {
    nom: 'Les pages de la piste',
    noms: { son: 'Son', modulation: 'Modulation', effets: 'Effets', pas: 'Pas', sonotheque: 'Sonothèque' },
    precedent: 'Son précédent',
    suivant: 'Son suivant',
    choisir: (son: string) => `${son} : choisir un son`,
    cote: 'Le son de la DS, ou celui de l’Atelier',
    cotes: ['DS', 'ATELIER'],
    varier: 'Varier',
    garder: 'Garder',
  },
  /** Le mot d'un écran dont la place est vide. */
  vides: {
    son: 'Les réglages du son viendront ici',
    modulation: 'La modulation viendra ici',
    effets: 'Les effets viendront ici',
    pas: 'Les pas viendront ici',
    sonotheque: 'Les sons viendront ici',
    batterie: 'Les réglages des fûts viendront ici',
    mixage: 'Le mixage viendra ici',
  },
  depart: {
    ouvrir: 'Ouvrir un projet',
    importer: 'Importer de la DS',
  },
  dock: {
    macro: (n: number) => `Macro ${n}`,
    pads: 'Les fûts',
  },
  annonces: {
    fermer: 'Fermer',
    enregistre: (nom: string) => `« ${nom} » est enregistré`,
    exporte: (fichier: string) => `« ${fichier} » est exporté`,
    pistesExportees: (dossier: string) => `Pistes exportées dans « ${dossier} », avant le général`,
    exportRate: (pourquoi: string) => `L’export a échoué${pourquoi === '' ? '' : ` : ${pourquoi}`}`,
    exportCoupe: 'L’export a été coupé : le moteur s’est arrêté',
    importes: (n: number, dossier: string) => `${n} projet${s(n)} importé${s(n)} dans « ${dossier} »`,
    sortie: 'La sortie son ne s’ouvre pas',
    projetDs: 'Le moteur ne lit pas ce projet de la DS',
    verrous: 'Trop de verrous : au-delà de 8 192, un pas joue sans le sien',
  },
  /** Un fichier .atelier que l'app ne peut pas lire. */
  projets: {
    illisible: 'Ce fichier n’est pas un projet',
    format: 'Ce fichier n’est pas un projet',
    version: 'Ce projet vient d’une app plus récente',
    contenu: 'Ce projet est abîmé',
    import: 'Ce n’est pas un projet de la DS que l’app sait lire',
  } satisfies Record<CodeErreurProjet, string>,
} as const;
