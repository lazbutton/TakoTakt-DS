// L'accord qu'on règle : lequel, dans quelle suite, s'il se choisit dans la tonalité ou parmi tous, et le poteau qui dit où
// aller ensuite. À l'arrêt, ce qu'on choisit s'entend.
//
// Dans COMPOSE, c'est l'accord ouvert (compose.accord) de la section qu'on montre : y toucher la met à part si d'autres sections
// jouent les mêmes accords, sauf ALSO IN (« avec »). Dans COMPO, c'est celui de l'établi et de l'iPhone, gardé avec le morceau, dans
// la suite de la section qu'on entend : elle change partout où elle se joue.
//
//   accord.vue, accord.place     le morceau où cette suite est à la place d'A, et la place de l'accord : à lire (compose/accords/loi.ts)
//   accord.faire(quoi, numero)   ce que ce geste fait de cette suite, d'un seul « défaire »
import { NOMBRES } from '../../../gen/registre';
import { lesSections, suiteDeLaScene, type Projet } from '../../../modele';
import {
  couleurDe,
  degreDe,
  fondamentaleDe,
  lAccord,
  lesDegres,
  nombreDAccords,
  qualiteDe,
} from '../../bras/chords/loi';
import { lienDe } from '../../bras/chords/lier';
import { atelier } from '../../etat/atelier.svelte';
import { etabli } from '../../etat/etabli.svelte';
import { ouSuite } from '../../etat/suite.svelte';
import { ecouter } from '../../modes/tiroirs/accords/palette/ecoute';
import { court } from '../../pupitre/ecrans/lettres.js';
import { ACCORDS as T } from '../../textes/compose-accords';
import { dit } from '../compose/accords/dit.svelte';
import {
  ecrireDans,
  ecrireLaSuite,
  enA,
  oter,
  placeApres,
  reglerLAccord,
  type Ecrit,
  type Quoi,
} from '../compose/accords/loi';
import { compose } from '../compose/etat.svelte';
import { sectionEcrite } from '../compose/editeur/ou';
import { bureau } from '../etat.svelte';
import { ouvrir, pincer } from '../mouvement';

/** Lequel on règle dans COMPO : sous le nom que lui donne l'établi (etabli/sections/compose/chords/accords.ts). */
const CLE = 'arc';

class Accord {
  /** Un degré vient d'être posé : le dessin dit où aller ensuite. */
  poteau = $state(false);
  /** Ce qu'on a demandé pour cet accord-là ; ailleurs, d'après ce qu'il est. */
  private demande = $state.raw<{ readonly place: number; readonly tous: boolean } | null>(null);
  /** ALSO IN : les sections qui jouent les mêmes changent aussi. Jamais d'office : rouvrir un accord l'oublie. */
  private ensemble = $state(false);

  /** La section qu'on écrit ; null : dans COMPO. */
  readonly section = $derived(sectionEcrite());
  suiteDans(p: Projet): number {
    return this.section === null ? ouSuite().suite : suiteDeLaScene(p, this.section);
  }
  readonly vue = $derived(enA(atelier.projet, this.suiteDans(atelier.projet)));
  readonly nombre = $derived(nombreDAccords(this.vue));
  /** Sa place dans la suite, de 0. */
  get place(): number {
    const k = this.section === null ? etabli.quelDe(CLE) : (compose.accord ?? 0);
    return Math.min(Math.max(k, 0), this.nombre - 1);
  }
  private aller(k: number): void {
    const vers = Math.min(Math.max(k, 0), NOMBRES.accords - 1);
    if (this.section !== null) compose.accord = vers;
    else if (vers !== etabli.quelDe(CLE)) etabli.regler(CLE, vers);
  }
  get avec(): boolean {
    return this.ensemble && this.section !== null && compose.accord !== null;
  }
  set avec(oui: boolean) {
    this.ensemble = oui;
  }

  /** ANY CHORD : les douze fondamentales, les trente et une sortes. D'office pour un accord que la tonalité n'a pas. */
  get tous(): boolean {
    const { place, vue } = this;
    if (this.demande?.place === place) return this.demande.tous;
    const a = lAccord(vue, place);
    const d = degreDe(vue, a);
    return d < 0 || lesDegres(vue, couleurDe(qualiteDe(a)))[d]?.qualite !== qualiteDe(a);
  }
  set tous(tous: boolean) {
    this.demande = { place: this.place, tous };
    this.poteau = false;
  }

  // --- Écrire ------------------------------------------------------------------------------------------------------

