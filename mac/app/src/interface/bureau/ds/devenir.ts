// Ce que devient un morceau sur les deux autres appareils, sans écran. Pour la DS, tout vient de « versDs »
// (../../../modele/versDs.ts) : SOUND, la feuille des morceaux et l'écran d'avant l'envoi disent la même chose, et aucune
// règle ne s'écrit ici.
import {
  choixDOffice,
  lesPistes,
  lisibleSurIPhone,
  LUE_PAR_L_IPHONE,
  pluginsDuBras,
  versDs,
  type LigneVersDs,
  type Projet,
  type VersDs,
} from '../../../modele';
import { VERS_LA_DS as T } from '../../textes/bureau-ds';

/** Un morceau ne change pas : ce qu'il devient d'office ne se cherche qu'une fois. */
const VUS = new WeakMap<Projet, VersDs>();
export function dOffice(p: Projet): VersDs {
  let v = VUS.get(p);
  if (v === undefined) VUS.set(p, (v = versDs(p, choixDOffice(p))));
  return v;
}
/** Ce que devient ce bras, si l'on ne choisit rien. */
export const ligneDuBrasDs = (p: Projet, tranche: number): LigneVersDs =>
  dOffice(p).bras.find((l) => l.tranche === tranche) ?? { tranche, place: null, sort: 'laisse', pertes: [] };

/** Les mots d'un bras : ce qu'il devient, puis ce qu'il perd d'autre. */
export function motsDe(l: LigneVersDs): readonly [sort: string, pertes: readonly string[]] {
  const sort = T.sorts[l.sort];
  return [sort, l.pertes.map((x): string => T.pertes[x]).filter((mot) => mot !== sort)];
}

/** Ce que dit la feuille des morceaux, sans l'ouvrir. */
export interface Resume {
  readonly bras: number;
  /** Combien de bras vont à la DS, et combien imprimés. */
  readonly ds: { readonly vont: number; readonly imprimes: number };
  /** « ouvre » : l'app de l'iPhone sait le lire. */
  readonly telephone: { readonly ouvre: boolean; readonly sansPlugin: number; readonly imprimes: number };
  /** Il vient de la DS : elle a la version d'où il est parti. */
  readonly deLaDs: boolean;
}
export function resumer(p: Projet, lue = LUE_PAR_L_IPHONE): Resume {
  const pistes = lesPistes(p);
  const vont = dOffice(p).bras.filter((l) => l.place !== null);
  const branches = pistes.filter(({ piste }) => pluginsDuBras(piste).length > 0);
  const imprimes = branches.filter(({ piste }) => piste.imprime !== undefined).length;
  return {
    bras: pistes.length,
    ds: { vont: vont.length, imprimes: vont.filter((l) => l.sort === 'imprime').length },
    telephone: { ouvre: lisibleSurIPhone(p, lue), sansPlugin: branches.length - imprimes, imprimes },
    deLaDs: p.origine !== null,
  };
}
export const ditDuTelephone = ({ telephone: t }: Resume): string =>
  !t.ouvre
    ? T.pasEncore
    : t.sansPlugin > 0
      ? T.sansLui(t.sansPlugin)
      : t.imprimes > 0
        ? T.imprimees(t.imprimes)
        : T.toutes;
export const ditDeLaDs = ({ bras, ds }: Resume): string =>
  `${ds.vont === bras ? T.toutes : T.sur(ds.vont, bras)}${ds.imprimes > 0 ? `, ${T.imprimees(ds.imprimes)}` : ''}`;
