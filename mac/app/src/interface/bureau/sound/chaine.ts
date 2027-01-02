// La chaîne d'un bras : de sa ligne, à gauche, le son se déroule. Une vignette par étape, posée sur le fil ; son nom dessous.
// Cliquer y va ; un effet se tire de côté pour se ranger, se double-clique pour s'éteindre. + en choisit un de plus. Chacune dit
// son état sans qu'on l'ouvre : allumée ou non, ses deux valeurs, et entre elle et la suivante, le niveau de ce qui en sort.
//
// Une zone par étape : sa vignette figée, ses mots, ce qui se touche ; elle ne se refait qu'avec elle. Et par-dessus toutes, ce qui
// bouge à chaque image : le fil, les niveaux, et la vignette de l'étape qu'on regarde.
import { untrack } from 'svelte';

import type { Projet } from '../../../modele';
import { dessinDeLaPlace } from '../../bras/sound/chaine';
import { dessinDe, type Dessin } from '../../bras/sound/montre';
import { ECRANS, type Ecran } from '../../pupitre/ecrans/tous.js';
import { atelier } from '../../etat/atelier.svelte';
import { poserUnDessin } from '../dessin';
import type { Contexte, Zone } from '../page';
import { dessinDuGroupe } from '../panneaux/reglage/groupe';
import { direLEtape, type Dite } from '../compose/son/dire';
import { hauteurDuNiveau, niveauApres, regarderLesNiveaux, sature } from '../compose/son/niveau';
import type { Geste } from '../souris';
import {
  barre,
  BLANC,
  CLAIR,
  coupe,
  court,
  ETEINT,
  FAIBLE,
  grain,
  largeurMot,
  lib,
  MOT,
  mot,
  plus,
  rond,
  trait,
  voile,
} from '../traits';
import { futs } from '../../etat/futs.svelte';
import { emplacementDe, groupeDe, nomDeLEtape, pris, type Etape } from './etapes';
import { montre, son } from './etat.svelte';
import { onduler, VIGNETTE, type PlaceDeLaChaine, type PlaceDeSound } from './place';

/** Une étape prend au plus cela ; à douze, elles se serrent. */
const LARGE = 104;
/** Ce que le fil ondule au plus fort, en unités, et à partir de quel niveau il ne bouge plus davantage. */
const [ONDE, FORT] = [5, 0.3];
/** À la place des notes, les noms sont plus près de lui. */
const ONDE_SERREE = 2.5;

/** Ce qu'on a cherché pour une étape, gardé tant que ce qu'elle porte ne change pas (son.porte). */
const VUS = new WeakMap<object, Map<string, unknown>>();
function garde<T>(porte: object, cle: string, chercher: () => T): T {
  let ceux = VUS.get(porte);
  if (ceux === undefined) VUS.set(porte, (ceux = new Map()));
  if (!ceux.has(cle)) ceux.set(cle, chercher());
  return ceux.get(cle) as T;
}
/** Ce que montre une étape de loin : son premier dessin, sans rien d'allumé. */
const vignette = (porte: object, tranche: number, e: Etape): Dessin | null =>
  garde(porte, `vue ${tranche} ${e}`, () => deLoin(montre(), tranche, e));
/** Ce qu'elle dit d'elle. */
const dite = (porte: object, tranche: number, e: Etape): Dite =>
  garde(porte, `dite ${tranche} ${e} ${e === 'fut' ? futs.choisi : ''}`, () => direLEtape(montre(), tranche, e, futs.choisi)); // prettier-ignore

function deLoin(p: Projet, tranche: number, etape: Etape): Dessin | null {
  const i = emplacementDe(etape);
  // Le kit entier : ses huit verres. Le fût a son dessin à lui.
  if (etape === 'kit') return dessinDe(p, { tranche, rang: 0, id: 'fut_couleur.volume' });
  const d =
    i !== null
      ? dessinDeLaPlace(p, tranche, i)
      : dessinDuGroupe(groupeDe({ tranche, etape, page: 0, fut: 0 }, p).lire(p), null);
  if (d === null || ECRANS[d.page.ecran] === undefined) return d;
  // Un dessin épuré (bras/sound/epure.ts) écrit lui-même ses mots : de loin, c'est celui du Pupitre, muet et sans cadre.
  return { page: d.page, dessin: muet(d.page.ecran) };
}

/** Un dessin du Pupitre sans un mot ni un cartouche (un cadre de huit points de haut, d'un seul trait). */
function muet(nom: string): Ecran {
  const e = ECRANS[nom] as Ecran;
  return {
    FICHE: e.FICHE,
    dessiner(T, etat, t) {
      const trait = T.trait.bind(T);
      T.trait = (P, ...reste) => (P.length === 5 && Math.abs((P[2]?.[1] ?? 0) - (P[1]?.[1] ?? 0)) === 8 && P[0]?.[1] === P[1]?.[1] ? T : trait(P, ...reste)); // prettier-ignore
      try {
        e.dessiner(T, { ...e.FICHE.repos, ...etat, nom: '' }, t);
      } finally {
        // Le sien, posé par-dessus celui de sa classe.
        delete (T as { trait?: typeof T.trait }).trait;
      }
    },
  };
}

