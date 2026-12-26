// Les zones et les tiroirs que la fenêtre à deux modes sait montrer. Ils se posent seuls : le fichier
// zones/<nom>/Zone.svelte ou tiroirs/<nom>/Tiroir.svelte suffit, rien n'est à inscrire ici. Tant qu'il manque, sa
// place reste vide. Les feuilles se trouvent de même (feuilles.ts), et la ligne d'aide de la barre (aide/Aide.svelte).
import type { Component } from 'svelte';

import { ZONES as NOMS, type NomDeZone, type PieceDesFuts } from './taille';

interface Trouve {
  default: Component;
  /** Un tiroir peut dire qu'il n'est qu'à Expert (<script module> : export const expert = true) : la fenêtre le
   * replie quand on quitte Expert, et ne l'ouvre pas sans lui. */
  expert?: boolean;
}

const ZONES = import.meta.glob<Trouve>('./zones/*/Zone.svelte', { eager: true });
// Les pièces du centre d'un kit (S300) se posent de même, une par une : zones/futs/Zone.svelte les met à leur place.
const PIECES = import.meta.glob<Trouve>('./zones/futs/*/Piece.svelte', { eager: true });
const TIROIRS = import.meta.glob<Trouve>('./tiroirs/*/Tiroir.svelte', { eager: true });

/** La zone de ce nom ; undefined : sa fiche n'est pas faite. */
export const zoneNommee = (nom: string): Component | undefined => ZONES[`./zones/${nom}/Zone.svelte`]?.default;

/** La pièce de ce nom, au centre d'un kit ; undefined : sa fiche n'est pas faite. */
export const pieceDesFuts = (nom: PieceDesFuts): Component | undefined =>
  PIECES[`./zones/futs/${nom}/Piece.svelte`]?.default;

/** Les zones qui ont de quoi se montrer. Le centre d'un kit n'en est une qu'avec ses lignes : jusque-là, un kit garde la
 * grille de tous. */
export const zonesPosees = (): readonly NomDeZone[] =>
  NOMS.filter((nom) => zoneNommee(nom) !== undefined && (nom !== 'futs' || pieceDesFuts('lignes') !== undefined));

/** Le tiroir de ce nom ; undefined : sa fiche n'est pas faite. */
export const tiroirNomme = (nom: string): Component | undefined => TIROIRS[`./tiroirs/${nom}/Tiroir.svelte`]?.default;

/** Ce tiroir n'est-il qu'à Expert ? */
export const tiroirExpert = (nom: string): boolean => TIROIRS[`./tiroirs/${nom}/Tiroir.svelte`]?.expert === true;

// La ligne d'aide (S216) : aide/Aide.svelte, posée dans la barre à la place que le socle lui garde. Tant qu'elle
// manque, sa place reste vide.
const AIDES = import.meta.glob<Trouve>('./aide/Aide.svelte', { eager: true });

/** La ligne d'aide ; undefined : sa fiche n'est pas faite. */
export const aideTrouvee = (): Component | undefined => AIDES['./aide/Aide.svelte']?.default;

// Ce que l'aide dit d'un élément qui a des gestes à lui (data-aide="<clé>") : sa fiche l'écrit dans son fichier de
// textes, textes/simple-<fiche>.ts, sous l'export AIDE. Ils se trouvent seuls, eux aussi : les fiches ne se voient pas.
const LIGNES = import.meta.glob<{ AIDE?: Readonly<Record<string, string>> }>('../textes/simple*.ts', { eager: true });

// Celles de la batterie (S300 et après) : textes/futs-<fiche>.ts, le même export.
const LIGNES_DES_FUTS = import.meta.glob<{ AIDE?: Readonly<Record<string, string>> }>('../textes/futs*.ts', {
  eager: true,
});

/** La ligne de chaque clé d'aide, toutes fiches confondues (un essai refuse deux fois la même clé). */
export const lignesDAide = (): Readonly<Record<string, string>> =>
  Object.assign(
    {},
    ...[...Object.values(LIGNES), ...Object.values(LIGNES_DES_FUTS)].map((m) => m.AIDE ?? {}),
  ) as Readonly<Record<string, string>>;
