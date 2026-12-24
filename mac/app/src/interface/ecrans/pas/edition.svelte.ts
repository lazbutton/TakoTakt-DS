// Ce que l'écran Pas montre et tout ce qu'il fait : le pas choisi et ceux qui le sont avec lui, la fenêtre de
// temps et de hauteur, les voies ; poser, déplacer, étirer, régler, verrouiller, copier, coller. Tout
// changement devient une opération du modèle, par l'atelier. Essayé sans écran dans
// essais/unitaires/pas-edition.test.ts.
//
// Un geste (un numéro de nouveauGeste) se calcule toujours depuis les pas d'avant lui : une note qu'on traîne
// par-dessus d'autres ne les efface que là où on la lâche, et il ne fait qu'une annulation.
import { borner, deNorme, reglage, versNorme, type IdReglage, type Reglage } from '../../../gen/registre';
import { PAS_VIDE, TRANCHES_DE_PISTE, type Json, type Operation } from '../../../modele';
import { nouveauGeste } from '../../composants/gestes';
import { atelier, type Atelier } from '../../etat/atelier.svelte';
import type { Cadrage } from './geometrie';
import {
  avec,
  coller,
  copier,
  deplacer,
  doubler,
  effacer,
  etirer,
  ranger,
  versCela,
  type Motif,
  type Presse,
} from './motifs';
import { estActif, estOccupe, MESURE, Partition, periode, SENS, valeurDuPas } from './partition';
import { cibleDe, pourLaPiste, sansVerrou, valeurDeBase, verrouDe, VOIES_DU_DEPART, type Cible } from './verrous';

/** Les mesures que la fenêtre peut montrer. */
export const LARGEURS = [1, 2, 4] as const;

/** Ce qu'on regarde d'une piste, et qui s'enregistre avec le projet. */
interface VueGardee {
  /** Le premier instant de la fenêtre, en impulsions, et ses mesures. */
  debut: number;
  mesures: number;
  /** Les pistes qu'on voit derrière. */
  derriere: readonly boolean[];
  /** Ce que montrent les deux voies du bas, et celle que tient le module du pas. */
  voies: readonly string[];
  tenue: number;
}
const AU_DEPART: VueGardee = {
  debut: 0,
  mesures: 4,
  derriere: [true, false, false, true],
  voies: VOIES_DU_DEPART,
  tenue: 0,
};

/** Relit une vue d'un fichier : ce qui y manque, ou n'y va pas, est comme au départ. */
export function relireVue(lu: Json | undefined): VueGardee {
  if (typeof lu !== 'object' || lu === null || Array.isArray(lu)) return AU_DEPART;
  const v = lu as Readonly<Record<string, Json>>;
  const mesures = LARGEURS.find((l) => l === v['mesures']) ?? AU_DEPART.mesures;
  const liste = <T>(x: Json | undefined, n: number, de: (y: unknown) => y is T): readonly T[] | null =>
    Array.isArray(x) && x.length === n && (x as readonly unknown[]).every(de) ? (x as unknown as readonly T[]) : null;
  const debut = v['debut'];
  return {
    debut: typeof debut === 'number' && debut >= 0 && Number.isInteger(debut / MESURE) ? debut : 0,
    mesures,
    derriere: liste(v['derriere'], 4, (y) => typeof y === 'boolean') ?? AU_DEPART.derriere,
    voies: liste(v['voies'], VOIES_DU_DEPART.length, (y) => typeof y === 'string') ?? AU_DEPART.voies,
    tenue: v['tenue'] === 1 ? 1 : 0,
  };
}

/** Ce qu'on regarde d'une piste. La fenêtre et ce qu'elle montre s'enregistrent avec le projet ; le reste demeure
 * quand on change de piste ou d'onglet. */
export class VueDePiste {
  /** Les pas choisis, en numéros depuis le début du morceau, dans l'ordre. */
  choisis = $state.raw<readonly number[]>([0]);
  /** Celui que montrent les cellules : toujours un des choisis. */
  ici = $state(0);
  /** Les rangées choisies à la main ; null : celles qu'il faut. */
  cadrage = $state.raw<Cadrage | null>(null);

