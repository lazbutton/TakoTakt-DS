// LIVE : jouer le morceau. À gauche les scènes par les bras, et sous chaque colonne son volume ; à droite, le morceau en images.
// La planche `mac/maquettes/bureau/live.png`. Tout ce qui fait quelque chose est dans ../../live/.
import { couche } from '../../../bras/spectacle/couche.svelte';
import { atelier } from '../../../etat/atelier.svelte';
import { pageDUneVue } from '../../../pupitre/pages';
import { poserUnDessin } from '../../dessin';
import { lesColonnes } from '../../live/colonnes';
import { ACTES, actes, grille, SCENES, TETE, touche } from '../../live/scenes';
import { boutons, BOUTONS, volumes } from '../../mix/colonnes';
import type { Lieu } from '../../page';

/** Une scène, au plus ; la part des scènes, au plus ; l'air du milieu. */
const [LIGNE, PART, AIR] = [30, 0.48, 30] as const;

export const lieu: Lieu = {
  besoins: () => ({ bras: false, droite: false, bas: 0 }),
  touche,
  // Ici, lire lit le morceau, scène après scène.
  arriver: () => atelier.menerLeMorceau(),
  zones(b) {
    const y0 = b.y + 4;
    const h = b.y + b.h - y0;
    const l = Math.min(500, b.l * 0.52);
    const hg = TETE + SCENES * Math.min(LIGNE, (h * PART) / SCENES);
    const yv = y0 + hg + 4 + ACTES + 10;
    const yb = b.y + b.h - BOUTONS;
    const xd = b.x + l + AIR;
    const ld = b.x + b.l - xd;
    const z = Math.min(ld / 128, (h * 0.4) / 64);
    return [
      { nom: 'les scènes', x: b.x, y: y0, l, h: hg, air: [6, 0, 6, 0], dessiner: grille },
      { nom: 'la scène', x: b.x, y: y0 + hg + 4, l, h: ACTES, air: [8, 0, 8, 2], dessiner: actes },
      { nom: 'les volumes', x: b.x, y: yv, l, h: yb - yv - 8, air: [2, 2, 6, 3], dessiner: (X, w, k) => volumes(X, w, k, lesColonnes(w)) }, // prettier-ignore
      { nom: 'couper et seul', x: b.x, y: yb, l, h: BOUTONS, air: [2, 0, 6, 6], dessiner: (X, w, k) => boutons(X, w, k, lesColonnes(w)) }, // prettier-ignore
      // Le nom de la pieuvre des autres lieux : ce qui s'annonce passe sur elle.
      { nom: 'elle', x: xd + (ld - 128 * z) / 2, y: y0, l: 128 * z, h: 64 * z, air: [6, 4, 6, 4], dessiner(X, w, k) {
        poserUnDessin(X, pageDUneVue(couche.vue), 0, 0, z, { annonces: true });
        X.cible(0, 0, w, k, { nom: 'la vue', nue: true, faire: () => couche.suivante() });
      } }, // prettier-ignore
    ];
  },
};
