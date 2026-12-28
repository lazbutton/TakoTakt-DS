// Où l'on est dans SOUND : le groupe, sa page, la place de la chaîne, la famille qu'on parcourt. Rien du morceau : ce
// qu'on a choisi dans la page est bras.croix, le fût est futs.choisi. Rien ne se garde avec le morceau non plus : l'y noter
// au milieu d'un geste le couperait en deux « défaire ».
import { aUnKit, type Projet } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { futs } from '../../etat/futs.svelte';
import { bras } from '../etat.svelte';
import { PLACES } from './chaine';
import { groupeDe, type Groupe, type IdGroupe, type Lieu } from './groupes';

class Sound {
  /** Le groupe de chaque sorte : revenir d'un kit à un instrument retrouve le sien. */
  private choisis = $state.raw<{ readonly inst: IdGroupe; readonly kit: IdGroupe }>({ inst: 'main', kit: 'kit' });
  private pages = $state.raw<Readonly<Partial<Record<IdGroupe, number>>>>({});
  /** Par tranche. */
  private places = $state.raw<Readonly<Record<number, number>>>({});

  get kit(): boolean {
    return aUnKit(atelier.projet, atelier.piste);
  }
  get groupe(): Groupe {
    return groupeDe(this.kit, this.choisis[this.kit ? 'kit' : 'inst']);
  }
  get page(): number {
    return this.pages[this.groupe.id] ?? 0;
  }
  /** La place choisie de la chaîne de cette piste. */
  get place(): number {
    return this.places[atelier.piste] ?? 0;
  }
  set place(k: number) {
    this.places = { ...this.places, [atelier.piste]: Math.min(Math.max(k, 0), PLACES - 1) };
  }
  get lieu(): Lieu {
    return {
      tranche: atelier.piste,
      groupe: this.groupe.id,
      page: this.page,
      fut: futs.choisi,
      place: this.place,
    };
  }
  /** Va à ce groupe ; on y est déjà : sa page suivante, et la première après la dernière. */
  aller(g: Groupe): void {
    if (g.id === this.groupe.id) this.pages = { ...this.pages, [g.id]: (this.page + 1) % g.pages };
    else this.choisis = { ...this.choisis, [this.kit ? 'kit' : 'inst']: g.id };
    bras.croix = null;
  }
}
export const sound = new Sound();
/** Ce qu'on montre : ce qu'on essaie, sinon le morceau. */
export const montre = (): Projet => atelier.essai ?? atelier.projet;