  private readonly cle: string;
  private readonly gardee = $derived.by(() => relireVue(this.a.ecran[this.cle]));

  constructor(
    private readonly a: Atelier,
    tranche: number,
  ) {
    this.cle = `pas.${tranche}`;
  }
  private garder(change: Partial<VueGardee>): void {
    this.a.noterEcran(this.cle, { ...this.gardee, ...change });
  }
  get debut(): number {
    return this.gardee.debut;
  }
  set debut(debut: number) {
    this.garder({ debut });
  }
  get mesures(): number {
    return this.gardee.mesures;
  }
  /** La fenêtre va d'une page à l'autre : elle commence toujours à un multiple de sa largeur. */
  set mesures(mesures: number) {
    this.garder({ mesures, debut: pasDeLaVue(this.gardee.debut, mesures * MESURE) });
  }
  get derriere(): readonly boolean[] {
    return this.gardee.derriere;
  }
  set derriere(derriere: readonly boolean[]) {
    this.garder({ derriere });
  }
  get voies(): readonly string[] {
    return this.gardee.voies;
  }
  set voies(voies: readonly string[]) {
    this.garder({ voies });
  }
  get tenue(): number {
    return this.gardee.tenue;
  }
  set tenue(tenue: number) {
    this.garder({ tenue });
  }
}

const pasDeLaVue = (n: number, pas: number): number => Math.floor(n / pas) * pas;

export class Edition {
  private readonly vues: readonly VueDePiste[];
  readonly vue: VueDePiste = $derived.by(() => {
    const v = this.vues[this.a.piste];
    if (v === undefined) throw new Error(`pas de piste ${this.a.piste}`);
    return v;
  });
  /** On traîne quelque chose : la fenêtre ne suit pas la lecture. */
  enMain = $state(false);

  private readonly morceau = $derived.by(() => this.a.projet.morceau);
  private readonly piste = $derived.by(() => this.a.projet.pistes[this.a.piste]);
  readonly motif: Motif = $derived.by(() => this.piste?.pas ?? []);
  readonly partition = $derived.by(() => {
    const p = this.piste;
    if (p === undefined) throw new Error(`pas de piste ${this.a.piste}`);
    return new Partition(this.morceau, p, this.a.piste);
  });
  readonly periode = $derived.by(() => periode(this.a.projet));

  /** Les rangs du motif des pas choisis, chacun une fois. */
  readonly rangs: readonly number[] = $derived.by(() => ranger(this.vue.choisis.map((k) => this.partition.rang(k))));
  readonly pas = $derived.by(() => this.partition.pas(this.vue.ici));
  readonly actif = $derived.by(() => estActif(this.pas));
  readonly cibles: readonly (Cible | null)[] = $derived.by(() =>
    this.vue.voies.map((t) => cibleDe(this.a.projet, this.a.piste, t)),
  );
  /** Où passe la lecture, ramené dans la période ; null à l'arrêt. */
  readonly tete = $derived.by(() => {
    const p = this.a.magasin.position;
    return p === null || p.lecture !== 1 ? null : (Math.max(p.pas_morceau, 0) * 6) % this.periode;
  });
  /** Le pas de la piste que joue la lecture. */
  readonly joue = $derived.by(() => (this.tete === null ? null : Math.floor(this.tete / this.partition.d)));

  private presse = $state.raw<Presse | null>(null);
  private depart: { geste: number; tranche: number; avant: Motif } | null = null;
  private suivie: number | null = null;
  private etirement: { geste: number; dp: number } | null = null;
  private poussee: { geste: number; choisis: readonly number[]; ici: number; dk: number; dn: number } | null = null;

  constructor(readonly a: Atelier) {
    // Par tranche, et elles ne se suivent pas : une vue de trop, aux retours et au général, ne sert à rien.
    this.vues = Array.from({ length: Math.max(...TRANCHES_DE_PISTE) + 1 }, (_, t) => new VueDePiste(a, t));
  }

