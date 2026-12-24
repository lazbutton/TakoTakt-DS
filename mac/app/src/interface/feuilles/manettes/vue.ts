// La feuille Contrôleurs contre grille/Duo, Apc, Minilab, Bcr et Manettes : le morceau des maquettes, la Mélodie
// choisie, les deux appareils dits branchés. Sans matériel, les lumières sont celles que les appareils prendraient.
// Dans la fenêtre à deux modes (VUES_COMPO), ses trois pages refaites contre compo/CompoDuo, CompoApc et CompoMinilab.
import type { VueGrille, ZoneDeVue } from '../../fenetre/vues';
import type { VueCompo } from '../../modes/vues';

const EN_TETE: ZoneDeVue = { x: 16, y: 66, largeur: 1408, hauteur: 40 };

/** La feuille sur cette page. */
const sur =
  (page: string): NonNullable<VueGrille['poser']> =>
  ({ lieux }) =>
    lieux.ouvrir('manettes', { page });
/** La troisième scène joue, comme sur les planches. */
const scene =
  (page: string, rang: number): NonNullable<VueGrille['poser']> =>
  async (o) => {
    sur(page)(o);
    await o.souffler();
    o.dire([
      {
        type: 'position',
        lecture: 1,
        mesure: 0,
        temps: 2,
        pas: 0,
        pas_morceau: 8,
        accord: 0,
        scene: rang,
        scene_suivante: 255,
        mesure_scene: 0,
        tempo: 124,
      },
    ]);
  };
/** Avec les deux touches que la maquette enfonce sur le MiniLab. */
const jouant =
  (page: string): NonNullable<VueGrille['poser']> =>
  (o) => {
    sur(page)(o);
    o.atelier.jeu.jouer(3, 55, 100);
    o.atelier.jeu.jouer(3, 62, 100);
  };
const ETAT = { piste: 3, manettes: { apc: true, minilab: true } } as const;

export const VUES: readonly VueGrille[] = [
  {
    nom: 'ManettesDuo',
    planche: 'grille/Duo',
    etat: ETAT,
    poser: jouant('duo'),
    zones: {
      'l’en-tête': EN_TETE,
      'le titre': { x: 44, y: 142, largeur: 700, hauteur: 66 },
      'l’APC': { x: 44, y: 238, largeur: 480, hauteur: 452 },
      'la légende de l’APC': { x: 545, y: 268, largeur: 252, hauteur: 420 },
      'le MiniLab': { x: 900, y: 238, largeur: 496, hauteur: 330 },
      'l’ensemble': { x: 44, y: 760, largeur: 1352, hauteur: 100 },
    },
  },
  {
    nom: 'ManettesApc',
    planche: 'grille/Apc',
    etat: ETAT,
    poser: scene('apc', 2),
    zones: {
      'l’en-tête': EN_TETE,
      'le titre': { x: 44, y: 142, largeur: 900, hauteur: 60 },
      'Shift tenu': { x: 44, y: 224, largeur: 640, hauteur: 620 },
      'les trois vues': { x: 730, y: 224, largeur: 660, hauteur: 440 },
    },
  },
  {
    nom: 'ManettesMinilab',
    planche: 'grille/Minilab',
    etat: ETAT,
    poser: async (o) => {
      await scene('minilab', 2)(o);
      jouant('minilab')(o);
    },
    zones: {
      'l’en-tête': EN_TETE,
      'le titre': { x: 44, y: 142, largeur: 900, hauteur: 60 },
      'le MiniLab': { x: 44, y: 222, largeur: 672, hauteur: 416 },
      'les rangées de huit': {
        x: 44,
        y: 650,
        largeur: 672,
        hauteur: 190,
        permis: 0.09,
        raison:
          'les pads de Shift montrent ce que l’appareil s’allume (Stop et Tap en blanc, Garder faible au repos) ; la planche les illustre autrement',
      },
      'la légende': { x: 752, y: 222, largeur: 400, hauteur: 440 },
    },
  },
  {
    nom: 'ManettesBcr',
    planche: 'grille/Bcr',
    etat: ETAT,
    poser: sur('bcr'),
    zones: {
      'l’en-tête': EN_TETE,
      'le titre': { x: 44, y: 142, largeur: 900, hauteur: 60 },
      'la BCR32': { x: 44, y: 224, largeur: 830, hauteur: 540 },
      'la légende': {
        x: 900,
        y: 224,
        largeur: 360,
        hauteur: 440,
        permis: 0.02,
        raison: 'la BCR32 n’a aucun profil : la page dit « pas encore prise en charge » au lieu de la dire prête',
      },
    },
  },
  {
    nom: 'ManettesReglages',
    planche: 'grille/Manettes',
    etat: ETAT,
    poser: sur('reglages'),
    zones: {
      'l’en-tête': EN_TETE,
      'le titre': { x: 44, y: 142, largeur: 900, hauteur: 60 },
      'les quatre cartes': { x: 44, y: 221, largeur: 1352, hauteur: 86 },
      'les appareils': {
        x: 44,
        y: 323,
        largeur: 1352,
        hauteur: 258,
        permis: 0.02,
        raison: 'la BCR32 n’est pas reconnue au branchement : sa rangée dit qu’elle n’a pas encore de profil',
      },
      'l’ensemble': { x: 44, y: 597, largeur: 1352, hauteur: 80 },
    },
  },
];

