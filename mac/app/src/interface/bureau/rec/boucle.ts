// Une boucle ne joue qu'une tranche à la fois : celle qu'on joue prend la place de celle qui était à ce pas. REC et CAPTURE
// l'écrivent pareil.
import { reglage } from '../../../gen/registre';
import { estUneBoucle, pasDuRang, rangDeFrappe, valeurParmi, type Operation, type Projet } from '../../../modele';

/** De quoi faire taire les autres tranches au pas de cette frappe ; rien, si ce bras n'est pas une boucle. */
export function lesAutresTranches(p: Projet, tranche: number, rang: number, note: number): readonly Operation[] {
  if (!estUneBoucle(p, tranche)) return [];
  const pas = pasDuRang(rang);
  return (p.pistes[tranche]?.futs ?? []).flatMap((f, fut): readonly Operation[] =>
    fut === note || valeurParmi(f.frappes[pas]?.reglages ?? {}, reglage('frappe.actif')) === 0
      ? []
      : [{ op: 'regler', adresse: { tranche, rang: rangDeFrappe(fut, pas), id: 'frappe.actif' }, valeur: 0 }],
  );
}
