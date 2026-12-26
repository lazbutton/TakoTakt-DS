// Les vues de la fenêtre à deux modes, dans la page : chaque « vue.ts » posé dans modes/, feuilles/ ou ici, qui
// exporte VUES_COMPO, et que Vite trouve seul. Sous Node, outils/galerie.ts les trouve de son côté (vuesDeCompo).
import type { Atelier } from '../../etat/atelier.svelte';
import type { FauxPont } from '../../etat/faux';
import type { Futs } from '../../etat/futs.svelte';
import type { Lieux } from '../../etat/lieux.svelte';
import type { Modes } from '../../etat/modes.svelte';
import type { VueCompo } from '../../modes/vues';

declare global {
  interface Window {
    /** Pour les essais, dans la galerie seulement : l'état de la fenêtre posée, et son faux moteur. */
    compo?: { atelier: Atelier; futs: Futs; modes: Modes; lieux: Lieux; pont: FauxPont };
  }
}

const TROUVEES = import.meta.glob<{ VUES_COMPO?: readonly VueCompo[] }>(
  ['../../modes/**/vue.ts', '../../feuilles/**/vue.ts', './vue.ts'],
  { eager: true },
);

export const VUES_COMPO: readonly VueCompo[] = Object.values(TROUVEES).flatMap((m) => m.VUES_COMPO ?? []);

export const vueNommee = (nom: string): VueCompo | undefined => VUES_COMPO.find((v) => v.nom === nom);
