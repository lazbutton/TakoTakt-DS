// Sculpter contre sa planche : l'en-tête, le fil du son, la page L'essentiel, ce qui bouge, le clavier. La planche est
// un dessin : ses valeurs sont posées ici, et la télémétrie du faux moteur lui donne ses ondes. Ce qui s'en écarte
// encore est dans « raison » : une loi dessinée au lieu d'une forme, une jauge à sa vraie place.
import type { IdReglage } from '../../../../../gen/registre';
import type { OutilsDeVue, VueGrille } from '../../../../galerie/grille/types';

const MELODIE = 3;

declare global {
  interface Window {
    /** Pour les essais de Sculpter, dans la galerie seulement : le projet, où l'on est, ce que reçoit le faux moteur. */
    sculpter?: Pick<OutilsDeVue, 'atelier' | 'lieux' | 'pont'>;
  }
}

/** Les valeurs que montre la planche, dans leur unité. */
const VALEURS: Partial<Record<IdReglage, number>> = {
  'osc1.onde': 3,
  'osc1.unisson': 3,
  'osc1.ecart': 14,
  'osc2.onde': 2,
  'osc2.demi_tons': 12,
  'osc2.fin': 0,
  'melange.osc1': 88,
  'melange.osc2': 12,
  'melange.osc3': 22,
  'melange.bruit': 14,
  'melange.glisse': 0,
  'filtre1.type': 0,
  'filtre1.coupure': 3300,
  'filtre1.reso': 12,
  'filtre1.env': 7,
  'filtre1.suivi': 50,
  'filtre1.saturation': 0,
  'filtre2.type': 6,
  'filtre2.melange': 40,
  'filtres.routage': 0,
  'env_ampli.attaque': 38,
  'env_ampli.palier': 0,
  'env_ampli.declin': 160,
  'env_ampli.maintien': 87,
  'env_ampli.relache': 78,
};

/** Les fils : les cinq que montre le bas de la planche, puis ce que mènent les autres macros. */
const FILS: readonly (readonly [string, string, number, Partial<Record<IdReglage, number>>?])[] = [
  ['lfo1', 'filtre1.coupure', 38],
  ['macro1', 'filtre1.coupure', 40],
  ['env_mod', 'osc1.fin', 700 / 48],
  ['velocite', 'ampli.volume', 60],
  ['lfo2', 'ampli.pano', 45],
  ['macro1', 'filtre1.reso', 12],
  ['macro2', 'filtre1.saturation', 30],
  ['macro3', 'melange.bruit', 30],
  ['macro4', 'reverbe.melange@2', 30],
  ['macro8', 'echo.melange@1', 30],
];

function reglerTout({ atelier }: OutilsDeVue): void {
  for (const [id, valeur] of Object.entries(VALEURS) as [IdReglage, number][])
    atelier.regler({ tranche: MELODIE, rang: 0, id }, valeur);
  const deja = atelier.projet.pistes[MELODIE]?.son.fils ?? [];
  deja.forEach((fil, rang) => {
    if (fil !== null) atelier.faire({ op: 'poser_fil', tranche: MELODIE, rang, fil: null });
  });
  FILS.forEach(([source, cible, quantite, plus], rang) => {
    atelier.faire({
      op: 'poser_fil',
      tranche: MELODIE,
      rang,
      fil: { source, cible, reglages: { 'fil.quantite': quantite, ...plus } },
    });
  });
}

