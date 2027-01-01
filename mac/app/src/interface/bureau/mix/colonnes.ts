// MIX, une colonne par bras, les mêmes lignes pour tous : où il est, ce qu'il envoie à l'écho et à la réverbe, sa force ;
// puis les deux retours, et ALL. `mix` de la maquette (outils/maquettes_bureau/source/mix.js).
//
// Tirer règle, double-cliquer remet, comme partout ; toucher une colonne la choisit, et le panneau de droite la montre.
import { atelier } from '../../etat/atelier.svelte';
import { couper as couperUnBus, estCoupee, estEntendue } from '../../modes/tiroirs/mixage/pieces/gestes';
import { isoler as isolerUnBus, toutRendre } from '../../modes/zones/pistes/gestes';
import { couper, isoler } from '../../bras/gestes';
import { MIX as T } from '../../textes/bureau-mix';
import { bureau } from '../etat.svelte';
import { estSeule } from '../gestes';
import type { Contexte } from '../page';
import { nomme, type Groupe } from '../panneaux/reglage/groupe';
import { cliquer, COURSE, remettre, tirer } from '../panneaux/reglage/mener';
import { BRAS_MAX } from '../place';
import {
  barre,
  BLANC,
  choix,
  CLAIR,
  coupe,
  couleurDuBras,
  court,
  ETEINT,
  FAIBLE,
  grain,
  lib,
  MOT,
  trait,
  type Teinte,
} from '../traits';
import { nomDeLaPiste } from '../../../modele';
import { GENERAL } from './chaine';
import { mix } from './etat.svelte';
import { deLaTranche, estALaConsole, leVolume, RETOURS, ZERO } from './reglages';

/** À gauche, le nom des lignes ; puis onze colonnes, les trois dernières un peu à l'écart. */
export const MARGE = 60;
const [COLONNES, ECART] = [BRAS_MAX + 3, 4] as const;
export const RANGEE = 24;
/** Au-dessus de la course d'un fader : son nombre. */
const SUR_LE_FADER = 20;

export interface Colonne {
  readonly cx: number;
  readonly l: number;
  /** null : une place sans bras. */
  readonly tranche: number | null;
  readonly place: number;
  readonly nom: string;
  readonly teinte: Teinte | null;
}
export function lesColonnes(l: number): readonly Colonne[] {
  const w = (l - MARGE - 2 * ECART) / COLONNES;
  const ou = (c: number): number =>
    MARGE + (c + 0.5) * w + (c >= BRAS_MAX ? ECART : 0) + (c > BRAS_MAX + 1 ? ECART : 0);
  const p = atelier.projet;
  const bras = Array.from({ length: BRAS_MAX }, (_, i): Colonne => {
    const tranche = atelier.places[i] ?? null;
    const nom = tranche === null ? '' : court(nomDeLaPiste(p, tranche), 24);
    return { cx: ou(i), l: w, tranche, place: i + 1, nom, teinte: tranche === null ? null : couleurDuBras(i + 1) };
  });
  const bus = [...RETOURS, GENERAL].map((tranche, k): Colonne => ({
    cx: ou(BRAS_MAX + k),
    l: w,
    tranche,
    place: 0,
    nom: tranche === 5 || tranche === 6 ? T.retours[tranche] : T.tout,
    teinte: null,
  }));
  return [...bras, ...bus];
}
const nomDe = (c: Colonne): string => (c.place > 0 ? String(c.place) : c.nom);
const entend = (t: number): boolean => (t >= 5 && t <= GENERAL ? estEntendue(t) : atelier.entendues[t] !== false);

// --- Les noms, et ce que chacun envoie -----------------------------------------------------------------------------

export const NOMS = 24;
const ENVOIS = [
  ['tranche.pano', T.rangees.pano],
  ['tranche.envoi_echo', T.rangees.echo],
  ['tranche.envoi_reverbe', T.rangees.reverbe],
] as const;
export const HAUTEUR_DES_ENVOIS = NOMS + ENVOIS.length * RANGEE;

export function envois(X: Contexte, l: number): void {
  const { E } = X;
  for (const [k, [, nom]] of ENVOIS.entries()) lib(E, 0, NOMS + (k + 0.5) * RANGEE - 4, nom, { n: MOT });
  for (const c of lesColonnes(l)) {
    const { tranche: t, cx } = c;
    if (t === null) {
      grain(E, cx, 9, ETEINT);
      continue;
    }
    const la = mix.choisie === t;
    const on = entend(t);
    const nom = coupe(c.nom, c.l - 9, 1.5);
    if (on || la) choix(E, cx, 5, nom, la, { n: CLAIR, teinte: c.teinte, z: 1.5 });
    else barre(E, cx, 5, nom, { n: FAIBLE, z: 1.5, a: 'c' });
    X.cible(cx - c.l / 2, 0, c.l, NOMS, { nom: `tranche ${nomDe(c)}`, faire: () => mix.choisir(t) });
    if (c.place === 0) continue;
    const g = deLaTranche(t);
    for (const [k, [id, dit]] of ENVOIS.entries())
      uneLigne(X, g, id, `${dit} ${c.place}`, cx - (c.l - 18) / 2, NOMS + k * RANGEE, c.l - 18, RANGEE, on ? c.teinte : null, la, () => mix.choisir(t)); // prettier-ignore
  }
}
/** Un réglage en un trait : où il en est, d'où il part. « avant » : ce qu'il faut choisir d'abord. */
export function uneLigne(
  X: Contexte,
  g: Groupe,
  id: string,
  nom: string,
  x: number,
  y: number,
  l: number,
  h: number,
  teinte: Teinte | null,
  la: boolean,
  avant: () => void = () => undefined,
): void {
  const { E } = X;
  const reglage = nomme(g, atelier.projet, id);
  if (reglage === null) return;
  const m = y + h / 2;
  const [de, v] = [x + l * reglage.centre, x + l * reglage.place];
  trait(E, [[x, m], [x + l, m]], ETEINT, { gras: 0.6 }); // prettier-ignore
  if (Math.abs(v - de) > 0.8) trait(E, [[de, m], [v, m]], la ? BLANC : 9, { teinte: reglage.vain ? null : teinte }); // prettier-ignore
  if (reglage.centre > 0) trait(E, [[de, m - 2], [de, m + 2]], 4, { gras: 0.6 }); // prettier-ignore
  grain(E, v, m, reglage.vain ? FAIBLE : la ? BLANC : CLAIR, 1.6);
  if (reglage.vain) return;
  X.cible(x - 5, y, l + 10, h, {
    nom,
    curseur: 'ew-resize',
    molette: true,
    faire: (a) => {
      avant();
      cliquer(g, id, a.numero);
    },
    double: (a) => {
      avant();
      remettre(g, id, a.numero);
    },
    glisser: (d, _, a) => {
      avant();
      tirer(g, id, (d * COURSE) / l, a.numero);
    },
  });
}

