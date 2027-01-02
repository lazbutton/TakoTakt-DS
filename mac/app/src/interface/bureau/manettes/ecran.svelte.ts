// La fenêtre du Mac, pour les contrôleurs (S632) : ce que lisent leurs rôles, et ce que font leurs gestes, est ce que montre et
// fait la souris. Les rôles eux-mêmes : modele/manettes/compo/ ; le contrat : etat/manettes/ecran.ts. L'écran n'en montre
// rien, sauf le panneau de droite, qui suit ce qu'on tourne (suivre.ts).
//
// Les pads tiennent la phrase qu'on entend : le pas 1 est le premier de la variation qui joue (tour.ts).
import { NOMBRES } from '../../../gen/registre';
import { PAS_PAR_MOITIE } from '../../../modele';
import type { Json, Operation } from '../../../modele';
import { ecrireLaCase } from '../../bras/scenes/ecrire.svelte';
import { ditDe, lancerUn } from '../../bras/scenes/jeu.svelte';
import { nouveauGeste } from '../../composants/gestes';
import { annulation } from '../../etabli/defaire';
import { atelier } from '../../etat/atelier.svelte';
import { sousLesSiens } from '../../etat/suite.svelte';
import { capturer } from '../../etat/capture';
import { Garde } from '../../etat/garder';
import type { EcranDesRoles } from '../../etat/manettes/ecran';
import { GrilleDeCompo, OCTAVE, PAGE, tenir } from '../../modes/zones/grille/grille';
import { CLAVIERS } from '../../textes/claviers';
import { MANETTES_DU_BUREAU as T } from '../../textes/bureau-manettes';
import { ecriture } from '../compo/etat.svelte';
import {
  caseDe,
  enUne,
  faireMesures,
  notes,
  oter,
  pasDe,
  toutesLesCases,
  versCela,
  voir,
  type Vue,
  futDe,
} from '../compo/loi';
import { bureau } from '../etat.svelte';
import { idee } from '../harmonie/idee.svelte';
import { suivante } from '../live/loi';
import { prise } from '../rec/prise.svelte';
import { neuf } from './neuf.svelte';
import { suivre } from './suivre';
import { rangEcrit, rendre, tourner } from './tour';

const unEchelon = (v: Json): v is number | null =>
  v === null || (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 74);
const memes = (a: readonly number[], b: readonly number[]): boolean =>
  a.length === b.length && a.every((x, i) => x === b[i]);

class EcranDuBureau implements EcranDesRoles {
  // --- Ce qu'on voit ---------------------------------------------------------------------------------------

  get mode(): 'compo' | 'live' {
    return bureau.lieu === 'live' ? 'live' : 'compo';
  }
  aller(mode: 'compo' | 'live'): void {
    if (mode !== this.mode) bureau.aller(mode);
  }
  /** Ce que l'app propose se voit dans la grille : sur les pads aussi. */
  get projet() {
    return atelier.essai ?? atelier.projet;
  }
  choisirPiste(tranche: number): void {
    bureau.choisir(tranche);
  }
  /** Le panneau d'un kit montre toujours un fût. */
  readonly onglet = 'fut';
  readonly attend = false;
  readonly tourner = suivre;

  // --- Les pas ---------------------------------------------------------------------------------------------

  /** L'échelon du bas des pads, par tranche ; null : là où se voient le plus de notes. */
  private readonly bases = new Map<number, Garde<number | null>>();
  private base(tranche: number): Garde<number | null> {
    let g = this.bases.get(tranche);
    if (g === undefined)
      this.bases.set(tranche, (g = new Garde<number | null>(`pads.bas.${tranche}`, null, unEchelon)));
    return g;
  }
  private vue(tranche: number): Vue | null {
    return voir(this.projet, tranche, ecriture.depart(tranche));
  }
  grille(tranche: number): GrilleDeCompo {
    // Une touche y trouve son degré : celui de l'accord de la section qu'on entend.
    const p = tourner(sousLesSiens(this.projet), tranche, ecriture.depart(tranche));
    return new GrilleDeCompo(p, tranche, { bas: this.base(tranche).v });
  }
  get cadrage(): readonly unknown[] {
    return [ecriture.depart(), this.base(atelier.piste).v];
  }
  readonly premiere = 0;

  ecrire(g: GrilleDeCompo, o: Operation | null, geste: number): void {
    const { tranche } = g;
    if (o === null) return;
    if (g.genre === 'melodie') this.base(tranche).v = g.bas;
    const depart = ecriture.depart(tranche);
    this.faire(tranche, rendre(atelier.projet, tourner(this.projet, tranche, depart), tranche, depart, o), geste);
    // Les pads peuvent écrire plus haut ou plus bas que ce qu'on voit : la grille va le chercher.
    if (tranche === atelier.piste && g.genre === 'melodie') ecriture.recadrer();
  }
  private faire(tranche: number, o: Operation | null, geste: number): void {
    if (o !== null && !idee.retoucher(tranche, o)) atelier.faire(o, geste);
  }
  verrouiller(tranche: number, rang: number, faire: (rang: number) => Operation, geste: number): void {
    const depart = ecriture.depart(tranche);
    const o = faire(rangEcrit(depart, rang, atelier.estUnKit(tranche)));
    // Sur ce que l'app propose, le verrou s'ajoute à la proposition.
    if (tranche === atelier.piste && idee.tient)
      this.faire(tranche, rendre(atelier.projet, this.projet, tranche, 0, o), geste); // prettier-ignore
    else atelier.faire(o, geste);
  }
  etendue(tranche: number): number {
    return Math.min(this.vue(tranche)?.n ?? PAS_PAR_MOITIE, PAS_PAR_MOITIE);
  }
  vide(tranche: number): boolean {
    const v = this.vue(tranche);
    return v === null || notes(v).length === 0;
  }
  /** La phrase qu'on entend ; les autres lettres restent. */
  vider(tranche: number, geste: number): void {
    const v = this.vue(tranche);
    const ici = voir(atelier.projet, tranche, ecriture.depart(tranche));
    if (v !== null && ici !== null) this.faire(tranche, enUne('pas', versCela(v, ici.motif, oter(v, toutesLesCases(v)))), geste); // prettier-ignore
  }
  /** Deux fois plus de mesures : une vide redit la phrase, une écrite se joue. */
  doubler(tranche: number, geste: number): void {
    const v = voir(atelier.projet, tranche, ecriture.depart(tranche));
    if (v === null || idee.tient || 2 * v.lus > NOMBRES.pas) return;
    const mesures = Math.max(2, Math.ceil(v.lus / 16) * 2);
    const { v: apres, motif } = faireMesures(v, Math.min(mesures, 8));
    const longueur = { op: 'regler', adresse: { tranche, rang: 0, id: 'motif.longueur' }, valeur: apres.lus } as const;
    const o = enUne('mesures', [longueur, ...versCela(v, v.motif, motif)]);
    if (o !== null) atelier.faire(o, geste);
  }

