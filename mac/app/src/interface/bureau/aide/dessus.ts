// La bulle et le menu du clic droit, devant tout (../page.ts, « dessus »). Ce qu'ils disent est dans loi.ts et menus.ts, quand
// ils viennent et s'en vont dans bulle.svelte.ts et menu.svelte.ts ; ici, leur dessin.
import type { Panneau, Zone } from '../page';
import { CIBLE, type Boite, type Place } from '../place';
import { BLANC, CLAIR, FOND as GRIS, forme, largeurMot, lib, MOT, sous } from '../traits';
import { bulle, type Montree } from './bulle.svelte';
import { aCote, enLignes, sousLaSouris, type Fenetre } from './loi';
import { FOND, menu, nomDeLaLigne, type Ouvert } from './menu.svelte';

/** La taille des lettres, ce que prend une ligne, l'air autour. */
const [Z, RANG, AIR] = [1.35, 12, 8] as const;
/** Une phrase se lit sur trois lignes au plus. */
const LARGE = 236;
/** Entre un mot du menu et son raccourci. */
const ENTRE = 22;
const mesure = (s: string): number => largeurMot(s, Z);
const laFenetre = (P: Place): Fenetre => ({ L: P.L, H: P.H, barre: P.barre.y + P.barre.h });

/** Un fond plein, et un filet gris : ce n'est pas LE cadre, qui est à ce qu'on a choisi. */
function fond(X: Parameters<Zone['dessiner']>[0], l: number, h: number): void {
  X.E.vider(0, 0, l, h);
  forme(X.E, 0.75, 0.75, l - 1.5, h - 1.5, GRIS, { r: 5 });
}

export function laBoite(
  { dit, de, ou }: Montree,
  P: Place,
): { readonly boite: Boite; readonly mots: readonly string[] } {
  const mots = enLignes(dit.toUpperCase(), LARGE, mesure);
  const l = Math.max(...mots.map(mesure)) + 2 * AIR;
  return { mots, boite: aCote(de, ou, l, mots.length * RANG + 2 * AIR - (RANG - 5 * Z), laFenetre(P)) };
}
function laBulle(m: Montree, P: Place): Zone {
  const { boite, mots } = laBoite(m, P);
  return {
    ...boite,
    nom: `bulle : ${m.dit}`,
    dessiner(X, l, h) {
      fond(X, l, h);
      for (const [i, s] of mots.entries()) lib(X.E, AIR, AIR + i * RANG, s, { n: BLANC, z: Z });
    },
  };
}

function leMenu(o: Ouvert, P: Place): readonly Zone[] {
  const r = CIBLE / P.s;
  const touches = Math.max(...o.lignes.map(({ touche = '' }) => (touche === '' ? 0 : mesure(touche) + ENTRE)));
  const l = Math.max(...o.lignes.map((x) => mesure(x.mot))) + touches + 2 * AIR;
  const boite = sousLaSouris(o.ou, l, o.lignes.length * r + 4, laFenetre(P));
  return [
    {
      nom: FOND,
      x: 0,
      y: 0,
      l: P.L,
      h: P.H,
      dessiner: (X, L, H) =>
        X.cible(0, 0, L, H, { nom: FOND, nue: true, curseur: 'default', prendre: () => menu.fermer() }),
    },
    {
      ...boite,
      nom: 'menu, ses lignes',
      dessiner(X, _, h) {
        fond(X, l, h);
        for (const [i, x] of o.lignes.entries()) {
          const y = 2 + i * r;
          const m = y + r / 2 - 2.5 * Z;
          const la = i === menu.ligne;
          lib(X.E, AIR, m, x.mot, { n: la || i === 0 ? BLANC : CLAIR, z: Z });
          if (la) sous(X.E, AIR, AIR + mesure(x.mot), m + 5 * Z + 3, { n: BLANC });
          if (x.touche !== undefined) lib(X.E, l - AIR, m, x.touche, { n: MOT, a: 'd', z: Z });
          X.cible(0, y, l, r, { nom: nomDeLaLigne(x), faire: () => menu.faire(x) });
        }
      },
    },
  ];
}

export const dessus: Panneau = {
  zones(_, P) {
    if (menu.ouvert !== null) return leMenu(menu.ouvert, P);
    return bulle.montree === null ? [] : [laBulle(bulle.montree, P)];
  },
  touche(e) {
    bulle.geste();
    return menu.touche(e);
  },
};
