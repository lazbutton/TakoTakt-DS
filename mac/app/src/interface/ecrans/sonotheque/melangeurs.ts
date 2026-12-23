// Varier et Croiser, vus de l'écran : ce qu'il demande, et une version d'attente en attendant S31
// (modele/varier.*, modele/croiser.*). Le pilote remplace ATTENTE par les vrais à la fusion : rien d'autre ne
// change dans l'écran.
//
// La version d'attente ne touche qu'aux huit macros : elles bougent le son sans toucher à sa hauteur ni à son
// niveau (S30). Les réglages, eux, restent ceux du son de départ (Varier) ou du coin le plus proche (Croiser).
import { filsDeLaMacro, type FichierSon, type Nomme } from '../../../modele';

/** Ce que les variations ne touchent pas. L'ordre est celui de la cellule « Garde », les noms ceux de S31. */
export const GARDES = ['rien', 'enveloppes', 'filtres', 'effets'] as const;
export type AGarder = (typeof GARDES)[number];

export interface Melangeurs {
  /**
   * Huit sons semés par « graine », à « ecart » (0 à 1) de « depart ». La même graine redonne les mêmes.
   * « garde » : la partie du son qu'on ne touche pas.
   */
  varier(depart: FichierSon, graine: number, ecart: number, garde: AGarder): readonly FichierSon[];
  /**
   * Le mélange des quatre sons aux coins (haut gauche, haut droit, bas gauche, bas droit) au point (x, y), de 0 à 1.
   * Au coin, il rend exactement son son.
   */
  croiser(coins: readonly [FichierSon, FichierSon, FichierSon, FichierSon], x: number, y: number): FichierSon;
}

export const VARIATIONS = 8;

/** Ce que pèse chaque coin (haut gauche, haut droit, bas gauche, bas droit) : la place du point. */
export function parts(x: number, y: number): readonly [number, number, number, number] {
  return [(1 - x) * (1 - y), x * (1 - y), (1 - x) * y, x * y];
}

const borne = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

/** Un tirage semé (mulberry32) : le même pour la même graine. */
function tirage(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VALEUR = 'macro.valeur';
export const valeurDeMacro = (m: Nomme | undefined): number => {
  const v = m?.reglages[VALEUR];
  return typeof v === 'number' ? v : 0;
};

const avecMacros = (s: FichierSon, valeurs: readonly number[]): FichierSon => ({
  ...s,
  son: {
    ...s.son,
    macros: s.son.macros.map((m, i) => {
      const v = Math.round(borne(valeurs[i] ?? valeurDeMacro(m), 0, 100) * 10) / 10;
      const autres = Object.fromEntries(Object.entries(m.reglages).filter(([id]) => id !== VALEUR));
      return { ...m, reglages: v === 0 ? autres : { ...autres, [VALEUR]: v } };
    }),
  },
});

/** La partie du son que mène une macro, d'après les cibles de ses fils. */
function partie(s: FichierSon, rang: number): AGarder[] {
  return filsDeLaMacro(s.son, rang).flatMap(({ cible }): AGarder[] => {
    if (cible.startsWith('env_')) return ['enveloppes'];
    if (cible.startsWith('filtre')) return ['filtres'];
    // Ni le son lui-même ni la tranche : ce qu'il reste est un effet.
    return /^(osc|melange|ampli|tranche|lfo|voix)/.test(cible) ? [] : ['effets'];
  });
}

export const ATTENTE: Melangeurs = {
  varier(depart, graine, ecart, garde) {
    const libres = depart.son.macros.map((_, i) => garde === 'rien' || !partie(depart, i).includes(garde));
    return Array.from({ length: VARIATIONS }, (_, k) => {
      const alea = tirage(graine * 31 + k + 1);
      const valeurs = depart.son.macros.map((m, i) => {
        const d = (alea() * 2 - 1) * ecart * 100;
        return libres[i] ? valeurDeMacro(m) + d : valeurDeMacro(m);
      });
      return avecMacros(depart, valeurs);
    });
  },
  croiser(coins, x, y) {
    const poids = parts(borne(x, 0, 1), borne(y, 0, 1));
    let fort = 0;
    for (let i = 1; i < 4; i++) if ((poids[i] ?? 0) > (poids[fort] ?? 0)) fort = i;
    const proche = coins[fort] ?? coins[0];
    if ((poids[fort] ?? 0) >= 1) return proche;
    const valeurs = proche.son.macros.map((_, m) =>
      coins.reduce((somme, c, i) => somme + (poids[i] ?? 0) * valeurDeMacro(c.son.macros[m]), 0),
    );
    return avecMacros(proche, valeurs);
  },
};
