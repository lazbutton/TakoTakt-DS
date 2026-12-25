// Les feuilles que la fenêtre sait montrer. Elles se posent seules : le fichier feuilles/<nom>/Feuille.svelte suffit,
// rien n'est à inscrire ici. Tant qu'il manque, sa place reste vide.
import type { Component } from 'svelte';

/** Une feuille peut dire qu'elle prend toute la fenêtre, sans voile, sous une barre réduite (le départ). */
interface UneFeuille {
  default: Component;
  pleine?: boolean;
}

const FEUILLES = import.meta.glob<UneFeuille>('../feuilles/*/Feuille.svelte', { eager: true });

/** La feuille de ce nom ; undefined : sa fiche n'est pas faite. */
export const feuilleNommee = (nom: string): Component | undefined =>
  FEUILLES[`../feuilles/${nom}/Feuille.svelte`]?.default;

/** Cette feuille prend-elle toute la fenêtre ? */
export const feuillePleine = (nom: string): boolean => FEUILLES[`../feuilles/${nom}/Feuille.svelte`]?.pleine === true;
