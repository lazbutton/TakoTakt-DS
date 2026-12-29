// Une chaîne d'effets à l'écran : ses huit places sur une rangée, les quatre molettes de l'effet choisi dessous. La même pour
// un bras (SOUND, FX) et pour ce qui sort du mixage : le général, l'écho, la réverbe (../general/). Ses lois : chaine.ts.
import { atelier } from '../../etat/atelier.svelte';
import { SOUND as T } from '../../textes/bras-sound';
import { bras } from '../etat.svelte';
import type { Contexte } from '../page';
import type { Teinte } from '../toile';
import { barre, BLANC, CLAIR, coupe, ETEINT, FAIBLE, grain, lib, MOT, mot, plus, sous } from '../traits';
import { dessinerUneCase, LARGEUR } from './case';
import { casesDeLEffet, eteindre, libreDe, PLACES, placesDe } from './chaine';
import { montre } from './etat.svelte';
import type { Lieu } from './groupes';
import type { Case } from './instrument';
import { deplacer } from './mener';

const [MARGE, LARGE] = [4, 248];
/** Une place de la chaîne fait la largeur d'un bras. */
const PLACE = LARGE / PLACES;

export interface UneChaine {
  /** Une piste, ou une sortie du mixage : 5 et 6 les retours, 7 le général. */
  readonly tranche: number;
  /** La place choisie, et de quoi en choisir une autre. */
  readonly place: number;
  readonly choisir: (place: number) => void;
  /** Montre la liste des effets, pour cette place. */
  readonly ouvrir: () => void;
  /** Celle du bras ; une sortie n'en a pas. */
  readonly teinte: Teinte | null;
  /** Ce qu'on propose d'abord sous une place vide, si ce n'est pas la liste. */
  readonly manque?: { readonly mot: string; readonly faire: () => void } | undefined;
}
/** Où règlent les cases de cette chaîne : les lois de SOUND n'en lisent que la tranche et la place. */
export const lieuDe = (c: Pick<UneChaine, 'tranche' | 'place'>): Lieu => ({
  tranche: c.tranche,
  groupe: 'fx',
  page: 0,
  fut: 0,
  place: c.place,
});

export function rangeeDeCases(
  X: Contexte,
  y: number,
  h: number,
  cases: readonly Case[],
  lieu: Lieu,
  teinte: Teinte | null,
): void {
  for (const [i, m] of cases.entries()) if (m !== null) dessinerUneCase(X, MARGE + i * LARGEUR, y, h, m, lieu, teinte);
}

export function laChaine(X: Contexte, y: number, h: number, c: UneChaine): void {
  const { E } = X;
  const { tranche, teinte } = c;
  const places = placesDe(montre(), tranche);
  const libre = libreDe(places);
  for (const [k, q] of places.entries()) {
    const x = MARGE + k * PLACE;
    const [cx, m] = [x + PLACE / 2, y + h / 2];
    const la = k === c.place;
    const nom = `effet ${k + 1}`;
    const ouvrir = (): void => {
      c.choisir(k);
      c.ouvrir();
    };
    if (la) sous(E, cx - 11, cx + 11, m + 9, { n: BLANC, teinte });
    if (q.sorte === null) {
      if (k === libre) plus(E, cx, m - 1, la ? BLANC : CLAIR, 4);
      else grain(E, cx, m - 1, la ? MOT : ETEINT);
      X.cible(x, y, PLACE, h, { nom, faire: ouvrir });
      continue;
    }
    const bref = coupe(q.bref, PLACE - 2, 1.32);
    (q.allume || q.plugin ? mot : barre)(E, cx, m - 4.5, bref, {
      z: 1.32,
      a: 'c',
      n: la ? BLANC : q.allume ? CLAIR : FAIBLE,
    });
    X.cible(x, y, PLACE, h, {
      nom,
      faire: () => {
        if (la && !q.plugin) ouvrir();
        else {
          c.choisir(k);
          bras.croix = null;
        }
      },
      // Tenir l'éteint, comme on coupe un bras ; le tirer l'emmène.
      long: () => {
        const o = eteindre(atelier.projet, tranche, k);
        if (o !== null) atelier.faire(o);
      },
      valeur: () => k,
      glisser: (d, v0, g) => {
        c.choisir(deplacer(g.numero, tranche, v0, Math.round(v0 + d / PLACE)));
        bras.croix = null;
      },
    });
  }
}

export function lEffet(X: Contexte, y: number, h: number, c: UneChaine): void {
  const { E } = X;
  const q = placesDe(montre(), c.tranche)[c.place];
  if (q === undefined || q.sorte === null) {
    const w = mot(E, 134, y + h / 2 - 5, c.manque?.mot ?? T.effet, { n: CLAIR, a: 'c' });
    plus(E, 134 - w / 2 - 12, y + h / 2, CLAIR);
    X.cible(MARGE, y, LARGE, h, { nom: 'choisir un effet', faire: c.manque?.faire ?? c.ouvrir });
  } else if (q.plugin) lib(E, 128, y + h / 2 - 4, T.surLeMac, { n: FAIBLE, a: 'c' });
  else rangeeDeCases(X, y, h, casesDeLEffet(montre(), c.tranche, c.place), lieuDe(c), c.teinte);
}
