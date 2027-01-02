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
import { cordeDebout, pincer } from '../mouvement';
import type { Contexte } from '../page';
import { nomme, type Groupe } from '../panneaux/reglage/groupe';
import { cliquer, COURSE, remettre, tirer } from '../panneaux/reglage/mener';
import { BRAS_MAX } from '../place';
import {
  barre,
  BLANC,
  choix,
  CLAIR,
  couleurDuBras,
  court,
  ETEINT,
  FAIBLE,
  grain,
  largeurMot,
  lib,
  mot,
  MOT,
  ROUGE,
  sous,
  trait,
  type Teinte,
} from '../traits';
import { nomDeLaPiste } from '../../../modele';
import { GENERAL } from './chaine';
import { mix } from './etat.svelte';
import { deLaTranche, estALaConsole, leVolume, placeDuVolume, RETOURS } from './reglages';
import { MIX_LIVE } from '../../textes/compose-mix-live';
import { SILENCE } from '../../etat/niveaux.svelte';

/** À gauche, le nom des lignes ; puis onze colonnes, les trois dernières un peu à l'écart. */
export const MARGE = 60;
const [COLONNES, ECART] = [BRAS_MAX + 3, 4] as const;
export const RANGEE = 28;
/** Au-dessus de la course d'un fader : son nombre. */
const SUR_LE_FADER = 20;
/** Les repères le long des faders, en dB : le même nombre sur la course d'un fader et sur sa barre de niveau. */
export const REPERES = [0, -6, -12, -24, -48] as const;
/** La place d'un nombre à côté d'un trait : la plus longue, « R100 ». */
const NOMBRE = 20;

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

export const NOMS = 32;
const ENVOIS = [
  ['tranche.pano', T.rangees.pano],
  ['tranche.envoi_echo', T.rangees.echo],
  ['tranche.envoi_reverbe', T.rangees.reverbe],
] as const;
export const HAUTEUR_DES_ENVOIS = NOMS + ENVOIS.length * RANGEE;

/** La taille d'un nom de colonne, et ce qu'un mot trop long en fait. */
const Z = 1.5;
/** La plus petite qu'un mot seul prenne pour rester d'un trait. */
const PETITE = 0.8;
/** Un nom en entier : sur une ligne s'il y tient, sinon sur deux ; la lettre rétrécit pour un mot plus large que la colonne. */
export function nomEnEntier(
  nom: string,
  l: number,
  grand = Z,
): { readonly lignes: readonly string[]; readonly z: number } {
  if (largeurMot(nom, grand) <= l) return { lignes: [nom], z: grand };
  const coupures = [...nom.matchAll(/ /g)].map((m) => [nom.slice(0, m.index), nom.slice(m.index + 1)]);
  // Un seul mot, que la lettre un peu plus petite fait tenir : le couper en deux le rendrait moins lisible.
  if (coupures.length === 0) {
    if (largeurMot(nom, PETITE) <= l) return { lignes: [nom], z: Math.min(grand, l / largeurMot(nom, 1)) };
    const m = Math.ceil(nom.length / 2);
    coupures.push([nom.slice(0, m), nom.slice(m)]);
  }
  const large = (d: readonly string[]): number => Math.max(...d.map((x) => largeurMot(x, 1)));
  const lignes = coupures.reduce((a, b) => (large(b) < large(a) ? b : a));
  return { lignes, z: Math.min(grand, l / large(lignes)) };
}
/** Où commencent les lignes d'un nom : la dernière toujours à la même hauteur, pour que les traits soient alignés. */
const LIGNES_DU_NOM = [4, 15] as const;

export function envois(X: Contexte, l: number): void {
  const { E } = X;
  for (const [k, [, nom]] of ENVOIS.entries()) lib(E, 0, NOMS + (k + 0.5) * RANGEE - 4, nom, { n: MOT });
  for (const c of lesColonnes(l)) {
    const { tranche: t, cx } = c;
    if (t === null) {
      grain(E, cx, 12, ETEINT);
      continue;
    }
    const la = mix.choisie === t;
    const on = entend(t);
    const { lignes, z } = nomEnEntier(c.nom, c.l - 5);
    const n = la ? BLANC : on ? CLAIR : FAIBLE;
    for (const [k, ligne] of lignes.entries())
      (on || la ? mot : barre)(E, cx, LIGNES_DU_NOM[k + 2 - lignes.length] ?? 15, ligne, { n, z, a: 'c' });
    const w = Math.max(...lignes.map((x) => largeurMot(x, z)));
    if (la) sous(E, cx - w / 2, cx + w / 2, 15 + 5 * z + 5.5, { n: BLANC, teinte: c.teinte });
    X.cible(cx - c.l / 2, 0, c.l, NOMS, { nom: `tranche ${nomDe(c)}`, faire: () => mix.choisir(t) });
    if (c.place === 0) continue;
    const g = deLaTranche(t);
    // Le trait d'un côté, son nombre de l'autre ; on tire et on double-clique sur toute la case.
    const x = cx - c.l / 2 + 3;
    const long = c.l - NOMBRE - 11;
    const sur = { x: cx - c.l / 2, l: c.l };
    for (const [k, [id, dit]] of ENVOIS.entries()) {
      const y = NOMS + k * RANGEE;
      uneLigne(X, g, id, `${dit} ${c.place}`, x, y, long, RANGEE, on ? c.teinte : null, la, () => mix.choisir(t), sur); // prettier-ignore
      const v = nomme(g, atelier.projet, id);
      // Collé à son trait, pour qu'on ne le lise pas avec celui d'à côté.
      if (v !== null)
        lib(E, x + long + 3, y + RANGEE / 2 - 3.2, v.dit, { n: v.vain ? FAIBLE : la ? BLANC : MOT, z: 1.2 });
    }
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
  /** Ce qu'on touche, s'il est plus large que le trait ; tirer d'un bout à l'autre de cette largeur fait alors tout le
   * réglage. Sans lui, la cible entoure le trait. */
  sur: { readonly x: number; readonly l: number } = { x: x - 5, l: l + 10 },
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
  const course = sur.l - 10;
  X.cible(sur.x, y, sur.l, h, {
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
      tirer(g, id, (d * COURSE) / course, a.numero);
    },
  });
}