  // La fenêtre

  /** La fenêtre va avec la lecture tant qu'on la laisse avec elle. */
  suivreLaLecture(t: number | null): void {
    if (this.enMain) return;
    const v = this.vue;
    const page = t === null ? null : pasDeLaVue(t, v.mesures * MESURE);
    if (page !== null && page !== this.suivie && (this.suivie === null || v.debut === this.suivie)) v.debut = page;
    this.suivie = page;
  }
  /** La période a raccourci (un motif, la progression, un autre projet) : ce qu'on regardait au-delà y revient. */
  revenir(): void {
    const { partition: q, vue: v, periode: p } = this;
    if (v.debut >= p) v.debut = 0;
    if (v.ici * q.d >= p || v.choisis.some((k) => k * q.d >= p)) this.choisir(v.ici % Math.ceil(p / q.d));
  }
  /** Tourne la page. */
  tourner(pages: number): void {
    const v = this.vue;
    const l = v.mesures * MESURE;
    v.debut = Math.min(Math.max(v.debut + pages * l, 0), Math.max(this.periode - l, 0));
  }
  /** Montre plus ou moins de mesures, autour de cet instant. */
  elargir(crans: number, autour: number): void {
    const v = this.vue;
    const i = LARGEURS.findIndex((l) => l === v.mesures) + crans;
    const mesures = LARGEURS[Math.min(Math.max(i, 0), LARGEURS.length - 1)] ?? 4;
    v.mesures = mesures;
    v.debut = pasDeLaVue(autour, mesures * MESURE);
  }
  private montrer(k: number): void {
    const v = this.vue;
    const [t, l] = [k * this.partition.d, v.mesures * MESURE];
    if (t < v.debut || t >= v.debut + l) v.debut = pasDeLaVue(t, l);
  }

  // Choisir

  choisir(k: number): void {
    this.vue.choisis = [k];
    this.vue.ici = k;
  }
  /** Avec Maj : l'ajoute aux choisis, ou l'en retire. Il en reste toujours un. */
  ajouter(k: number): void {
    const v = this.vue;
    const autres = v.choisis.filter((x) => x !== k);
    if (autres.length === v.choisis.length) {
      v.choisis = [...autres, k].sort((x, y) => x - y);
      v.ici = k;
    } else if (autres.length > 0) {
      v.choisis = autres;
      if (v.ici === k) v.ici = autres.at(-1) ?? k;
    }
  }
  choisirCeux(ks: readonly number[]): void {
    const [premier] = ks;
    if (premier === undefined) return;
    this.vue.choisis = ranger(ks);
    if (!this.vue.choisis.includes(this.vue.ici)) this.vue.ici = Math.min(...ks);
  }
  /** Tous les pas du motif qui font quelque chose. */
  toutChoisir(): void {
    const v = this.vue;
    const debut = v.ici - this.partition.rang(v.ici);
    this.choisirCeux(this.occupes().map((i) => debut + i));
  }
  /** Le pas d'à côté. « etendre » : en plus de ceux qui le sont déjà. */
  voisin(dk: number, etendre: boolean): void {
    const v = this.vue;
    const k = Math.min(Math.max(v.ici + dk, 0), Math.ceil(this.periode / this.partition.d) - 1);
    if (etendre) v.choisis = ranger([...v.choisis, k]);
    else v.choisis = [k];
    v.ici = k;
    this.montrer(k);
  }
  private occupes(): number[] {
    return this.motif.slice(0, this.partition.longueur).flatMap((p, i) => (estOccupe(p) ? [i] : []));
  }

  // Changer les pas

  private avantLe(geste: number): Motif {
    if (this.depart?.geste !== geste || this.depart.tranche !== this.a.piste) {
      this.depart = { geste, tranche: this.a.piste, avant: this.motif };
    }
    return this.depart.avant;
  }
  private poserMotif(apres: Motif, geste: number, autres: readonly Operation[] = []): void {
    const o = versCela(this.a.piste, this.motif, apres);
    const l = o === null ? autres : [...autres, o];
    const [une] = l;
    if (une !== undefined) this.a.faire(l.length === 1 ? une : { op: 'ensemble', nom: 'pas', operations: l }, geste);
  }

