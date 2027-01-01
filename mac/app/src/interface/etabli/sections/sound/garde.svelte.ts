// Le son d'avant (S420) : pour chaque piste, le son tel qu'on l'a pris, ou gardé en dernier. C'est lui que rend COMPARE
// tant qu'on le tient, et contre lui qu'un onglet dit qu'on a touché à son étape.
//
// Rien ne s'en écrit dans le morceau, et rien ne s'annule : c'est un repère. Il est noté par piste et par origine du son :
// annuler le choix d'un son retrouve le repère du son d'avant. À l'ouverture d'un morceau (rien à défaire ni à refaire),
// le repère de chaque piste est son son tel qu'il s'ouvre.
//
// Une piste qui change de type (la main, une annulation, un kit devenu une boucle) n'a plus de son d'avant : celui d'un
// instrument ne va pas à un kit, ni l'inverse. Son repère repart de là. Deux sons sans origine ont la même clé : un kit posé
// où était un instrument ôté ne doit donc pas non plus prendre le sien.
import { untrack } from 'svelte';

import { aUnKit, estUneBoucle, lesPistes, sorteDe, type Operation, type Projet } from '../../../../modele';
import type { Entree } from '../../../ecrans/sonotheque/catalogue';
import { operationCharger } from '../../../ecrans/sonotheque/charger';
import { sonotheque } from '../../../ecrans/sonotheque/sonotheque.svelte';
import { atelier } from '../../../etat/atelier.svelte';
import { ETABLI_SOUND as T } from '../../../textes/etabli-sound';
import { briques } from '../../briques.svelte';
import { autreSon, touchee, type IdEtape } from './etapes';

/** La piste et l'origine de son son. */
const cleDe = (p: Projet, tranche: number): string => `${tranche} ${p.pistes[tranche]?.son.origine ?? ''}`;
/** Ce qu'est cette piste : une sorte du modèle, ou une boucle ; null : elle n'est pas là. */
const typeDe = (p: Projet, tranche: number): string | null =>
  estUneBoucle(p, tranche) ? 'boucle' : sorteDe(p, tranche);
/** Ce qu'on en prend : le son, ou sa version poussée quand on l'a choisie. */
const idDe = (e: Entree): string => (sonotheque.estPousse(e) ? (e.pousse?.id ?? e.son.id) : e.son.id);
/** Ce que dure la note qui fait entendre un son à l'arrêt, en ms. */
const NOTE = 700;
const NOTES_DE_LA_SORTE = { accords: 60, basse: 36, arpege: 60, melodie: 72, batterie: 36 } as const;

export class LeSonDAvant {
  /** Un morceau entier par repère : il ne change jamais, et tous partagent ce qui n'a pas bougé. */
  private reperes = $state.raw<Readonly<Record<string, Projet>>>({});
  private note: { readonly tranche: number; readonly n: number; readonly fin: ReturnType<typeof setTimeout> } | null =
    null;
  /** On tient COMPARE. */
  compare = $state(false);

  /** Note le repère des pistes qui n'en ont pas, ou qui ont changé de type ; « neuf » : le morceau vient de s'ouvrir, tous se reprennent. */
  suivre(p: Projet, neuf: boolean): void {
    const avant = neuf ? {} : this.reperes;
    const plus = lesPistes(p)
      .filter(({ tranche }) => neuf || this.de(p, tranche) === null)
      .map(({ tranche }) => cleDe(p, tranche));
    if (neuf || plus.length > 0) this.reperes = { ...avant, ...Object.fromEntries(plus.map((cle) => [cle, p])) };
  }
  /** Le morceau où cette piste avait encore le son d'avant ; null : on ne le connaît pas, ou elle était d'un autre type. */
  de(p: Projet, tranche: number): Projet | null {
    const repere = this.reperes[cleDe(p, tranche)];
    return repere === undefined || typeDe(repere, tranche) !== typeDe(p, tranche) ? null : repere;
  }
  /** Le son que la piste a maintenant devient son repère, ou celui de ce morceau-là. */
  noter(tranche: number, repere: Projet = atelier.projet): void {
    this.reperes = { ...this.reperes, [cleDe(atelier.projet, tranche)]: repere };
  }

