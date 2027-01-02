// IDEA : ce que la pieuvre propose pour la mesure où l'on écrit. On l'entend, la grille la montre en pointillé, et rien
// n'est au morceau : KEEP l'écrit, d'une annulation ; ANOTHER en tire une autre ; BACK la rend. Aller ailleurs la rend aussi.
// Ce qu'elle propose est la loi de l'iPhone (../../bras/idee-loi.ts), et elle attend où la sienne attend (enAttente).
// Sur un kit, ou un bras qui joue ses notes, ‹ › tournent entre cette idée et les motifs prêts (modele/motifs.ts).
//
// Dans COMPOSE, elle est pour la section qu'on montre, et elle seule : la mettre à part fait partie de ce qu'on entend, et de
// ce que KEEP écrit (../compose/editeur/ecrire.ts).
import { untrack } from 'svelte';

import {
  motifsPour,
  PAS_PAR_VARIATION,
  pasEcrit,
  poserLeMotif,
  tourDe,
  variationJouee,
  type Operation,
} from '../../../modele';
import { nouveauGeste } from '../../composants/gestes';
import { autourDe } from '../../bras/idee-loi';
import { proposer } from './proposer';
import { attendue, jouee } from '../../bras/pas/jouee';
import { enAttente } from '../../etabli/sections/compose/attente.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { avis } from '../compose/editeur/avis.svelte';
import { lesEtapes, porterDans, type Ecrit } from '../compose/editeur/ecrire';
import { sectionEcrite } from '../compose/editeur/ou';
import { bureau } from '../etat.svelte';

interface Notre {
  /** Comptée dans la lettre qui est écrite : celle que la section partage peut-être. */
  readonly operation: Operation;
  /** La section pour qui elle est, et ce qu'elle y fait ; null : dans COMPO, telle quelle. */
  readonly section: number | null;
  readonly ecrit: Ecrit | null;
  /** D'où partait la phrase, et la mesure qu'elle change. */
  readonly depart: number;
  readonly variation: number;
  /** Le motif qu'on montre, à son rang (motifsPour) ; -1, l'idée tirée au sort. */
  readonly rang: number;
}
/** La mesure d'une piste qu'une proposition change. */
interface Ou {
  readonly tranche: number;
  readonly depart: number;
  readonly variation: number;
}
/** Ce qu'on propose : la section et ce qu'on y fait s'en déduisent. */
type Propose = Omit<Notre, 'section' | 'ecrit'>;
/** D'où part la phrase qu'on montre, telle qu'elle est écrite. */
function departDe(tranche: number): number {
  const section = sectionEcrite();
  return section === null ? (attendue(tranche) ?? jouee(tranche)) : variationJouee(atelier.projet, tranche, section);
}

let graine = Date.now() % 100_000;

class Idee {
  private notre = $state.raw<Notre | null>(null);

