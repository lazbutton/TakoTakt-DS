// L'accord qu'on règle : lequel (celui de l'établi et de l'iPhone, gardé avec le morceau), s'il se choisit dans la tonalité
// ou parmi tous, et le poteau qui dit où aller ensuite. À l'arrêt, ce qu'on choisit s'entend.
import { dire } from '../../bras/chords/dire';
import { enchainer } from '../../bras/chords/enchainer';
import { couleurDe, degreDe, fondamentaleDe, lAccord, lesDegres, poser, qualiteDe } from '../../bras/chords/loi';
import { choisir, rangChoisi } from '../../etabli/sections/compose/chords/accords';
import { atelier } from '../../etat/atelier.svelte';
import type { Operation } from '../../../modele';
import { bureau } from '../etat.svelte';

class Accord {
  /** Un degré vient d'être posé : le dessin dit où aller ensuite. */
  poteau = $state(false);
  /** Ce qu'on a demandé pour cet accord-là ; ailleurs, d'après ce qu'il est. */
  private demande = $state.raw<{ readonly rang: number; readonly tous: boolean } | null>(null);

  /** ANY CHORD : les douze fondamentales, les trente et une sortes. D'office pour un accord que la tonalité n'a pas. */
  get tous(): boolean {
    const rang = rangChoisi();
    if (this.demande?.rang === rang) return this.demande.tous;
    const p = atelier.projet;
    const a = lAccord(p, rang);
    const d = degreDe(p, a);
    return d < 0 || lesDegres(p, couleurDe(qualiteDe(a)))[d]?.qualite !== qualiteDe(a);
  }
  set tous(tous: boolean) {
    this.demande = { rang: rangChoisi(), tous };
    this.poteau = false;
  }
  choisir(rang: number, poteau = false): void {
    bureau.croix = null;
    this.poteau = poteau;
    this.demande = null;
    if (rang === rangChoisi()) dire();
    else choisir(rang);
  }
  /** Écrit cet accord à cette place, l'ouvre et le fait entendre. « tous » : on reste parmi tous les accords. */
  poser(rang: number, fondamentale: number, qualite: number, { poteau = false, tous = false } = {}): void {
    const p = atelier.projet;
    const a = lAccord(p, rang);
    const deja = fondamentaleDe(a) === fondamentale && qualiteDe(a) === qualite;
    if (!deja) atelier.faire(poser(rang, fondamentale, qualite));
    this.choisir(rang, poteau);
    this.demande = { rang, tous };
  }
  /** LINK : l'accord choisi rejoint celui d'avant, et l'on passe au suivant. */
  lier(): void {
    enchainer();
    bureau.croix = null;
    this.poteau = false;
    this.demande = null;
  }
  deplacer(vers: number): void {
    const o: Operation = { op: 'deplacer_accord', de: rangChoisi(), vers };
    atelier.faire(o);
    this.choisir(vers);
  }
}
export const accord = new Accord();
