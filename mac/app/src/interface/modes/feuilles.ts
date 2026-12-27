// Les feuilles que la fenêtre sait montrer. Elles se posent seules : le fichier feuilles/<nom>/Feuille.svelte suffit,
// rien n'est à inscrire ici. Tant qu'il manque, sa place reste vide.
import type { Component } from 'svelte';

/** Une feuille peut dire qu'elle prend toute la fenêtre, sans voile, sous une barre réduite (le départ). */
interface UneFeuille {
  default: Component;
  pleine?: boolean;
  /** Elle peut dire aussi qu'elle n'est qu'à Expert (export const expert = true) : la fenêtre la referme quand on
   * quitte Expert, et ne l'ouvre pas sans lui (S200). */
  expert?: boolean;
}

const FEUILLES = import.meta.glob<UneFeuille>('../feuilles/*/Feuille.svelte', { eager: true });

/** La feuille de ce nom ; undefined : sa fiche n'est pas faite. */
export const feuilleNommee = (nom: string): Component | undefined =>
  FEUILLES[`../feuilles/${nom}/Feuille.svelte`]?.default;

/** Cette feuille prend-elle toute la fenêtre ? */
export const feuillePleine = (nom: string): boolean => FEUILLES[`../feuilles/${nom}/Feuille.svelte`]?.pleine === true;

/** Cette feuille n'est-elle qu'à Expert ? */
export const feuilleExperte = (nom: string): boolean => FEUILLES[`../feuilles/${nom}/Feuille.svelte`]?.expert === true;