const { PI, exp, sin } = Math;
const suite = (n: number, f: (t: number) => number): number[] => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
const salve = (t: number): number => sin(40 * PI * t);
/** Les ondes que dessine mini_scope() dans outils/maquettes_grille.py, comme si le moteur les mesurait. */
const ETAGES: readonly number[][] = [
  [],
  suite(90, (t) => 0.62 * sin(6 * PI * t) + 0.3 * sin(12 * PI * t + 0.6) + 0.16 * sin(18 * PI * t + 1.1)),
  suite(90, (t) => 0.8 * sin(6 * PI * t) + 0.12 * sin(12 * PI * t)),
  suite(200, (t) => salve(t) * exp(-((t * 2) % 1) * 3.2) * 0.95),
  suite(200, (t) => salve(t) * (exp(-((t * 2) % 1) * 3.2) * 0.8 + 0.28 * exp(-((t * 2 + 0.5) % 1) * 2.4))),
  [],
];
/** Le spectre de spectre() : quarante-quatre barres. */
const SPECTRE = Array.from({ length: 44 }, (_, k) => {
  const u = (k + 0.5) / 44;
  const a = Math.max(0.04, (1 - u) ** 1.2 * (0.5 + 0.5 * Math.abs(sin(k * 2.39 + 1))));
  return 60 * (a - 1);
});

async function poser(o: OutilsDeVue): Promise<void> {
  window.sculpter = { atelier: o.atelier, lieux: o.lieux, pont: o.pont };
  reglerTout(o);
  o.atelier.jeu.jouer(MELODIE, 64, 100);
  o.atelier.jeu.jouer(MELODIE, 68, 100);
  const silence = { crete_g: -200, crete_d: -200, rms_g: -200, rms_d: -200 };
  o.dire([
    {
      type: 'niveaux',
      tranches: Array.from({ length: 8 }, (_, t) =>
        t === MELODIE ? { crete_g: -12.6, crete_d: -12.6, rms_g: -20, rms_d: -20 } : silence,
      ),
      futs: Array.from({ length: 8 }, () => -200),
      intensite: -70,
      intensite_morceau: -70,
      vraie_crete: -200,
    },
    { type: 'sondes', tranche: MELODIE, etages: ETAGES.map((points) => ({ points })) },
    { type: 'spectres', tranches: Array.from({ length: 8 }, () => ({ points: SPECTRE })) },
  ]);
  await o.souffler();
  // La première macro est tenue, comme sur la planche.
  document.querySelector<HTMLElement>('[data-reglage="macro.valeur"] [tabindex]')?.focus();
}

export const VUES: readonly VueGrille[] = [
  {
    nom: 'Sculpter',
    planche: 'grille/Sculpter',
    etat: { expert: true, tiroir: 'son', piste: MELODIE, manettes: { apc: true, minilab: true } },
    poser,
    zones: {
      'l’en-tête': { x: 16, y: 66, largeur: 1408, hauteur: 36 },
      'le fil du son': { x: 16, y: 114, largeur: 1408, hauteur: 78 },
      'les macros': { x: 26, y: 214, largeur: 1388, hauteur: 128 },
      'la source, son écran': {
        x: 154,
        y: 362,
        largeur: 264,
        hauteur: 104,
        permis: 0.13,
        raison: 'l’onde des oscillateurs mêlés, calculée, à la place d’une onde dessinée',
      },
      'la source, ses réglages': { x: 418, y: 350, largeur: 996, hauteur: 128 },
      'le filtre, son écran': {
        x: 154,
        y: 498,
        largeur: 264,
        hauteur: 104,
        permis: 0.07,
        raison: 'la réponse des deux filtres, et le point du second',
      },
      'le filtre, ses réglages': { x: 418, y: 486, largeur: 996, hauteur: 128 },
      'l’enveloppe, son écran': {
        x: 154,
        y: 634,
        largeur: 264,
        hauteur: 104,
        permis: 0.08,
        raison: 'la loi du moteur et son échelle de temps, à la place de droites',
      },
      'l’enveloppe, ses réglages': { x: 418, y: 622, largeur: 996, hauteur: 128 },
      'les noms des rangées': { x: 26, y: 350, largeur: 128, hauteur: 400 },
      'ce qui bouge': {
        x: 16,
        y: 794,
        largeur: 940,
        hauteur: 90,
        permis: 0.03,
        raison: '« Lier » reste visible au bout de la liste ; la planche le rogne',
      },
      'le clavier': { x: 956, y: 794, largeur: 468, hauteur: 90 },
    },
  },
];
