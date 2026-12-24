// Les macros de la piste choisie, telles qu'on les assigne (S120) : celle que montre le volet, et l'attente du réglage
// qu'elle mènera. Un seul état pour le panneau du son, le son en grand et le MiniLab. Ce que cela fait au projet est
// dans modele/macros.ts ; le mode d'emploi : LISEZMOI.md, « Assigner une macro ».
//
//   macros.ouvrir(2)          le volet, sur la macro 3
//   macros.assigner(true)     elle attend : le prochain réglage touché remplace ce qu'elle mène (false : s'y ajoute)
//   macros.designer(4)        pendant qu'elle attend, c'est finalement la macro 5
//   macros.lier(cible)        le réglage touché (« filtre1.coupure », « saturation.gain@2 »)
//   macros.renoncer()         Échap
import { reglageNomme } from '../../../../gen/registre';
import {
  assignerLaMacro,
  lireCible,
  meneDeja,
  NOMME_VIDE,
  poserLesMacros,
  viseSurLaPiste,
  type Operation,
} from '../../../../modele';
import { nouveauGeste } from '../../../composants/grille';
import { atelier } from '../../../etat/atelier.svelte';
import { nomCourt, nomDeCible } from '../../tiroirs/son/sculpter/noms';
import { sculpter } from '../../tiroirs/son/sculpter/etat.svelte';
import { CADRE } from '../../../textes/cadre';
import { COMPO_MACROS as T } from '../../../textes/compo-macros';

const VALEUR = 'macro.valeur';

/** Ce qu'on vient de toucher pendant qu'une macro attend. */
export type Touche =
  | { readonly quoi: 'macro'; readonly rang: number }
  | { readonly quoi: 'cible'; readonly cible: string }
  /** Un réglage qu'aucun fil ne mène (l'attaque d'une enveloppe, un choix). */
  | { readonly quoi: 'sourd'; readonly nom: string };

class Macros {
  /** La macro que montre le volet (0 à 7) ; null : il est fermé. */
  montree = $state<number | null>(null);
  /** Elle attend un réglage : à la place de ce qu'elle mène, ou en plus. */
  private attente = $state.raw<{ readonly aLaPlace: boolean } | null>(null);
  readonly attend = $derived(this.attente !== null);

  /** Ce que la molette d'un projet d'avant a posé en se tournant, et de combien cela déplace le geste en cours. */
  private posee: { readonly geste: number; readonly decalage: number } | null = null;

  ouvrir(rang: number): void {
    this.renoncer();
    this.montree = rang;
  }
  basculer(rang: number): void {
    if (this.montree === rang) this.fermer();
    else this.ouvrir(rang);
  }
  fermer(): void {
    this.renoncer();
    this.montree = null;
  }

  assigner(aLaPlace: boolean): void {
    if (this.montree === null) return;
    this.attente = { aLaPlace };
    this.tendre();
  }
  /** Pendant qu'elle attend : c'est cette macro-là. */
  designer(rang: number): void {
    this.montree = rang;
    if (this.attend) this.tendre();
  }
  renoncer(): void {
    this.attente = null;
    sculpter.macro = null;
  }
  /** Le son en grand la voit comme une source qu'on tient : ses réglages s'allument, et le prochain touché la reçoit. */
  private tendre(): void {
    if (this.montree !== null) sculpter.macro = { source: `macro${this.montree + 1}`, lier: (c) => this.lier(c) };
  }

