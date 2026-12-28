// TakoTakt Atelier : la vie de l'app, du côté de la page (S452) : ce que la coque lui dit (coque.ts, « La vie de l'app »),
// à qui cela va, et dans quel ordre.
//
//   derriere   l'interface d'abord, qui lâche ce que les doigts tiennent : ses derniers messages partent au moteur avant
//              qu'il ne s'endorme ; puis plus rien ne surveille le moteur ; puis le morceau s'enregistre.
//   devant     le moteur d'abord, dont le silence ne compte plus ; puis l'interface, qui se redessine.
//   memoire    l'interface, qui lâche ce qui se refait.
//   casque     l'interface, qui le dit une fois. Il peut se dire avant qu'elle ne soit là (la coque le dit dès qu'on la
//              suit) : il l'attend.
//
// Ce qui doit marcher quand la page est figée n'est pas ici : un appel, la veille, l'écran verrouillé sont au moteur et à
// la coque.
import type { MomentDeVie } from '../pont/api';
import type { Vie } from './coque';

export interface OptionsDeVie {
  vie: Vie;
  /** Le moteur cesse d'être surveillé, ou l'est de nouveau. */
  surveiller: (moment: MomentDeVie) => void;
  /** Enregistre le morceau s'il a changé. */
  garder: () => void;
}

export class VieDeLApp {
  private readonly suites: ((moment: MomentDeVie) => void)[] = [];
  /** Un casque s'est dit, et personne ne l'écoutait encore. */
  private casque = false;
  private nom: string | null = null;

  constructor(private readonly o: OptionsDeVie) {
    o.vie.suivre((moment) => this.vivre(moment));
  }

  /** Pour l'interface (Pont.vie) ; rend de quoi ne plus suivre. */
  suivre(suite: (moment: MomentDeVie) => void): () => void {
    this.suites.push(suite);
    if (this.casque) {
      this.casque = false;
      suite('casque');
    }
    return () => {
      const i = this.suites.indexOf(suite);
      if (i >= 0) this.suites.splice(i, 1);
    };
  }

  /** Le nom du morceau ouvert : il ne se redit que s'il change. */
  titre(nom: string): void {
    if (nom === this.nom) return;
    this.nom = nom;
    this.o.vie.titre(nom);
  }

  private vivre(moment: MomentDeVie): void {
    if (moment === 'devant') this.o.surveiller(moment);
    if (moment === 'casque' && this.suites.length === 0) this.casque = true;
    for (const suite of [...this.suites]) {
      try {
        suite(moment);
      } catch (e) {
        // Un écran qui échoue n'empêche pas le morceau de s'enregistrer.
        console.error(`la vie de l'app, ${moment}`, e);
      }
    }
    if (moment !== 'derriere') return;
    this.o.surveiller(moment);
    // Derrière, le système peut fermer l'app sans prévenir : c'est maintenant ou jamais.
    this.o.garder();
  }
}
