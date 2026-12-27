// La partition d'une piste, gardée d'une image à l'autre. Un projet ne se modifie jamais sur place : la même piste dans
// le même morceau joue la même chose. Quand on traîne tout un motif, seul ce qui a changé se recalcule : ni les accords,
// ni les pistes de derrière.
import { type Morceau, type Piste } from '../../../../../modele';
import { Partition, type AccordPose, type PasJoue } from '../../../../ecrans/pas/partition';

const accords = new WeakMap<Morceau, Map<number, AccordPose>>();

class PartitionGardee extends Partition {
  private readonly poses: Map<number, AccordPose>;
  private readonly fenetres = new Map<string, PasJoue[]>();

  constructor(morceau: Morceau, piste: Piste, tranche: number) {
    super(morceau, piste, tranche);
    let poses = accords.get(morceau);
    if (poses === undefined) accords.set(morceau, (poses = new Map()));
    this.poses = poses;
  }
  override accordA(t: number): AccordPose {
    let a = this.poses.get(t);
    if (a === undefined) this.poses.set(t, (a = super.accordA(t)));
    return a;
  }
  override joues(de: number, a: number): PasJoue[] {
    const cle = `${de}-${a}`;
    let l = this.fenetres.get(cle);
    if (l === undefined) this.fenetres.set(cle, (l = super.joues(de, a)));
    return l;
  }
}

const faites = new WeakMap<Piste, { morceau: Morceau; tranche: number; q: Partition }>();
export function partitionDe(morceau: Morceau, piste: Piste, tranche: number): Partition {
  const faite = faites.get(piste);
  if (faite?.morceau === morceau && faite.tranche === tranche) return faite.q;
  const q = new PartitionGardee(morceau, piste, tranche);
  faites.set(piste, { morceau, tranche, q });
  return q;
}
