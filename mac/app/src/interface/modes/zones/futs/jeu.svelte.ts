// Ce que joue le kit qu'on regarde, tel que les lignes et la loupe le montrent : ce qui est écrit, et ce qu'y changent
// l'énergie (la piste, la scène, la main) et le fill de la mesure qui joue. Un seul endroit le calcule, par la loi du
// moteur (modele/futs/jeu.ts). Il ne change qu'à la mesure, pas à chaque pas.
//
//   jeuMontre.du(f)       ce que joue ce fût au pas k : (k) => FrappeJouee | null ; null : ce qui est écrit, tel quel
//   jeuMontre.energie     de −50 à 50, tout compris
import { energieDuKit, fillDeLaMesure, jeuDuKit } from '../../../../modele';
import { lecture } from '../../../ecrans/morceau/lecture.svelte';
import { atelier } from '../../../etat/atelier.svelte';
import { PAS_PAR_MESURE } from '../../../etat/lieux.svelte';
import { live } from '../../../etat/live.svelte';
import type { JeuDUnFut } from './lignes/cases';

class JeuMontre {
  /** La mesure du morceau qui joue, celles d'avant dans sa scène, et la scène ; −1 : à l'arrêt. Des nombres, un par un :
   * ce qui les lit ne se réveille que s'ils changent. */
  private readonly mesure = $derived.by(() => {
    const p = atelier.ecoute === null ? lecture.position : null;
    return p === null || p.lecture !== 1 ? -1 : Math.floor(Math.max(p.pas_morceau, 0) / PAS_PAR_MESURE);
  });
  private readonly depuis = $derived.by(() => (this.mesure < 0 ? -1 : (lecture.position?.mesure_scene ?? -1)));
  private readonly scene = $derived.by(() => (this.mesure < 0 ? null : (lecture.position?.scene ?? null)));

  readonly energie = $derived.by(() =>
    energieDuKit(atelier.projet, atelier.piste, { scene: this.scene, main: live.energie }),
  );
  private readonly jeu = $derived.by(() => {
    const { projet, piste } = atelier;
    const fill = this.mesure < 0 ? null : fillDeLaMesure(projet, piste, this.mesure, this.depuis);
    if (this.energie === 0 && fill === null) return null;
    return jeuDuKit(projet, piste, { scene: this.scene, main: live.energie, fill });
  });

  readonly du = (fut: number): JeuDUnFut | null => {
    const { jeu } = this;
    const l = jeu?.futs[fut];
    if (jeu === null || l === undefined) return null;
    // Au-delà des soixante-quatre pas calculés, la boucle du fût continue.
    return (k) => l[k < l.length ? k : k % (jeu.longueurs[fut] ?? l.length)] ?? null;
  };
}

export const jeuMontre = new JeuMontre();