  /** Le réglage touché devient ce qu'elle mène. Ce qui ne se peut pas se dit, et elle attend toujours. */
  lier(cible: string): void {
    const [tranche, rang, son] = [atelier.piste, this.montree, atelier.projet.pistes[atelier.piste]?.son];
    if (rang === null || this.attente === null || son === undefined) return;
    const { aLaPlace } = this.attente;
    const nom = nomDeCible(cible);
    if (viseSurLaPiste(atelier.projet, tranche, cible, 'fil') === null) return this.dire(T.annonces.pas(nom));
    if (!aLaPlace && meneDeja(son, rang, cible)) return this.dire(T.annonces.deja(this.nomDe(rang), nom));
    const o = assignerLaMacro(atelier.projet, tranche, rang, cible, { aLaPlace, nom: nomCourt(cible) });
    if (o === null) return this.dire(T.annonces.pleine);
    this.renoncer();
    atelier.faire(o, nouveauGeste());
  }
  /** Touché pendant l'attente : une autre macro, un réglage, ou rien qui la concerne. */
  toucher(t: Touche): void {
    if (t.quoi === 'macro') this.designer(t.rang);
    else if (t.quoi === 'cible') this.lier(t.cible);
    else this.dire(T.annonces.pas(t.nom));
  }

  /** Le nom à montrer : le sien, ou « Macro 3 ». */
  nomDe(rang: number): string {
    const m = atelier.projet.pistes[atelier.piste]?.son.macros[rang] ?? NOMME_VIDE;
    return m.nom || CADRE.dock.macro(rang + 1);
  }

  /** Une opération sur la macro montrée, d'une annulation. */
  faire(o: Operation | null): void {
    if (o === null) this.dire(T.annonces.pleine);
    else atelier.faire(o, nouveauGeste());
  }

  // --- La tourner --------------------------------------------------------------------------------------------

  /** Un projet d'avant, dont la piste n'a aucune macro, les reçoit quand on en tourne une : l'ouvrir ne le change pas.
   * Vrai : elles viennent d'être posées. */
  poserSiVides(tranche: number, geste: number): boolean {
    const o = poserLesMacros(atelier.projet, tranche);
    if (o === null) return false;
    atelier.faire(o, geste);
    atelier.annoncer(T.annonces.posees(atelier.nomDe(tranche)));
    return true;
  }
  /** La molette de l'écran. Son geste est parti de la valeur d'avant : posée en route, la macro part de son repos. */
  tourner(tranche: number, rang: number, valeur: number, geste: number): void {
    const adresse = { tranche, rang, id: VALEUR } as const;
    const avant = atelier.valeur(adresse);
    if (this.posee?.geste !== geste) {
      this.posee = null;
      if (this.poserSiVides(tranche, geste)) this.posee = { geste, decalage: atelier.valeur(adresse) - avant };
    }
    atelier.regler(adresse, valeur + (this.posee?.decalage ?? 0), geste);
  }

  private dire(texte: string): void {
    atelier.annoncer(texte);
  }
}

export const macros = new Macros();

/** Ce que désigne cet élément à une macro qui attend ; null : rien (un bouton, la grille) : il garde son geste. */
export function toucheSous(e: EventTarget | null): Touche | null {
  if (!(e instanceof Element)) return null;
  const macro = e.closest<HTMLElement>('[data-macro]')?.dataset['macro'];
  if (macro !== undefined) return { quoi: 'macro', rang: Number(macro) };
  const verrou = e.closest<HTMLElement>('[data-verrou]')?.dataset['verrou'];
  if (verrou !== undefined) return { quoi: 'cible', cible: verrou };
  const el = e.closest<HTMLElement>('[data-reglage]');
  const id = el?.dataset['reglage'];
  if (el === null || id === undefined) return null;
  const rang = el.dataset['rang'];
  if (id === VALEUR) return rang === undefined ? null : { quoi: 'macro', rang: Number(rang) };
  // Le son en grand : chaque réglage dit s'il se mène.
  if (el.closest('.sculpter') !== null) {
    if (el.dataset['cible'] !== undefined) return { quoi: 'cible', cible: el.dataset['cible'] };
    return { quoi: 'sourd', nom: reglageNomme(lireCible(id).id)?.nomLong ?? id };
  }
  // La tranche de la piste choisie, dans la bande ou le mixage.
  const tranche = el.closest<HTMLElement>('[data-tranche]')?.dataset['tranche'];
  const deLaTranche = reglageNomme(id)?.portee === 'tranche';
  return deLaTranche && tranche === String(atelier.piste) ? { quoi: 'cible', cible: id } : null;
}
