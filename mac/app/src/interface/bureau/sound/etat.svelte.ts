// Où l'on est dans SOUND : l'étape de la chaîne, sa page, ce qu'on est en train de choisir. Rien du morceau : il se lit dans
// « atelier ». Une étape se demande par son nom, et retombe sur ses pieds quand elle n'existe plus (un autre bras, un effet
// défait).
//
//   son.etape          'osc', 'filtre', 'env', 'lfo', 'kit', 'fut', 'boucle', 'synthe', 'fx3'     son.aller('lfo')
//   son.page           celle de l'étape, de 0
//   son.groupe         ses réglages (panneaux/reglage/), tels que la page les montre
//   son.choix          'ajouter', 'remplacer', 'synthe' : on choisit un effet, un synthé ; null : rien
//   son.accueillir(e)  l'effet qu'on vient de choisir va à sa place
import { untrack } from 'svelte';

import type { Effet, Operation, Projet } from '../../../modele';
import { avant } from '../../etabli/sections/sound/garde.svelte';
import { deplacer, neuf } from '../../etabli/pieces/chaine/loi';
import { atelier } from '../../etat/atelier.svelte';
import { futs } from '../../etat/futs.svelte';
import { bureau } from '../etat.svelte';
import { COLONNES, nomme, remise, type Groupe, type Montre } from '../panneaux/reglage/groupe';
import { basculer, inserer, oter, remplacer } from './effets';
import {
  emplacementDe,
  etapeDe,
  etapesDe,
  groupeDe,
  pagesDe,
  phareDe,
  premiereEtape,
  pris,
  type Etape,
} from './etapes';

export type Choix = 'ajouter' | 'remplacer' | 'synthe';

/** Ce qu'on montre : le son qu'on essaie, sinon le morceau. */
export const montre = (): Projet => atelier.essai ?? atelier.projet;

class Son {
  private voulue = $state.raw<{ readonly etape: Etape; readonly tranche: number }>({ etape: 'fut', tranche: -1 });
  private pages = $state.raw<Readonly<Record<string, number>>>({});
  /** Où on l'a ouvert : ailleurs (un autre bras, un autre lieu, une feuille), il est refermé. */
  private ouvert = $state.raw<{ readonly quoi: Choix; readonly ou: string } | null>(null);
  private readonly ou = $derived(`${atelier.piste} ${bureau.lieu} ${bureau.feuille ?? ''}`);
  get choix(): Choix | null {
    return this.ouvert?.ou === this.ou ? this.ouvert.quoi : null;
  }
  fermer(): void {
    this.ouvert = null;
  }
  /** Dans le choix d'un effet : les nôtres, ou les plugins. */
  rayon = $state<'effets' | 'plugins'>('effets');
  cherche = $state('');

  readonly etapes: readonly Etape[] = $derived(etapesDe(montre(), atelier.piste));
  readonly etape: Etape = $derived.by(() => {
    const [l, { etape: e, tranche }] = [this.etapes, this.voulue];
    const i = emplacementDe(e);
    // Un effet est à son bras : sur un autre, on repart du début.
    if (i !== null && tranche !== atelier.piste) return premiereEtape(l);
    if (l.includes(e)) return e;
    // Il n'est plus là : celui d'avant lui.
    const avantLui = i === null ? undefined : l.findLast((x) => (emplacementDe(x) ?? i) < i);
    return avantLui ?? premiereEtape(l);
  });
  readonly lesPages: readonly string[] = $derived(pagesDe(montre(), atelier.piste, this.etape));
  get page(): number {
    return Math.min(this.pages[this.etape] ?? 0, Math.max(this.lesPages.length - 1, 0));
  }
  readonly groupe: Groupe = $derived.by(() => {
    const ici = { tranche: atelier.piste, etape: this.etape, page: this.page, fut: futs.choisi };
    const g = groupeDe(ici, montre());
    return { ...g, remettre: (p: Projet, m: Montre) => commeAvant(g, p, m) };
  });