/** Le fil, dans les unités de la fenêtre : chaque zone qu'il traverse le trace, et n'en montre que sa part. « sauf » : le
 * vide qu'il laisse au +, de gauche à droite. */
function leFil(X: Contexte, L: PlaceDeLaChaine, x: number, y: number, sauf?: readonly [number, number]): void {
  const force = X.joue ? Math.min(X.niveau(son.tranche) / FORT, 1) * (figee(L) ? ONDE_SERREE : ONDE) : 0;
  const l = onduler(L.fil, force, X.joue ? X.pas : 0);
  const parts = sauf === undefined ? [l] : [l.filter(([u]) => u <= sauf[0]), l.filter(([u]) => u >= sauf[1])];
  X.dans(-x, -y, (Y) => {
    for (const part of parts) if (part.length > 1) trait(Y.E, part, CLAIR, { teinte: son.teinte, gras: 1.1 });
  });
}
export const filHorsDElle = (L: PlaceDeSound): readonly Zone[] =>
  (
    [
      ['le fil monte', L.montee],
      ['le fil descend', L.descente],
    ] as const
  ).map(([nom, b]) => ({
    nom,
    ...b,
    dessiner: (X) => leFil(X, L, b.x, b.y),
  }));

/** Ce que prend chaque étape, et le zoom de sa vignette : le + a la dernière place. */
function laPlaceDe(L: PlaceDeLaChaine): { readonly w: number; readonly z: number; readonly sol: number } {
  const sol = L.sol - L.chaine.y;
  const w = Math.min(LARGE, L.chaine.l / (son.etapes.length + 1));
  return { w, sol, z: Math.min(VIGNETTE, (w - 8) / 128, (sol - 8) / 64) };
}
/** Tiré hors de la chaîne, un effet part ailleurs : qui la pose dit où (compose/son/tirer.svelte.ts). « p » : la souris, dans
 * la chaîne. Rend vrai tant qu'il le tient : rien ne s'y range alors. */
export interface Sortie {
  mener(emplacement: number, p: Geste, h: number): boolean;
  lacher(): void;
}

/** Une zone par étape : tourner un réglage de l'une ne refait pas les autres. Puis le +, et ce qui bouge. */
export function laChaine(L: PlaceDeLaChaine, sortie?: Sortie): readonly Zone[] {
  const { chaine: b } = L;
  const { w } = laPlaceDe(L);
  const n = son.etapes.length;
  return [
    ...son.etapes.map((_, k): Zone => ({ nom: `la chaîne, ${k + 1}`, x: b.x + k * w, y: b.y, l: w, h: b.h, dessiner: (X, l, h) => uneEtape(X, L, k, l, h, sortie) })), // prettier-ignore
    { nom: 'la chaîne, un de plus', x: b.x + n * w, y: b.y, l: Math.max(Math.min(w, b.l - n * w), 1), h: b.h, dessiner: (X, l, h) => unDePlus(X, L, l, h) }, // prettier-ignore
    { nom: 'la chaîne, ce qui bouge', ...b, dessus: true, dessiner: (X) => ceQuiBouge(X, L) },
  ];
}

/** À la place des notes : tout y est plus serré, et le grand dessin à côté. */
const figee = (L: PlaceDeLaChaine): boolean => L.lignes === 2;
const estLa = (e: Etape): boolean => e === son.etape && son.choix !== 'ajouter';
function poserLaVignette(
  X: Contexte,
  porte: object,
  e: Etape,
  cx: number,
  sol: number,
  z: number,
  fige: boolean,
): void {
  // prettier-ignore
  const d = vignette(porte, son.tranche, e);
  if (d === null) return;
  const page = { ...d.page, molette: -1, ...(d.dessin === undefined ? {} : { sien: d.dessin }) };
  poserUnDessin(X, page, cx - 64 * z, sol - 7 - 64 * z, z, { bord: 0, muet: true, fige });
}

