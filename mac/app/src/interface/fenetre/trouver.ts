// Les lieux et les feuilles que la fenêtre sait montrer. Ils se posent seuls : le fichier lieux/<nom>/Lieu.svelte ou
// feuilles/<nom>/Feuille.svelte suffit, rien n'est à inscrire ici. Tant qu'il manque, sa place reste vide.
import type { Component } from 'svelte';

// Les réglages et le menu de macOS se branchent à l'import de cadre/ecrans.ts, une seule fois pour les deux
// interfaces : la nouvelle fenêtre le garde tant que l'ancienne est là.
import '../cadre/ecrans';
import type { NomDeLieu } from '../etat/lieux.svelte';

interface UnLieu {
  default: Component;
}
/** Une feuille peut dire qu'elle prend toute la fenêtre, sans voile, sous une barre réduite (le départ). */
interface UneFeuille {
  default: Component;
  pleine?: boolean;
}

const LIEUX = import.meta.glob<UnLieu>('../lieux/*/Lieu.svelte', { eager: true });
const FEUILLES = import.meta.glob<UneFeuille>('../feuilles/*/Feuille.svelte', { eager: true });

/** Le lieu de ce nom ; undefined : sa fiche n'est pas faite. */
export const lieuNomme = (nom: NomDeLieu): Component | undefined => LIEUX[`../lieux/${nom}/Lieu.svelte`]?.default;

/** La feuille de ce nom ; undefined : sa fiche n'est pas faite. */
export const feuilleNommee = (nom: string): Component | undefined =>
  FEUILLES[`../feuilles/${nom}/Feuille.svelte`]?.default;

/** Cette feuille prend-elle toute la fenêtre ? */
export const feuillePleine = (nom: string): boolean => FEUILLES[`../feuilles/${nom}/Feuille.svelte`]?.pleine === true;
