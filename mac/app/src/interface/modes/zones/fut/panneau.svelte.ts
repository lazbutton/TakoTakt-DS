// Le panneau d'un fût, sans écran (S312) : glisser sur la carte, passer au son d'à côté, varier, garder, tourner une des
// huit molettes pour le fût ou pour la seule frappe tenue. Tout passe par les opérations de modele/futs/ : un geste, une
// annulation. Le mode d'emploi : LISEZMOI.md.
//
// Le niveau : glisser et varier gardent celui que le fût avait (niveler, modele/futs/niveau.ts). L'énergie d'un mélange ne
// se devine pas (un filtre, une onde y basculent d'un voisin à l'autre) : il se pose quand le moteur l'a dite, une image ou
// deux plus tard, tout de suite à son niveau.
import { reglage, versNorme, type IdReglage } from '../../../../gen/registre';
import {
  cibleDuFut,
  ecartPourLaPlace,
  ecartSurLaCarte,
  joueTelQuel,
  joueUnSample,
  placeDuFut,
  prendreUnFut,
  futAGarder,
  sansLesHuit,
  niveler,
  sonALaPlace,
  sonDuFut,
  sonVoisin,
  valeurParmi,
  varierUnFut,
  verrousDeLaFrappe,
  reglagesDeLaFrappe,
  HUIT_DU_FUT,
  montrePar,
  type Fut,
  type Operation,
  type RangDesHuit,
  type Reglages,
  type SonDeFut,
  type Voisin,
} from '../../../../modele';
import { nouveauGeste } from '../../../composants/grille';
import { kitDe, passerEnCouches } from '../../../ecrans/batterie/fut';
import { garderUnFut, lireMesFuts, type FutGarde } from '../../../ecrans/batterie/miens';
import { stockage, type Rangement } from '../../../ecrans/sonotheque/miens';
import { atelier } from '../../../etat/atelier.svelte';
import { futs } from '../../../etat/futs.svelte';
import { lieux } from '../../../etat/lieux.svelte';
import { ondes } from '../../../etat/ondes.svelte';
import { FUTS_PANNEAU as T } from '../../../textes/futs-panneau';

/** Lâché aussi près d'un son, c'est lui. */
const TOUT_PRES = 0.045;
/** À l'arrêt, un glissé refait entendre le fût à cet écart, en ms. */
const REDIRE = 130;
/** Une onde ne sert ici qu'à son énergie. */
const COLONNES = 8;

/** Un mélange qui attend que le moteur dise son énergie. */
interface Attendu {
  readonly tranche: number;
  readonly fut: number;
  readonly geste: number;
  readonly son: SonDeFut;
  /** L'énergie à lui donner. */
  readonly visee: number;
  readonly variation: boolean;
}
export class Panneau {
  private readonly rangement: Rangement;
  private gardes = $state.raw<readonly FutGarde[]>([]);
  /** Celui dont le moteur calcule l'onde, et le dernier demandé depuis : le son suit le doigt de deux calculs au plus. */
  private attendus = $state.raw<readonly Attendu[]>([]);
  /** Un mélange n'est pas encore posé. */
  readonly attend = $derived.by(() => this.attendus.length > 0);
  /** Le fût tel qu'on l'a laissé : s'il a changé sans nous (une annulation), ce qui attendait ne se pose plus. */
  private laisse: Fut | null = null;
  /** L'énergie que ce geste garde ; null : on ne la connaît pas, chaque son vient à son niveau. */
  private tenu: { readonly geste: number; readonly energie: number | null } | null = null;
  /** L'énergie que garde une suite de ‹ › : un son au bout de son volume ne fait pas descendre les suivants. */
  private suite: { readonly energie: number; readonly posee: Reglages } | null = null;
  private derniereFrappe = -Infinity;
  /** D'où partent les variations de ce fût, et la dernière posée. */
  private souche: { readonly origine: SonDeFut; posee: Reglages } | null = null;
  private graine = 0;

  constructor(rangement: Rangement = stockage()) {
    this.rangement = rangement;
    this.relire();
  }
  relire(): void {
    this.gardes = lireMesFuts(this.rangement);
  }

