// COMPO, en attendant la grille (S610, qui réécrit ce fichier) : le bras choisi, en grand, qui joue ce qu'il joue.
import { instrumentDe } from '../../../etabli/pistes/loi';
import { atelier } from '../../../etat/atelier.svelte';
import { pageDeQuiJoue } from '../../../pupitre/pages';
import { poserUnDessin } from '../../dessin';
import type { Lieu } from '../../page';

export const lieu: Lieu = {
  besoins: () => ({ bras: true, droite: true, bas: 0 }),
  // Le panneau de droite, dès que S602 l'a posé.
  droite: () => 'son',
  zones(b) {
    const z = Math.min(b.l / 128, b.h / 64, 4);
    const [l, h] = [128 * z, 64 * z];
    return [
      {
        nom: 'le bras qui joue',
        x: b.x + (b.l - l) / 2,
        y: b.y + (b.h - h) / 2,
        l,
        h,
        dessiner(X) {
          const t = atelier.piste;
          const i = instrumentDe(atelier.projet, t);
          poserUnDessin(X, i === null ? null : pageDeQuiJoue(t, i.dessin, () => atelier.joue), 0, 0, z, { bord: 0 });
        },
      },
    ];
  },
};
