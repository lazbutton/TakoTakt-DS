// MIX : mettre les bras ensemble. Une colonne par bras, puis l'écho, la réverbe et ce qui sort ; la colonne choisie se règle
// à droite (../../panneaux/mix/). La planche `mac/maquettes/bureau/mix.png`. Tout ce qui fait quelque chose est dans ../../mix/.
import { atelier } from '../../../etat/atelier.svelte';
import { boutons, BOUTONS, envois, HAUTEUR_DES_ENVOIS, volumes } from '../../mix/colonnes';
import { laForce, laPieuvre, leSpectre } from '../../mix/sortie';
import type { Lieu } from '../../page';

/** Elle, et ce qui sort à côté d'elle ; les deux nombres, au bout. */
const [ELLE, HAUT, NOMBRES] = [192, 96, 100] as const;
const [AIR, SOUS] = [24, 12] as const;

export const lieu: Lieu = {
  besoins: () => ({ bras: false, droite: true, bas: 0, frise: true }),
  droite: () => 'mix',
  arriver: () => atelier.regards.ajouter({ spectres: true }),
  zones(b) {
    const y0 = b.y + 2;
    const ye = y0 + HAUT + SOUS;
    const yv = ye + HAUTEUR_DES_ENVOIS + 14;
    const yb = b.y + b.h - BOUTONS;
    return [
      { nom: 'elle', x: b.x, y: y0, l: ELLE, h: HAUT, dessiner: laPieuvre },
      { nom: 'ce qui sort', x: b.x + ELLE + AIR, y: y0 + 6, l: b.l - ELLE - 2 * AIR - NOMBRES, h: HAUT - 4, dessiner: leSpectre }, // prettier-ignore
      { nom: 'sa force', x: b.x + b.l - NOMBRES, y: y0 + 8, l: NOMBRES, h: HAUT - 8, dessiner: laForce },
      { nom: 'les envois', x: b.x, y: ye, l: b.l, h: HAUTEUR_DES_ENVOIS, air: [2, 0, 6, 6], dessiner: envois },
      { nom: 'les volumes', x: b.x, y: yv, l: b.l, h: yb - yv - 8, air: [2, 2, 6, 3], dessiner: volumes },
      { nom: 'couper et seul', x: b.x, y: yb, l: b.l, h: BOUTONS, air: [2, 0, 6, 6], dessiner: boutons },
    ];
  },
};
