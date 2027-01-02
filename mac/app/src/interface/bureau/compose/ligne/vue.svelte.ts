// Ce que montre la ligne, en valeurs simples : un fader qu'on tire change le morceau à chaque image, et la ligne ne se refait que
// si l'une d'elles change. Et ce qui s'y ouvre sur place : PATTERN, ou les quatre mots du dé.
import { lesSections } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { ecriture } from '../../compo/etat.svelte';
import { aGarder } from '../../compo/ligne';
import { bureau } from '../../etat.svelte';
import { compose } from '../etat.svelte';

class LaVue {
  /** Celle du bras choisi, pour sa teinte. « bureau.place » lit tout le morceau : en dessinant, on passe par ici. */
  readonly place = $derived(bureau.place);
  readonly bras = $derived(atelier.projet.pistes[atelier.piste] === undefined ? null : atelier.nomDe(atelier.piste));
  readonly noms = $derived(
    lesSections(atelier.projet)
      .map((s) => s.nom)
      .join('\n'),
  );
  readonly section = $derived(this.noms.split('\n')[compose.section] ?? '');
  readonly sorte = $derived(ecriture.sorte);
  /** La longueur de la phrase, en pas ; 0 : il n'y a pas de bras. */
  readonly lus = $derived(ecriture.vue?.lus ?? 0);
  readonly plein = $derived(ecriture.notes.length > 0);
  /** La note prise, si elle a son son à elle ; null, presque toujours. */
  readonly garde = $derived(aGarder());
}
export const vue = new LaVue();

type Quoi = 'motif' | 'de';
class Ouvert {
  private x = $state.raw<{ readonly quoi: Quoi; readonly ou: string } | null>(null);
  private readonly ou = $derived(`${atelier.piste} ${bureau.fois} ${bureau.lieu}`);
  /** Choisir un bras, ou aller ailleurs, le referme pour de bon. */
  get quoi(): Quoi | null {
    return this.x?.ou === this.ou ? this.x.quoi : null;
  }
  basculer(quoi: Quoi): void {
    this.x = this.quoi === quoi ? null : { quoi, ou: this.ou };
  }
  fermer(): boolean {
    const avait = this.quoi !== null;
    this.x = null;
    return avait;
  }
}
export const ouvert = new Ouvert();
