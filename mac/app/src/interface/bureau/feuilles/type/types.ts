// Ce que peut être un bras, au milieu de la fenêtre : le dessin, les six types en deux colonnes, INPUT dessous, et de quoi refermer. La
// même feuille change celui qu'on a choisi (« type ») et en ajoute un (« neuf »).
import { capture } from '../../../bras/boucle/capture.svelte';
import type { Entree } from '../../../bras/feuilles/type/types';
import type { Type } from '../../../bras/gestes';
import { ENTREE } from '../../../textes/bras-entree';
import { BRAS } from '../../../textes/bras-socle';
import { poserUnDessin, type DessinDuHaut } from '../../dessin';
import { lesChoix } from '../../boucle/attraper.svelte';
import type { Boite, Contexte, Zone } from '../../page';
import {
  BLANC,
  bouton,
  CLAIR,
  ETEINT,
  FAIBLE,
  largeurMot,
  lib,
  MOT,
  mot,
  signe,
  sous,
  trait,
  type Teinte,
} from '../../traits';

const TYPES = ['accords', 'basse', 'arpege', 'melodie', 'batterie', 'boucle'] as const;
/** Les six types, au plus ; ce qu'il faut au bouton dessous. */
const [LARGE, HAUTE, SOUS] = [320, 270, 44];
/** Ce que demandent, sous LOOP, les deux choix de CATCH. */
const CHOIX = 34;

export interface Choix {
  /** Le bras qu'il est, ou qu'il sera : sa teinte. */
  readonly teinte: Teinte;
  /** Ce qu'il est déjà. */
  readonly la: Type | null;
  /** null : ce type ne se prend pas. */
  readonly prendre: (type: Type) => (() => void) | null;
  /** LOOP attraperait ce qui vient de passer : combien, et de qui. */
  readonly attrape: boolean;
  /** INPUT : son son vient d'une machine branchée, quel que soit son type. */
  readonly entree: Entree;
  readonly fermer: { readonly mot: string; readonly faire: () => void } | null;
}

/** Le dessin en haut, les types dessous : il cède la place qu'il leur faut. */
export function zonesDesTypes(b: Boite, dessin: () => DessinDuHaut | null, choix: () => Choix): readonly Zone[] {
  const h = Math.min(HAUTE, b.h * 0.45);
  const sous = SOUS + CHOIX;
  const z = Math.min(b.l / 128, 3.1, (b.h - h - sous - 18) / 64);
  const [l, haut] = [Math.min(LARGE, b.l), b.y + 4];
  return [
    {
      nom: 'le dessin du bras',
      x: b.x + (b.l - 128 * z) / 2,
      y: haut,
      l: 128 * z,
      h: 64 * z,
      dessiner: (X) => poserUnDessin(X, dessin(), 0, 0, z, { bord: 0 }),
    },
    {
      nom: 'les types',
      x: b.x + (b.l - l) / 2,
      y: haut + 64 * z + 10,
      l,
      h: h + sous,
      dessiner: (X) => lesTypes(X, l, h, choix()),
    },
  ];
}

function lesTypes(X: Contexte, l: number, h: number, { teinte, la, prendre, attrape, entree, fermer }: Choix): void {
  const { E } = X;
  const [w, r] = [l / 2, h / 4];
  for (const [k, t] of TYPES.entries()) {
    const [x, y] = [(k % 2) * w, Math.floor(k / 2) * r];
    const m = y + r / 2;
    const sien = t === la;
    const faire = prendre(t);
    const eteint = faire === null && !sien;
    const [nom, dit] = BRAS.types[t];
    // LOOP dit là pourquoi elle ne vient pas, ou qu'elle écoute.
    const quoi = (t === 'boucle' ? capture.mot : null) ?? dit;
    signe(E, t, x + 14, m, sien ? BLANC : eteint ? ETEINT : MOT, sien ? teinte : null);
    mot(E, x + 34, m - 13, nom, { n: sien ? BLANC : eteint ? ETEINT : CLAIR, z: 2.4 });
    const dire = lib(E, x + 34, m + 5, quoi, { n: sien || quoi !== dit ? CLAIR : eteint ? ETEINT : FAIBLE, z: 1.25 });
    if (t === 'boucle' && capture.ecoute) sous(E, x + 34, x + 34 + dire, m + 15, { attend: true });
    if (sien) sous(E, x + 34, x + 34 + largeurMot(nom, 2.4), m + 17, { n: BLANC, teinte });
    if (faire !== null) X.cible(x, y, w - 6, r, { nom: `type ${t}`, faire });
  }
  if (attrape) lesChoix(X, w, 3 * r, w - 6, CHOIX);
  lEntree(X, l, 3 * r + (attrape ? CHOIX : 0), r, teinte, entree);
  if (fermer !== null) bouton(X, l / 2 - 40, h + CHOIX + 8, 80, 30, fermer.mot, fermer.faire, { z: 2, n: BLANC });
}
function lEntree(X: Contexte, l: number, y: number, r: number, teinte: Teinte, { la, faire }: Entree): void {
  const { E } = X;
  const m = y + r / 2;
  const [nom, dit] = ENTREE.type;
  const eteint = faire === null && !la;
  trait(E, [[4, y], [l - 4, y]], ETEINT, { gras: 0.5 }); // prettier-ignore
  signe(E, 'entree', 14, m, la ? BLANC : eteint ? ETEINT : MOT, la ? teinte : null);
  mot(E, 34, m - 13, nom, { n: la ? BLANC : eteint ? ETEINT : CLAIR, z: 2.4 });
  lib(E, 34, m + 5, dit, { n: la ? CLAIR : eteint ? ETEINT : FAIBLE, z: 1.25 });
  if (la) sous(E, 34, 34 + largeurMot(nom, 2.4), m + 17, { n: BLANC, teinte });
  if (faire !== null) X.cible(0, y, l - 6, r, { nom: 'type entree', faire });
}