  private pageVoulue = $state(0);
  get page(): number {
    const pages = Math.max(Math.ceil((this.vue(atelier.piste)?.n ?? PAGE) / PAGE), 1);
    return this.pageVoulue % pages;
  }
  allerALaPage(page: number): void {
    this.pageVoulue = Math.min(Math.max(Math.trunc(page), 0), PAS_PAR_MOITIE / PAGE - 1);
  }
  changerOctave(sens: 1 | -1): void {
    const g = this.grille(atelier.piste);
    if (g.genre === 'melodie') this.base(g.tranche).v = tenir(g.gamme, g.bas + sens * OCTAVE, 1);
  }

  /** Ce que SELECT, ou un pad tenu, a choisi. Un pas vide en est aussi, que la grille, elle, ne montre pas pris. */
  private desPads = $state.raw<{
    readonly de: string;
    readonly rangs: readonly number[];
    readonly sel: readonly number[];
  } | null>(null);
  private get ou(): string {
    return `${atelier.piste} ${ecriture.depart()}`;
  }
  get choisis(): readonly number[] {
    const { sel } = ecriture;
    if (this.desPads?.de === this.ou && memes(this.desPads.sel, sel)) return this.desPads.rangs;
    // Les pads comptent fût × 64 + pas, sur les soixante-quatre pas qu'ils montrent.
    const vus = sel.filter((c) => pasDe(c) < PAS_PAR_MOITIE);
    return ecriture.sorte === 'kit' ? vus.map((c) => futDe(c) * PAS_PAR_MOITIE + pasDe(c)) : vus;
  }
  choisirCeux(rangs: readonly number[]): void {
    // Une boucle n'a qu'une rangée à l'écran.
    const cs = rangs.map((r) => {
      const [fut, k] = [Math.floor(r / PAS_PAR_MOITIE), r % PAS_PAR_MOITIE];
      if (ecriture.sorte === 'tranche') return caseDe(0, k);
      return ecriture.sorte === 'kit' ? caseDe(fut, k) : r;
    });
    ecriture.prendre(cs);
    const dernier = cs.at(-1);
    if (dernier !== undefined) ecriture.toucher(dernier);
    this.desPads = rangs.length === 0 ? null : { de: this.ou, rangs, sel: ecriture.sel };
  }

  garder(tranche: number): void {
    const depart = ecriture.depart(tranche);
    const tourne = tourner(this.projet, tranche, depart);
    const ici = atelier.magasin.position?.pas_morceau ?? 0;
    const x = capturer(tourne, tranche, atelier.prises.retirer(tranche), ici);
    if (x === null) return;
    this.faire(tranche, rendre(atelier.projet, tourne, tranche, depart, x.operation), nouveauGeste());
    if (tranche === atelier.piste) ecriture.recadrer();
    atelier.annoncer(CLAVIERS.capture(x.pas, atelier.nomDe(tranche)));
  }
  /** REC écrit déjà ce qu'on joue. */
  get ecritSeul(): boolean {
    return prise.ouverte;
  }

  // --- Un bras de plus -------------------------------------------------------------------------------------

  get nouvelle() {
    return neuf.nouvelle;
  }
  demander(place: number | null): void {
    neuf.demander(place);
  }
  montrer(sorte: Parameters<EcranDesRoles['montrer']>[0]): void {
    neuf.montrer(sorte);
  }
  creer(_place: number, sorte: Parameters<EcranDesRoles['creer']>[1]): void {
    neuf.creer(sorte);
  }

  // --- Le reste ----------------------------------------------------------------------------------------------

  /** Le même geste qu'un clic sur cette case de LIVE : en jouant, il la lance ; à l'arrêt, il écrit la lettre d'après. */
  mettre(scene: number, tranche: number): void {
    const piste = atelier.projet.pistes[tranche];
    if (piste === undefined) return;
    if (atelier.joue) lancerUn(scene, tranche);
    else ecrireLaCase(scene, tranche, suivante(piste, ditDe(scene, tranche)));
  }
  get aAnnuler(): boolean {
    return annulation.aDefaire;
  }
  get aRefaire(): boolean {
    return annulation.aRefaire;
  }
  annuler(): void {
    annulation.defaire();
  }
  refaire(): void {
    annulation.refaire();
  }
  readonly annonces = { arrive: () => T.annonces.arrive, parti: () => T.annonces.parti, programme: T.annonces.programme }; // prettier-ignore
}
export const ecranDuBureau = new EcranDuBureau();
