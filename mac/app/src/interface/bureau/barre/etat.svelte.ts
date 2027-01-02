// Ce que la barre dit de ce qui joue, en mots tout faits : le moteur parle trente fois par seconde, une zone ne se refait
// que quand ce qu'elle écrit change.
import { lesSections, secondes } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { live } from '../../etat/live.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { tonalite } from '../../etat/vues';
import { nomsDesScenes } from '../../pupitre/morceau';
import { BARRE_T as T } from '../../textes/compose-barre';
import { lecture } from '../compose/lecture.svelte';
import { avantLaScene } from '../live/attente.svelte';
import { regarder } from '../sound/voir/regarder.svelte';
import { minutes, pourCent } from './loi';

/** En points de pour cent. */
const HESITE = 3;

class LaBarre {
  /** La charge détaillée, bras par bras. */
  detail = $state.raw(false);
  /** Le moteur a dit sa charge : on peut la détailler. */
  readonly chargeSue = $derived(magasin.charge !== null);

  readonly ton = $derived(tonalite(atelier.projet).toUpperCase());
  private readonly noms = $derived(nomsDesScenes(atelier.projet));
  readonly sections = $derived(lesSections(atelier.projet));
  /** La section qu'on entend ; null : à l'arrêt. */
  readonly joue = $derived(lecture.joue);
  /** Celle qu'on entend ; à l'arrêt, celle d'où l'on partira. */
  readonly section = $derived(this.noms[live.moment.scene] ?? '');
  /** Et où l'on en est dans elle, à écrire juste après : « · 3/8 ». */
  readonly mesure = $derived(T.section('', live.moment.mesure, live.moment.mesures));
  /** De 0 à 1 dans elle. */
  readonly avance = $derived(live.moment.avance);
  /** Le rang de celle qui attend la mesure ; null : aucune. */
  readonly attendue = $derived(lecture.attend?.section ?? null);
  readonly attend = $derived(this.attendue === null ? null : T.attend(this.noms[this.attendue] ?? '', avantLaScene()));

  /** La charge du moteur, en pour cent ; null : il ne l'a pas dite. Et les blocs qu'il a ratés. Il en parle deux fois par
   * seconde, même à l'arrêt. */
  readonly charge = $derived.by((): number | null => {
    const part = magasin.charge?.part;
    const la = part === undefined ? null : pourCent(part);
    // À l'arrêt, elle hésite entre deux valeurs voisines : elle ne change que pour de bon, et l'écran se repose.
    if (!atelier.joue && la !== null && this.dite !== null && Math.abs(la - this.dite) <= HESITE) return this.dite;
    return (this.dite = la);
  });
  /** La dernière qu'on a dite. Hors de Svelte : elle n'est lue que par le calcul qui l'écrit. */
  private dite: number | null = null;
  readonly rates = $derived(magasin.charge?.decrochages ?? 0);

  private readonly duree = $derived(minutes(secondes(atelier.projet)));
  private readonly ecoule = $derived.by((): string => {
    const p = atelier.projet;
    const m = live.moment;
    let s = m.avance * secondes(p, m.scene);
    for (let i = 0; i < m.scene; i++) s += secondes(p, i);
    return minutes(s);
  });
  readonly temps = $derived(T.temps(this.ecoule, this.duree));
}
export const laBarre = new LaBarre();

/** La charge de chaque bras, de 0 à 1, dans l'ordre des places. À appeler en dessinant : elle se demande au moteur, qui la dit
 * deux fois par seconde ; d'ici là, rien. Un bras joué par la console de la DS n'en a pas à lui. */
export function chargeDesBras(): readonly number[] {
  regarder({ charge: true });
  const parts = atelier.regards.chargeDesTranches;
  return atelier.places.map((tranche) => parts?.[tranche] ?? 0);
}
