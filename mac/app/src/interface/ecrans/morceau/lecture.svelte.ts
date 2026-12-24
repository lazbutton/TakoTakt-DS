// Où en est la lecture, au pas près. Le moteur redit sa position à chaque image, et tout ce qui la lit se réveille
// alors : la barre, les accords, la grille, pour presque toujours trouver le même pas. Ici, elle ne change que quand
// le pas change. Seul ce qui glisse d'une image à l'autre (la tête de lecture) prend magasin.position.
import type { MsgPosition } from '../../../gen/protocole';
import type { MessageDuMoteur } from '../../../pont/api';
import { magasin, type Magasin } from '../../etat/magasin.svelte';

/** Rien d'autre que la place dans le pas n'a changé. */
const memePas = (a: MsgPosition | null, b: MsgPosition): boolean =>
  a !== null &&
  Math.floor(a.pas_morceau) === Math.floor(b.pas_morceau) &&
  a.lecture === b.lecture &&
  a.mesure === b.mesure &&
  a.temps === b.temps &&
  a.pas === b.pas;

export class Lecture {
  /** La première position de ce pas ; null tant que le moteur n'a rien dit. */
  position = $state.raw<MsgPosition | null>(null);
  readonly joue = $derived(this.position?.lecture === 1);

  constructor(m: Magasin) {
    m.entendre(this.prendre);
    // Le moteur est tombé : plus rien ne joue.
    m.auChangement(() => (this.position = null));
  }

  private readonly prendre = (m: MessageDuMoteur): void => {
    if (m.type === 'position' && !memePas(this.position, m)) this.position = m;
  };
}

export const lecture = new Lecture(magasin);
