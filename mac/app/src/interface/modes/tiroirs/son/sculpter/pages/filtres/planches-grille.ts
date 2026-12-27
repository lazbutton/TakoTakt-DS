// Les filtres contre leur planche (grille/SculpterFiltres) : le morceau des maquettes, la mélodie réglée comme le
// montre le dessin (un passe-bas, un formant, deux enveloppes), la coupure tenue et menée par un LFO.
import type { IdReglage } from '../../../../../../../gen/registre';
import type { OutilsDeVue, VueGrille } from '../../../../../../galerie/grille/types';

const MELODIE = 3;

const VALEURS: Partial<Record<IdReglage, number>> = {
  'filtre1.actif': 1,
  'filtre1.type': 0,
  'filtre1.coupure': 3300,
  'filtre1.reso': 12,
  'filtre1.env': 7,
  'filtre1.suivi': 50,
  'filtre1.velocite': 31,
  'filtre1.saturation': 0,
  'filtres.routage': 0,
  'filtre2.actif': 1,
  'filtre2.type': 6,
  'filtre2.voyelle': 35,
  'filtre2.reso': 62,
  'filtre2.env': 0,
  'filtre2.suivi': 0,
  'filtre2.velocite': 0,
  'filtre2.melange': 40,
  'filtre2.saturation': 0,
  'env_ampli.delai': 0,
  'env_ampli.attaque': 38,
  'env_ampli.palier': 0,
  'env_ampli.declin': 160,
  'env_ampli.maintien': 87,
  'env_ampli.relache': 78,
  'env_ampli.courbe': -60,
  'env_ampli.boucle': 0,
  'env_filtre.delai': 0,
  'env_filtre.attaque': 4,
  'env_filtre.palier': 0,
  'env_filtre.declin': 420,
  'env_filtre.maintien': 20,
  'env_filtre.relache': 120,
  'env_filtre.courbe': -40,
  'env_filtre.boucle': 0,
};

/** La coupure bouge, comme sur la planche : un fil de LFO. */
const FIL = { source: 'lfo1', cible: 'filtre1.coupure', reglages: { 'fil.quantite': 14 } };

const { sin, abs } = Math;
const SPECTRE = Array.from({ length: 44 }, (_, k) => {
  const u = (k + 0.5) / 44;
  const a = Math.max(0.04, (1 - u) ** 1.2 * (0.5 + 0.5 * abs(sin(k * 2.39 + 1))));
  return 60 * (a - 1);
});

async function poser(o: OutilsDeVue): Promise<void> {
  window.sculpter = { atelier: o.atelier, lieux: o.lieux, pont: o.pont };
  o.atelier.noterEcran('sculpter.page', 'filtres');
  for (const [id, valeur] of Object.entries(VALEURS) as [IdReglage, number][])
    o.atelier.regler({ tranche: MELODIE, rang: 0, id }, valeur);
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
  // La coupure du premier filtre est tenue, comme sur la planche.
  document.querySelector<HTMLElement>('[data-reglage="filtre1.coupure"] [tabindex]')?.focus();
}

export const VUES: readonly VueGrille[] = [
  {
    nom: 'SculpterFiltres',
    planche: 'grille/SculpterFiltres',
    etat: { expert: true, tiroir: 'son', piste: MELODIE, manettes: { apc: true, minilab: true } },
    poser,
    zones: {
      'les noms des rangées': { x: 26, y: 214, largeur: 128, hauteur: 536 },
      'le filtre 1, son écran': { x: 154, y: 226, largeur: 264, hauteur: 104 },
      'le filtre 1, ses réglages': { x: 418, y: 214, largeur: 996, hauteur: 128 },
      'le filtre 2, son écran': {
        x: 154,
        y: 362,
        largeur: 264,
        hauteur: 104,
        permis: 0.2,
        raison: 'la réponse du formant à 40 % de mélange, loin du dessin à trois bosses, et la note jouée en raies',
      },
      'le filtre 2, ses réglages': { x: 418, y: 350, largeur: 996, hauteur: 128 },
      'l’enveloppe du volume, son écran': {
        x: 154,
        y: 498,
        largeur: 264,
        hauteur: 104,
        permis: 0.08,
        raison: 'la loi du moteur et son échelle de temps, à la place de droites',
      },
      'l’enveloppe du volume, ses réglages': { x: 418, y: 486, largeur: 996, hauteur: 128 },
      'l’enveloppe du filtre, son écran': {
        x: 154,
        y: 634,
        largeur: 264,
        hauteur: 104,
        permis: 0.12,
        raison: 'la loi du moteur et son échelle de temps, à la place de droites',
      },
      'l’enveloppe du filtre, ses réglages': { x: 418, y: 622, largeur: 996, hauteur: 128 },
    },
  },
];
