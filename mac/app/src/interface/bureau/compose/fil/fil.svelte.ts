// Ce que joue le bras choisi, pour le fil du son : ses frappes, dites une fois et non à chaque image. C'est la phrase qu'on
// entend, pas toujours celle que montre la grille : une lettre qui attend la mesure s'y voit déjà.
import { NOMBRES } from '../../../../gen/registre';
import { jouee } from '../../../bras/pas/jouee';
import { atelier } from '../../../etat/atelier.svelte';
import { entendus } from '../../compo/futs/commun';
import { ecriture } from '../../compo/etat.svelte';
import { lesCoups } from '../../compo/kit';
import { futDe, notes, pasDe, voir, type Note, type Vue } from '../../compo/loi';
import { moment } from '../../compo/reperes/moment.svelte';
import type { Frappe } from './loi';

export interface Jouee extends Frappe {
  readonly force: number;
  /** La note écrite ; null : l'énergie ou un fill l'ajoute. */
  readonly note: Note | null;
  /** Son fût, sa ligne dans la grille d'un kit ; ailleurs, 0. */
  readonly f: number;
}
/** Une note qui n'a qu'une chance de jouer : le moteur ne dit pas si elle l'a eue. */
const sure = (x: Note | null | undefined): boolean => (x?.chance ?? 100) >= 100;

class Fil {
  private readonly depart = $derived(jouee(atelier.piste));
  /** La grille montre ce qu'on entend. */
  readonly montree = $derived(ecriture.vue?.depart === this.depart);
  readonly vue = $derived.by((): Vue | null =>
    this.montree ? ecriture.vue : voir(atelier.essai ?? atelier.projet, atelier.piste, this.depart),
  );
  readonly frappes = $derived.by((): readonly Jouee[] => {
    const v = this.vue;
    if (v === null || !moment.sEntend(v.tranche)) return [];
    if (v.sorte !== 'kit')
      return notes(v)
        .filter((x) => x.k < v.lus && sure(x))
        .map((note) => ({ k: note.k, longueur: v.lus, force: note.velocite, note, f: 0 }));
    const oui = entendus((atelier.essai ?? atelier.projet).pistes[v.tranche]);
    const coups: readonly Jouee[] = this.montree
      ? lesCoups(v)
          .filter((x) => !x.redit && x.genre !== 'retire')
          .map((x) => ({ k: x.k, longueur: v.longueurs[x.f] ?? v.lus, force: x.force, note: x.note ?? null, f: x.f }))
      : notes(v).map((note) => {
          const f = futDe(note.c);
          return { k: pasDe(note.c), longueur: v.longueurs[f] ?? v.lus, force: note.velocite, note, f };
        });
    return coups.filter((x) => x.f < NOMBRES.futs && oui[x.f] === true && sure(x.note));
  });
}
export const fil = new Fil();