  /** Pose une note au pas k. Là où l'accord donne la hauteur, le pas s'allume seulement. */
  poser(k: number, note: number, geste = nouveauGeste()): void {
    const i = this.partition.rang(k);
    const v = { 'pas.actif': 1, ...this.partition.pourJouer(k, note) };
    this.poserMotif(
      this.avantLe(geste).map((p, j) => (j === i ? avec(p, v) : p)),
      geste,
    );
    this.choisir(k);
  }

  /** Mène les choisis de « dk » pas et « dn » demi-tons de là où ils étaient au début du geste. « depuis » : le
   * choix de ce moment-là. */
  mener(
    depuis: { choisis: readonly number[]; ici: number },
    dk: number,
    dn: number,
    geste: number,
    copie = false,
  ): void {
    const { partition: q, vue: v } = this;
    const juste = Math.max(dk, -Math.min(...depuis.choisis));
    const departDe = (rang: number): number => depuis.choisis.find((k) => q.rang(k) === rang) ?? rang;
    const avant = this.avantLe(geste);
    // La note de chacun là d'où il part : l'accord y donnait sa hauteur à un degré.
    const apres = deplacer(avant, q.longueur, ranger(depuis.choisis.map((k) => q.rang(k))), juste, {
      copie: copie && juste % q.longueur !== 0,
      hauteur: (p, i) => {
        if (dn === 0 || q.hauteur === 'accord') return p;
        if (q.hauteur === 'note')
          return avec(p, { 'pas.note': borner(reglage('pas.note'), valeurDuPas(p, 'pas.note') + dn) });
        const k = departDe(i);
        const [note = 0] = this.notesDuDepart(k, geste);
        return avec(p, q.pourJouer(k + juste, note + dn));
      },
    });
    this.poserMotif(apres, geste);
    v.choisis = depuis.choisis.map((k) => k + juste);
    v.ici = depuis.ici + juste;
  }
  private notesDuDepart(k: number, geste: number): readonly number[] {
    const p = this.piste;
    if (p === undefined) return [];
    return new Partition(this.morceau, { ...p, pas: this.avantLe(geste) }, this.a.piste).notes(k).notes;
  }
  /** Au clavier : d'un cran de plus. Une touche tenue garde son geste, et passe par-dessus les autres notes sans
   * les effacer. */
  pousser(dk: number, dn: number, geste = nouveauGeste()): void {
    const { choisis, ici } = this.vue;
    if (this.poussee?.geste !== geste) this.poussee = { geste, choisis, ici, dk: 0, dn: 0 };
    const p = this.poussee;
    p.dk = Math.max(p.dk + dk, -Math.min(...p.choisis));
    p.dn += dn;
    this.mener(p, p.dk, p.dn, geste);
    this.montrer(this.vue.ici);
  }

  /** Étire les choisis de « dp » pas depuis le début du geste. */
  etirer(dp: number, geste = nouveauGeste()): void {
    this.poserMotif(etirer(this.avantLe(geste), this.rangs, dp), geste);
  }

  /** Au clavier : d'un cran de plus. */
  etirerEncore(dp: number, geste: number): void {
    const plus = this.etirement?.geste === geste ? this.etirement.dp + dp : dp;
    this.etirement = { geste, dp: plus };
    this.etirer(plus, geste);
  }

  /** Efface les choisis : leur note et leurs verrous. */
  effacer(): void {
    this.poserMotif(effacer(this.motif, this.rangs), nouveauGeste());
    this.choisir(this.vue.ici);
  }
  /** Allume ou éteint les choisis ; éteints, ils gardent leurs réglages. */
  basculer(): void {
    const v = this.actif ? 0 : 1;
    this.surLesChoisis((p) => avec(p, { 'pas.actif': v }), nouveauGeste());
  }

