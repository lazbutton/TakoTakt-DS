// Les vues de la nouvelle interface, dans la page : chaque « vue.ts » posé dans fenetre/, lieux/, feuilles/ ou ici,
// que Vite trouve seul. Sous Node, outils/galerie.ts les trouve de son côté (vuesDeLaGrille).
import type { VueGrille } from '../../fenetre/vues';

const TROUVEES = import.meta.glob<{ VUES?: readonly VueGrille[] }>(
  ['../../fenetre/**/vue.ts', '../../lieux/**/vue.ts', '../../feuilles/**/vue.ts', './vue.ts'],
  { eager: true },
);

export const VUES_GRILLE: readonly VueGrille[] = Object.values(TROUVEES).flatMap((m) => m.VUES ?? []);

export const vueNommee = (nom: string): VueGrille | undefined => VUES_GRILLE.find((v) => v.nom === nom);