// --- Les volumes ------------------------------------------------------------------------------------------------------

/** La barre d'un niveau va de ce seuil (en dB) jusqu'au haut de la course d'un fader. */
const [PLANCHER, PLAFOND] = [-48, 6] as const;

/** « colonnes » : celles de MIX, ou celles de LIVE, sous les siennes. */
export function volumes(X: Contexte, l: number, h: number, colonnes = lesColonnes(l)): void {
  const { E } = X;
  lib(E, 0, 0, T.rangees.volume, { n: MOT });
  const [haut, bas] = [SUR_LE_FADER, h - 2];
  const course = bas - haut;
  const aDb = (db: number): number => bas - placeDuVolume(db) * course;
  // Les nombres des repères, à gauche du premier fader.
  const bord = (colonnes[0]?.cx ?? MARGE) - (colonnes[0]?.l ?? 0) / 2 - 2;
  for (const db of REPERES) lib(E, bord, aDb(db) - 3.1, String(db), { a: 'd', n: db === 0 ? MOT : FAIBLE, z: 1.25 });
  // Lus ici : la zone se refait quand un niveau change.
  const niveaux = X.joue ? atelier.niveaux.tranches : [];
  for (const c of colonnes) {
    const { tranche: t, cx } = c;
    if (t === null) continue;
    const g = leVolume(t);
    const v = nomme(g, atelier.projet, 'tranche.volume');
    if (v === null) continue;
    const la = mix.choisie === t;
    const on = entend(t);
    const y = bas - v.place * course;
    lib(E, cx, 0, v.dit, { n: la ? BLANC : on ? MOT : FAIBLE, a: 'c', z: 1.3 });
    // Le fil est une corde : il vibre quand la main vient de régler ce fader.
    const corde = `volume ${nomDe(c)}`;
    cordeDebout(X, corde, cx, haut, bas, ETEINT);
    const regler = (faire: () => void): void => {
      const avant = nomme(g, atelier.projet, 'tranche.volume')?.place;
      faire();
      if (nomme(g, atelier.projet, 'tranche.volume')?.place !== avant) pincer(corde, 0.6);
    };
    for (const db of REPERES) trait(E, [[cx - 5, aDb(db)], [cx - 2, aDb(db)]], db === 0 ? MOT : 4, { gras: 0.6 }); // prettier-ignore
    if (v.place > 0) trait(E, [[cx, y], [cx, bas]], on ? BLANC : FAIBLE, { gras: 0.9, teinte: on ? c.teinte : null }); // prettier-ignore
    // La barre du niveau et sa crête se lisent aux mêmes repères que le fader.
    const db = Math.max(...(niveaux[t] ?? [SILENCE, SILENCE]));
    if (db > PLANCHER) trait(E, [[cx + 12, bas], [cx + 12, aDb(Math.min(db, PLAFOND))]], CLAIR, { gras: 0.9, teinte: on ? c.teinte : null }); // prettier-ignore
    const crete = mix.cretes[t] ?? SILENCE;
    if (crete > PLANCHER) {
      const yc = aDb(Math.min(crete, PLAFOND));
      trait(E, [[cx + 10, yc], [cx + 14, yc]], on ? BLANC : MOT, { gras: 1.2, teinte: t === GENERAL && mix.sature ? ROUGE : null }); // prettier-ignore
    }
    E.vider(cx - 10, y - 3, 20, 6);
    trait(E, [[cx - 9, y], [cx + 9, y]], on ? BLANC : MOT, { gras: la ? 2 : 1.5 }); // prettier-ignore
    // Du côté DS, la console ne l'écoute pas.
    if (c.place > 0 && estALaConsole(atelier.projet, t)) continue;
    X.cible(cx - c.l / 2, haut - 8, c.l, course + 10, {
      nom: corde,
      curseur: 'ns-resize',
      molette: true,
      faire: () => mix.choisir(t),
      double: (a) => {
        mix.choisir(t);
        regler(() => remettre(g, 'tranche.volume', a.numero));
        if (t === GENERAL) bureau.croix = null;
      },
      glisser: (_, __, a) => {
        mix.choisir(t);
        // Le fader suit la souris, unité pour unité.
        regler(() => tirer(g, 'tranche.volume', (-a.dy * COURSE) / course, a.numero));
        // Le panneau de ce qui sort n'a pas le volume : rien n'y est choisi.
        if (t === GENERAL) bureau.croix = null;
      },
    });
    if (t === GENERAL && mix.sature) pointRouge(X, cx + Math.min(18, c.l / 2 - 3), 6);
  }
}
/** Ce qui sort a saturé : il reste allumé jusqu'à ce qu'on le touche. */
function pointRouge(X: Contexte, x: number, y: number): void {
  grain(X.E, x, y, BLANC, 3.5, ROUGE);
  X.cible(x - 12, y - 8, 24, 24, { nom: MIX_LIVE.sature, faire: () => mix.acquitter() });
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
