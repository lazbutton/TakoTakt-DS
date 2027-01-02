// Où l'on est dans le son d'un bras, dans SOUND ou à la place des notes de COMPOSE : l'étape de la chaîne, sa page, ce qu'on est en train de choisir. Rien du morceau : il se lit dans
// « atelier ». Une étape se demande par son nom, et retombe sur ses pieds quand elle n'existe plus (un autre bras, un effet
// défait).
//
//   son.etape          'osc', 'filtre', 'env', 'lfo', 'kit', 'fut', 'boucle', 'synthe', 'fx3'     son.aller('lfo')
//   son.page           celle de l'étape, de 0
//   son.groupe         ses réglages (panneaux/reglage/), tels que la page les montre
//   son.choix          'ajouter', 'remplacer', 'synthe' : on choisit un effet, un synthé ; null : rien
//   son.tranche        le bras choisi, ou l'écho, la réverbe, ALL que MIX a ouvert ici        son.ouvrirLeBus(5)
//   son.visible        tout le son est à l'écran                      son.ouvrir()   où l'on est, sinon dans COMPOSE
//   son.accueillir(e)  l'effet qu'on vient de choisir va à sa place
import { untrack } from 'svelte';

import { appliquer, joueTelQuel, type Effet, type Operation, type Projet } from '../../../modele';
import { passerEnCouches } from '../../ecrans/batterie/fut';
import { preparerLaCouche } from '../../bras/sound/couches';
import { avant } from '../../etabli/sections/sound/garde.svelte';
import { deplacer, effetDe, neuf, PLACES } from '../../etabli/pieces/chaine/loi';
import { atelier } from '../../etat/atelier.svelte';
import { futs } from '../../etat/futs.svelte';
import { avecLeTour } from '../compose/editeur/tour';
import { compose } from '../compose/etat.svelte';
import { bureau } from '../etat.svelte';
import { lesHuitDuFut, lesHuitDuSon } from '../panneaux/son/huit';
import { couleurDuBras, type Teinte } from '../traits';
import { nomme, rangsDe, remise, type Groupe, type Montre } from '../panneaux/reglage/groupe';
import type { Source } from './liens';
import { laDecoupe } from '../../bras/sound/decoupe.svelte';
import { seFabrique } from './faire.svelte';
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

/** Les étapes d'une voix, celle de sa machine, et huit effets. */
const ETAPES_MAX = 5 + PLACES;
/** La part du morceau d'où une étape tire tout ce qu'on en voit : la même tant qu'on ne touche pas à cette étape. */
class Porte {
  readonly la: object | null = $derived.by(() => {
    const [p, { tranche }, e] = [montre(), this.son, this.son.etapes[this.k]];
    if (e === undefined) return null;
    const i = emplacementDe(e);
    if (i !== null) return effetDe(p, tranche, i);
    const piste = p.pistes[tranche];
    // Une entrée, une machine, un kit, une boucle sont à tout le bras ; l'écho, la réverbe et ALL, au morceau.
    if (piste === undefined) return p;
    return DE_LA_VOIX.includes(e) ? piste.son : piste;
  });
  constructor(
    private readonly son: { readonly tranche: number; readonly etapes: readonly Etape[] },
    private readonly k: number,
  ) {}
}
/** En millisecondes : la main ne tourne plus. */
const POSEE = 120;
/** Le nom d'une des huit, à droite de tout le son. */
const A_DROITE = 'à droite, ';
const sansCote = (id: string): string => (id.startsWith(A_DROITE) ? id.slice(A_DROITE.length) : id);
const DE_LA_VOIX: readonly Etape[] = ['osc', 'filtre', 'env', 'lfo'];

class Son {
  /** Tout le son est à l'écran : dans SOUND, ou à la place des notes. */
  readonly visible: boolean = $derived(
    bureau.lieu === 'sound' || (bureau.lieu === 'compose' && compose.etage === 'son'),
  );
  /** L'ouvre là où l'on écrit : SOUND depuis l'ancienne page, COMPOSE d'où que ce soit d'autre. Rend faux s'il ne se peut. */
  ouvrir(): boolean {
    if (bureau.lieu === 'compo' || bureau.lieu === 'sound') return bureau.aller('sound');
    if (!bureau.aller('compose')) return false;
    compose.accord = null;
    compose.etage = 'son';
    return true;
  }
  /** Rend leur place aux notes. */
  refermer(): void {
    this.fermer();
    compose.etage = 'notes';
  }

