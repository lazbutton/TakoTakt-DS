// La grille montre la phrase que joue la piste, dans l'ordre où sa boucle la lit (ecrans/pas/phrase.ts) : partie de C, son
// premier pas est le trente-troisième du motif. Ce qu'elle demande d'écrire est compté dans cet ordre-là ; ici, chaque pas
// retrouve sa place. Une variation 0 ne change rien : les mêmes objets reviennent.
import { reglage } from '../../../../../gen/registre';
import { pasEcrit, type Operation, type Pas, type Projet } from '../../../../../modele';
import { avecLaPiste, enPhrase } from '../../../../ecrans/pas/phrase';
import { PAS_A_L_ECRAN } from '../../../../etendue';

/** Le morceau, où cette piste se lit depuis cette variation. À regarder, jamais à écrire. */
export function tourner(p: Projet, tranche: number, variation: number): Projet {
  const piste = p.pistes[tranche];
  return piste === undefined || variation === 0 ? p : avecLaPiste(p, tranche, enPhrase(piste, variation));
}
/** La place dans la piste (fût × 64 + pas) de ce rang de la phrase. */
export const placeDe = (rang: number, variation: number): number =>
  Math.floor(rang / PAS_A_L_ECRAN) * PAS_A_L_ECRAN + pasEcrit(variation, rang % PAS_A_L_ECRAN);

/** Une opération comptée dans la phrase, comptée dans la piste. */
export function detourner(o: Operation, tranche: number, variation: number): Operation {
  if (variation === 0) return o;
  switch (o.op) {
    case 'ensemble':
      return { ...o, operations: o.operations.map((x) => detourner(x, tranche, variation)) };
    case 'poser_pas': {
      if (o.tranche !== tranche) return o;
      // Une suite de pas peut passer le bout du motif : elle s'y coupe.
      const suites: { rang: number; pas: Pas[] }[] = [];
      for (const [i, pas] of o.pas.entries()) {
        const rang = placeDe(o.rang + i, variation);
        const la = suites.at(-1);
        if (la !== undefined && rang === la.rang + la.pas.length && rang % PAS_A_L_ECRAN !== 0) la.pas.push(pas);
        else suites.push({ rang, pas: [pas] });
      }
      const [une] = suites;
      if (suites.length === 1 && une !== undefined) return { ...o, ...une };
      return { op: 'ensemble', nom: 'pas', operations: suites.map((x) => ({ ...o, ...x })) };
    }
    case 'verrouiller':
      return o.tranche === tranche ? { ...o, pas: placeDe(o.pas, variation) } : o;
    case 'regler': {
      const { portee } = reglage(o.adresse.id);
      if (o.adresse.tranche !== tranche || (portee !== 'pas' && portee !== 'frappe')) return o;
      return { ...o, adresse: { ...o.adresse, rang: placeDe(o.adresse.rang, variation) } };
    }
    default:
      return o;
  }
}
