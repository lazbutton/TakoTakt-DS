// Le métronome et la façon d'enregistrer (S723) : CLICK, COUNT IN, et REC « au pas » ou « libre ». Des réglages de l'app
// (localStorage), jamais du morceau. Le moteur n'en garde rien : on le redit à chaque moteur neuf.
import { magasin } from './magasin.svelte';

/** La crête d'un premier temps. Le clic s'ajoute après le limiteur : il reste bas. */
const FORCE = 0.2;
const CLES = { clic: 'atelier.clic', decompte: 'atelier.decompte', libre: 'atelier.rec-libre' } as const;
type Quoi = keyof typeof CLES;

function lu(quoi: Quoi): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(CLES[quoi]) === 'oui';
  } catch {
    return false;
  }
}
function garder(quoi: Quoi, v: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(CLES[quoi], v ? 'oui' : 'non');
  } catch (e) {
    console.warn(`${CLES[quoi]} : ${String(e)}`);
  }
}

class Metronome {
  private voulu = $state({ clic: lu('clic'), decompte: lu('decompte'), libre: lu('libre') });

  constructor() {
    // Un moteur neuf se tait déjà : on ne lui parle que de ce qui est allumé.
    const redire = (): void => {
      if (this.voulu.clic || this.voulu.decompte) this.dire();
    };
    magasin.auChangement(redire);
    redire();
  }
  /** Le clic bat pendant la lecture. */
  get clic(): boolean {
    return this.voulu.clic;
  }
  set clic(v: boolean) {
    this.mettre('clic', v);
    this.dire();
  }
  /** Lancer la lecture à l'arrêt compte d'abord une mesure. */
  get decompte(): boolean {
    return this.voulu.decompte;
  }
  set decompte(v: boolean) {
    this.mettre('decompte', v);
    this.dire();
  }
  /** REC libre : une note garde son avance ou son retard sur le pas. */
  get libre(): boolean {
    return this.voulu.libre;
  }
  set libre(v: boolean) {
    this.mettre('libre', v);
  }

  private mettre(quoi: Quoi, v: boolean): void {
    this.voulu[quoi] = v;
    garder(quoi, v);
  }
  private dire(): void {
    const { clic, decompte } = this.voulu;
    magasin.envoyer({ type: 'metronome', clic: clic ? 1 : 0, decompte: decompte ? 1 : 0, force: FORCE });
  }
}

export const metronome = new Metronome();