  /** On en a une, pour le bras choisi. */
  get tient(): boolean {
    return enAttente.la && this.notre !== null && enAttente.ici?.operation === this.notre.operation;
  }
  /** La place de la barre ; null : on n'en a pas. */
  get place(): number | null {
    return this.tient && this.notre !== null ? this.notre.rang : null;
  }
  /** En demande une, ou une autre. « pas » : où l'on écrit dans la phrase, et sur un kit le fût où on l'a touché ;
   * ANOTHER reste sur sa mesure. Sans rien à tirer au sort, le premier motif. */
  demander(pas = 0, fut?: number): void {
    const ou = this.ou(pas, fut);
    if (!this.auSort(ou) && motifsPour(atelier.projet, ou.tranche).length > 0) this.unMotif(ou, 0);
  }
  /** La flèche : la place d'à côté. */
  tourner(sens: 1 | -1): void {
    const ou = this.ou(0);
    const motifs = motifsPour(atelier.projet, ou.tranche).length;
    const rang = autourDe(this.place ?? -1, sens, motifs);
    if (rang >= 0) this.unMotif(ou, rang);
    else if (!this.auSort(ou)) this.unMotif(ou, autourDe(rang, sens, motifs));
  }
  /** La mesure de la proposition qu'on tient, sinon celle où l'on écrit. */
  private ou(pas: number, fut?: number): Ou {
    const tranche = atelier.piste;
    const la = this.tient ? this.notre : null;
    const depart = departDe(tranche);
    const piste = atelier.projet.pistes[tranche];
    const tour = piste === undefined ? undefined : tourDe(piste, fut);
    const variation = la?.variation ?? Math.floor(pasEcrit(depart, pas, tour) / PAS_PAR_VARIATION);
    return { tranche, depart, variation };
  }
  /** Faux : rien à proposer. */
  private auSort({ tranche, depart, variation }: Ou): boolean {
    const la = this.tient ? this.notre : null;
    const operation = proposer(atelier.projet, tranche, variation, la?.operation ?? null, () => ++graine);
    if (operation !== null) this.poser(tranche, { operation, depart, variation, rang: -1 });
    return operation !== null;
  }
  private unMotif({ tranche, depart, variation }: Ou, rang: number): void {
    const operation = poserLeMotif(atelier.projet, tranche, variation, rang);
    this.poser(tranche, { operation, depart, variation, rang });
  }
  /** Une proposition faite ailleurs (SPREAD), sur cette mesure de la phrase qu'on montre : elle attend au même endroit. */
  proposer(tranche: number, variation: number, operation: Operation): void {
    this.poser(tranche, { operation, depart: departDe(tranche), variation, rang: -1 });
  }
  garder(): void {
    const la = this.tient ? this.notre : null;
    this.notre = null;
    if (la === null) return;
    if (la.section === null) return enAttente.garder();
    enAttente.revenir();
    if (la.ecrit === null) return;
    const numero = nouveauGeste();
    for (const o of lesEtapes(la.ecrit)) atelier.faire(o, numero);
    avis.ecrit(la.section, atelier.piste, numero, la.ecrit);
  }
  revenir(): void {
    if (this.tient) enAttente.revenir();
    this.notre = null;
  }
  /** On dessine par-dessus : c'est toujours sa proposition, et rien ne s'écrit. « operation » part du morceau écrit ; « ecrit » :
   * dans COMPOSE, tout ce qu'elle fait de la section. Rend faux s'il n'y a pas d'idée sur ce bras : à qui écrit de le faire. */
  retoucher(tranche: number, operation: Operation, ecrit: Ecrit | null = null): boolean {
    if (!this.tient || this.notre === null || tranche !== atelier.piste) return false;
    this.attendre(tranche, { ...this.notre, operation, ecrit });
    return true;
  }
  private poser(tranche: number, x: Propose): void {
    const section = sectionEcrite();
    const ecrit = section === null ? null : porterDans(atelier.projet, section, tranche, x.operation);
    this.attendre(tranche, { ...x, section, ecrit });
  }
  private attendre(tranche: number, x: Notre): void {
    this.notre = x;
    const { operation, section, ecrit } = x;
    if (section === null) return enAttente.entendre({ tranche, operation });
    const operations = ecrit === null ? [] : lesEtapes(ecrit);
    enAttente.entendre({ tranche, operation, entendue: { op: 'ensemble', nom: 'pas', operations } });
  }
  /** Elle est encore là, et l'on regarde ailleurs. */
  get perdue(): boolean {
    if (!this.tient || this.notre === null) return false;
    if (!bureau.ecrit || bureau.feuille !== null || sectionEcrite() !== this.notre.section) return true;
    return this.notre.section === null && departDe(atelier.piste) !== this.notre.depart;
  }
}
export const idee = new Idee();

$effect.root(() => {
  $effect(() => {
    if (idee.perdue) untrack(() => idee.revenir());
  });
});
