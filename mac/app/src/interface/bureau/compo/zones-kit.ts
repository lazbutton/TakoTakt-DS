// Les zones d'un kit dans une boîte (S805), pour COMPO comme pour COMPOSE : les temps numérotés au-dessus de la grille ;
// devant chaque ligne, le fût, son son, son onde, M, S et son témoin ; la grille ; sous tout, ENERGY et les fills.
import { NOMBRES } from '../../../gen/registre';
import { tetes, TEMOIN } from './futs/loi';
import { REGLE, regle } from './futs/regle';
import { temoins } from './futs/tetes';
import { ENERGIE, energie } from './energie';
import { grilleDuKit, lesFuts } from './kit';
import { teteSeule } from './reperes/tete';
import type { Zone } from '../page';
import type { Boite } from '../place';

/** La règle, l'air sous elle, l'air sur l'énergie, l'énergie : au large, puis serré. */
const AU_LARGE = { regle: REGLE, sous: 1, sur: 2, energie: ENERGIE } as const;
const SERRE = { regle: 6, sous: 0, sur: 0, energie: 42 } as const;
/** La ligne d'un fût que COMPOSE promet : quand les mesures au large ne la laissent pas, elles se serrent. */
const LIGNE_PROMISE = 16;
/** Ce qu'il faut de haut à un kit pour que rien ne s'y serre. */
export const KIT_AU_LARGE =
  NOMBRES.futs * LIGNE_PROMISE + AU_LARGE.regle + AU_LARGE.sous + AU_LARGE.sur + AU_LARGE.energie;

export function zonesDuKit(b: Boite): readonly Zone[] {
  const t = tetes(b.l);
  const hauteur = (m: typeof AU_LARGE | typeof SERRE): number => b.h - m.regle - m.sous - m.sur - m.energie;
  const m = b.h >= KIT_AU_LARGE - 1e-6 ? AU_LARGE : SERRE;
  const yg = b.y + m.regle + m.sous;
  const ye = b.y + b.h - m.energie;
  const h = hauteur(m);
  const grille = { x: b.x + t.l, l: b.l - t.l };
  return [
    { nom: 'les temps', ...grille, y: b.y, h: m.regle, dessiner: regle },
    { nom: 'les fûts', x: b.x, y: yg, l: t.temoin, h, air: [4, 0, 0, 0], dessiner: lesFuts },
    { nom: 'les témoins', x: b.x + t.temoin, y: yg, l: TEMOIN, h, dessiner: temoins },
    { nom: 'la grille', ...grille, y: yg, h, air: [0, 1, 2, 1], dessiner: grilleDuKit },
    { nom: 'la tête', ...grille, y: yg, h, air: [0, 1, 2, 1], dessus: true, dessiner: teteSeule },
    // Rien sous elle que le bord de son cadre : redessinée seule, elle effacerait le haut de la ligne qui la suit.
    { nom: 'l’énergie', x: b.x, y: ye, l: b.l, h: m.energie, air: [6, 1, 4, 0.5], dessiner: energie },
  ];
}
