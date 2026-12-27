// Ce que joue le kit qu'on regarde, tel que les lignes et la loupe le montrent : ce qui est écrit, et ce qu'y changent
// l'énergie et le fill (S301, S321). Un seul endroit le calcule. null : rien ne change ce qui est écrit.
//
// L'énergie est celle qu'on entend : la piste, la scène qui joue, la main. Un fill se montre quand on le tient, et dès le
// début de la mesure qu'il finira. Rien ne change qu'à la mesure, pas à chaque pas.
//
//   jeuMontre.du(f)       ce que joue ce fût au pas k : (k) => FrappeJouee | null ; null : ce qui est écrit, tel quel
//   jeuMontre.energie     de −50 à 50, tout compris ; jeuMontre.scene, jeuMontre.fill : d'où elle vient, ce qu'on y joue
import {
  aUnKit,
  BATTERIE,
  energieDuKit,
  fillDeLaMesure,
  fillTenu,
  futsDeLaScene,
  jeuDuKit,
  type Fill,
  type JeuDuKit,
} from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { live } from '../../../etat/live.svelte';
import type { MessageDuMoteur } from '../../../../pont/api';
import type { JeuDUnFut } from './lignes/cases';

class JeuMontre {
  /** La scène que joue le moteur, ou qu'il jouera. */
  scene = $state.raw(0);
  /** La mesure du morceau qui joue, et combien la scène en a joué avant elle ; null : rien ne joue. */
  private mesure = $state.raw<number | null>(null);
  private depuis = $state.raw(0);

  constructor() {
    atelier.magasin.entendre((m) => this.suivre(m));
  }

  /** La place dit la mesure dans le cycle de la scène ; un fill, lui, se compte depuis que la scène est partie, cycle
   * après cycle. On retient donc la mesure de son départ. (Une scène relancée juste à la fin de son cycle ne se distingue
   * pas d'un cycle de plus.) */
  private depart = 0;
  private suivre(m: MessageDuMoteur): void {
    // Pendant l'écoute d'un .sds, la place est celle de la console.
    if (m.type !== 'position' || atelier.ecoute !== null) return;
    if (m.lecture === 0) {
      this.mesure = null;
      this.scene = m.scene;
      return;
    }
    const mesure = Math.floor(m.pas_morceau / 16);
    if (mesure === this.mesure && m.scene === this.scene) return;
    const cycle = Math.max(atelier.valeur({ tranche: 255, rang: m.scene, id: 'scene.cycle' }), 1);
    const suit = this.mesure !== null && m.scene === this.scene && mesure > this.mesure;
    if (!suit || (mesure - this.depart) % cycle !== m.mesure_scene) this.depart = mesure - m.mesure_scene;
    this.scene = m.scene;
    this.mesure = mesure;
    this.depuis = mesure - this.depart;
  }

  /** Le fill qu'on entend, ou qui finit la mesure en cours. */
  readonly fill = $derived.by((): Fill | null => {
    if (atelier.piste === BATTERIE && live.fill !== null) return fillTenu(live.fill);
    return this.mesure === null ? null : fillDeLaMesure(atelier.projet, atelier.piste, this.mesure, this.depuis);
  });
  /** L'énergie qu'on entend : la piste, et pour la batterie la scène et la main. */
  readonly energie = $derived.by(() =>
    energieDuKit(atelier.projet, atelier.piste, { scene: this.scene, main: live.energie }),
  );
  /** Les fûts que la scène fait jouer, ce qu'on coupe à la main compris : dans le morceau, ceux de la scène ; dans la
   * boucle, ce que le moteur laisse jouer. Comme Sequenceur::futs_de_la_scene. */
  readonly comptent = $derived.by((): readonly boolean[] | undefined => {
    const { projet, piste } = atelier;
    if (piste !== BATTERIE) return undefined;
    if (this.mesure !== null && atelier.joueLeMorceau) return futsDeLaScene(projet, this.scene);
    const jouent = atelier.ecoute === null ? atelier.magasin.jouent?.futs : undefined;
    return jouent?.map((v, rang) => v !== 0 || atelier.valeur({ tranche: BATTERIE, rang, id: 'fut_jeu.muet' }) !== 0);
  });
  private readonly jeu = $derived.by((): JeuDuKit | null => {
    const { fill, energie } = this;
    if (!aUnKit(atelier.projet, atelier.piste) || (energie === 0 && fill === null)) return null;
    const { scene, comptent } = this;
    return jeuDuKit(atelier.projet, atelier.piste, { scene, comptent, main: live.energie, fill });
  });

  /** Le jeu de ce fût ; null : ce qui est écrit, tel quel. */
  readonly du = (fut: number): JeuDUnFut | null => {
    const { jeu } = this;
    const l = jeu?.futs[fut];
    if (jeu === null || l === undefined) return null;
    // Au-delà des soixante-quatre pas calculés, la boucle du fût continue.
    return (k) => l[k < l.length ? k : k % (jeu.longueurs[fut] ?? l.length)] ?? null;
  };
}

export const jeuMontre = new JeuMontre();