  /** A-t-on changé le son de cette piste ? */
  change(tranche: number): boolean {
    const [avant, ici] = this.pistes(tranche);
    return avant !== undefined && ici !== undefined && autreSon(avant, ici);
  }
  /** A-t-on touché à ce que porte cette étape ? */
  touche(etape: IdEtape, tranche: number): boolean {
    const [avant, ici] = this.pistes(tranche);
    return avant !== undefined && ici !== undefined && touchee(etape, avant, ici);
  }
  private pistes(tranche: number) {
    const p = atelier.projet;
    return [this.de(p, tranche)?.pistes[tranche], p.pistes[tranche]] as const;
  }

  // --- Les gestes -----------------------------------------------------------------------------------
  //
  // Tous changent un son entier : ils passent en sourdine (atelier.enSourdine), sans quoi une note tenue claque.

  /** Chaque geste a son numéro : un son lu trop tard, quand un autre est venu, ne fait rien. */
  private tour = 0;

  /** Fait entendre ce son sur la piste choisie, sans rien écrire. */
  async essayer(e: Entree): Promise<void> {
    const tour = ++this.tour;
    const tranche = atelier.piste;
    const id = idDe(e);
    const son = await sonotheque.fichier(id);
    if (son === null || tour !== this.tour) return;
    await atelier.enSourdine(tranche, () => {
      if (tour === this.tour && atelier.piste === tranche)
        atelier.essayer(operationCharger(atelier.projet, tranche, id, son).operation);
    });
    if (tour === this.tour && atelier.essai !== null) this.entendre(tranche, son.note);
  }
  /** Rend à la piste le son qu'elle a. */
  rendre(): void {
    this.tour++;
    this.taire();
    if (atelier.essai !== null) void atelier.enSourdine(atelier.piste, () => atelier.finirEssai());
  }

  /** COMPARE, tant qu'on le tient : le son d'avant s'entend, et tous les écrans le montrent. Tout se juge au moment
   * d'essayer : pendant que la piste se tait, on a pu la quitter, l'ôter, en faire un kit. */
  comparer(oui: boolean): void {
    if (this.compare === oui) return;
    this.compare = oui;
    if (!oui) return this.rendre();
    const tour = ++this.tour;
    const tranche = atelier.piste;
    void atelier
      .enSourdine(tranche, () => {
        if (tour !== this.tour || atelier.piste !== tranche) return;
        const o = this.leSonDAvant(tranche);
        if (o !== null) atelier.essayer(o);
      })
      .then(() => {
        if (tour === this.tour && atelier.essai !== null) this.entendre(tranche);
      });
  }
  /** KEEP : le son qu'on s'est fait entre dans « My sounds », et c'est désormais lui, le son d'avant. */
  garder(sur?: string): void {
    const tranche = atelier.piste;
    sonotheque.garder();
    this.noter(tranche);
    briques.passer('bocal', { quoi: T.garde, nom: sonotheque.sonDeLaPiste(atelier.projet, tranche).nom }, 1.6, sur);
  }
  /** VARY : une autre version du son ; le son d'avant reste celui qu'il était. */
  async varier(geste?: number): Promise<void> {
    await this.changer((tranche) => {
      const repere = this.de(atelier.projet, tranche) ?? atelier.projet;
      sonotheque.varier(geste);
      // Un son sans origine prend celle dont il est proche : son repère le suit.
      if (this.de(atelier.projet, tranche) === null) this.noter(tranche, repere);
    });
  }
  /** Revenir au son d'avant : la molette VARY ramenée à zéro. Une annulation. */
  async revenir(geste?: number): Promise<void> {
    if (!this.change(atelier.piste)) return;
    await this.changer((tranche) => {
      const o = this.leSonDAvant(tranche);
      if (o !== null) atelier.faire(o, geste);
    });
  }
  /** Prend ce son sur la piste choisie ; il est désormais le son d'avant. */
  async prendre(e: Entree, geste?: number): Promise<void> {
    const tour = ++this.tour;
    const [la, id] = [atelier.piste, idDe(e)];
    // Lu d'abord : la piste ne se tait pas le temps d'un fichier.
    const son = await sonotheque.fichier(id);
    if (son === null || tour !== this.tour) return;
    await this.changer(
      async (tranche) => {
        const avant = atelier.projet;
        // On regarde déjà une autre piste : le son va quand même à celle où on l'a pris.
        if (atelier.piste !== tranche) atelier.faire(operationCharger(avant, tranche, id, son).operation, geste);
        else await sonotheque.charger(e, geste);
        if (atelier.projet !== avant) this.noter(tranche);
      },
      { tranche: la, ailleurs: true },
    );
  }
  /** Prend celui d'à côté dans sa famille : ‹ et ›. */
  async voisin(sens: -1 | 1): Promise<void> {
    const la = atelier.piste;
    const e = sonotheque.aCote(sens);
    // Lu trop tard, il n'a plus lieu : la flèche partait du son de cette piste-là, et l'on en regarde une autre.
    if (e === null || (await sonotheque.fichier(idDe(e))) === null || atelier.piste !== la) return;
    await this.changer(async (tranche) => {
      const avant = atelier.projet;
      await sonotheque.voisin(sens);
      if (atelier.projet !== avant) this.noter(tranche);
    });
  }

