// Ce que le moteur a fait d'un morceau pour la DS (contrats/VERS-DS.md, « La réponse »), sans écran : ce qu'il faut encore dire
// avant de l'envoyer, que « versDs » ne pouvait pas savoir d'avance.
import type { BrasEcrit, LigneVersDs, ReponseVersDs } from '../../../modele';
import { VERS_LA_DS as T } from '../../textes/bureau-ds';

/** Sous un décibel, le son que joue la DS est le même. */
const PAREIL = 1;
/** Une baisse qui s'entend, en dB. */
const S_ENTEND = 0.5;

/** Ce bras, une fois le moteur passé : un son trouvé tout près est « AS IT IS ». */
export function apresLeMoteur(l: LigneVersDs, r: ReponseVersDs | null): LigneVersDs {
  if (r === null || l.sort !== 'proche' || l.place === null) return l;
  const timbre = r.pistes?.[l.place]?.timbre;
  return timbre !== undefined && timbre < PAREIL ? { ...l, sort: 'tel_quel' } : l;
}
/** Ce qui se perd et que l'écran n'a pas encore dit ; rien : il peut partir. */
export function nouvelles(r: ReponseVersDs): readonly string[] {
  const bras = (r.pistes ?? []).filter((x): x is BrasEcrit => x !== null);
  const baisse = r.baisse ?? 0;
  return [
    ...(baisse >= S_ENTEND ? [T.nouvelles.baisse(baisse)] : []),
    ...([...bras, ...(r.futs ?? [])].some((x) => (x.cran ?? 0) > 0) ? [T.nouvelles.allege] : []),
    ...(bras.some((x) => (x.demi_tons ?? 0) !== 0) ? [T.nouvelles.desaccorde] : []),
    ...(r.corrige === 1 ? [T.nouvelles.corrige] : []),
  ];
}
