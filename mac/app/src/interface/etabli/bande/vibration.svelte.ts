// La vibration sous le doigt : une, courte, par touche. C'est un réglage de l'app (localStorage), jamais du morceau ;
// allumée tant qu'on ne l'a pas coupée.
//   vibration.oui = false      ne vibre plus, et s'en souvient
import { magasin } from '../../etat/magasin.svelte';

/** « non » : coupée. */
export const CLE_VIBRATION = 'etabli.vibration';

function lue(): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(CLE_VIBRATION);
  } catch {
    return null;
  }
}

export class Vibration {
  private voulue = $state(lue() !== 'non');

  constructor(private readonly vibrer: () => void) {}

  get oui(): boolean {
    return this.voulue;
  }
  set oui(v: boolean) {
    this.voulue = v;
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(CLE_VIBRATION, v ? 'oui' : 'non');
    } catch (e) {
      console.warn(`${CLE_VIBRATION} : ${String(e)}`);
    }
  }

  /** À la fin de la tâche en cours : la note qu'on vient de jouer part devant elle. */
  readonly coup = (): void => {
    if (this.voulue) queueMicrotask(this.vibrer);
  };
}

/** Celle de l'app. */
export const vibration = new Vibration(() => magasin.vibrer());
