// Les vues des planches de la grille, dans la page : chaque « vue.ts » posé dans feuilles/ ou ici, que Vite trouve
// seul. Sous Node, outils/galerie.ts les trouve de son côté (vuesDeLaGrille).
import type { VueGrille } from './types';

const TROUVEES = import.meta.glob<{ VUES?: readonly VueGrille[] }>(
  ['../../feuilles/**/vue.ts', './vue.ts', './decors.ts', '../../modes/tiroirs/son/sculpter/**/planches-grille.ts'],
  {
    eager: true,
  },
);

export const VUES_GRILLE: readonly VueGrille[] = Object.values(TROUVEES).flatMap((m) => m.VUES ?? []);

export const vueNommee = (nom: string): VueGrille | undefined => VUES_GRILLE.find((v) => v.nom === nom);
