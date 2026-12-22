// La scène de Modulation.png : la Basse de la démo, ses liens, ses trois LFO, le suiveur sur le kick, et le fil
// du LFO 2 à la coupure qu'on tient. EnVrai.svelte l'appelle ; seuls des gestes de l'app la posent.
import { GRILLE, reglage, versNorme } from '../../gen/registre';
import type { PointDessin } from '../../modele';
import { atelier } from '../etat/atelier.svelte';
import type { FauxPont } from '../etat/faux';

/** La Basse. */
const PISTE = 1;

/** Les macros de la maquette, dans l'ordre. */
const MACROS: readonly (readonly [string, number])[] = [
  ['Wobble', 64],
  ['Ouverture', 40],
  ['Mordant', 34],
  ['Gras', 47],
  ['Glisse', 8],
  ['Claque', 22],
  ['Pompe', 45],
  ['Largeur', 15],
];

/** Les liens de la maquette (LIENS de outils/maquettes_mac.py) : [ligne, colonne, quantité], ceux du suiveur dans
 * l'ordre de ses cellules (Volume, puis Coupure). */
const LIENS: readonly (readonly [number, number, number])[] = [
  [0, 9, 14],
  [1, 7, 45],
  [1, 2, -20],
  [2, 3, 6],
  [2, 0, -6],
  [2, 15, 25],
  [3, 9, 38],
  [3, 10, -22],
  [3, 12, 24],
  [4, 7, 12],
  [5, 14, -45],
  [5, 9, -15],
  [6, 9, 61],
  [6, 14, 30],
  [6, 11, 18],
  [7, 9, 24],
  [8, 9, 50],
  [8, 0, 8],
  [9, 6, 10],
  [10, 3, 3],
  [10, 0, 3],
];

/** Le dessin du LFO 2 : des paliers qui retombent, sur une mesure. La courbure des descentes est celle qui
 * ressemble le plus à la maquette (1 − u à la puissance 1,9). */
const C = -0.27;
const DESSIN: readonly PointDessin[] = [
  [0, 1, C],
  [3 / 16, 0, 0],
  [3 / 16, 0.92, C],
  [6 / 16, 0, 0],
  [6 / 16, 0.8, C],
  [8 / 16, 0.12, 0],
  [8 / 16, 1, C],
  [11 / 16, 0, 0],
  [11 / 16, 0.92, C],
  [14 / 16, 0, 0],
  [14 / 16, 0.55, C],
  [1, 0.25, 0],
];

const souffler = (): Promise<void> => new Promise((ok) => setTimeout(ok, 60));

export async function poserModulation(pont: FauxPont): Promise<void> {
  atelier.choisirPiste(PISTE);
  atelier.onglet = 'modulation';
  const regler = (id: Parameters<typeof reglage>[0], valeur: number, rang = 0): void =>
    atelier.regler({ tranche: PISTE, rang, id }, valeur);
  // Comme sur la maquette : du côté Atelier (la démo vient de la DS).
  regler('piste.cote', 1);
  atelier.projet.pistes[PISTE]?.son.fils.forEach((f, rang) => {
    if (f !== null) atelier.faire({ op: 'poser_fil', tranche: PISTE, rang, fil: null });
  });
  MACROS.forEach(([nom, valeur], rang) => {
    atelier.faire({ op: 'nommer', cible: { quoi: 'macro', tranche: PISTE, rang }, nom });
    regler('macro.valeur', valeur, rang);
  });
  regler('filtre1.coupure', 98);
  regler('lfo2.forme', 7);
  regler('lfo2.synchro', 1);
  regler('lfo2.depart', 2);
  regler('lfo2.lissage', 8);
  regler('lfo3.forme', 3);
  atelier.faire({ op: 'dessiner', tranche: PISTE, lfo: 'lfo2', points: DESSIN });
  LIENS.forEach(([ligne, colonne, q], rang) => {
    const [source, cible] = [GRILLE.lignes[ligne], GRILLE.colonnes[colonne]?.id];
    if (source === undefined || cible === undefined) return;
    atelier.faire({ op: 'poser_fil', tranche: PISTE, rang, fil: { source, cible, reglages: { 'fil.quantite': q } } });
    // Le fil qu'on regarde : de 98 à 810 Hz, en exponentielle, dosé par la première macro.
    if (ligne !== 3 || colonne !== 9) return;
    const coupure = reglage('filtre1.coupure');
    regler('fil.courbe', 1, rang);
    regler('fil.via', 1, rang);
    regler('fil.minimum', 100 * versNorme(coupure, 98), rang);
    regler('fil.maximum', 100 * versNorme(coupure, 810), rang);
  });
  atelier.jeu.jouer(PISTE, 47, 100);
  // Le LFO 2 en est à 1,4 pas de la mesure 3.
  const place = { mesure: 2, temps: 0, pas: 1, pas_morceau: 33.4, accord: 1, scene: 0, scene_suivante: 255 };
  pont.dire([{ type: 'position', lecture: 1, ...place, mesure_scene: 2, tempo: 124 }]);
  await souffler();
  document.querySelector<HTMLElement>('[data-pad="lfo2 filtre1.coupure"]')?.click();
  await souffler();
  document.querySelector<HTMLElement>('[data-reglage="fil.quantite"] [role="slider"]')?.focus();
  await souffler();
}
