// Le panneau d'un fût, sans écran (S312) : glisser sur la carte, passer au son d'à côté, varier, garder, tourner une des
// huit molettes pour le fût ou pour la seule frappe tenue. Tout passe par les opérations de modele/futs/ : un geste, une
// annulation. Le mode d'emploi : LISEZMOI.md.
//
// Le niveau : entre deux sons, le modèle dit l'énergie visée ; celle que rend le moteur arrive avec l'onde, et le volume se
// corrige dans le même geste. Le rapport du dernier point sert au suivant : le niveau ne saute pas en attendant.
import { reglage, versNorme, type IdReglage } from '../../../../gen/registre';
import {
  cibleDuFut,
  ecartPourLaPlace,
  ecartSurLaCarte,
  joueTelQuel,
  joueUnSample,
  menerLesHuit,
  placeDuFut,
  prendreUnFut,
  sansLesHuit,
  sonALaPlace,
  sonDuFut,
  sonVoisin,
  SUR_LUI,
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
import { cleDuSample, ondes } from '../../../etat/ondes.svelte';
import { FUTS_PANNEAU as T } from '../../../textes/futs-panneau';

/** Lâché aussi près d'un son, c'est lui. */
const TOUT_PRES = 0.045;
/** À l'arrêt, un glissé refait entendre le fût à cet écart, en ms. */
const REDIRE = 130;
/** Une onde ne sert ici qu'à son énergie. */
const COLONNES = 8;
const VOLUME = 'fut_couleur.volume';
/** En dessous, une correction du niveau ne s'entend pas : un dixième de dB. */
const NEGLIGEABLE = 1.006;

/** Un niveau à ramener à celui qu'il devrait avoir. */
interface ANiveler {
  readonly tranche: number;
  readonly fut: number;
  readonly geste: number;
  /** Le son posé, volume compris. */
  readonly reglages: Reglages;
  readonly energie: number;
}

export class Panneau {
  private readonly rangement: Rangement;
  private gardes = $state.raw<readonly FutGarde[]>([]);
  private aNiveler = $state.raw<ANiveler | null>(null);
  /** Ce qui manquait au volume, au dernier point du glissé. */
  private rapport = 1;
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
  readonly parts = $derived.by((): readonly Voisin[] => this.ici(this.place.x, this.place.y)?.parts ?? []);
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

  /** Ce qu'on entend à cette place : un sample gardé, si l'on est dessus ; sinon ce que font ses voisins. */
  private ici(x: number, y: number): ReturnType<typeof sonALaPlace> {
    const sample = this.miens.find((s) => s.echantillon !== undefined && ecartSurLaCarte(s, { x, y }) < SUR_LUI);
    if (sample !== undefined) return { son: sample, parts: [{ son: sample, part: 1 }] };
    return sonALaPlace(futs.choisi, x, y, this.aMeler);
  }
  /** On est là sur la carte. */
  glisser(x: number, y: number, geste: number): void {
    const la = this.ici(borne(x), borne(y));
    if (la !== null) this.poser(la.son, geste, la.parts.length > 1, true);
  }
  /** Le doigt se lève : tout près d'un son, c'est lui. */
  lacher(geste: number): void {
    const [proche] = [...this.parts].sort(
      (a, b) => ecartSurLaCarte(a.son, this.place) - ecartSurLaCarte(b.son, this.place),
    );
    if (proche !== undefined && this.parts.length > 1 && ecartSurLaCarte(proche.son, this.place) < TOUT_PRES)
      this.poser(proche.son, geste, false, true);
    this.rapport = 1;
    this.entendre(true);
  }
  /** Au clavier : d'un pas dans ce sens. */
  avancer(dx: number, dy: number, geste: number): void {
    this.glisser(this.place.x + dx, this.place.y + dy, geste);
  }

  private poser(son: SonDeFut, geste: number, mele: boolean, garderLesHuit: boolean): void {
    const [tranche, fut] = [this.tranche, futs.choisi];
    let { reglages } = son;
    if (mele) reglages = { ...reglages, [VOLUME]: Math.min(volumeDe(reglages) * this.rapport, 100) };
    atelier.faire(prendreUnFut(atelier.projet, tranche, fut, { ...son, reglages }, { garderLesHuit }), geste);
    this.aNiveler = mele ? { tranche, fut, geste, reglages, energie: son.energie } : null;
    this.entendre(false);
  }

  /** À appeler dans un $effect : quand l'énergie vraie du dernier mélange arrive, son volume se corrige. */
  niveler(): void {
    const n = this.aNiveler;
    if (n === null) return;
    const echantillon = cleDuSample(this.fut.echantillon);
    const onde = ondes.de(n.fut, n.reglages, {
      force: 127,
      colonnes: COLONNES,
      place: 'panneau niveau',
      tranche: n.tranche,
      echantillon,
    });
    if (onde?.juste !== true) return;
    this.aNiveler = null;
    if (onde.energie <= 0) return;
    // Le volume va au carré : l'énergie, à la puissance quatre.
    const manque = (n.energie / onde.energie) ** 0.25;
    const avant = volumeDe(n.reglages);
    const volume = Math.min(avant * manque, 100);
    this.rapport *= volume / avant;
    if (Math.max(volume / avant, avant / volume) < NEGLIGEABLE) return;
    // Une variation qu'on remet à son niveau reste cette variation : la suivante part toujours du son d'origine.
    const { souche } = this;
    const variee = souche !== null && souche.posee === this.fut.reglages;
    atelier.regler({ tranche: n.tranche, rang: n.fut, id: VOLUME }, volume, n.geste);
    if (variee) souche.posee = this.fut.reglages;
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

  /** ‹ et › : le son d'à côté, ses molettes au repos. */
  voisin(sens: 1 | -1): void {
    this.poser(sonVoisin(atelier.projet, this.tranche, futs.choisi, sens, this.miens), nouveauGeste(), false, false);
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
    this.rapport = 1;
    this.poser(
      { ...origine, sorte: joueUnSample(varie) ? 'sample' : 'mele', de: '', reglages: varie },
      nouveauGeste(),
      origine.energie > 0,
      true,
    );
    this.souche.posee = this.fut.reglages;
  }
  /** Ce que rend ce fût, ses molettes au repos ; 0 : on ne le sait pas encore. */
  private energieDe(reglages: Reglages): number {
    const echantillon = cleDuSample(this.fut.echantillon);
    const d = { force: 127, colonnes: COLONNES, place: 'panneau énergie', tranche: this.tranche, echantillon };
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
    const reglages = sansLesHuit(menerLesHuit(this.fut.reglages));
    const energie = this.energieDe(this.fut.reglages) || (this.parts[0]?.son.energie ?? 0);
    try {
      const g = garderUnFut(this.rangement, {
        ...this.son,
        fut: futs.choisi,
        x,
        y,
        reglages,
        energie,
        echantillon: this.fut.echantillon,
      });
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
    const l = [...(this.ici(x, y)?.parts ?? []).map((p) => p.son), ...this.miens];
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
const volumeDe = (r: Reglages): number => valeurParmi(r, reglage(VOLUME));

/** Le réglage dont une molette porte la jauge : celui dont elle montre le résultat. Tune, Tone et Decay tournent autour de
 * leur milieu : leur écart. */
export function reglageMontre(r: Reglages, rang: RangDesHuit): IdReglage {
  return rang === 0 || rang === 1 || rang === 5 ? HUIT_DU_FUT[rang] : (montrePar(r, rang) ?? HUIT_DU_FUT[rang]);
}

export const panneau = new Panneau();
