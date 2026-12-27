// La source contre sa planche (grille/SculpterSource) : le morceau des maquettes, la mélodie réglée comme le montre
// le dessin, et l'onde de l'oscillateur 1 tenue. La télémétrie (les ondes du fil, le spectre) est celle de la vue
// d'à côté (modes/tiroirs/son/sculpter/vue.ts), recopiée : un vue.ts n'importe que des types.
import type { IdReglage } from '../../../../../../../gen/registre';
import type { OutilsDeVue, VueGrille } from '../../../../../../galerie/grille/types';

const MELODIE = 3;

/** Les valeurs que montre la planche, dans leur unité. */
const VALEURS: Partial<Record<IdReglage, number>> = {
  'osc1.onde': 3,
  'osc1.demi_tons': 0,
  'osc1.fin': 0,
  'osc1.phase': 0,
  'osc1.unisson': 5,
  'osc1.ecart': 14,
  'osc1.stereo': 70,
  'osc2.onde': 2,
  'osc2.demi_tons': 12,
  'osc2.fin': 0,
  'osc2.phase': 0,
  'osc2.unisson': 1,
  'osc2.ecart': 0,
  'osc2.stereo': 0,
  'osc3.actif': 1,
  'osc3.onde': 5,
  'osc3.table': 0,
  'osc3.demi_tons': 0,
  'osc3.fin': 4,
  'osc3.position': 38,
  'osc3.torsion': 2,
  'osc3.quantite': 18,
  'osc3.unisson': 3,
  'osc3.ecart': 9,
  'melange.osc1': 88,
  'melange.osc2': 12,
  'melange.osc3': 22,
  'melange.sub': 0,
  'melange.bruit': 14,
  'melange.mode': 0,
  'melange.jeu': 0,
  'melange.glisse': 0,
};

/** La position de la table bouge, comme sur la planche : un fil de LFO. */
const FIL = { source: 'lfo1', cible: 'osc3.position', reglages: { 'fil.quantite': 12 } };

const { sin, abs } = Math;
/** Le spectre de spectre() : quarante-quatre barres, en dB. */
const SPECTRE = Array.from({ length: 44 }, (_, k) => {
  const u = (k + 0.5) / 44;
  const a = Math.max(0.04, (1 - u) ** 1.2 * (0.5 + 0.5 * abs(sin(k * 2.39 + 1))));
  return 60 * (a - 1);
});

async function poser(o: OutilsDeVue): Promise<void> {
  window.sculpter = { atelier: o.atelier, lieux: o.lieux, pont: o.pont };
  o.atelier.noterEcran('sculpter.page', 'source');
  for (const [id, valeur] of Object.entries(VALEURS) as [IdReglage, number][])
    o.atelier.regler({ tranche: MELODIE, rang: 0, id }, valeur);
  // Les fils du morceau (un vibrato sur la hauteur) laisseraient leurs bandes sur des réglages que la planche n'a pas.
  const fils = o.atelier.projet.pistes[MELODIE]?.son.fils ?? [];
  fils.forEach((fil, rang) => {
    if (fil !== null) o.atelier.faire({ op: 'poser_fil', tranche: MELODIE, rang, fil: null });
  });
  o.atelier.faire({ op: 'poser_fil', tranche: MELODIE, rang: 0, fil: FIL });
  o.atelier.jeu.jouer(MELODIE, 64, 100);
  o.atelier.jeu.jouer(MELODIE, 68, 100);
  await o.souffler();
  o.dire([{ type: 'spectres', tranches: Array.from({ length: 8 }, () => ({ points: SPECTRE })) }]);
  await o.souffler();
  // L'onde du premier oscillateur est tenue, comme sur la planche.
  document.querySelector<HTMLElement>('[data-reglage="osc1.onde"] [tabindex]')?.focus();
}

export const VUES: readonly VueGrille[] = [
  {
    nom: 'SculpterSource',
    planche: 'grille/SculpterSource',
    etat: { expert: true, tiroir: 'son', piste: MELODIE, manettes: { apc: true, minilab: true } },
    poser,
    zones: {
      'les noms des rangées': { x: 26, y: 214, largeur: 128, hauteur: 536 },
      'l’oscillateur 1, son écran': { x: 154, y: 226, largeur: 264, hauteur: 104 },
      'l’oscillateur 1, ses réglages': { x: 418, y: 214, largeur: 996, hauteur: 128 },
      'l’oscillateur 2, son écran': {
        x: 154,
        y: 362,
        largeur: 264,
        hauteur: 104,
        permis: 0.27,
        raison: 'le triangle du moteur part de sa crête, comme à la DS ; la planche, de son milieu',
      },
      'l’oscillateur 2, ses réglages': { x: 418, y: 350, largeur: 996, hauteur: 128 },
      'la table, son écran': {
        x: 154,
        y: 498,
        largeur: 264,
        hauteur: 104,
        permis: 0.13,
        raison: 'les vraies voyelles, à 64 harmoniques, à la place d’ondes dessinées',
      },
      'la table, ses réglages': { x: 418, y: 486, largeur: 996, hauteur: 128 },
      'le mélange, son écran': {
        x: 154,
        y: 634,
        largeur: 264,
        hauteur: 104,
        permis: 0.05,
        raison: 'les harmoniques des vraies ondes et le lit du bruit, à la place d’un dessin',
      },
      'le mélange, ses réglages': { x: 418, y: 622, largeur: 996, hauteur: 128 },
    },
  },
];