  /** L'écho, la réverbe ou ALL, tant qu'on est ici sans avoir choisi de bras. « notes » : ce qu'il y avait à sa place. */
  private ouvertDeMix = $state.raw<{
    readonly tranche: number;
    readonly piste: number;
    readonly fois: number;
    readonly notes: boolean;
  } | null>(null);
  private readonly lAutre = $derived(
    this.ouvertDeMix?.piste === atelier.piste && this.ouvertDeMix.fois === bureau.fois ? this.ouvertDeMix : null,
  );
  readonly bus: number | null = $derived(this.visible ? (this.lAutre?.tranche ?? null) : null);
  /** Celle dont on voit la chaîne, et sa couleur : un bus n'en a pas. */
  readonly tranche: number = $derived(this.bus ?? atelier.piste);
  readonly teinte: Teinte | null = $derived(this.bus === null ? couleurDuBras(bureau.place) : null);
  ouvrirLeBus(tranche: number): void {
    const notes = compose.etage === 'notes';
    if (!this.ouvrir()) return;
    this.fermer();
    this.ouvertDeMix = { tranche, piste: atelier.piste, fois: bureau.fois, notes };
  }
  /** Parti ailleurs, c'est de nouveau le son du bras, ou ses notes si c'est elles qu'on avait quittées. */
  quitterLeBus(): void {
    if (this.visible || this.ouvertDeMix === null) return;
    if (this.lAutre?.notes === true) compose.etage = 'notes';
    this.ouvertDeMix = null;
  }

  private voulue = $state.raw<{ readonly etape: Etape; readonly tranche: number }>({ etape: 'fut', tranche: -1 });
  private pages = $state.raw<Readonly<Record<string, number>>>({});
  /** Où on l'a ouvert : ailleurs (un autre bras, un autre lieu, une feuille), il est refermé. */
  private ouvert = $state.raw<{ readonly quoi: Choix; readonly ou: string } | null>(null);
  private readonly ou = $derived(`${this.tranche} ${bureau.lieu} ${compose.etage} ${bureau.feuille ?? ''}`);
  get choix(): Choix | null {
    return this.ouvert?.ou === this.ou ? this.ouvert.quoi : null;
  }
  fermer(): void {
    this.ouvert = null;
  }
  /** On cherche le réglage que mènera cette source : le prochain qu'on clique, où qu'il soit dans la chaîne. */
  private lie = $state.raw<{ readonly source: Source; readonly page: number; readonly ou: string } | null>(null);
  get lier(): Source | null {
    return this.lie?.ou === this.ou ? this.lie.source : null;
  }
  commencerALier(source: Source): void {
    const { page } = this;
    this.aller(this.etapes[0] ?? 'osc');
    this.lie = { source, page, ou: this.ou };
  }
  /** Trouvé, ou l'on y renonce : on revient au LFO. */
  finirDeLier(): void {
    const x = this.lie;
    if (this.lier !== null) this.aller('lfo', x?.page);
    this.lie = null;
  }
  /** Dans le choix d'un effet : les nôtres, ou les plugins. */
  rayon = $state<'effets' | 'plugins'>('effets');
  cherche = $state('');
  /** La valeur qu'on peint pas après pas, comme elle se lit ; null : on ne peint pas. */
  peint = $state<string | null>(null);

  // Par leurs noms : les mêmes étapes, relues d'un morceau dont autre chose a changé, ne refont rien.
  private readonly ecrites: string = $derived(etapesDe(montre(), this.tranche).join(' '));
  readonly etapes: readonly Etape[] = $derived(
    this.ecrites === '' ? [] : (this.ecrites.split(' ') as readonly string[] as readonly Etape[]),
  );
  /** Ce que porte chaque étape, l'une après l'autre (chaine.ts). */
  readonly portes: readonly Porte[] = Array.from({ length: ETAPES_MAX }, (_, k) => new Porte(this, k));
  /** Change quand le morceau a changé, et que plus rien n'y bouge depuis un instant ; et tel qu'il était alors. */
  main = $state.raw(0);
  private reposee: Projet | null = null;
  laisserPoser(): (() => void) | undefined {
    if (!this.visible) return undefined;
    const p = montre();
    void futs.choisi;
    const fin = setTimeout(() => {
      this.reposee = p;
      this.main++;
    }, POSEE);
    return () => clearTimeout(fin);
  }
  /** Le morceau, une fois la main posée : pour ce qui le relit en entier, et ne changerait pas d'un cran à l'autre. */
  calme(tranche: number): Projet {
    void this.main;
    const p = this.reposee;
    return p?.pistes[tranche] === undefined ? montre() : p;
  }
  /** Huit effets : plus de place pour un autre. */
  readonly pleine: boolean = $derived(pris(montre(), this.tranche).length >= PLACES);
  readonly etape: Etape = $derived.by(() => {
    const [l, { etape: e, tranche }] = [this.etapes, this.voulue];
    const i = emplacementDe(e);
    // Un effet est à son bras : sur un autre, on repart du début.
    if (i !== null && tranche !== this.tranche) return premiereEtape(l);
    if (l.includes(e)) return e;
    // Il n'est plus là : celui d'avant lui.
    const avantLui = i === null ? undefined : l.findLast((x) => (emplacementDe(x) ?? i) < i);
    return avantLui ?? premiereEtape(l);
  });
  // Comme les étapes : les mêmes pages, relues, ne rangent pas l'écran de nouveau.
  private readonly pagesEcrites: string = $derived(
    JSON.stringify(pagesDe(montre(), this.tranche, this.etape, futs.choisi)),
  );
  readonly lesPages: readonly string[] = $derived(JSON.parse(this.pagesEcrites) as readonly string[]);
  /** Le fichier du bras se fabrique (MAKE), se coupe (CHOP) : deux rangées de plus sous OSC 1. */
  readonly seFabrique: boolean = $derived(seFabrique(montre(), this.tranche));
  readonly seCoupe: boolean = $derived(laDecoupe(montre(), this.tranche) !== null);
  get page(): number {
    return Math.min(this.pages[this.etape] ?? 0, Math.max(this.lesPages.length - 1, 0));
  }
  readonly groupe: Groupe = $derived.by(() => {
    const ici = { tranche: this.tranche, etape: this.etape, page: this.page, fut: futs.choisi };
    const g = groupeDe(ici, montre());
    const la = { ...g, remettre: (p: Projet, m: Montre) => commeAvant(g, p, m) };
    return this.etape === 'fut' && this.page === 0 ? avecLeTour(la) : la;
  });

