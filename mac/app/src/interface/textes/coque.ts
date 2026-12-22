// TakoTakt Atelier : les textes de la coque (S02) : l'état du moteur, les échecs des fichiers, les
// boîtes de dialogue et les menus de macOS. Du texte seul : le processus principal les lit aussi.
import type { RaisonFichier, RaisonMoteur } from '../../pont/api';

export const COQUE = {
  moteur: {
    /** Ce qui l'a fait tomber, pendant qu'il repart. */
    tombe: {
      introuvable: 'Le moteur ne se lance pas',
      arrete: 'Le moteur s’est arrêté',
      muet: 'Le moteur ne répondait plus',
      depart: 'Le moteur n’a pas démarré',
      protocole: 'Le moteur a perdu l’app',
    } satisfies Record<RaisonMoteur, string>,
    relance: 'Il repart…',
    reparti: 'Reparti après un arrêt',
    muet: 'Le moteur ne répond plus',
    relancer: 'Relancer',
  },
  fichiers: {
    annule: '',
    absent: 'Le fichier n’est plus là',
    interdit: 'macOS refuse l’accès à ce fichier',
    trop_grand: 'Le fichier est trop grand',
    lecture: 'Le fichier ne se lit pas',
    ecriture: 'Le fichier n’a pas pu être écrit ; l’ancien est intact',
    carte_ds: 'L’app n’écrit jamais sur la carte de la DS',
    moteur: 'Le moteur n’a pas répondu',
    illisible: 'Ce n’est pas un projet de la DS que l’app sait lire',
    refuse: 'Demande refusée',
  } satisfies Record<RaisonFichier, string>,
  dialogues: {
    projet: 'Projet TakoTakt Atelier',
    son: 'Son WAV',
    ouvrir: 'Ouvrir',
    enregistrer: 'Enregistrer',
    exporter: 'Exporter',
    choisir: 'Choisir',
    dossierDs: 'Un dossier de projets de la DS (.sds)',
    dossierProjets: 'Le dossier où écrire les projets importés',
    nonEnregistre: (nom: string) => `Enregistrer « ${nom} » ?`,
    sinonPerdu: 'Sinon, ce qui a changé est perdu.',
    nePasEnregistrer: 'Ne pas enregistrer',
    annuler: 'Annuler',
    dossierPistes: 'Le dossier où écrire les pistes',
  },
  menus: {
    aPropos: 'À propos de TakoTakt Atelier',
    masquer: 'Masquer TakoTakt Atelier',
    masquerAutres: 'Masquer les autres',
    toutAfficher: 'Tout afficher',
    quitter: 'Quitter TakoTakt Atelier',
    edition: 'Édition',
    couper: 'Couper',
    copier: 'Copier',
    coller: 'Coller',
    toutSelectionner: 'Tout sélectionner',
    fenetre: 'Fenêtre',
    placerDansLeDock: 'Placer dans le Dock',
    reduireAgrandir: 'Réduire/agrandir',
    pleinEcran: 'Plein écran',
    outils: 'Outils de développement',
  },
} as const;