  private surLesChoisis(f: (p: Motif[number]) => Motif[number], geste: number): void {
    this.poserMotif(
      this.avantLe(geste).map((p, i) => (this.rangs.includes(i) ? f(p) : p)),
      geste,
    );
  }

  /** Règle le pas choisi ; les autres choisis bougent d'autant, sauf un choix, qu'ils prennent tel quel. */
  readonly regler = (id: IdReglage, valeur: number, geste = nouveauGeste()): void => {
    const r = reglage(id);
    const de = valeurDuPas(this.avantLe(geste)[this.partition.rang(this.vue.ici)] ?? PAS_VIDE, id);
    this.surLesChoisis((p) => avec(p, { [id]: bouger(r, valeurDuPas(p, id), de, valeur) }), geste);
  };

  // Les verrous

  /** Ce que vaut une cible au pas choisi, et s'il la verrouille. */
  valeurDe(c: Cible): { valeur: number; verrouille: boolean } {
    const v = verrouDe(this.pas, c.texte);
    return v === null
      ? { valeur: valeurDeBase(this.a.projet, this.a.piste, c), verrouille: false }
      : { valeur: borner(c.r, v), verrouille: true };
  }
  /** La console DS joue cette piste : elle ne verrouille rien. */
  readonly coteDs = $derived.by(() => this.a.valeur({ tranche: this.a.piste, rang: 0, id: 'piste.cote' }) === 0);
  /** Tout ce que verrouille le pas choisi. */
  readonly verrousDuPas: readonly Cible[] = $derived.by(() =>
    Object.keys(this.pas.verrous).flatMap((t) => cibleDe(this.a.projet, this.a.piste, t) ?? []),
  );
  /** Verrouille la cible aux pas choisis, comme « regler ». */
  verrouillerA(c: Cible, valeur: number, geste = nouveauGeste()): void {
    const base = valeurDeBase(this.a.projet, this.a.piste, c);
    const de = verrouDe(this.avantLe(geste)[this.partition.rang(this.vue.ici)] ?? PAS_VIDE, c.texte) ?? base;
    this.surLesChoisis(
      (p) => ({ ...p, verrous: { ...p.verrous, [c.texte]: bouger(c.r, verrouDe(p, c.texte) ?? base, de, valeur) } }),
      geste,
    );
  }
  /** Verrouille la cible là où elle en est, aux choisis qui ne le font pas ; la voie tenue la montre. */
  verrouiller(c: Cible): void {
    const base = valeurDeBase(this.a.projet, this.a.piste, c);
    this.surLesChoisis(
      (p) => (verrouDe(p, c.texte) === null ? { ...p, verrous: { ...p.verrous, [c.texte]: base } } : p),
      nouveauGeste(),
    );
    this.montrerVoie(this.vue.tenue, c.texte);
  }
  liberer(cibles: readonly string[], geste = nouveauGeste()): void {
    this.surLesChoisis((p) => sansVerrou(p, cibles), geste);
  }
  /** La voie montre cette cible. L'autre voie la montrait : elles échangent. */
  montrerVoie(voie: number, cible: string): void {
    const v = this.vue;
    const l = [...v.voies];
    const autre = l.indexOf(cible);
    if (autre >= 0) l[autre] = l[voie] ?? cible;
    l[voie] = cible;
    v.voies = l;
  }

  /** Dans une voie, met ces pas à cette place (de 0 à 1) ; « null » : les relâche. La première voie est la
   * vélocité : seuls ceux qui jouent en ont une. */
  peindre(voie: number, ks: readonly number[], place: number | null, geste: number): void {
    const { partition: q } = this;
    const rangs = ks.map((k) => q.rang(k));
    // Un trait passe sur des pas l'un après l'autre : il part de ce qu'il a déjà fait.
    this.avantLe(geste);
    const c = voie === 0 ? null : (this.cibles[voie - 1] ?? null);
    if (voie > 0 && c === null) return;
    const r = c?.r ?? reglage('pas.velocite');
    const apres = this.motif.map((p, i) => {
      if (!rangs.includes(i)) return p;
      if (c === null) {
        const v = place === null ? r.defaut : borner(r, place * r.max);
        return estActif(p) ? avec(p, { 'pas.velocite': v }) : p;
      }
      return place === null
        ? sansVerrou(p, [c.texte])
        : { ...p, verrous: { ...p.verrous, [c.texte]: deNorme(r, place) } };
    });
    this.poserMotif(apres, geste);
  }

