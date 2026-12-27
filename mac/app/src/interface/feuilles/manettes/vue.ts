// La feuille Contrôleurs : ses trois pages contre compo/CompoDuo, CompoApc et CompoMinilab, le morceau des planches, les
// deux appareils dits branchés. Sans matériel, les lumières sont celles que les appareils prendraient.
import type { VueCompo, ZoneDeVue } from '../../modes/vues';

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