// --- La fenêtre à deux modes -------------------------------------------------------------------------------------

/** La feuille sur cette page, la troisième scène jouant comme sur les planches ; « touches » : les deux que la planche
 * enfonce, jouées sur la Mélodie ; « garder » : une note vient d'être jouée, le pad qui la garde s'allume fort. */
const enCompo =
  (page: string, { touches = false, garder = false } = {}): NonNullable<VueCompo['poser']> =>
  async (o) => {
    o.lieux.ouvrir('manettes', { page });
    await o.souffler();
    o.dire([
      {
        type: 'position',
        lecture: 1,
        mesure: 0,
        temps: 2,
        pas: 0,
        pas_morceau: 8,
        accord: 0,
        scene: 2,
        scene_suivante: 255,
        mesure_scene: 0,
        tempo: 124,
      },
    ]);
    if (garder)
      o.dire([{ type: 'note_jouee', tranche: 3, note: 62, velocite: 100, midi: 1, lecture: 1, pas_morceau: 8 }]);
    await o.souffler();
    if (!touches) return;
    o.atelier.jeu.jouer(3, 55, 100);
    o.atelier.jeu.jouer(3, 62, 100);
  };
const DEUX = { apc: true, minilab: true } as const;
const TITRE: ZoneDeVue = { x: 44, y: 90, largeur: 900, hauteur: 66 };
const CHOISIE: ZoneDeVue = { x: 1104, y: 106, largeur: 296, hauteur: 50 };

export const VUES_COMPO: readonly VueCompo[] = [
  {
    nom: 'ControleursDuo',
    planche: 'compo/CompoDuo',
    etat: { piste: 3, manettes: DEUX },
    poser: enCompo('duo', { touches: true }),
    zones: {
      'le titre': TITRE,
      'la piste choisie': CHOISIE,
      'l’APC': { x: 44, y: 168, largeur: 480, hauteur: 450 },
      'la légende de l’APC': { x: 544, y: 196, largeur: 278, hauteur: 370 },
      'le MiniLab': { x: 896, y: 168, largeur: 500, hauteur: 334 },
      'la légende du MiniLab': { x: 896, y: 520, largeur: 500, hauteur: 204 },
      'les deux mains': { x: 44, y: 732, largeur: 1352, hauteur: 136 },
    },
  },
  {
    nom: 'ControleursApc',
    planche: 'compo/CompoApc',
    etat: { piste: 4, manettes: DEUX },
    poser: enCompo('apc'),
    zones: {
      'le titre': TITRE,
      'la piste choisie': CHOISIE,
      'chaque bouton': { x: 44, y: 170, largeur: 580, hauteur: 510 },
      'les deux vues': { x: 44, y: 696, largeur: 570, hauteur: 170 },
      'les pistes et les faders': { x: 644, y: 170, largeur: 362, hauteur: 404 },
      écrire: { x: 1035, y: 170, largeur: 362, hauteur: 510 },
    },
  },
  {
    nom: 'ControleursMinilab',
    planche: 'compo/CompoMinilab',
    etat: { piste: 3, manettes: DEUX },
    poser: enCompo('minilab', { touches: true, garder: true }),
    zones: {
      'le titre': TITRE,
      'la piste choisie': CHOISIE,
      'le MiniLab': { x: 44, y: 170, largeur: 690, hauteur: 422 },
      'les rangées de huit': { x: 44, y: 598, largeur: 690, hauteur: 178 },
      'les gestes': { x: 770, y: 170, largeur: 628, hauteur: 470 },
    },
  },
];
