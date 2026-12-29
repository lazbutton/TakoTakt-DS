// La partie qui tourne (S430) : LOOP garde le morceau sur la scène qui joue, dans toutes les sections ; et à COMPOSE, la
// dernière partie tourne d'elle-même, au lieu d'arrêter la lecture. C'est le moteur qui la tient (« partie_tenue ») : une
// scène qui finit repart de son début. On ne lui redit que ce qui change.
//
//   partieQuiTourne.oui        LOOP est allumé
//   partieQuiTourne.basculer()
//   partieQuiTourne.suivre()   de quoi tenir le moteur au courant ; rend de quoi arrêter
//   partieQuiTourne.montrer()  l'établi est à l'écran ; rend de quoi l'ôter
//
// La page la relançait elle-même, à sa dernière mesure, tant que l'établi était ouvert (S430 à S541). Un iPhone qu'on
// relevait, ou qui revenait debout de l'écran verrouillé, montrait les bras à la place : plus personne ne relançait.
import { untrack } from 'svelte';

import { atelier, type Atelier } from '../etat/atelier.svelte';
import { etabli } from '../etat/etabli.svelte';
import { live, type Moment } from '../etat/live.svelte';
import { magasin } from '../etat/magasin.svelte';
import type { MessageDeLInterface } from '../../pont/api';

/** Ce que le moteur tient, dans son message : rien, la partie qui joue quelle qu'elle soit, la dernière seulement. */
export type Tenue = 0 | 1 | 2;

export class PartieQuiTourne {
  oui = $state(false);
  /** Combien d'établis sont à l'écran : un ou aucun. */
  private montres = $state(0);
  /** L'app d'un téléphone n'a qu'un morceau et qu'une page : LOOP y tient quoi qu'elle montre. Sur le Mac, il s'en va avec
   * l'établi. */
  partout = $state(false);

  constructor(
    private readonly a: Pick<Atelier, 'lireLeMorceau'>,
    private readonly moment: () => Moment,
    /** La dernière partie tourne-t-elle d'elle-même, l'établi à l'écran ? */
    private readonly aCompose: () => boolean,
    /** Le moteur : celui qui répond (un autre a tout oublié), et de quoi lui parler ; faux : il n'est pas là. */
    private readonly moteur: { lequel(): unknown; envoyer(m: MessageDeLInterface): boolean },
  ) {}

  /** Fait-on tourner ce qui joue ? La boucle, lue ailleurs qu'à COMPOSE, reste sur sa scène elle aussi. */
  readonly tourne = $derived.by(() => this.oui || this.moment().quoi === 'boucle');

  readonly aTenir: Tenue = $derived.by(() => {
    const la = this.montres > 0;
    if (this.oui && (la || this.partout)) return 1;
    return la && this.aCompose() ? 2 : 0;
  });

  montrer(): () => void {
    untrack(() => this.montres++);
    return () => void untrack(() => this.montres--);
  }

  basculer(): void {
    const m = this.moment();
    if (m.quoi === 'boucle') {
      // La boucle jouait : le morceau reprend à la même mesure, et ira plus loin.
      this.oui = false;
      this.a.lireLeMorceau(m.scene, m.mesure - 1);
    } else this.oui = !this.oui;
  }

  /** Ce qu'on a dit au moteur, et à lequel. */
  private dite: Tenue = 0;
  private lequel: unknown = null;
  /** À lire dans un effet : dit au moteur ce qu'il ne sait pas encore. */
  dire(): void {
    const [veut, lequel] = [this.aTenir, this.moteur.lequel()];
    // Un moteur neuf ne tient rien.
    if (lequel !== this.lequel) [this.dite, this.lequel] = [0, lequel];
    if (veut !== this.dite && this.moteur.envoyer({ type: 'partie_tenue', laquelle: veut })) this.dite = veut;
  }

  private suivis = 0;
  private fin: (() => void) | null = null;
  suivre(): () => void {
    if (this.suivis++ === 0)
      this.fin = $effect.root(() => {
        $effect(() => this.dire());
      });
    let fini = false;
    return () => {
      if (fini) return;
      fini = true;
      if (--this.suivis > 0) return;
      this.fin?.();
      this.fin = null;
      if (this.dite !== 0 && this.moteur.envoyer({ type: 'partie_tenue', laquelle: 0 })) this.dite = 0;
    };
  }
}

export const partieQuiTourne = new PartieQuiTourne(
  atelier,
  () => live.moment,
  () => etabli.section === 'compose',
  {
    lequel: () => ('lancement' in magasin.moteur ? magasin.moteur.lancement : null),
    envoyer: (m) => magasin.envoyer(m),
  },
);
