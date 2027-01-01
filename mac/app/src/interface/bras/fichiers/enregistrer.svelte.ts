// REC SAMPLE sous un doigt : la prise (../../ecrans/prise/, la même que sur le Mac) devant les lois de FILES. SAMPLE, DRUM, LOOP
// et CHOP la rangent dans Samples et la donnent au bras, d'un seul « défaire » ; elle reste là tant qu'on n'en fait pas une
// autre, et la donner autrement remplace ce qu'on vient d'en faire. Le morceau ne s'arrête jamais.
import { untrack } from 'svelte';

import { estUneBoucle, aUnKit, aUnePiste, nomDeLaPiste } from '../../../modele';
import type { SonAMoi } from '../../../pont/api';
import { cretes } from '../../ecrans/prise/loi';
import { prise, type Faite } from '../../ecrans/prise/prise.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { entree } from '../../etat/entree.svelte';
import { PRISE as T } from '../../textes/prise';
import { bras } from '../etat.svelte';
import { fichiers } from './fichiers.svelte';

export const ENREGISTRER = 'enregistrer';
/** Ce qu'un bras fait d'une prise : un instrument, ou le fût choisi d'un kit ; une boucle ; coupée à ses coups. */
export type Devenir = 'son' | 'boucle' | 'decoupe';
/** Les colonnes du ruban. */
export const COLONNES = 56;
/** La force à l'écran, de 0 à 1 : en décibels, pour qu'un son doux se voie sans avoir l'air fort. */
export const haute = (x: number): number => Math.min(Math.max((20 * Math.log10(Math.max(x, 1e-6)) + 54) / 54, 0.03), 1);
const PLAT: readonly number[] = Array.from({ length: COLONNES }, () => 0.03);

class Enregistreur {
  /** Ce qui entre : le présent à droite ; une prise comptée, elle, emplit le ruban de gauche à droite. */
  ruban = $state.raw(PLAT);
  /** Ce que le bras en a fait, tant que c'est encore cette prise, taillée ainsi. */
  private donnee = $state.raw<{ readonly quoi: Devenir; readonly de: Faite; readonly bouts: unknown } | null>(null);
  /** On la range, ou un bras la prend. */
  occupe = $state(false);
  private dessinee: { readonly de: Faite; readonly forme: readonly number[] } | null = null;

  /** Depuis FILES, pour le même bras, ou un de plus. */
  ouvrir(): void {
    bras.ouvrir(ENREGISTRER);
  }
  /** La liste ; ce qui s'enregistrait s'arrête, et se garde. */
  revenir(): void {
    this.cesser();
    bras.ouvrir('fichiers');
  }
  finir(): void {
    this.cesser();
    if (this.fait !== null) prise.garder();
    bras.fermer();
  }
  private cesser(): void {
    if (prise.etat === 'attend' || prise.etat === 'enregistre') prise.arreter();
  }
  basculer(): void {
    if (prise.etat === 'repos') prise.commencer();
    else if (prise.etat !== 'prete') prise.arreter();
  }

  /** Une prise irait à un fût : le bras choisi est un vrai kit. */
  get auFut(): boolean {
    const [p, t] = [atelier.projet, atelier.piste];
    return !fichiers.neuf && aUnePiste(p, t) && aUnKit(p, t) && !estUneBoucle(p, t);
  }
  get fait(): Devenir | null {
    const d = this.donnee;
    return d !== null && d.de === prise.faite && d.bouts === prise.bouts ? d.quoi : null;
  }
  /** L'onde de la prise, d'un bout à l'autre, à son vrai niveau. */
  get forme(): readonly number[] {
    const f = prise.faite;
    if (f === null) return this.ruban;
    if (this.dessinee?.de !== f) this.dessinee = { de: f, forme: cretes(f.sons, COLONNES).map(haute) };
    return this.dessinee.forme;
  }

  private async ranger(): Promise<SonAMoi | null> {
    const o = prise.faite?.origine;
    const x = await prise.ranger(typeof o === 'number' ? nomDeLaPiste(atelier.projet, o) || T.nom : T.nom);
    if (x !== null) await fichiers.relire();
    return x;
  }
  /** Le bras la prend ainsi. */
  async donner(quoi: Devenir): Promise<void> {
    const [de, { bouts }] = [prise.faite, prise];
    if (this.occupe || de === null) return;
    this.occupe = true;
    try {
      const x = await this.ranger();
      if (x === null) return;
      // Une prise est un sample ; comme boucle, elle passe par la loi de LOOPS.
      const sien: SonAMoi = quoi === 'boucle' ? { ...x, sorte: 'boucle' } : x;
      if (await fichiers.donner(sien, atelier.piste, fichiers.neuf, quoi === 'decoupe' ? 'decoupe' : 'entier'))
        this.donnee = { quoi, de, bouts };
    } finally {
      this.occupe = false;
    }
  }
  /** KEEP : elle est dans la liste, et l'on y va. */
  async garder(): Promise<void> {
    if (this.occupe) return;
    this.occupe = true;
    try {
      const x = await this.ranger();
      if (x === null) return;
      prise.garder();
      fichiers.montrer(x);
      bras.ouvrir('fichiers');
    } finally {
      this.occupe = false;
    }
  }
  /** AGAIN : on en fait une autre. Donnée à un bras, son fichier reste ; sinon il s'en va avec elle. */
  encore(): void {
    if (this.fait === null) void prise.jeter();
    else prise.garder();
    this.ruban = PLAT;
  }

  /** Un relevé de plus de ce qui entre. */
  entendre(): void {
    const v = haute(entree.niveau);
    const { etat, secondes, duree } = entree;
    if (etat !== 'enregistre' || duree <= 0) {
      this.ruban = [...this.ruban.slice(1), v];
      return;
    }
    const la = Math.min(Math.floor((secondes / duree) * COLONNES), COLONNES - 1);
    this.ruban = this.ruban.map((x, i) => (i > la ? 0.03 : i === la ? Math.max(x, v) : x));
  }
}
export const enregistreur = new Enregistreur();

$effect.root(() => {
  // Le micro n'écoute que le temps qu'il faut : l'écran ouvert, sur MIC, et pas encore de prise.
  const ecoute = $derived(bras.feuille === ENREGISTRER && prise.origine === 'entree' && prise.faite === null);
  $effect(() => {
    if (!ecoute) return;
    untrack(() => void entree.ouvrir());
    const releve = setInterval(() => enregistreur.entendre(), 33);
    return () => {
      clearInterval(releve);
      untrack(() => {
        entree.fermer();
        enregistreur.ruban = PLAT;
      });
    };
  });
});