  /** Ce que ferait ce geste à ce morceau : rien n'est écrit. */
  ecrit(p: Projet, quoi: Quoi, k = this.place): Ecrit | null {
    return this.section === null
      ? ecrireLaSuite(p, this.suiteDans(p), k, quoi)
      : ecrireDans(p, this.section, this.avec, k, quoi);
  }
  /** Le fait, et tient l'accord qu'il laisse. Rend faux s'il n'y avait rien à faire. */
  faire(quoi: Quoi, numero?: number, k = this.place): boolean {
    const e = this.ecrit(atelier.projet, quoi, k);
    if (e === null) return false;
    atelier.faire(e.operation, numero);
    this.suivre(e);
    this.aller(e.place);
    return true;
  }
  /** Il vient d'être écrit : la corde vibre, et l'écran dit qu'une section a désormais les siens. « tenu » : où est maintenant
   * celui qui est ouvert, que sa section mise à part a pu changer de place ; null : aucun ne l'est. */
  suivre({ place, detache }: Ecrit, tenu: number | null = place): void {
    const { section } = this;
    if (section === null) return;
    if (tenu !== null && detache) this.aller(tenu);
    pincer(`accord ${place}`, 1.3);
    pincer(`harmonie ${section}`, detache ? 1.5 : 0.8);
    if (detache) dit.dire(T.aPart(nomDe(section)));
  }
  /** À l'arrêt, l'accord qu'on règle s'entend ; en lecture, le morceau le dit. */
  dire(): void {
    if (!atelier.joue) ecouter(lAccord(this.vue, this.place));
  }

  // --- Ses gestes --------------------------------------------------------------------------------------------------

  choisir(place: number, poteau = false): void {
    bureau.croix = null;
    this.poteau = poteau;
    this.demande = null;
    this.aller(place);
    this.dire();
  }
  /** Sur place, dans COMPOSE : pour cette section seule, tant qu'on ne demande pas les autres. */
  ouvrir(place: number): void {
    this.ensemble = false;
    ouvrir('accord ouvert');
    this.choisir(place);
  }
  /** Écrit cet accord à cette place, l'ouvre et le fait entendre. « tous » : on reste parmi tous les accords. */
  poser(place: number, fondamentale: number, qualite: number, { poteau = false, tous = false } = {}): void {
    const a = lAccord(this.vue, place);
    const change = fondamentaleDe(a) !== fondamentale || qualiteDe(a) !== qualite;
    const quoi = reglerLAccord({ 'accord.fondamentale': fondamentale, 'accord.qualite': qualite });
    if (!change || !this.faire(quoi, undefined, place)) this.aller(place);
    this.choisir(this.place, poteau);
    this.demande = { place: this.place, tous };
  }
  /** LINK : l'accord choisi rejoint celui d'avant, et l'on passe au suivant. */
  lier(): void {
    const { accord: a, suivant } = lienDe(this.vue, this.place);
    const fait = this.faire((q, [k = 0]) => {
      const { operation, suivant: apres } = lienDe(q, k);
      return operation === null ? null : [operation, apres];
    });
    if (!fait) this.aller(suivant);
    bureau.croix = null;
    this.poteau = false;
    this.demande = null;
    if (!atelier.joue) ecouter(a);
  }
  /** Dans COMPO : tirer un accord de la suite l'allonge, sans l'ouvrir. */
  allonger(place: number, temps: number, numero: number): void {
    const e = this.ecrit(atelier.projet, reglerLAccord({ 'accord.duree': temps }), place);
    if (e !== null) atelier.faire(e.operation, numero);
  }
  deplacer(vers: number): void {
    const pas = vers - this.place;
    this.faire((_, [k = 0]) => [{ op: 'deplacer_accord', de: k, vers: k + pas }, k + pas]);
    this.choisir(this.place);
  }
  /** Un geste qui change leur nombre ; l'accord qu'il laisse s'ouvre. Rend faux s'il n'a rien pu faire. */
  refaire(quoi: Quoi): boolean {
    if (!this.faire(quoi)) return false;
    this.choisir(this.place);
    return true;
  }
  /** Un de plus : il s'ouvre, qu'un autre le soit déjà ou non. « avec » tient s'il l'était. */
  ajouter(quoi: Quoi, numero: number): void {
    const avec = compose.accord !== null && this.ensemble;
    if (!this.faire(quoi, numero)) return;
    ouvrir('accord ouvert');
    this.ensemble = avec;
    this.choisir(this.place);
  }
  /** Où sera cet accord une fois la section mise à part ; tel quel, si rien ne la détache. */
  apres(k: number): number {
    if (this.section === null || this.avec) return k;
    return placeApres(atelier.projet, this.section, k);
  }
  /** REMOVE, dans COMPOSE : celui d'avant dure jusqu'au suivant. */
  oter(): boolean {
    return this.refaire(oter);
  }
}
export const accord = new Accord();

/** Le nom d'une section, tel qu'il se lit ici. */
export const nomDe = (section: number): string =>
  court(lesSections(atelier.projet)[section]?.nom ?? '', 24).toUpperCase();