  /** Combien de rangs de réglages. */
  readonly rangs: number = $derived(Math.max(1, rangsDe(this.groupe.lire(montre()).length, this.groupe.cinq)));

  aller(e: Etape, page?: number): void {
    const la = this.etape === e && (page === undefined || page === this.page);
    this.fermer();
    this.voulue = { etape: e, tranche: this.tranche };
    if (page !== undefined) this.pages = { ...this.pages, [e]: page };
    if (!la || !this.aCeReglage) bureau.croix = null;
  }
  /** Le réglage choisi est l'un de ceux qu'on montre ici. */
  private get aCeReglage(): boolean {
    return nomme(this.groupe, montre(), bureau.croix) !== null;
  }
  voisine(sens: 1 | -1): void {
    const e = this.etapes[this.etapes.indexOf(this.etape) + sens];
    if (e !== undefined) this.aller(e);
  }

  /** Ce qu'il faut au bras avant qu'un pas ou un LFO mène le réglage choisi, du même « défaire » : un fût de la DS joué tel
   * quel ignore ses molettes, il passe en couches. */
  preparer(numero: number): void {
    const p = atelier.projet;
    const m = nomme(this.groupe, p, bureau.croix);
    if (m === null) return;
    const { tranche, rang, id } = m.adresse;
    const r = id.startsWith('fut') ? p.pistes[tranche]?.futs[rang]?.reglages : undefined;
    if (r === undefined) return;
    const o = id.startsWith('fut_huit.')
      ? joueTelQuel(r)
        ? passerEnCouches(tranche, rang, r)
        : null
      : preparerLaCouche(tranche, rang, r, id);
    if (o !== null) atelier.faire(o, numero);
  }

  // --- Les effets ---------------------------------------------------------------------------------------

  /** Ouvre le choix ; redemandé, il se referme. */
  choisir(quoi: Choix): void {
    this.ouvert = this.choix === quoi ? null : { quoi, ou: this.ou };
    this.cherche = '';
  }
  /** L'effet choisi va après l'étape où l'on est, au bout de la chaîne si ce n'est pas un effet, ou prend sa place. */
  accueillir(effet: Effet): void {
    const [p, tranche, i] = [atelier.projet, this.tranche, emplacementDe(this.etape)];
    const fait =
      this.choix === 'remplacer' && i !== null ? remplacer(tranche, i, effet) : inserer(p, tranche, i, effet);
    if (fait === null) return this.fermer();
    atelier.faire(fait.operation);
    this.pose(fait.emplacement);
  }
  prendre(sorte: string): void {
    this.accueillir(neuf(this.tranche, sorte));
  }
  /** Il est là : on y va, et à l'arrêt on l'entend. */
  pose(emplacement: number): void {
    this.cherche = '';
    this.aller(etapeDe(emplacement));
    bureau.croix = null;
    if (this.bus === null) avant.entendre(this.tranche);
  }
  basculer(emplacement: number): void {
    const o = basculer(atelier.projet, this.tranche, emplacement);
    if (o !== null) atelier.faire(o);
  }
  oter(emplacement: number): void {
    const la = this.etape === etapeDe(emplacement);
    atelier.faire(oter(this.tranche, emplacement));
    if (la) bureau.croix = null;
  }
  /** L'effet où l'on est prend la « rang »-ième place parmi les effets. Le réglage choisi le suit. */
  ranger(rang: number, numero: number): void {
    const [p, tranche, de] = [atelier.projet, this.tranche, emplacementDe(this.etape)];
    const vers = pris(p, tranche)[rang];
    if (de === null || vers === undefined || vers === de) return;
    atelier.faire(deplacer(tranche, de, vers), numero);
    this.range = { numero, de: this.range?.numero === numero ? this.range.de : de };
    this.voulue = { etape: etapeDe(vers), tranche };
    if (bureau.croix !== null) bureau.croix = bureau.croix.replace(/@\d+$/, `@${vers}`);
  }

