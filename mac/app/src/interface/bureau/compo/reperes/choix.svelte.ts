// Ce qu'on a demandé de voir autour des notes : les forces dépliées, le bras qui passe en filigrane. À l'écran, rien du morceau ;
// le filigrane choisi se garde avec lui, sans compter pour un changement.
import { lesPistes } from '../../../../modele';
import type { Json } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { Garde } from '../../../etat/garder';
import { ecriture } from '../etat.svelte';
import { dOffice } from './lois';
import type { Dessous } from './place';

/** Aucun bras derrière celui-ci. */
const AUCUN = -1;
type Choisis = Readonly<Record<string, number>>;
const sontDesChoix = (v: Json): v is Choisis =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && Object.values(v).every((x) => typeof x === 'number');

class Reperes {
  /** La bande des forces est dépliée. */
  forces = $state(false);
  /** Les noms des bras qu'on peut mettre derrière sont ouverts. */
  choisit = $state(false);
  /** La force qu'on peint en ce moment. */
  peinte = $state.raw<number | null>(null);
  private readonly choisis = new Garde<Choisis>('compose.filigrane', {}, sontDesChoix);

  /** Le bras qui passe derrière celui qu'on écrit ; null : aucun. */
  readonly autre = $derived.by((): number | null => {
    const moi = atelier.piste;
    const voulu = this.choisis.v[String(moi)];
    if (voulu === AUCUN) return null;
    const la = voulu !== undefined && voulu !== moi && atelier.places.includes(voulu);
    return la ? voulu : dOffice(atelier.projet, moi);
  });
  /** Ceux qu'on peut y mettre. */
  readonly autres = $derived(lesPistes(atelier.projet).filter((x) => x.tranche !== atelier.piste));
  prendre(tranche: number | null): void {
    this.choisis.v = { ...this.choisis.v, [String(atelier.piste)]: tranche ?? AUCUN };
    this.choisit = false;
  }
  /** Une bande a déjà ses forces : la hauteur de chaque pavé. */
  readonly enForces = $derived(this.forces && (ecriture.sorte === 'note' || ecriture.sorte === 'degre'));
  readonly dessous = $derived<Dessous>(
    this.enForces ? 'forces' : this.choisit || this.autre !== null ? 'filigrane' : null,
  );
}
export const reperes = new Reperes();