// --- Les volumes ------------------------------------------------------------------------------------------------------

/** « colonnes » : celles de MIX, ou celles de LIVE, sous les siennes. */
export function volumes(X: Contexte, l: number, h: number, colonnes = lesColonnes(l)): void {
  const { E } = X;
  lib(E, 0, 0, T.rangees.volume, { n: MOT });
  const [haut, bas] = [SUR_LE_FADER, h - 2];
  const course = bas - haut;
  for (const c of colonnes) {
    const { tranche: t, cx } = c;
    if (t === null) continue;
    const g = leVolume(t);
    const v = nomme(g, atelier.projet, 'tranche.volume');
    if (v === null) continue;
    const la = mix.choisie === t;
    const on = entend(t);
    const y = bas - v.place * course;
    const zero = bas - ZERO * course;
    lib(E, cx, 0, v.dit, { n: la ? BLANC : on ? MOT : FAIBLE, a: 'c', z: 1.3 });
    trait(E, [[cx, haut], [cx, bas]], ETEINT, { gras: 0.6 }); // prettier-ignore
    trait(E, [[cx - 5, zero], [cx - 2, zero]], 4, { gras: 0.6 }); // prettier-ignore
    if (v.place > 0) trait(E, [[cx, y], [cx, bas]], on ? BLANC : FAIBLE, { gras: 0.9, teinte: on ? c.teinte : null }); // prettier-ignore
    const niveau = X.joue ? Math.min(X.niveau(t), 1) : 0;
    if (niveau > 0.02) trait(E, [[cx + 7, bas], [cx + 7, bas - niveau * course]], CLAIR, { gras: 0.9, teinte: on ? c.teinte : null }); // prettier-ignore
    E.vider(cx - 10, y - 3, 20, 6);
    trait(E, [[cx - 9, y], [cx + 9, y]], on ? BLANC : MOT, { gras: la ? 2 : 1.5 }); // prettier-ignore
    // Du côté DS, la console ne l'écoute pas.
    if (c.place > 0 && estALaConsole(atelier.projet, t)) continue;
    X.cible(cx - c.l / 2, haut - 8, c.l, course + 10, {
      nom: `volume ${nomDe(c)}`,
      curseur: 'ns-resize',
      molette: true,
      faire: () => mix.choisir(t),
      double: (a) => {
        mix.choisir(t);
        remettre(g, 'tranche.volume', a.numero);
        if (t === GENERAL) bureau.croix = null;
      },
      glisser: (_, __, a) => {
        mix.choisir(t);
        // Le fader suit la souris, unité pour unité.
        tirer(g, 'tranche.volume', (-a.dy * COURSE) / course, a.numero);
        // Le panneau de ce qui sort n'a pas le volume : rien n'y est choisi.
        if (t === GENERAL) bureau.croix = null;
      },
    });
  }
}

// --- M et S -------------------------------------------------------------------------------------------------------------

/** Deux rangées. Le bouton droit sur un M rend tous les bras : plus un coupé, plus rien d'écouté seul. */
export const BOUTONS = 44;
export function boutons(X: Contexte, l: number, h: number, colonnes = lesColonnes(l)): void {
  const { E } = X;
  const r = h / 2;
  lib(E, 0, r / 2 - 4, T.rangees.couper, { n: MOT });
  lib(E, 0, 1.5 * r - 4, T.rangees.seule, { n: MOT });
  for (const c of colonnes) {
    const { tranche: t, cx } = c;
    if (t === null) continue;
    const bras = c.place > 0;
    const deux = [
      { nom: 'couper', lettre: 'M', la: estCoupee(t), teinte: null, faire: () => (bras ? couper(t) : couperUnBus(t)) },
      { nom: 'seul', lettre: 'S', la: estSeule(t), teinte: c.teinte, faire: () => (bras ? isoler(t) : isolerUnBus(t)) },
    ];
    // Ce qui sort ne s'écoute pas seul : tout y passe déjà.
    for (const [k, b] of (t === GENERAL ? deux.slice(0, 1) : deux).entries()) {
      choix(E, cx, (k + 0.5) * r - 4, b.lettre, b.la, { n: MOT, z: 1.6, teinte: b.teinte });
      X.cible(cx - c.l / 2, k * r, c.l, r, {
        nom: `${b.nom} ${nomDe(c)}`,
        faire: b.faire,
        ...(k === 0 ? { droit: () => toutRendre() } : {}),
      });
    }
  }
}