  /** Combien de rangs de réglages. */
  readonly rangs: number = $derived(Math.max(1, Math.ceil(this.groupe.lire(montre()).length / COLONNES)));

  aller(e: Etape, page?: number): void {
    const la = this.etape === e && (page === undefined || page === this.page);
    this.fermer();
    this.voulue = { etape: e, tranche: atelier.piste };
    if (page !== undefined) this.pages = { ...this.pages, [e]: page };
    if (!la) bureau.croix = null;
  }
  voisine(sens: 1 | -1): void {
    const e = this.etapes[this.etapes.indexOf(this.etape) + sens];
    if (e !== undefined) this.aller(e);
  }

  // --- Les effets ---------------------------------------------------------------------------------------

  /** Ouvre le choix ; redemandé, il se referme. */
  choisir(quoi: Choix): void {
    this.ouvert = this.choix === quoi ? null : { quoi, ou: this.ou };
    this.cherche = '';
  }
  /** L'effet choisi va après l'étape où l'on est, au bout de la chaîne si ce n'est pas un effet, ou prend sa place. */
  accueillir(effet: Effet): void {
    const [p, tranche, i] = [atelier.projet, atelier.piste, emplacementDe(this.etape)];
    const fait =
      this.choix === 'remplacer' && i !== null ? remplacer(tranche, i, effet) : inserer(p, tranche, i, effet);
    if (fait === null) return this.fermer();
    atelier.faire(fait.operation);
    this.pose(fait.emplacement);
  }
  prendre(sorte: string): void {
    this.accueillir(neuf(atelier.piste, sorte));
  }
  /** Il est là : on y va, et à l'arrêt on l'entend. */
  pose(emplacement: number): void {
    this.cherche = '';
    this.aller(etapeDe(emplacement));
    bureau.croix = null;
    avant.entendre(atelier.piste);
  }
  basculer(emplacement: number): void {
    const o = basculer(atelier.projet, atelier.piste, emplacement);
    if (o !== null) atelier.faire(o);
  }
  oter(emplacement: number): void {
    const la = this.etape === etapeDe(emplacement);
    atelier.faire(oter(atelier.piste, emplacement));
    if (la) bureau.croix = null;
  }
  /** L'effet où l'on est prend la « rang »-ième place parmi les effets. Le réglage choisi le suit. */
  ranger(rang: number, numero: number): void {
    const [p, tranche, de] = [atelier.projet, atelier.piste, emplacementDe(this.etape)];
    const vers = pris(p, tranche)[rang];
    if (de === null || vers === undefined || vers === de) return;
    atelier.faire(deplacer(tranche, de, vers), numero);
    this.voulue = { etape: etapeDe(vers), tranche };
    if (bureau.croix !== null) bureau.croix = bureau.croix.replace(/@\d+$/, `@${vers}`);
  }
}
export const son = new Son();

/** Un double clic rend le réglage tel que le son l'avait quand on l'a pris ; un effet venu depuis, ce qu'il a de neuf. */
function commeAvant(g: Groupe, p: Projet, m: Montre): Operation | null {
  if (g.remettre !== undefined) return g.remettre(p, m);
  const repere = avant.de(p, m.adresse.tranche);
  const la = repere === null ? null : nomme(g, repere, m.id);
  if (la !== null && !la.vain) return m.ecrire(la.place, la);
  return remise({ lire: g.lire }, p, m);
}

$effect.root(() => {
  // SOUND a toujours un réglage choisi : celui qu'on tourne le plus, en arrivant.
  $effect(() => {
    if (bureau.lieu !== 'sound' || bureau.feuille !== null || son.choix !== null) return;
    const cases = son.groupe.lire(montre());
    if (cases.some((m) => m?.id === bureau.croix)) return;
    const id = phareDe(son.etape, cases)?.id ?? null;
    untrack(() => (bureau.croix = id));
  });
});
