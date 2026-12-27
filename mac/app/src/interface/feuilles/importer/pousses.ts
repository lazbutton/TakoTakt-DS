// « Les sons arrivent poussés » : chaque piste dont le son est un son d'usine de la DS reçoit sa version poussée.
// Les autres arrivent telles quelles ; la batterie aussi (la DS n'a pas de kit poussé). Toutes sont déjà du côté de
// l'Atelier (modele/importer.ts). Des fonctions pures : d'où viennent les sons est donné.
import { NOMBRES } from '../../../gen/registre';
import { appliquer, BATTERIE, sonProche, type FichierSon, type Projet, type SonIndexe } from '../../../modele';
import { operationCharger } from '../../ecrans/sonotheque/charger';

export interface APousser {
  readonly tranche: number;
  /** L'identifiant de la version poussée. */
  readonly id: string;
}

/**
 * Les pistes qui recevraient une version poussée : celles dont le son est un préréglage de la DS, ou en vient d'assez
 * près (« d'après Chœur »).
 */
export function aPousser(p: Projet, index: readonly SonIndexe[]): APousser[] {
  return Array.from({ length: NOMBRES.pistes_ds }, (_, t) => t).flatMap((tranche) => {
    const piste = p.pistes[tranche];
    if (tranche === BATTERIE || piste === undefined) return [];
    const prereglage = piste.ds.prereglage;
    const nom = typeof prereglage === 'string' ? prereglage : sonProche(p, tranche)?.nom;
    const pousse = nom === undefined ? undefined : index.find((s) => s.pousseDe !== '' && s.ds === nom);
    return pousse === undefined ? [] : [{ tranche, id: pousse.id }];
  });
}

/** Le projet avec les versions poussées. Une piste dont le son ne se lit pas reste telle quelle. */
export async function pousser(
  p: Projet,
  index: readonly SonIndexe[],
  lire: (id: string) => Promise<FichierSon | null>,
): Promise<Projet> {
  let q = p;
  for (const { tranche, id } of aPousser(p, index)) {
    const son = await lire(id);
    if (son !== null) q = appliquer(q, operationCharger(q, tranche, id, son).operation).projet;
  }
  return q;
}