function uneEtape(X: Contexte, L: PlaceDeLaChaine, k: number, w: number, h: number, sortie: Sortie | undefined): void {
  // prettier-ignore
  const { E } = X;
  const e = son.etapes[k];
  if (e === undefined) return;
  const la = estLa(e);
  // Celle qu'on règle, à la place des notes : son dessin et sa valeur sont en grand juste à côté. Elle ne les reprend qu'une
  // fois la main posée, au lieu de faire deux fois à chaque image un dessin qui peut être lourd.
  const attend = la && figee(L);
  if (attend) void son.main;
  const sienne = (): object | null => son.portes[k]?.la ?? null;
  const porte = attend ? untrack(sienne) : sienne();
  if (porte === null) return;
  const { tranche, teinte } = son;
  const { z, sol } = laPlaceDe(L);
  const cx = w / 2;
  const i = emplacementDe(e);
  // Tout ce qu'elle montre vient de ce qu'elle porte, lu juste au-dessus : le reste du morceau peut changer.
  const [{ allumee, mots }, nom] = untrack(() => [dite(porte, tranche, e), nomDeLEtape(montre(), tranche, e)] as const);
  if (e === 'fut') void futs.choisi;
  const eteint = i !== null && !allumee;
  const pale = L.lignes === 1 ? 0.6 : 0.8;
  if (!la || figee(L))
    voile(E, !allumee ? 0.25 : la ? 1 : pale, () => untrack(() => poserLaVignette(X, porte, e, cx, sol, z, true)));
  // Allumée, un grain ; éteinte, un rond vide.
  if (allumee) grain(E, cx, sol, la ? BLANC : MOT, la ? 2.2 : 1.6, teinte);
  else rond(E, cx, sol, 1.9, la ? CLAIR : MOT, { gras: 0.6 });
  const y = sol + (L.lignes === 1 ? 10 : 6);
  // Blanc quand on y est, sans trait dessous : ses valeurs y sont.
  const mene = la ? BLANC : eteint ? FAIBLE : MOT;
  (eteint ? barre : mot)(E, cx, y, coupe(court(nom, 20), w - 6, 1.35), { n: mene, a: 'c', z: 1.35 });
  lesValeurs(X, cx, y + (L.lignes === 1 ? 11 : 9), w - 7, mots, la ? CLAIR : allumee ? MOT : FAIBLE, L.lignes);
  const ici = { nom: `étape ${e}`, faire: () => son.aller(e) };
  if (i === null) return X.cible(0, 0, w, h, ici);
  X.cible(0, 0, w, h, {
    ...ici,
    curseur: 'pointer',
    double: () => son.basculer(i),
    // Il prend la place qu'il survole, et les autres se poussent. La souris est dans sa zone à lui : la chaîne commence k
    // étapes plus tôt.
    glisser: (_, __, g) => {
      const x = g.x + k * w;
      if (sortie?.mener(i, { ...g, x }, h) === true) return;
      if (son.etape !== e && emplacementDe(son.etape) === null) son.aller(e);
      const effets = pris(atelier.projet, son.tranche).length;
      son.ranger(Math.min(Math.max(Math.floor(x / w) - (son.etapes.length - effets), 0), effets - 1), g.numero);
    },
    prendre: () => son.aller(e),
    ...(sortie === undefined ? {} : { lacher: () => sortie.lacher() }),
  });
}
function unDePlus(X: Contexte, L: PlaceDeLaChaine, w: number, h: number): void {
  if (son.pleine) return;
  plus(X.E, w / 2, L.sol - L.chaine.y, son.choix === 'ajouter' ? BLANC : CLAIR, 6);
  X.cible(w / 2 - Math.min(26, w / 2), 0, Math.min(52, w), h, {
    nom: 'un effet de plus',
    faire: () => son.choisir('ajouter'),
  });
}
/** Ses deux valeurs, sur une ligne si elles y tiennent ; sinon l'une sous l'autre, ou la première seule. */
function lesValeurs(
  X: Contexte,
  cx: number,
  y: number,
  l: number,
  mots: readonly string[],
  n: number,
  lignes: 1 | 2,
): void {
  // prettier-ignore
  const z = 1.15;
  const ecrire = (s: string, k: number): number => lib(X.E, cx, y + k * 7.5, coupe(s, l, z), { n, a: 'c', z });
  const tout = mots.join(' · ');
  if (largeurMot(tout, z) <= l) ecrire(tout, 0);
  else for (const [k, s] of mots.slice(0, lignes).entries()) ecrire(s, k);
}

/** Entre deux vignettes, debout sur le fil : sa hauteur. */
const NIVEAU = 17;
function ceQuiBouge(X: Contexte, L: PlaceDeLaChaine): void {
  const { E } = X;
  const p = montre();
  const { tranche, etapes, teinte } = son;
  const { w, z, sol } = laPlaceDe(L);
  const cx = (etapes.length + 0.5) * w;
  leFil(X, L, L.chaine.x, L.chaine.y, son.pleine ? undefined : [L.chaine.x + cx - 10, L.chaine.x + cx + 10]);
  regarderLesNiveaux(tranche);
  for (const [k, e] of etapes.entries()) {
    const porte = son.portes[k]?.la ?? null;
    if (estLa(e) && porte !== null && !figee(L)) poserLaVignette(X, porte, e, (k + 0.5) * w, sol, z, false);
    const crete = niveauApres(p, tranche, etapes, k);
    if (crete === null) continue;
    const x = (k + 1) * w;
    const bas = sol - 5;
    const y = bas - NIVEAU * hauteurDuNiveau(crete);
    trait(E, [[x, bas], [x, bas - NIVEAU]], ETEINT, { gras: 0.6 }); // prettier-ignore
    if (y < bas) trait(E, [[x, bas], [x, y]], BLANC, { teinte, gras: 1.3 }); // prettier-ignore
    // Plein : le trait bute contre un plafond.
    if (sature(crete)) trait(E, [[x - 3, bas - NIVEAU - 1], [x + 3, bas - NIVEAU - 1]], BLANC, { gras: 1.3 }); // prettier-ignore
  }
}