  // --- Ce qu'on voit ------------------------------------------------------------------------------------------

  private get tranche(): number {
    return atelier.piste;
  }
  readonly fut = $derived.by((): Fut => kitDe(atelier.projet, atelier.piste).futs[futs.choisi] ?? VIDE);
  /** Celui qu'on écoute de la molette du MiniLab, avant de le garder, se nomme et se place déjà. */
  readonly son = $derived.by(() => sonDuFut(atelier.essai ?? atelier.projet, atelier.piste, futs.choisi));
  /** Où il est sur la carte. */
  readonly place = $derived.by(() => placeDuFut(atelier.essai ?? atelier.projet, atelier.piste, futs.choisi));
  /** Ceux qu'on a gardés pour ce fût. */
  readonly miens = $derived.by(() => this.gardes.filter((s) => s.fut === futs.choisi));
  /** Ceux qui se mêlent à leurs voisins : un sample ne se mêle pas, on le prend par ‹ ›, ou en se posant sur lui. */
  private readonly aMeler = $derived.by(() => this.miens.filter((s) => s.echantillon === undefined));
  /** Ce qui fait le son qu'on entend. */
  readonly parts = $derived.by((): readonly Voisin[] => this.sonLa(this.place.x, this.place.y)?.parts ?? []);
  /** Le pas de la frappe tenue, sur ce fût ; null : aucune. */
  readonly tenue = $derived.by((): number | null => {
    const t = lieux.pasTenu;
    const p = t === null || t.rangee !== futs.choisi ? undefined : this.fut.frappes[t.pas];
    return t !== null && p !== undefined && valeurParmi(p.reglages, reglage('frappe.actif')) !== 0 ? t.pas : null;
  });
  /** Ce que jouent le fût, ou la frappe tenue. */
  readonly reglages = $derived.by((): Reglages =>
    this.tenue === null ? this.fut.reglages : reglagesDeLaFrappe(this.fut, futs.choisi, this.tenue),
  );
  readonly verrous = $derived.by((): Reglages =>
    this.tenue === null ? {} : verrousDeLaFrappe(this.fut, futs.choisi, this.tenue),
  );

  // --- La carte -----------------------------------------------------------------------------------------------

  /** Ce qu'on entend à cette place : un sample gardé, si l'on est tout près ; sinon ce que font ses voisins. */
  private sonLa(x: number, y: number): ReturnType<typeof sonALaPlace> {
    const sample = this.miens.find((s) => s.echantillon !== undefined && ecartSurLaCarte(s, { x, y }) < TOUT_PRES);
    if (sample !== undefined) return { son: sample, parts: [{ son: sample, part: 1 }] };
    return sonALaPlace(futs.choisi, x, y, this.aMeler);
  }
  /** On est là sur la carte. */
  glisser(x: number, y: number, geste: number): void {
    const la = this.sonLa(borne(x), borne(y));
    if (la !== null) this.poser(la.son, geste, this.energieDuGeste(geste), la.parts.length === 1);
  }
  /** Là où l'on en est, ce qui attend encore compris. */
  private get ici(): { readonly x: number; readonly y: number } {
    return this.attendus.at(-1)?.son ?? this.place;
  }
  /** Le doigt se lève : tout près d'un son, c'est lui. */
  lacher(geste: number): void {
    const { ici } = this;
    const parts = this.sonLa(ici.x, ici.y)?.parts ?? [];
    const [proche] = [...parts].sort((a, b) => ecartSurLaCarte(a.son, ici) - ecartSurLaCarte(b.son, ici));
    if (proche !== undefined && parts.length > 1 && ecartSurLaCarte(proche.son, ici) < TOUT_PRES)
      this.poser(proche.son, geste, this.energieDuGeste(geste), true);
    this.tenu = null;
    this.entendre(true);
  }
  /** Au clavier : d'un pas dans ce sens. */
  avancer(dx: number, dy: number, geste: number): void {
    this.glisser(this.ici.x + dx, this.ici.y + dy, geste);
  }

