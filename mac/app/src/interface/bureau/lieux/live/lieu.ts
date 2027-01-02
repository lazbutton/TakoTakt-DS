// LIVE : jouer le morceau. À gauche les scènes par les bras, et sous chaque colonne son volume ; à droite, le morceau en images, le pavé,
// les huit effets qu'on tient.
// La planche `mac/maquettes/bureau/live.png`. Tout ce qui fait quelque chose est dans ../../live/.
import { atelier } from '../../../etat/atelier.svelte';
import { lesColonnes } from '../../live/colonnes';
import { aUneEnergie, energie, ENERGIE } from '../../live/energie';
import { effets, EFFETS, pave, tenus, TENUS, vises, VISES, vue } from '../../live/jouer';
import {
  ACTES,
  actes,
  attentes,
  CASES,
  ceQuiVient,
  grille,
  MARCHE,
  noms,
  SCENES,
  sousCeQuiVient,
  TETE,
  touche,
  VIENT,
} from '../../live/scenes';
import { vivre } from '../../live/tenus.svelte';
import { boutons, BOUTONS, volumes } from '../../mix/colonnes';
import type { Lieu } from '../../page';

/** Une scène, au plus ; la part des scènes, au plus ; l'air du milieu. */
const [LIGNE, PART, AIR] = [30, 0.48, 30] as const;

export const lieu: Lieu = {
  besoins: () => ({ bras: false, droite: false, bas: 0, frise: true }),
  touche,
  // Ici, lire lit le morceau, scène après scène.
  arriver() {
    const fins = [atelier.menerLeMorceau(), vivre()];
    return () => fins.forEach((f) => f());
  },
  zones(b) {
    const y0 = b.y + 4;
    const h = b.y + b.h - y0;
    const l = Math.min(500, b.l * 0.52);
    const hg = TETE + SCENES * Math.min(LIGNE, (h * PART) / SCENES);
    const avec = aUneEnergie();
    const yg = y0 + VIENT + 2;
    const yn = yg + hg + 4 + ACTES + 4;
    const yv = yn + (avec ? ENERGIE + 4 : 0) + 6;
    const yb = b.y + b.h - BOUTONS;
    const xd = b.x + l + AIR;
    const ld = b.x + b.l - xd;
    const z = Math.min(ld / 128, (h * 0.38) / 64);
    const ye = y0 + 64 * z + 8;
    const yp = ye + EFFETS + 4;
    const yt = b.y + b.h - TENUS;
    const yc = yt - VISES - 8;
    return [
      // Le bandeau et la colonne des noms avancent : chacun sa zone, pour que les cases ne se refassent pas avec eux.
      { nom: 'ce qui vient', x: b.x, y: y0, l, h: VIENT - MARCHE, air: [6, 0, 6, 0], dessiner: ceQuiVient },
      // Les tirets d'ambre marchent à chaque image : leurs zones sont par-dessus, elles ne refont qu'elles.
      { nom: 'ce qui vient, souligné', x: b.x, y: y0 + VIENT - MARCHE, l, h: MARCHE, dessus: true, dessiner: sousCeQuiVient }, // prettier-ignore
      { nom: 'ce qui attend', x: b.x, y: yg, l, h: hg, dessus: true, dessiner: attentes },
      { nom: 'les noms des scènes', x: b.x, y: yg, l: CASES, h: hg, air: [6, 0, 0, 0], dessiner: noms },
      { nom: 'les scènes', x: b.x + CASES, y: yg, l: l - CASES, h: hg, air: [0, 0, 6, 0], dessiner: grille },
      { nom: 'la scène', x: b.x, y: yg + hg + 4, l, h: ACTES, air: [8, 0, 8, 2], dessiner: actes },
      ...(avec
        ? [{ nom: 'l’énergie', x: b.x, y: yn, l, h: ENERGIE, air: [8, 1, 6, 2] as const, dessiner: energie }]
        : []),
      { nom: 'les volumes', x: b.x, y: yv, l, h: yb - yv - 8, air: [2, 2, 6, 3], dessiner: (X, w, k) => volumes(X, w, k, lesColonnes(w)) }, // prettier-ignore
      { nom: 'couper et seul', x: b.x, y: yb, l, h: BOUTONS, air: [2, 0, 6, 6], dessiner: (X, w, k) => boutons(X, w, k, lesColonnes(w)) }, // prettier-ignore
      // Le nom de la pieuvre des autres lieux : ce qui s'annonce passe sur elle.
      { nom: 'elle', x: xd + (ld - 128 * z) / 2, y: y0, l: 128 * z, h: 64 * z, air: [6, 4, 6, 4], dessiner: vue },
      { nom: 'les effets du pavé', x: xd, y: ye, l: ld, h: EFFETS, dessiner: effets },
      { nom: 'le pavé', x: xd, y: yp, l: ld, h: yc - yp - 6, air: [2, 2, 2, 2], dessiner: pave },
      { nom: 'il touche', x: xd, y: yc, l: ld, h: VISES, air: [0, 0, 2, 2], dessiner: vises },
      { nom: 'les effets tenus', x: xd, y: yt, l: ld, h: TENUS, dessiner: tenus },
    ];
  },
};
