// Ce que vient de faire le dernier geste aux autres sections, le temps qu'on le lise : jusqu'au geste d'après, ou qu'on aille
// ailleurs. Les mots sont dans dire.ts ; qui écrit le note ici (../../compo/etat.svelte.ts).
import type { Efface } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { compose } from '../etat.svelte';
import { RIEN_DE_FAIT, type Fait } from './dire';
import type { Ecrit } from './ecrire';

interface Note extends Fait {
  readonly tranche: number;
  readonly section: number;
  readonly numero: number;
  /** Les bras et les scènes qu'il a laissés : un autre geste, ou un « défaire », et ce n'est plus vrai. */
  readonly pistes: object;
  readonly scenes: object;
}
const ensemble = (a: readonly number[], b: readonly number[]): readonly number[] =>
  [...new Set([...a, ...b])].sort((x, y) => x - y);

class Avis {
  private note = $state.raw<Note | null>(null);

  /** Pour la section et le bras qu'on regarde ; null : rien. */
  readonly ici = $derived.by((): Fait | null => {
    const { note: n } = this;
    if (n === null || n.tranche !== atelier.piste || n.section !== compose.section) return null;
    const { pistes, morceau } = atelier.projet;
    return n.pistes === pistes && n.scenes === morceau.scenes ? n : null;
  });
  /** Tout un geste compte : ce que son premier mouvement a fait se lit encore au dernier. */
  private ajouter(section: number, tranche: number, numero: number, f: Fait): void {
    const { note: n } = this;
    const a = n?.numero === numero && n.section === section && n.tranche === tranche ? n : RIEN_DE_FAIT;
    const { pistes, morceau } = atelier.projet;
    this.note = {
      tranche,
      section,
      numero,
      pistes,
      scenes: morceau.scenes,
      neuf: a.neuf || f.neuf,
      avec: ensemble(a.avec, f.avec),
      recouvre: ensemble(a.recouvre, f.recouvre),
      attendaient: ensemble(a.attendaient, f.attendaient),
      rallume: a.rallume || f.rallume,
      longueur: f.longueur ?? a.longueur,
    };
  }
  ecrit(
    section: number,
    tranche: number,
    numero: number,
    e: Pick<Ecrit, 'mise' | 'allume' | 'avec' | 'recouvre' | 'attendaient'>,
  ): void {
    const { avec, recouvre, attendaient, mise, allume } = e;
    this.ajouter(section, tranche, numero, {
      avec,
      recouvre,
      attendaient,
      neuf: mise.length > 0,
      rallume: allume.length > 0,
      longueur: null,
    });
  }
  /** Un motif qu'on n'entendait pas s'est effacé ; rien à dire sinon. « avec » : ce qui change aussi et s'entend, pour que la
   * ligne ne le cache pas. */
  efface(section: number, tranche: number, numero: number, e: Efface, avec: readonly number[]): void {
    if (e.recouvre.length + e.attendaient.length > 0)
      this.ajouter(section, tranche, numero, { ...RIEN_DE_FAIT, ...e, avec });
  }
  /** La phrase a changé de longueur, dans toutes les sections ; « avec » : celles qui ne s'entendent plus pareil. Ce qui vaut
   * d'un bout à l'autre du geste est ce qu'il a fait en dernier. */
  allonge(
    section: number,
    tranche: number,
    numero: number,
    pas: number,
    avec: readonly number[],
    efface: Efface,
  ): void {
    if (this.note?.numero === numero) this.note = null;
    this.ajouter(section, tranche, numero, { ...RIEN_DE_FAIT, avec, ...efface, longueur: { pas, refuse: false } });
  }
  refuse(section: number, tranche: number, numero: number, pas: number): void {
    this.ajouter(section, tranche, numero, { ...RIEN_DE_FAIT, longueur: { pas, refuse: true } });
  }
  /** Le geste est revenu d'où il était parti. */
  oublier(numero: number): void {
    if (this.note?.numero === numero) this.note = null;
  }
}
export const avis = new Avis();
