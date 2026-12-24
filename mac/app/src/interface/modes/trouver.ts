// Les zones et les tiroirs que la fenêtre à deux modes sait montrer. Ils se posent seuls : le fichier
// zones/<nom>/Zone.svelte ou tiroirs/<nom>/Tiroir.svelte suffit, rien n'est à inscrire ici. Tant qu'il manque, sa
// place reste vide. Les feuilles sont celles de la fenêtre d'aujourd'hui (fenetre/trouver.ts).
import type { Component } from 'svelte';

interface Trouve {
  default: Component;
}

const ZONES = import.meta.glob<Trouve>('./zones/*/Zone.svelte', { eager: true });
const TIROIRS = import.meta.glob<Trouve>('./tiroirs/*/Tiroir.svelte', { eager: true });

/** La zone de ce nom ; undefined : sa fiche n'est pas faite. */
export const zoneNommee = (nom: string): Component | undefined => ZONES[`./zones/${nom}/Zone.svelte`]?.default;

/** Le tiroir de ce nom ; undefined : sa fiche n'est pas faite. */
export const tiroirNomme = (nom: string): Component | undefined => TIROIRS[`./tiroirs/${nom}/Tiroir.svelte`]?.default;
