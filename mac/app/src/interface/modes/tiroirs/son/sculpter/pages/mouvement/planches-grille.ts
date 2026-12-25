// La page Mouvement contre sa planche (grille/SculpterMouvement). La planche est un dessin : ses valeurs sont posées
// ici, et la télémétrie du faux moteur lui donne la place des LFO.
import type { IdReglage } from '../../../../../../../gen/registre';
import type { PointDessin } from '../../../../../../../modele';
import type { OutilsDeVue, VueGrille } from '../../../../../../galerie/grille/types';

const MELODIE = 3;

/** Les réglages des trois LFO et de l'enveloppe Mod, dans leur unité (les choix : leur rang). */
const VALEURS: Partial<Record<IdReglage, number>> = {
  'lfo1.forme': 4,
  'lfo1.vitesse': 3.8,
  'lfo1.synchro': 0,
  'lfo1.depart': 0,
  'lfo1.montee': 240,
  'lfo1.phase': 0,
  'lfo1.lissage': 0,
  'lfo2.forme': 7,
  'lfo2.synchro': 1,
  'lfo2.division': 6,
  'lfo2.depart': 1,
  'lfo2.montee': 0,
  'lfo2.phase': 90,
  'lfo2.lissage': 12,
  'lfo3.forme': 3,
  'lfo3.synchro': 1,
  'lfo3.division': 7,
  'lfo3.depart': 0,
  'lfo3.montee': 0,
  'lfo3.phase': 0,
  'lfo3.lissage': 40,
  'env_mod.delai': 0,
  'env_mod.attaque': 38,
  'env_mod.palier': 0,
  'env_mod.declin': 160,
  'env_mod.maintien': 0,
  'env_mod.relache': 78,
  'env_mod.courbe': -60,
  'env_mod.boucle': 0,
};

/** Les fils de la table : source, cible, quantité, sens (0 : haut, 1 : autour). */
const FILS: readonly (readonly [string, string, number, number])[] = [
  ['lfo1', 'filtre1.coupure', 38, 1],
  ['lfo1', 'osc1.fin', 3400 / 4800, 1],
  ['lfo2', 'ampli.pano', 45, 0],
  ['lfo3', 'osc3.position', 24, 1],
  ['env_mod', 'osc1.fin', 700 / 48, 0],
  ['velocite', 'ampli.volume', 60, 0],
  ['velocite', 'filtre1.coupure', 31, 0],
  ['note', 'filtre1.coupure', 50, 0],
  ['macro1', 'filtre1.coupure', 40, 0],
  ['macro1', 'filtre1.reso', 12, 0],
];

/** Les seize marches du LFO dessiné. */
const DESSIN = [0.9, 0.9, 0.1, 0.1, 0.6, 0.6, 0.6, 0.2, 1, 1, 0.4, 0.4, 0, 0, 0.7, 0.7];

async function poser(o: OutilsDeVue): Promise<void> {
  // Pour l'essai de la page, dans la galerie (la fenêtre de Sculpter le déclare).
  window.sculpter = { atelier: o.atelier, lieux: o.lieux, pont: o.pont };
  const { atelier } = o;
  for (const [id, valeur] of Object.entries(VALEURS) as [IdReglage, number][])
    atelier.regler({ tranche: MELODIE, rang: 0, id }, valeur);
  const points = DESSIN.flatMap((v, k): PointDessin[] => [
    [k / 16, v, 0],
    [(k + 1) / 16, v, 0],
  ]);
  atelier.faire({ op: 'dessiner', tranche: MELODIE, lfo: 'lfo2', points });
  (atelier.projet.pistes[MELODIE]?.son.fils ?? []).forEach((fil, rang) => {
    if (fil !== null) atelier.faire({ op: 'poser_fil', tranche: MELODIE, rang, fil: null });
  });
  FILS.forEach(([source, cible, quantite, sens], rang) => {
    atelier.faire({
      op: 'poser_fil',
      tranche: MELODIE,
      rang,
      fil: { source, cible, reglages: { 'fil.quantite': quantite, ...(sens === 0 ? {} : { 'fil.sens': sens }) } },
    });
  });
  atelier.noterEcran('sculpter.page', 'mouvement');
  o.dire([
    // Le premier LFO se voit sur deux tours : 72 % du tour tombe à 36 % de l'écran, comme les autres.
    { type: 'modulations', tranche: MELODIE, phases: [0.72, 0.36, 0.36, -1], valeurs: [-0.98, 0, 0.1, 0], suiveur: 0 },
  ]);
  await o.souffler();
  // La forme du premier LFO est tenue, comme sur la planche.
  document.querySelector<HTMLElement>('[data-reglage="lfo1.forme"] [tabindex]')?.focus();
}

export const VUES: readonly VueGrille[] = [
  {
    nom: 'SculpterMouvement',
    planche: 'grille/SculpterMouvement',
    etat: { expert: true, tiroir: 'son', piste: MELODIE, manettes: { apc: true, minilab: true } },
    poser,
    zones: {
      'les noms des rangées': {
        x: 26,
        y: 214,
        largeur: 100,
        hauteur: 536,
        permis: 0.012,
        raison: 'la note sous le nom tombe un point plus bas (Rangee.svelte, du lieu)',
      },
      'l’écran du LFO 1': { x: 134, y: 226, largeur: 172, hauteur: 104 },
      'le LFO 1, ses réglages': { x: 318, y: 214, largeur: 714, hauteur: 128 },
      'l’écran du LFO 2': { x: 134, y: 362, largeur: 172, hauteur: 104 },
      'le LFO 2, ses réglages': { x: 318, y: 350, largeur: 714, hauteur: 128 },
      'l’écran du LFO 3': {
        x: 134,
        y: 498,
        largeur: 172,
        hauteur: 104,
        permis: 0.08,
        raison: 'le tirage du moteur à la place de marches dessinées, et le choix du LFO 3 ou 4',
      },
      'le LFO 3, ses réglages': { x: 318, y: 486, largeur: 714, hauteur: 128 },
      'l’écran de l’enveloppe': {
        x: 134,
        y: 634,
        largeur: 172,
        hauteur: 104,
        permis: 0.15,
        raison: 'la loi du moteur et son échelle de temps à la place de droites, et le choix de l’enveloppe',
      },
      'l’enveloppe, ses réglages': { x: 318, y: 622, largeur: 714, hauteur: 128 },
      'la table des fils': {
        x: 1052,
        y: 204,
        largeur: 372,
        hauteur: 578,
        permis: 0.025,
        raison: 'les quantités s’écrivent comme au bas de l’écran (« ± » d’un fil autour), « 10 » en chiffres',
      },
    },
  },
];
