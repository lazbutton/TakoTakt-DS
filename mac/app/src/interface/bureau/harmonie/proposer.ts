// Ce que propose IDEA, sans écran : la loi de l'iPhone (../../bras/idee-loi.ts), et une mesure neuve là où elle ne trouve
// rien à changer. Une mesure d'une seule note n'a rien à varier : le mot IDEA n'y ferait rien.
import { appliquer, aUnKit, PAS_PAR_VARIATION, PAS_VIDE, type Operation, type Projet } from '../../../modele';
import { uneAutreIdee } from '../../bras/idee-loi';
import { PAS_A_L_ECRAN } from '../../etendue';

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
  const rangees = aUnKit(p, tranche) ? piste.futs.length : 1;
  const vider = Array.from({ length: rangees }, (_, f): Operation => ({
    op: 'poser_pas',
    tranche,
    rang: f * PAS_A_L_ECRAN + variation * PAS_PAR_VARIATION,
    pas: Array.from({ length: PAS_PAR_VARIATION }, () => PAS_VIDE),
  }));
  const ensemble = (operations: readonly Operation[]): Operation => ({ op: 'ensemble', nom: 'pas', operations });
  const neuve = uneAutreIdee(appliquer(p, ensemble(vider)).projet, tranche, variation, null, graine);
  return neuve === null ? null : ensemble([...vider, neuve.operation]);
}
