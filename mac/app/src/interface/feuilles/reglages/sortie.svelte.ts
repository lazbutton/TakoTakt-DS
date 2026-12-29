// La sortie son choisie : gardée d'une ouverture à l'autre, redite à chaque moteur neuf, et quand la
// carte choisie revient. Le moteur ne la connaît que le temps de sa vie.
import { ERREURS } from '../../../gen/protocole';
import { magasin } from '../../etat/magasin.svelte';
import { lireChoix, parDefaut, presente, type Choix } from './ecriture';

const CLE = 'atelier.sortie';
const rangement = typeof localStorage === 'undefined' ? null : localStorage;

class SortieSon {
  choix = $state.raw<Choix>(lireChoix(rangement?.getItem(CLE) ?? null));
  /** La dernière demande a été refusée. */
  refusee = $state(false);
  /** La carte choisie était là à la dernière liste : la redire ne sert à rien. */
  private presente = false;
  /** Le choix d'avant une demande sans réponse encore. */
  private avant: Choix | null = null;
  /** La fenêtre des réglages montre la liste : un moteur neuf doit la redonner. */
  montree = false;

  brancher(): void {
    magasin.auChangement(() => {
      this.presente = false;
      this.avant = null;
      // Au choix du système et fenêtre fermée, rien à demander : le projet part le premier.
      if (magasin.pret && (this.montree || !parDefaut(this.choix))) magasin.envoyer({ type: 'sorties_lire' });
    });
    magasin.entendre((m) => {
      if (m.type === 'erreur' && m.code === ERREURS.sortie && this.avant !== null) {
        this.garder(this.avant);
        this.avant = null;
        this.refusee = true;
      } else if (m.type === 'sorties') {
        this.avant = null;
        const la = presente(this.choix, m.liste);
        const revenue = la && !this.presente;
        this.presente = la;
        if (revenue && !parDefaut(this.choix)) this.dire();
      }
    });
  }

  /** Un écran montre la liste : il la demande, et un moteur neuf la redonnera. Rend de quoi la quitter. */
  regarder(): () => void {
    this.montree = true;
    if (magasin.pret) magasin.envoyer({ type: 'sorties_lire' });
    return () => (this.montree = false);
  }

  /** Choisit, et le dit au moteur. */
  choisir(choix: Choix): void {
    this.avant ??= this.choix;
    this.refusee = false;
    this.presente = true;
    this.garder(choix);
    this.dire();
  }

  private garder(choix: Choix): void {
    this.choix = choix;
    rangement?.setItem(CLE, JSON.stringify(choix));
  }
  private dire(): void {
    const { id, frequence, bloc } = this.choix;
    magasin.envoyer({ type: 'sortie', id, frequence, bloc });
  }
}

export const sortie = new SortieSon();
