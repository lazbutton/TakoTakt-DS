// Le pas tenu, tel que le panneau le montre. Il ne lit que « lieux.pasTenu » (le rang du pas dans le motif, et à la
// batterie le fût) : la grille peut montrer deux mesures ou quatre, deux octaves ou les rangées qu'elle veut, sans
// que le panneau ait à le savoir. Un pas qui ne joue pas n'a rien à régler : le motif garde la place. Sans écran ; la
// grille d'une piste est celle de Composer (modes/zones/grille/lois/grille.ts).
import { NOMBRES } from '../../../../gen/registre';
import type { Pas, Projet } from '../../../../modele';
import { nomDeNote } from '../../../composants/touches';
import { cibleDe, verrouDe, type Cible } from '../../../ecrans/pas/verrous';
import type { PasTenu } from '../../../etat/lieux.svelte';
import type { GrilleDePiste } from '../grille/lois/grille';

/** Un verrou du pas : ce qu'il vise, et ce qu'il vaut sur ce pas. */
export interface VerrouDuPas {
  /** La cible telle que le pas la range : « macro.valeur@2 », « filtre1.coupure ». */
  readonly texte: string;
  readonly cible: Cible;
  readonly valeur: number;
}

export interface PasDuPanneau {
  /** Le rang du pas dans le motif. */
  readonly k: number;
  /** Son rang dans la piste : c'est celui d'une adresse (à la batterie, fût × 64 + pas). */
  readonly rang: number;
  /** Tel qu'il se nomme : « Kick », « A#4 », « R · B », « Bmaj7 ». */
  readonly nom: string;
  readonly pas: Pas;
  readonly verrous: readonly VerrouDuPas[];
}

function nomDuPas(g: GrilleDePiste, k: number, fut: number): string {
  const t = k * g.partition.d;
  switch (g.genre) {
    case 'batterie':
      return g.rangees(t, NOMBRES.futs)[fut]?.court ?? '';
    case 'accords':
      return g.partition.accordA(t).nom;
    case 'basse': {
      const rangees = g.rangees(t, 6);
      const r = rangees[g.rangeeDuPas(k, rangees.length)];
      return r === undefined ? '' : `${r.court} · ${r.long.split(' ')[0] ?? ''}`;
    }
    default:
      return nomDeNote(g.partition.notes(k).notes[0] ?? 0);
  }
}

function verrousDe(p: Projet, tranche: number, pas: Pas): VerrouDuPas[] {
  return Object.keys(pas.verrous).flatMap((texte) => {
    const cible = cibleDe(p, tranche, texte);
    const valeur = verrouDe(pas, texte);
    return cible === null || valeur === null ? [] : [{ texte, cible, valeur }];
  });
}

/** Ce pas tenu s'il joue une note de la piste de cette grille ; sinon rien. */
export function pasDuPanneau(g: GrilleDePiste, tenu: PasTenu | null): PasDuPanneau | null {
  if (tenu === null) return null;
  const fut = g.genre === 'batterie' ? tenu.rangee : 0;
  if (fut < 0 || fut >= NOMBRES.futs) return null;
  if (tenu.pas < 0 || tenu.pas >= g.longueurDe(fut)) return null;
  const k = tenu.pas;
  const pas = g.pasA(k, fut);
  if (!g.actif(pas)) return null;
  return {
    k,
    rang: g.rang(k, fut),
    nom: nomDuPas(g, k, fut),
    pas,
    verrous: verrousDe(g.projet, g.tranche, pas),
  };
}
