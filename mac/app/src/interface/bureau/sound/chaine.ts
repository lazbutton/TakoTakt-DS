// La chaîne d'un bras : de sa ligne, à gauche, le son se déroule. Une vignette par étape, posée sur le fil ; son nom dessous.
// Cliquer y va ; un effet se tire de côté pour se ranger, se double-clique pour s'éteindre. + en choisit un de plus. Chacune dit
// son état sans qu'on l'ouvre : allumée ou non, ses deux valeurs, et entre elle et la suivante, le niveau de ce qui en sort.
//
// Deux zones : ce qui ne change qu'avec le morceau (les vignettes figées, les mots, ce qui se touche) ; et par-dessus, ce qui
// bouge à chaque image : le fil, les niveaux, et la vignette de l'étape qu'on regarde.
import type { Projet } from '../../../modele';
import { dessinDeLaPlace } from '../../bras/sound/chaine';
import { dessinDe, type Dessin } from '../../bras/sound/montre';
import { ECRANS, type Ecran } from '../../pupitre/ecrans/tous.js';
import { PLACES } from '../../etabli/pieces/chaine/loi';
import { poserUnDessin } from '../dessin';
import type { Contexte, Zone } from '../page';
import { dessinDuGroupe } from '../panneaux/reglage/groupe';
import { direLEtape, type Dite } from '../compose/son/dire';
import { hauteurDuNiveau, niveauApres, regarderLesNiveaux, sature } from '../compose/son/niveau';
import type { Geste } from '../souris';
import {
  BLANC,
  choix,
  CLAIR,
  coupe,
  court,
  ETEINT,
  FAIBLE,
  grain,
  largeurMot,
  lib,
  MOT,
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

/** Les dessins d'un morceau ne changent pas : une étape ne le cherche qu'une fois. */
const VUS = new WeakMap<Projet, Map<string, Dessin | null>>();
/** Ce que montre une étape de loin : son premier dessin, sans rien d'allumé. */
function vignette(p: Projet, tranche: number, etape: Etape): Dessin | null {
  let ceux = VUS.get(p);
  if (ceux === undefined) VUS.set(p, (ceux = new Map()));
  const cle = `${tranche} ${etape}`;
  let d = ceux.get(cle);
  if (d === undefined) {
    d = deLoin(p, tranche, etape);
    ceux.set(cle, d);
  }
  return d;
}

const DITES = new WeakMap<Projet, Map<string, Dite>>();
/** Ce qu'elle dit d'elle, cherché une fois par morceau. */
function dite(p: Projet, tranche: number, etape: Etape): Dite {
  let ceux = DITES.get(p);
  if (ceux === undefined) DITES.set(p, (ceux = new Map()));
  const cle = `${tranche} ${etape} ${etape === 'fut' ? futs.choisi : ''}`;
  let d = ceux.get(cle);
  if (d === undefined) ceux.set(cle, (d = direLEtape(p, tranche, etape, futs.choisi)));
  return d;
}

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
  const force = X.joue ? Math.min(X.niveau(son.tranche) / FORT, 1) * ONDE : 0;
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
  lacher(annule: boolean): void;
}

export const laChaine = (L: PlaceDeLaChaine, sortie?: Sortie): readonly Zone[] => [
  { nom: 'la chaîne', ...L.chaine, dessiner: (X, _, h) => lesEtapes(X, L, h, sortie) },
  { nom: 'la chaîne, ce qui bouge', ...L.chaine, dessus: true, dessiner: (X) => ceQuiBouge(X, L) },
];

const estLa = (e: Etape): boolean => e === son.etape && son.choix !== 'ajouter';
function poserLaVignette(X: Contexte, e: Etape, cx: number, sol: number, z: number, fige: boolean): void {
  const d = vignette(montre(), son.tranche, e);
  if (d === null) return;
  const page = { ...d.page, molette: -1, ...(d.dessin === undefined ? {} : { sien: d.dessin }) };
  poserUnDessin(X, page, cx - 64 * z, sol - 7 - 64 * z, z, { bord: 0, muet: true, fige });
}

function lesEtapes(X: Contexte, L: PlaceDeLaChaine, h: number, sortie: Sortie | undefined): void {
  const { E } = X;
  const p = montre();
  const { tranche, etapes, teinte } = son;
  const effets = pris(p, tranche);
  const { w, z, sol } = laPlaceDe(L);
  const debut = etapes.length - effets.length;
  for (const [k, e] of etapes.entries()) {
    const [x, cx] = [k * w, (k + 0.5) * w];
    const la = estLa(e);
    const i = emplacementDe(e);
    const { allumee, mots } = dite(p, tranche, e);
    const eteint = i !== null && !allumee;
    if (!la) voile(E, allumee ? 0.6 : 0.25, () => poserLaVignette(X, e, cx, sol, z, true));
    // Allumée, un grain ; éteinte, un rond vide.
    if (allumee) grain(E, cx, sol, la ? BLANC : MOT, la ? 2.2 : 1.6, teinte);
    else rond(E, cx, sol, 1.9, la ? CLAIR : MOT, { gras: 0.6 });
    const y = sol + (L.lignes === 1 ? 10 : 6);
    choix(E, cx, y, coupe(court(nomDeLEtape(p, tranche, e), 20), w - 4, 1.35), la, {
      z: 1.35,
      teinte,
      n: eteint ? FAIBLE : MOT,
      barree: eteint,
    });
    lesValeurs(X, cx, y + (L.lignes === 1 ? 11 : 9), w - 5, mots, la ? CLAIR : allumee ? MOT : FAIBLE, L.lignes);
    const ici = { nom: `étape ${e}`, faire: () => son.aller(e) };
    if (i === null) X.cible(x, 0, w, h, ici);
    else
      X.cible(x, 0, w, h, {
        ...ici,
        curseur: 'pointer',
        double: () => son.basculer(i),
        // Il prend la place qu'il survole, et les autres se poussent.
        glisser: (_, __, g) => {
          if (sortie?.mener(i, g, h) === true) return;
          if (son.etape !== e && emplacementDe(son.etape) === null) son.aller(e);
          son.ranger(Math.min(Math.max(Math.floor(g.x / w) - debut, 0), effets.length - 1), g.numero);
        },
        prendre: () => son.aller(e),
        ...(sortie === undefined ? {} : { lacher: (annule) => sortie.lacher(annule) }),
      });
  }
  if (effets.length >= PLACES) return;
  const cx = (etapes.length + 0.5) * w;
  plus(E, cx, sol, son.choix === 'ajouter' ? BLANC : CLAIR, 6);
  X.cible(cx - Math.min(26, w / 2), 0, Math.min(52, w), h, {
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
  const plein = pris(p, tranche).length >= PLACES;
  leFil(X, L, L.chaine.x, L.chaine.y, plein ? undefined : [L.chaine.x + cx - 10, L.chaine.x + cx + 10]);
  regarderLesNiveaux(tranche);
  for (const [k, e] of etapes.entries()) {
    if (estLa(e)) poserLaVignette(X, e, (k + 0.5) * w, sol, z, false);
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
