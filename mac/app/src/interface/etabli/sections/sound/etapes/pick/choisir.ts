// PICK, sans écran : ce que fait un doigt dans le ciel, et ses trois premières molettes. Une étoile qu'on touche est
// prise. On glisse de l'une à l'autre : chacune s'entend sans rien écrire ; la dernière est prise quand le doigt se lève,
// et le son d'avant revient s'il se lève hors du ciel. Une prise, une annulation.
import type { Entree } from '../../../../../ecrans/sonotheque/catalogue';
import { atelier } from '../../../../../etat/atelier.svelte';
import type { MoletteLibre, Suite } from '../../../../brique';
import { auCiel, CIEL, CONSTELLATIONS, etoileSous, sonsDe } from '../../ciel';
import { avant } from '../../garde.svelte';

/** Un doigt qui reste sur une étoile la fait entendre avant de la prendre, au bout de ce temps, en ms. Plus court, c'est un
 * toucher : le son est pris, et ne s'entend qu'une fois. */
const TENIR = 160;
/** Au-delà de ces bords du ciel, le doigt en est sorti. */
const DEHORS = 7;

/** Le doigt tombe dans le ciel ; faux : il n'y est pas, c'est pour une molette. */
export function toucherLeCiel(x: number, y: number): boolean | Suite {
  if (y < CIEL.haut || y > CIEL.bas) return false;
  const ou = auCiel(atelier.projet, atelier.piste);
  const sons = sonsDe(CONSTELLATIONS[ou.famille] ?? '');
  const sous = (px: number, py: number): Entree | null =>
    sons[etoileSous(ou.famille, ou.rang, sons.length, px, py) ?? -1] ?? null;
  let vise = sous(x, y);
  let entendue: Entree | null = null;
  const entendre = (e: Entree): void => {
    entendue = e;
    void avant.essayer(e);
  };
  let attente: ReturnType<typeof setTimeout> | undefined;
  if (vise !== null) {
    const e = vise;
    attente = setTimeout(() => entendre(e), TENIR);
  }
  return {
    bouge(px, py) {
      if (px < -DEHORS || px > 128 + DEHORS || py < CIEL.haut - DEHORS || py > CIEL.bas + DEHORS) {
        clearTimeout(attente);
        vise = null;
        if (entendue !== null) avant.rendre();
        entendue = null;
        return;
      }
      // Entre deux étoiles, on garde la dernière.
      const e = sous(px, py);
      if (e === null || e === vise) return;
      clearTimeout(attente);
      vise = e;
      entendre(e);
    },
    fin(annule) {
      clearTimeout(attente);
      if (annule || vise === null) avant.rendre();
      else void avant.prendre(vise);
    },
  };
}

// --- Les molettes ---------------------------------------------------------------------------------------

/** Où mène le geste en cours : un son se lit d'un fichier, le cran d'après n'attend pas qu'il soit là. */
let vers: { readonly geste: number; readonly famille: number; readonly rang: number } | null = null;
const depuis = (geste: number): { readonly famille: number; readonly rang: number } =>
  vers?.geste === geste ? vers : auCiel(atelier.projet, atelier.piste);
function aller(famille: number, rang: number, geste: number): void {
  const e = sonsDe(CONSTELLATIONS[famille] ?? '')[rang];
  if (e === undefined) return;
  vers = { geste, famille, rang };
  void avant.prendre(e, geste);
}
const tour = (x: number, n: number): number => ((x % n) + n) % n;

/** Prend le premier son de cette famille. */
export const prendreLaFamille = (famille: number): void => {
  const e = sonsDe(CONSTELLATIONS[famille] ?? '')[0];
  if (e !== undefined) void avant.prendre(e);
};

export const FAMILLE: MoletteLibre = {
  choix: true,
  tourner: (crans, geste) => aller(tour(depuis(geste).famille + crans, CONSTELLATIONS.length), 0, geste),
  toucher: (_, geste) => aller(tour(depuis(geste).famille + 1, CONSTELLATIONS.length), 0, geste),
};
const deLaFamille = (famille: number): number => sonsDe(CONSTELLATIONS[famille] ?? '').length;
export const SON: MoletteLibre = {
  choix: true,
  tourner(crans, geste) {
    const { famille, rang } = depuis(geste);
    const ici = Math.min(Math.max(rang + crans, 0), deLaFamille(famille) - 1);
    if (ici !== rang) aller(famille, ici, geste);
  },
  toucher(_, geste) {
    const { famille, rang } = depuis(geste);
    aller(famille, tour(rang + 1, Math.max(deLaFamille(famille), 1)), geste);
  },
};
/** Vers le haut, ou d'un toucher, une autre version ; vers le bas, le son d'avant. */
export const VERSION: MoletteLibre = {
  choix: true,
  tourner: (crans, geste) => void (crans > 0 ? avant.varier(geste) : avant.revenir(geste)),
  toucher: (_, geste) => void avant.varier(geste),
};
