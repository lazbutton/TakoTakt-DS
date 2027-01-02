// Ce que propose IDEA, sans écran : la loi de l'iPhone (../../bras/idee-loi.ts), et une mesure neuve là où elle ne trouve
// rien à changer. Une mesure d'une seule note n'a rien à varier : le mot IDEA n'y ferait rien.
import {
  appliquer,
  aUnKit,
  PAS_PAR_VARIATION,
  PAS_VIDE,
  type Operation,
  type Projet,
  rangDeFrappe,
} from '../../../modele';
import { uneAutreIdee } from '../../bras/idee-loi';

export function proposer(
  p: Projet,
  tranche: number,
  variation: number,
  deja: Operation | null,
  graine: () => number,
): Operation | null {
  const x = uneAutreIdee(p, tranche, variation, deja, graine);
  if (x !== null) return x.operation;
  const piste = p.pistes[tranche];
  if (piste === undefined) return null;
  const kit = aUnKit(p, tranche);
  const de = variation * PAS_PAR_VARIATION;
  const vider = Array.from({ length: kit ? piste.futs.length : 1 }, (_, f): Operation => ({
    op: 'poser_pas',
    tranche,
    // (Passé le soixante-quatrième, un kit seul range ses frappes autrement.)
    rang: kit ? rangDeFrappe(f, de) : de,
    pas: Array.from({ length: PAS_PAR_VARIATION }, () => PAS_VIDE),
  }));
  const ensemble = (operations: readonly Operation[]): Operation => ({ op: 'ensemble', nom: 'pas', operations });
  const neuve = uneAutreIdee(appliquer(p, ensemble(vider)).projet, tranche, variation, null, graine);
  return neuve === null ? null : ensemble([...vider, neuve.operation]);
}