  /** Celle que le fût avait quand ce geste a commencé. */
  private energieDuGeste(geste: number): number | null {
    if (this.tenu?.geste !== geste) this.tenu = { geste, energie: this.energieDe(this.fut.reglages) || null };
    return this.tenu.energie;
  }
  /** Pose ce son en gardant les molettes, et le niveau « visee » ; null : le sien. « mesure » : son énergie est connue. */
  private poser(son: SonDeFut, geste: number, visee: number | null, mesure: boolean, variation = false): void {
    if (visee === null || mesure || !atelier.magasin.pret) {
      this.attendus = [];
      this.prendre(son, visee === null || !mesure ? son.reglages : niveler(son.reglages, son.energie, visee), geste);
      return;
    }
    if (this.attendus.length === 0) this.laisse = this.fut;
    const a: Attendu = { tranche: this.tranche, fut: futs.choisi, geste, son, visee, variation };
    this.attendus = [...this.attendus.slice(0, 1), a];
  }
  private prendre(son: SonDeFut, reglages: Reglages, geste: number, garderLesHuit = true): void {
    const [tranche, fut] = [this.tranche, futs.choisi];
    atelier.faire(prendreUnFut(atelier.projet, tranche, fut, { ...son, reglages }, { garderLesHuit }), geste);
    this.laisse = this.fut;
    this.entendre(false);
  }

  /** À appeler dans un $effect : ce que le moteur a mesuré se pose. */
  niveler(): void {
    const l = this.attendus;
    if (l.length === 0) return;
    if (this.fut !== this.laisse || l.some((a) => a.tranche !== this.tranche || a.fut !== futs.choisi)) {
      this.attendus = [];
      return;
    }
    const [a] = l;
    const onde = a && ondes.de(a.fut, a.son.reglages, { force: 127, colonnes: COLONNES, tranche: a.tranche });
    if (a === undefined || onde === null || onde === undefined) return;
    this.attendus = l.slice(1);
    this.prendre(a.son, niveler(a.son.reglages, onde.energie, a.visee), a.geste);
    // Une variation remise à son niveau reste cette variation : la suivante part toujours du son d'origine.
    if (a.variation && this.souche !== null) this.souche.posee = this.fut.reglages;
  }

  /** À l'arrêt, le fût se fait entendre ; en lecture, la boucle le joue. */
  private entendre(toujours: boolean): void {
    if (atelier.joue || !atelier.kit) return;
    const t = performance.now();
    if (!toujours && t - this.derniereFrappe < REDIRE) return;
    this.derniereFrappe = t;
    futs.toucher(futs.choisi, { entendre: true });
  }

  // --- À côté, varier, garder -----------------------------------------------------------------------------------

  /** ‹ et › : le son d'à côté, ses molettes au repos, au niveau que le fût avait. */
  voisin(sens: 1 | -1): void {
    const { reglages } = this.fut;
    const energie = this.suite?.posee === reglages ? this.suite.energie : this.energieDe(reglages);
    const son = sonVoisin(atelier.projet, this.tranche, futs.choisi, sens, this.miens);
    this.attendus = [];
    this.prendre(son, energie > 0 ? niveler(son.reglages, son.energie, energie) : son.reglages, nouveauGeste(), false);
    this.suite = { energie, posee: this.fut.reglages };
  }

  varier(): void {
    const { reglages } = this.fut;
    if (this.souche?.posee !== reglages) {
      const { x, y } = this.place;
      const energie = this.energieDe(reglages);
      this.souche = { origine: { ...this.son, fut: futs.choisi, x, y, reglages, energie }, posee: reglages };
    }
    const { origine } = this.souche;
    const varie = sansLesHuit(varierUnFut(futs.choisi, origine.reglages, ++this.graine));
    this.poser(
      { ...origine, sorte: joueUnSample(varie) ? 'sample' : 'mele', de: '', reglages: varie },
      nouveauGeste(),
      origine.energie || null,
      false,
      true,
    );
    // Posée tout de suite, si le moteur n'est pas là ; sinon, niveler() le note.
    if (this.attendus.length === 0) this.souche.posee = this.fut.reglages;
  }
  /** Ce que rend ce fût, ses molettes au repos ; 0 : on ne le sait pas encore. */
  private energieDe(reglages: Reglages): number {
    const d = { force: 127, colonnes: COLONNES, place: 'panneau énergie', tranche: this.tranche };
    const onde = ondes.de(futs.choisi, sansLesHuit(reglages), d);
    return onde?.juste === true ? onde.energie : 0;
  }
  /** À appeler dans un $effect : l'énergie du fût qu'on regarde est là quand on le varie ou qu'on le garde. */
  preparer(): void {
    this.energieDe(this.fut.reglages);
  }

