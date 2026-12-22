// L'état que montre Pas.png : l'arpège de la démo, ses vélocités, ses verrous et son pas 3.2.3 choisi (les
// valeurs de ecran_pas et page_pas, outils/maquettes_mac.py). La maquette verrouille 64 pas d'un motif qu'elle
// dit de 16 : il en a donc 64 ici, et 16 dans la vue qui se compare au module Motif.
import { deNorme, reglage } from '../../gen/registre';
import { PAS_VIDE, type Pas } from '../../modele';
import { edition } from '../ecrans/pas/edition.svelte';
import { atelier } from '../etat/atelier.svelte';

const ARPEGE = 2;
const MELODIE = 3;
const CHOISI = 38;
/** random.Random(12).randint(-12, 12), pour chaque pas sauf le choisi. */
const VELOCITES = [
  103, 96, 109, 104, 109, 99, 92, 100, 88, 99, 103, 96, 108, 102, 110, 107, 95, 105, 88, 109, 107, 92, 102, 99, 93, 98,
  94, 89, 106, 94, 90, 104, 109, 98, 109, 100, 90, 88, 100, 89, 109, 104, 95, 90, 101, 102, 91, 109, 101, 92, 105, 98,
  107, 105, 93, 110, 89, 105, 93, 104, 90, 100, 107, 101,
];
const ECHO: Readonly<Record<number, number>> = {
  14: 30,
  15: 55,
  30: 40,
  31: 70,
  38: 62,
  46: 40,
  47: 70,
  60: 30,
  61: 45,
  62: 65,
  63: 90,
};
const MACROS = [
  ['Voyelle', 50],
  ['Air', 20],
  ['Largeur', 92],
  ['Brillance', 45],
  ['Lenteur', 48],
  ['Battement', 55],
  ['Grain', 8],
  ['Espace', 30],
] as const;

function pasDe(i: number, longueur: number): Pas {
  if (i >= longueur) return PAS_VIDE;
  const r = reglage('filtre1.coupure');
  const coupure = Math.min(1, 0.4 + (0.42 * (i - 32)) / 31 + (i % 3 === 2 ? 0.14 : 0));
  const choisi = i === CHOISI % longueur;
  const verrous = {
    ...(longueur === 64 && i >= 32 ? { [r.id]: i === CHOISI ? 1900 : deNorme(r, coupure) } : {}),
    ...(longueur === 64 && ECHO[i] !== undefined ? { 'tranche.envoi_echo': ECHO[i] } : {}),
  };
  const reglages = { 'pas.actif': 1, 'pas.velocite': VELOCITES[i] ?? 100 };
  const lui = { 'pas.roulement': 3, 'pas.elan': 20, 'pas.decalage': -6 };
  return { reglages: choisi ? { ...reglages, ...lui } : reglages, verrous };
}

// Les essais (essais/app/pas.test.ts) y lisent le projet et le choix.
Object.assign(window, { pas: { atelier, edition } });

/** « longueur » : 64, ou 16 pour le module Motif. */
export function poserLePas(longueur: number): void {
  atelier.piste = ARPEGE;
  atelier.onglet = 'pas';
  MACROS.forEach(([nom, valeur], rang) => {
    atelier.faire({ op: 'nommer', cible: { quoi: 'macro', tranche: ARPEGE, rang }, nom });
    atelier.regler({ tranche: ARPEGE, rang, id: 'macro.valeur' }, valeur);
  });
  const regler = (id: Parameters<typeof reglage>[0], valeur: number, tranche = ARPEGE): void =>
    atelier.regler({ tranche, rang: 0, id }, valeur);
  regler('piste.cote', 1);
  regler('motif.longueur', longueur);
  regler('motif.humain', 12);
  regler('motif.swing', 51);
  regler('filtre1.coupure', deNorme(reglage('filtre1.coupure'), 0.3));
  atelier.faire({
    op: 'poser_pas',
    tranche: ARPEGE,
    rang: 0,
    pas: Array.from({ length: 64 }, (_, i) => pasDe(i, longueur)),
  });
  // La mélodie de la démo tient un pas ; la maquette la dessine d'un bout à l'autre de la mesure.
  for (const rang of [0, 16, 32, 48]) atelier.regler({ tranche: MELODIE, rang, id: 'pas.duree' }, 15);
  edition.choisir(CHOISI);
}

/** La cellule que tient la maquette : la coupure du pas. */
export function tenirLaCoupure(): void {
  document.querySelector<HTMLElement>('.verrous [data-reglage="filtre1.coupure"] > .plaque')?.focus();
}
