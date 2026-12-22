// La scène d'Effets.png : la Mélodie de la démo et ses sept effets, les macros, les trois réglages qu'elles
// balaient, la bande 3 de l'Égaliseur, son gain tenu, et la note qui sonne (les valeurs de page_effets,
// outils/maquettes_mac.py). EnVrai.svelte l'appelle ; seuls des gestes de l'app la posent.
import type { IdReglage } from '../../gen/registre';
import { atelier } from '../etat/atelier.svelte';
import type { FauxPont } from '../etat/faux';
import { SPECTRES } from './donnees';

/** La Mélodie. */
const PISTE = 3;

/** Les macros de la maquette, dans l'ordre. */
const MACROS: readonly (readonly [string, number])[] = [
  ['Lointain', 44],
  ['Grain', 28],
  ['Chaleur', 60],
  ['Dérive', 18],
  ['Brillance', 52],
  ['Ampleur', 70],
  ['Gel', 0],
  ['Souffle', 24],
];

/** La chaîne : chaque effet avec ce qui s'écarte de ses valeurs par défaut. */
const CHAINE: readonly (readonly [string, Readonly<Record<string, number>>])[] = [
  ['saturation', { gain: 12, biais: 10, sortie: -6, graves: 60, aigus: -3, melange: 60 }],
  [
    'egaliseur',
    {
      bande1_gain: -3,
      bande2_gain: -5,
      bande2_largeur: 1.1,
      bande3_gain: 4,
      bande3_largeur: 1.1,
      bande4_gain: 6,
      coupe_bas: 40,
    },
  ],
  ['chorus', { coupe_bas: 200 }],
  ['grains', { position: 40, ecart: 30, hauteur: 12, melange: 28 }],
  ['echo', { derive: 4, coupe_haut: 5200, coupe_bas: 180, efface: 40, melange: 49 }],
  ['reverbe', { lieu: 4, duree: 4200, taille: 80, avance: 22, amorti: 55, coupe_bas: 240 }],
  ['largeur', { largeur: 140, graves: 1 }],
];

/** Ce que les macros balaient : [réglage, emplacement, macro, quantité, décalage], en % de la course. */
const FILS: readonly (readonly [string, number, number, number, number])[] = [
  ['chorus.vitesse', 2, 1, 22, 0],
  ['grains.position', 3, 6, 50, -40],
  ['reverbe.duree', 5, 1, 18, 0],
];

const souffler = (): Promise<void> => new Promise((ok) => setTimeout(ok, 60));

export async function poserEffets(pont: FauxPont): Promise<void> {
  atelier.choisirPiste(PISTE);
  atelier.onglet = 'effets';
  // La démo vient de la DS : sur son côté, les effets se tairaient.
  atelier.regler({ tranche: PISTE, rang: 0, id: 'piste.cote' }, 1);
  MACROS.forEach(([nom, valeur], rang) => {
    atelier.faire({ op: 'nommer', cible: { quoi: 'macro', tranche: PISTE, rang }, nom });
    atelier.regler({ tranche: PISTE, rang, id: 'macro.valeur' }, valeur);
  });
  CHAINE.forEach(([sorte, ecarts], emplacement) => {
    const reglages = Object.fromEntries(Object.entries(ecarts).map(([court, v]) => [`${sorte}.${court}`, v]));
    atelier.faire({ op: 'poser_effet', tranche: PISTE, emplacement, effet: { sorte, reglages } });
  });
  FILS.forEach(([id, emplacement, macro, quantite, decalage], rang) => {
    const cible = `${id as IdReglage}@${emplacement}`;
    const reglages = { 'fil.quantite': quantite, 'fil.decalage': decalage };
    atelier.faire({ op: 'poser_fil', tranche: PISTE, rang, fil: { source: `macro${macro}`, cible, reglages } });
  });
  atelier.jeu.jouer(PISTE, 93, 100);
  await souffler();
  // Le spectre de la Mélodie, derrière la courbe de l'Égaliseur, au niveau d'une piste qui joue.
  pont.dire([{ type: 'spectres', tranches: SPECTRES.map((points) => ({ points: points.map((db) => db - 24) })) }]);
  // La bande 3, et son gain sous la main.
  for (let i = 0; i < 2; i++) {
    document.querySelector<HTMLElement>('[data-emplacement="1"] .page button')?.click();
    await souffler();
  }
  const gain = '[data-emplacement="1"] [data-reglage="egaliseur.bande3_gain"] [role="slider"]';
  document.querySelector<HTMLElement>(gain)?.focus();
  await souffler();
}