  /** L'opération qui rend à cette piste le son d'avant ; null : on ne le connaît pas. */
  private leSonDAvant(tranche: number): Operation | null {
    const p = atelier.projet;
    if (p.pistes[tranche] === undefined) return null;
    const repere = this.de(p, tranche);
    const avant = repere?.pistes[tranche];
    if (repere === null || avant === undefined) return null;
    return operationCharger(p, tranche, avant.son.origine, sonotheque.sonDeLaPiste(repere, tranche), true).operation;
  }
  /** Change le son de la piste choisie en sourdine, puis le fait entendre. Elle se tait trente millisecondes d'abord : on a pu
   * en choisir une autre, et ce qui écrit vise la piste choisie. Rien n'a donc lieu, sauf si « faire » sait écrire
   * « ailleurs ». Devenue un kit entre-temps, ou ôtée, elle ne prend rien non plus. */
  private async changer(
    faire: (tranche: number) => void | Promise<void>,
    { tranche = atelier.piste, ailleurs = false }: { readonly tranche?: number; readonly ailleurs?: boolean } = {},
  ): Promise<void> {
    const tour = ++this.tour;
    this.taire();
    const sorte = (): boolean | null =>
      atelier.projet.pistes[tranche] === undefined ? null : aUnKit(atelier.projet, tranche);
    const avant = sorte();
    await atelier.enSourdine(tranche, () =>
      sorte() === avant && (ailleurs || atelier.piste === tranche) ? faire(tranche) : undefined,
    );
    if (tour === this.tour && atelier.piste === tranche) this.entendre(tranche);
  }

  /** Fait entendre le son de cette piste, si la lecture ne le fait pas déjà ; « ms » : ce que dure la note. */
  entendre(tranche: number, note?: number, ms = NOTE): void {
    this.taire();
    if (atelier.joue) return;
    if (atelier.estUnKit(tranche)) {
      atelier.jeu.frapper(tranche, 0, 100, false);
      atelier.jeu.lever(0);
      return;
    }
    const p = atelier.projet;
    const n =
      note ??
      sonotheque.dejaLu(p.pistes[tranche]?.son.origine ?? '')?.note ??
      NOTES_DE_LA_SORTE[sorteDe(p, tranche) ?? 'accords'];
    atelier.jeu.jouer(tranche, n, 100);
    this.note = { tranche, n, fin: setTimeout(() => this.taire(), ms) };
  }
  taire(): void {
    if (this.note === null) return;
    clearTimeout(this.note.fin);
    atelier.jeu.relacher(this.note.n);
    this.note = null;
  }
}
export const avant = new LeSonDAvant();

/** Suit le morceau tant que la page est là, quelle que soit la section : un son changé depuis MIX a aussi son repère. */
$effect.root(() => {
  $effect(() => {
    const p = atelier.projet;
    const neuf = atelier.aAnnuler === null && atelier.aRefaire === null;
    untrack(() => avant.suivre(p, neuf));
  });
});
