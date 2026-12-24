// Ce que la barre, les touches et le menu de macOS demandent pareil dans la nouvelle fenêtre.
import { atelier } from '../etat/atelier.svelte';
import { lieux } from '../etat/lieux.svelte';
import { magasin } from '../etat/magasin.svelte';
import { feuilleNommee } from './feuilles';

/** Exporter : la feuille, dès qu'elle existe ; d'ici là, le WAV d'un tour, comme avant. */
export function exporter(): void {
  if (feuilleNommee('exporter') !== undefined) lieux.ouvrir('exporter');
  else if (magasin.pret) void atelier.exporter();
}

/** Reprendre un morceau de la DS. */
export function importer(): void {
  atelier.finirEssai();
  lieux.ouvrir('importer');
}
