// Où l'on est dans Sculpter : la page ouverte (une pour les instruments, une pour les kits, gardées avec le projet),
// la source qu'on tient pour la lier, et le réglage qu'elle montre. Le mode d'emploi : LISEZMOI.md.
//
//   sculpter.page               'essentiel' | 'source' | 'filtres' | 'mouvement' | 'effets' | 'fut'
//   sculpter.aller('filtres')
// Hors « Expert » (S213), il n'y a que L'essentiel, et le fût d'un kit : la page gardée attend qu'il revienne.
//   sculpter.prendre('lfo1')    la source en main : le prochain réglage touché la reçoit (sculpter.lier(cible))
import { type Json } from '../../../../../modele';
import { nouveauGeste } from '../../../../composants/grille';
import { poserFil } from '../../../../ecrans/modulation/fils';
import { placeDuFil } from '../../../../ecrans/modulation/lois';
import { atelier } from '../../../../etat/atelier.svelte';
import { Garde } from '../../../../etat/garder';
import { modes } from '../../../../etat/modes.svelte';
import { SCULPTER } from '../../../../textes/sculpter';
import { nomDeCible, nomDeSource } from './noms';

/** Les six pages : un dossier de pages/ chacune. */
export const PAGES = ['essentiel', 'source', 'filtres', 'mouvement', 'effets', 'fut'] as const;
export type Page = (typeof PAGES)[number];
/** Celles d'un instrument, et celles d'un kit, qui n'a ni oscillateurs ni filtres. */
const D_UN_INSTRUMENT: readonly Page[] = ['essentiel', 'source', 'filtres', 'mouvement', 'effets'];
const DU_KIT: readonly Page[] = ['essentiel', 'fut', 'mouvement', 'effets'];
/** Celles qui se montrent sans « Expert ». */
const AU_PLUS_SIMPLE: readonly Page[] = ['essentiel', 'fut'];
const unePage =
  (parmi: readonly Page[]) =>
  (v: Json): v is Page =>
    parmi.some((p) => p === v);

const montrable = (page: Page): Page => (modes.expert || AU_PLUS_SIMPLE.includes(page) ? page : 'essentiel');

/** La source qu'on tient. « x » et « y » : sous le doigt, pendant qu'on la glisse ; null : prise d'un clic. */
export interface EnMain {
  readonly source: string;
  readonly ou: { readonly x: number; readonly y: number } | null;
}

class Sculpter {
  // Les clés du projet : « sculpter.page » pour les quatre instruments, « sculpter.page.kit » pour les kits.
  private readonly instrument = new Garde<Page>('sculpter.page', 'essentiel', unePage(D_UN_INSTRUMENT));
  private readonly kit = new Garde<Page>('sculpter.page.kit', 'essentiel', unePage(DU_KIT));

  /** Une source qu'on a prise ici. */
  private prise = $state.raw<EnMain | null>(null);
  /** Une macro qu'on assigne d'ailleurs (modes/zones/son/macros.svelte.ts) : elle attend un réglage d'une page à l'autre,
   * et c'est elle qui se lie. « lacher » n'y touche pas. */
  macro = $state.raw<{ readonly source: string; readonly lier: (cible: string) => void } | null>(null);
  readonly enMain = $derived<EnMain | null>(
    this.prise ?? (this.macro === null ? null : { source: this.macro.source, ou: null }),
  );
  /** Le réglage que montre ce qu'on survole : la source qu'on glisse, une puce de « Ce qui bouge ». */
  vise = $state<string | null>(null);

  readonly page = $derived.by((): Page => montrable(atelier.kit ? this.kit.v : this.instrument.v));

  /** Ouvre une page ; rien, si cette piste ne l'a pas. Celle qu'« Expert » cache mène à L'essentiel. */
  aller(page: Page): void {
    this.lacher();
    if (!(atelier.kit ? DU_KIT : D_UN_INSTRUMENT).includes(page)) return;
    (atelier.kit ? this.kit : this.instrument).v = montrable(page);
  }

  /** Prend cette source : le prochain réglage touché la reçoit. La reprendre la lâche. */
  prendre(source: string): void {
    this.vise = null;
    this.prise = this.prise?.source === source ? null : { source, ou: null };
  }
  /** La source suit le doigt ; « cible » : le réglage qui est dessous. */
  glisser(source: string, x: number, y: number, cible: string | null): void {
    this.prise = { source, ou: { x, y } };
    this.vise = cible;
  }
  lacher(): void {
    this.prise = null;
    this.vise = null;
  }
  /** Lie la source qu'on tient à ce réglage : un fil neuf, d'une annulation. S'il y est déjà, on le dit. */
  lier(cible: string): void {
    const source = this.prise?.source;
    this.lacher();
    if (source === undefined) this.macro?.lier(cible);
    if (source === undefined) return;
    const tranche = atelier.piste;
    const son = atelier.projet.pistes[tranche]?.son;
    if (son === undefined) return;
    if (placeDuFil(son.fils, source, cible) !== null)
      atelier.annoncer(SCULPTER.bouge.deja(nomDeSource(source), nomDeCible(cible)));
    else if (poserFil(atelier, tranche, source, cible, nouveauGeste()) === null)
      atelier.annoncer(SCULPTER.bouge.pleine, true);
  }
}

export const sculpter = new Sculpter();

/** Le réglage sous ce point de l'écran, s'il se lie ; null : aucun. */
export function cibleSous(x: number, y: number): string | null {
  const e = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-cible]');
  return e?.dataset['cible'] ?? null;
}