  // Copier, coller

  get peutColler(): boolean {
    return this.presse !== null;
  }
  copier(): boolean {
    const { partition: q, vue: v } = this;
    const lu = copier(
      this.a.piste,
      v.choisis.map((k) => ({ k, pas: q.pas(k) })),
    );
    if (lu !== null) this.presse = lu;
    return lu !== null;
  }
  couper(): void {
    if (this.copier()) this.effacer();
  }
  /** Colle au pas choisi. Ce qui dépasse la fin du motif n'est pas collé. */
  coller(): void {
    if (this.presse !== null) this.collerA(this.presse, this.vue.ici);
  }
  private collerA(presse: Presse, k: number): void {
    const { partition: q } = this;
    const i = q.rang(k);
    const pas = presse.pas.map((x) => ({ ...x, pas: pourLaPiste(this.a.projet, this.a.piste, x.pas) }));
    this.poserMotif(coller(this.motif, q.longueur, i, { ...presse, pas }), nouveauGeste());
    const colles = pas.filter((x) => i + x.ecart < q.longueur).map((x) => k + x.ecart);
    if (colles.length === 0) return;
    this.vue.ici = Math.min(...colles);
    this.choisirCeux(colles);
    this.montrer(this.vue.ici);
  }
  /** Redit les choisis juste après eux. Tout le motif choisi : il double. */
  dupliquer(): void {
    const { partition: q, vue: v } = this;
    const occupes = this.occupes();
    const tout = occupes.length > 1 && occupes.every((i) => this.rangs.includes(i));
    const double = tout ? doubler(this.motif, q.longueur) : null;
    if (double !== null) {
      const l = q.longueur;
      const debut = v.ici - q.rang(v.ici);
      const rangs = this.rangs;
      const adresse = { tranche: this.a.piste, rang: 0, id: 'motif.longueur' } as const;
      this.poserMotif(double, nouveauGeste(), [{ op: 'regler', adresse, valeur: 2 * l }]);
      // La copie, dans le tour du motif où l'on est.
      const tour = debut - this.partition.rang(debut);
      this.vue.ici = tour + l + Math.min(...rangs);
      this.choisirCeux(rangs.map((i) => tour + l + i));
      this.montrer(this.vue.ici);
      return;
    }
    const lu = copier(
      this.a.piste,
      v.choisis.map((k) => ({ k, pas: q.pas(k) })),
    );
    const [de, a] = [Math.min(...v.choisis), Math.max(...v.choisis)];
    if (lu !== null && q.rang(de) + (a - de) + 1 < q.longueur) this.collerA(lu, a + 1);
  }

  // Le motif

  reglerMotif(id: IdReglage, valeur: number, geste: number): void {
    this.a.regler({ tranche: this.a.piste, rang: 0, id }, valeur, geste);
  }
  valeurDuMotif(id: IdReglage): number {
    return this.a.valeur({ tranche: this.a.piste, rang: 0, id });
  }
  /** L'arpège se lit d'une note à la suivante ; les autres, non. */
  readonly arpege = $derived.by(() => this.partition.sens < SENS.accord);
}

/** Où va une valeur quand celle qu'on tient va de « de » à « vers » : d'autant sur la jauge, ou de crans. */
function bouger(r: Reglage, valeur: number, de: number, vers: number): number {
  if (r.genre === 'choix' || r.genre === 'bascule' || valeur === de) return borner(r, vers);
  if (r.genre === 'entier') return borner(r, valeur + vers - de);
  return deNorme(r, versNorme(r, valeur) + versNorme(r, vers) - versNorme(r, de));
}

/** Celle de l'écran. */
export const edition = new Edition(atelier);
