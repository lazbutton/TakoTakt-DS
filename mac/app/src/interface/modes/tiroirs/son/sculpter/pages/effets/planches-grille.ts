// La page Effets contre sa planche (grille/SculpterEffets). La planche est un dessin : sa chaîne et ses valeurs sont
// posées ici, et le faux moteur lui donne son spectre.
import type { IdReglage } from '../../../../../../../gen/registre';
import type { OutilsDeVue, VueGrille } from '../../../../../../galerie/grille/types';

const MELODIE = 3;

/** Les effets de la planche, leur mélange, et s'ils sont allumés. */
const CHAINE: readonly (readonly [string, number, boolean] | null)[] = [
  ['saturation', 100, true],
  ['egaliseur', 100, true],
  ['chorus', 35, true],
  ['grains', 18, true],
  ['echo', 24, true],
  ['reverbe', 30, false],
  ['largeur', 100, true],
  null,
];

/** L'Égaliseur de la planche : type, fréquence, gain, largeur de ses quatre bandes. */
const BANDES: readonly (readonly [number, number, number, number])[] = [
  [0, 120, 2, 0.7],
  [1, 480, -3.5, 1.4],
  [1, 2400, 4.5, 0.9],
  [2, 8000, 2.5, 0.7],
];

const FILS: readonly (readonly [string, string, number])[] = [
  ['lfo1', 'chorus.melange@2', 20],
  ['macro8', 'echo.melange@4', 44],
  ['macro1', 'egaliseur.bande3_gain@1', 25],
];

/** Le spectre de spectre() à quatre-vingt-seize barres, en dB sous le plancher de l'écran (−54). */
const SPECTRE = Array.from({ length: 96 }, (_, k) => {
  const u = (k + 0.5) / 96;
  const a = Math.max(0.04, (1 - u) ** 1.2 * (0.5 + 0.5 * Math.abs(Math.sin(k * 2.39 * 1.3 + 1.3))));
  return -54 * (1 - a);
});

async function poser(o: OutilsDeVue): Promise<void> {
  // Pour l'essai de la page, dans la galerie (la fenêtre de Sculpter le déclare).
  window.sculpter = { atelier: o.atelier, lieux: o.lieux, pont: o.pont };
  const { atelier } = o;
  CHAINE.forEach((place, rang) => {
    atelier.faire({
      op: 'poser_effet',
      tranche: MELODIE,
      emplacement: rang,
      effet: place === null ? null : { sorte: place[0], reglages: {} },
    });
    if (place === null) return;
    const [sorte, melange, allume] = place;
    atelier.regler({ tranche: MELODIE, rang, id: `${sorte}.melange` as IdReglage }, melange);
    if (!allume) atelier.regler({ tranche: MELODIE, rang, id: 'emplacement.actif' }, 0);
  });
  const eq = (court: string, v: number): void =>
    atelier.regler({ tranche: MELODIE, rang: 1, id: `egaliseur.${court}` as IdReglage }, v);
  BANDES.forEach(([type, frequence, gain, largeur], i) => {
    eq(`bande${i + 1}_type`, type);
    eq(`bande${i + 1}_frequence`, frequence);
    eq(`bande${i + 1}_gain`, gain);
    eq(`bande${i + 1}_largeur`, largeur);
  });
  eq('coupe_bas', 40);
  eq('sortie', 0);
  (atelier.projet.pistes[MELODIE]?.son.fils ?? []).forEach((fil, rang) => {
    if (fil !== null) atelier.faire({ op: 'poser_fil', tranche: MELODIE, rang, fil: null });
  });
  FILS.forEach(([source, cible, quantite], rang) => {
    atelier.faire({
      op: 'poser_fil',
      tranche: MELODIE,
      rang,
      fil: { source, cible, reglages: { 'fil.quantite': quantite } },
    });
  });
  atelier.noterEcran('sculpter.page', 'effets');
  atelier.noterEcran('sculpter.emplacement', 1);
  await o.souffler();
  o.dire([{ type: 'spectres', tranches: Array.from({ length: 8 }, () => ({ points: SPECTRE })) }]);
  await o.souffler();
  // La fréquence de la troisième bande est tenue, comme sur la planche.
  document.querySelector<HTMLElement>('[data-reglage="egaliseur.bande3_frequence"] [tabindex]')?.focus();
}

export const VUES: readonly VueGrille[] = [
  {
    nom: 'SculpterEffets',
    planche: 'grille/SculpterEffets',
    etat: { expert: true, tiroir: 'son', piste: MELODIE, manettes: { apc: true, minilab: true } },
    poser,
    zones: {
      'la chaîne': { x: 26, y: 214, largeur: 1388, hauteur: 84 },
      'l’écran de l’Égaliseur': {
        x: 26,
        y: 306,
        largeur: 1388,
        hauteur: 178,
        permis: 0.05,
        raison:
          'l’écran va au bord de la carte (la planche l’arrête 20 points avant), la courbe est la loi du moteur, coupe-bas compris',
      },
      'les bandes 1 et 2': { x: 26, y: 492, largeur: 1388, hauteur: 82 },
      'les bandes 3 et 4': { x: 26, y: 582, largeur: 1388, hauteur: 82 },
      'le reste': { x: 26, y: 672, largeur: 1388, hauteur: 82 },
    },
  },
];