  /** Le geste qui range, et d'où l'effet est parti. */
  private range: { readonly numero: number; readonly de: number } | null = null;
  /** Le même geste l'emmène ailleurs : il ne rangeait donc rien. */
  derangerSous(numero: number): void {
    const x = this.range;
    if (x?.numero !== numero) return;
    this.range = null;
    const [p, tranche, ici] = [atelier.projet, this.tranche, emplacementDe(this.etape)];
    if (ici !== null && ici !== x.de) {
      const rendu = appliquer(p, deplacer(tranche, ici, x.de)).projet;
      atelier.annuler();
      // Autre chose s'est fait pendant ce temps, qu'un « défaire » n'a pas à reprendre : on remet, sans annuler.
      if (JSON.stringify(atelier.projet.pistes[tranche]?.effets) !== JSON.stringify(rendu.pistes[tranche]?.effets)) {
        atelier.refaire();
        atelier.faire(deplacer(tranche, ici, x.de), numero);
      }
    }
    this.voulue = { etape: etapeDe(x.de), tranche };
  }

  // --- Tant que la fenêtre est là (Fenetre.svelte) --------------------------------------------------------

  private get ici(): boolean {
    return this.visible && bureau.feuille === null;
  }
  /** Ce que valent ses LFO, ce qui entre dans ses effets et ce qui en sort : le moteur ne le dit que si on le regarde. */
  regarder(): (() => void) | undefined {
    if (!this.ici) return undefined;
    const { tranche, bus } = this;
    return untrack(() => atelier.regards.ajouter({ effets: tranche, ...(bus === null ? { sondes: tranche } : {}) }));
  }
  /** Les huit molettes du bras, que COMPOSE montre à droite de tout le son. Un kit a les mêmes dans son étape : à droite elles
   * ont un nom à elles, sans quoi la même aurait deux cadres. */
  get lesHuit(): Groupe {
    const g = this.huitDuBras;
    const { remettre } = g;
    return {
      ...g,
      lire: (p) => g.lire(p).map((m) => (m === null ? null : { ...m, id: A_DROITE + m.id })),
      ...(remettre === undefined
        ? {}
        : { remettre: (p, m, repere) => remettre(p, { ...m, id: sansCote(m.id) }, repere) }),
    };
  }
  private get huitDuBras(): Groupe {
    return atelier.kit ? lesHuitDuFut(atelier.piste, futs.choisi) : lesHuitDuSon(atelier.piste);
  }
  /** Il y a toujours un réglage choisi : celui qu'on tourne le plus, en arrivant. Une des huit du bras en est un aussi. */
  garderUnReglage(): void {
    if (!this.ici || this.choix !== null || this.lier !== null || avant.compare) return;
    const cases = this.groupe.lire(montre());
    if (cases.some((m) => m?.id === bureau.croix)) return;
    if (bureau.lieu === 'compose' && this.bus === null && nomme(this.lesHuit, montre(), bureau.croix) !== null) return;
    const id = phareDe(this.etape, cases)?.id ?? null;
    untrack(() => (bureau.croix = id));
  }
  /** Les notes reviennent : le cadre ne reste pas sur un réglage qu'on ne voit plus. */
  rendreLeCadre(): void {
    if (bureau.lieu !== 'compose' || this.visible) return;
    untrack(() => {
      const { croix } = bureau;
      if (croix?.startsWith(A_DROITE) === true) bureau.croix = sansCote(croix);
      else if (this.aCeReglage && nomme(this.huitDuBras, montre(), croix) === null) bureau.croix = null;
    });
  }
}
export const son = new Son();

/** Un double clic rend le réglage tel que le son l'avait quand on l'a pris ; un effet venu depuis, ce qu'il a de neuf. */
function commeAvant(g: Groupe, p: Projet, m: Montre): Operation | null {
  const repere = avant.de(p, m.adresse.tranche);
  if (g.remettre !== undefined) return g.remettre(p, m, repere);
  const la = repere === null ? null : nomme(g, repere, m.id);
  if (la !== null && !la.vain) return m.ecrire(la.place, la);
  return remise({ lire: g.lire }, p, m);
}

$effect.root(() => {
  $effect(() => son.quitterLeBus());
  $effect(() => son.rendreLeCadre());
  $effect(() => son.laisserPoser());
});
