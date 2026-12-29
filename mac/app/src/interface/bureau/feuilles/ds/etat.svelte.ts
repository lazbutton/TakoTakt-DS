// Le morceau qu'on destine à la DS : lequel, et ses cinq bras. Rien ne s'en écrit au morceau. Celui qui est ouvert se suit :
// on le change, l'écran le dit ; un autre se lit de son fichier, sans s'ouvrir.
import { choixDOffice, lireProjet, versDs, type ChoixDs, type Projet, type VersDs } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { COQUE } from '../../../textes/coque';
import { asseoir, changerLaVariation, changerLeFut, encore, type Candidat } from '../../ds/choisir';
import { dOffice } from '../../ds/devenir';
import { bureau } from '../../etat.svelte';

export const FEUILLE_DS = 'ds';

class VersLaDs {
  /** Un morceau lu de son fichier ; null : celui qui est ouvert. */
  private lu = $state.raw<{ readonly chemin: string; readonly nom: string; readonly projet: Projet } | null>(null);
  /** Ce qu'on a choisi ; null : ce qu'on propose. */
  private voulu = $state.raw<ChoixDs | null>(null);
  private tour = 0;

  readonly projet: Projet = $derived(this.lu?.projet ?? atelier.projet);
  readonly nom: string = $derived(this.lu?.nom ?? atelier.titre);
  readonly chemin: string | null = $derived(this.lu?.chemin ?? atelier.fichier?.chemin ?? null);
  readonly choix: ChoixDs = $derived(this.voulu === null ? choixDOffice(this.projet) : encore(this.projet, this.voulu));
  readonly devient: VersDs = $derived(this.voulu === null ? dOffice(this.projet) : versDs(this.projet, this.choix));

  /** Montre ce qu'il devient, avant que rien ne parte. « chemin » null : le morceau ouvert. */
  async montrer(chemin: string | null, nom: string): Promise<void> {
    const moi = ++this.tour;
    if (chemin === null || chemin === atelier.fichier?.chemin) this.lu = null;
    else {
      const r = await window.atelier.fichiers.regarder(chemin);
      if (moi !== this.tour) return;
      if (!r.ok) return void (r.raison === 'annule' || atelier.annoncer(COQUE.fichiers[r.raison], true));
      try {
        this.lu = { chemin, nom, projet: lireProjet(r.texte) };
      } catch (e) {
        console.warn(`${nom} : ${String(e)}`);
        return atelier.annoncer(COQUE.fichiers.illisible, true);
      }
    }
    this.voulu = null;
    if (bureau.feuille !== FEUILLE_DS) bureau.ouvrir(FEUILLE_DS);
  }
  asseoir(place: number, c: Candidat | null): void {
    this.voulu = asseoir(this.projet, this.choix, place, c);
  }
  varier(place: number, variation: number): void {
    this.voulu = changerLaVariation(this.choix, place, variation);
  }
  changerLeFut(rang: number): void {
    this.voulu = changerLeFut(this.choix, rang);
  }
}
export const versLaDs = new VersLaDs();
