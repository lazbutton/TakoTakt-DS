// Ce que joue le kit qu'on montre, énergie et fill compris : la loi du modèle (modele/futs/jeu.ts, la même que celle du
// moteur), au moment que dit « jeuMontre » (../../modes/zones/futs/jeu.svelte.ts : la scène, les fûts qu'elle fait jouer, le
// fill qui vient, la main), sur la variation que montre la grille. « jeuMontre » seul lirait celle que le morceau écrit, et
// une lettre lancée à la main n'y serait pas ; le moteur, lui, compte l'énergie sur celle qui joue.
import { ecrireLEnergie, energieDuKit, jeuDuKit, type Contexte, type JeuDuKit } from '../../../modele';
import { jeuMontre } from '../../modes/zones/futs/jeu.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { live } from '../../etat/live.svelte';
import { ecriture } from './etat.svelte';

class Jeu {
  private readonly contexte = $derived.by((): Contexte => ({
    scene: jeuMontre.scene,
    comptent: jeuMontre.comptent,
    main: live.energie,
    fill: jeuMontre.fill,
    variation: ecriture.depart(),
  }));
  /** Avec l'idée qui attend, s'il y en a une : c'est elle qu'on entend. */
  private readonly p = $derived.by(() => atelier.essai ?? atelier.projet);
  /** De −50 à 50, avec la scène et la main. */
  readonly energie = $derived.by(() => energieDuKit(this.p, atelier.piste, this.contexte));
  readonly fill = $derived.by(() => jeuMontre.fill);
  /** null : le kit joue ce qui est écrit, tel quel. */
  readonly ici = $derived.by((): JeuDuKit | null => {
    if (ecriture.sorte !== 'kit' || (this.energie === 0 && this.fill === null)) return null;
    return jeuDuKit(this.p, atelier.piste, this.contexte);
  });
  /** WRITE IT DOWN : ce qu'on entend devient le motif, et l'énergie revient au milieu, d'un seul « défaire ». */
  ecrire(): void {
    const o = ecrireLEnergie(atelier.projet, atelier.piste, { ...this.contexte, fill: null });
    if (o === null) return;
    atelier.faire(o);
    live.energie = 0;
  }
}
export const jeu = new Jeu();