  /** « Keep » : ce qu'on entend, ses molettes comprises, à sa place sur la carte. */
  garder(): void {
    const { x, y } = this.placeLibre();
    const son = futAGarder(this.fut.reglages, this.fut.echantillon);
    const energie = this.energieDe(this.fut.reglages) || (this.parts[0]?.son.energie ?? 0);
    try {
      const g = garderUnFut(this.rangement, { ...this.son, fut: futs.choisi, x, y, energie, ...son });
      this.relire();
      atelier.annoncer(T.garde(g.nom));
    } catch (e) {
      console.warn(String(e));
      atelier.annoncer(T.plein, true);
    }
  }
  /** Près de là où il est, là où aucun autre ne se touche. */
  private placeLibre(): { x: number; y: number } {
    const { x, y } = this.place;
    const l = [...(this.sonLa(x, y)?.parts ?? []).map((p) => p.son), ...this.miens];
    for (let k = 0; k < 40; k++) {
      const [r, a] = [0.02 * Math.sqrt(k), 2.4 * k];
      const la = { x: borne(x + r * Math.cos(a)), y: borne(y + (r / 0.55) * Math.sin(a)) };
      if (l.every((s) => ecartSurLaCarte(s, la) >= TOUT_PRES)) return la;
    }
    return { x, y };
  }

  // --- Les huit molettes ----------------------------------------------------------------------------------------

  /** La molette « rang » est tournée jusqu'à cette valeur de ce qu'elle montre (montrePar ; sinon, de son écart). */
  tourner(rang: RangDesHuit, valeur: number, geste: number): void {
    const [tranche, f] = [this.tranche, futs.choisi];
    if (joueTelQuel(this.fut.reglages)) {
      // Un son de la DS joué tel quel les ignore : il passe en couches, dans la même annulation.
      atelier.faire(passerEnCouches(tranche, f, this.fut.reglages), geste);
      atelier.annoncer(T.enCouches);
    }
    const id = reglageMontre(this.reglages, rang);
    const ecart =
      id === HUIT_DU_FUT[rang] ? valeur : ecartPourLaPlace(this.reglages, rang, versNorme(reglage(id), valeur));
    this.ecrire(rang, ecart, geste);
  }
  /** Un double-clic : la valeur du son ; sur une frappe tenue, celle du fût. */
  rendre(rang: RangDesHuit): void {
    this.ecrire(rang, null, nouveauGeste());
  }
  private ecrire(rang: RangDesHuit, valeur: number | null, geste: number): void {
    const [tranche, f, id] = [this.tranche, futs.choisi, HUIT_DU_FUT[rang]];
    const o: Operation =
      this.tenue === null
        ? { op: 'regler', adresse: { tranche, rang: f, id }, valeur }
        : { op: 'verrouiller', tranche, pas: f * PAS + this.tenue, cible: cibleDuFut(id, f), valeur };
    atelier.faire(o, geste);
  }
}

const PAS = 64;
const VIDE: Fut = { reglages: {}, frappes: [] };
const borne = (v: number): number => Math.min(Math.max(v, 0), 1);

/** Le réglage dont une molette porte la jauge : celui dont elle montre le résultat. Tune, Tone et Decay tournent autour de
 * leur milieu : leur écart. */
export function reglageMontre(r: Reglages, rang: RangDesHuit): IdReglage {
  return rang === 0 || rang === 1 || rang === 5 ? HUIT_DU_FUT[rang] : (montrePar(r, rang) ?? HUIT_DU_FUT[rang]);
}

export const panneau = new Panneau();
