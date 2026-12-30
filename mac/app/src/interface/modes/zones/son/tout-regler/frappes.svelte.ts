// Les huit fûts dans le rouleau : une rangée par fût, une frappe par case. L'ancien écran Pas n'éditait pas la
// batterie ; ce fichier fait pour elle ce que notes.ts fait pour une piste, avec les mêmes gestes. Les 512 frappes sont
// vues comme un seul motif, rangé comme dans le projet (fût × 64 + pas) : motifs.ts sait alors dire ce qui a changé.
//
// Un choisi est un pas et un fût : id = pas × 8 + fût.
import {
  borner,
  deNorme,
  NOMBRES,
  reglage,
  REGLAGES,
  reglageNomme,
  versNorme,
  type IdReglage,
  type Reglage,
} from '../../../../../gen/registre';
import {
  ecrireCible,
  lireCible,
  longueurAPart,
  longueursDesFuts,
  PAS_VIDE,
  valeurParmi,
  type Operation,
  type Pas,
} from '../../../../../modele';
import { nouveauGeste } from '../../../../composants/gestes';
import { nomDuFut } from '../../../../ecrans/batterie/fut';
import type { Edition } from '../../../../ecrans/pas/edition.svelte';
import { MESURE } from '../../../../ecrans/pas/partition';
import { avec, ranger, versCela, type Motif } from '../../../../ecrans/pas/motifs';
import {
  cibleDe,
  groupes,
  sansVerrou,
  valeurDeBase,
  verrouDe,
  type Cible,
  type Groupe,
} from '../../../../ecrans/pas/verrous';
import type { Barre, CourtCommun, Depuis, Editeur, Montee, NoteVue } from './editeur';
import { PAS_A_L_ECRAN, montres } from '../../../../etendue';

const [FUTS, PAS] = [NOMBRES.futs, PAS_A_L_ECRAN];
/** Ce que montrent les deux rangées de verrous d'une batterie neuve, et ce qu'on y verrouille le plus. */
const VOIES_DU_DEPART = ['fut_corps.declin', 'tranche.envoi_echo'] as const;
const USUELS = ['fut_corps.accord', 'fut_corps.declin', 'fut_bruit.coupure', 'fut_couleur.pano', 'fut_couleur.echo'];

const v = (p: Pas | undefined, id: IdReglage): number => valeurParmi(p?.reglages ?? {}, reglage(id));
const frappe = (p: Pas | undefined): boolean => v(p, 'frappe.actif') !== 0;
const occupe = (p: Pas | undefined): boolean => p !== undefined && (frappe(p) || Object.keys(p.verrous).length > 0);

/** Ce que montre le rouleau, au plus. */
const PERIODE_MAX = 64 * MESURE;
const pgcd = (a: number, b: number): number => (b === 0 ? a : pgcd(b, a % b));

/** La même cible, au fût f : un verrou du corps du kick devient celui du corps de la caisse. */
export function auFut(texte: string, f: number): string {
  const c = lireCible(texte);
  return reglageNomme(c.id)?.portee === 'fut' ? ecrireCible(c.id, f) : texte;
}
const verrousAuFut = (p: Pas, f: number): Pas => ({
  ...p,
  verrous: Object.fromEntries(Object.entries(p.verrous).map(([c, x]) => [auFut(c, f), x])),
});

/** Où va une valeur quand celle qu'on tient va de « de » à « vers » (recopié de ecrans/pas/edition.svelte.ts). */
function bouger(r: Reglage, valeur: number, de: number, vers: number): number {
  if (r.genre === 'choix' || r.genre === 'bascule' || valeur === de) return borner(r, vers);
  if (r.genre === 'entier') return borner(r, valeur + vers - de);
  return deNorme(r, versNorme(r, valeur) + versNorme(r, vers) - versNorme(r, de));
}

export class Frappes implements Editeur {
  readonly futs = true;
  choisis = $state.raw<readonly number[]>([0]);
  ici = $state(0);

  private depart: { geste: number; avant: Motif } | null = null;
  private poussee: (Depuis & { geste: number; dk: number; crans: number }) | null = null;
  private gommes: { geste: number; rangs: readonly number[] } | null = null;
  private presse = $state.raw<readonly { dk: number; f: number; pas: Pas }[] | null>(null);

  /** « e » : la fenêtre de temps et les voies sont gardées par le même objet que pour les autres pistes. */
  constructor(private readonly e: Edition) {}

  /** Le kit qu'on édite : la piste choisie (rouleau.svelte.ts ne donne ces gestes qu'à un kit). */
  private get tranche(): number {
    return this.e.a.piste;
  }
  private readonly piste = $derived.by(() => this.e.a.projet.pistes[this.tranche]);
  private readonly motif: Motif = $derived.by(() => (this.piste?.futs ?? []).flatMap((f) => montres(f.frappes)));
  /** Celle du motif ; chaque fût peut avoir la sienne. */
  readonly longueur = $derived.by(() => valeurParmi(this.piste?.motif ?? {}, reglage('motif.longueur')));
  private readonly longueurs = $derived.by(() => (this.piste === undefined ? [] : longueursDesFuts(this.piste)));
  private longueurDe(fut: number): number {
    return this.longueurs[fut] ?? this.longueur;
  }
  private suit(fut: number): boolean {
    return this.piste === undefined || longueurAPart(this.piste, fut) === 0;
  }
  /** Ce que dure un pas : la partition le sait pour toute piste. */
  get d(): number {
    return this.e.partition.d;
  }
  /** Celle des autres pistes ne compte pas le motif d'un kit. */
  get periode(): number {
    let a = this.e.periode;
    for (const l of [this.longueur, ...this.longueurs]) {
      const b = l * this.d;
      const ensemble = (a / pgcd(a, b)) * b;
      // Huit fûts de huit longueurs ne se retrouvent parfois qu'au bout d'heures : on s'arrête avant.
      if (ensemble <= PERIODE_MAX || l === this.longueur) a = ensemble;
    }
    return a;
  }

  readonly pas = $derived.by(() => this.pasDe(this.ici));
  readonly actif = $derived.by(() => frappe(this.pas));
  private readonly rangs = $derived.by(() => ranger(this.choisis.map((id) => this.rang(id))));

  k(id: number): number {
    return Math.floor(id / FUTS);
  }
  private fut(id: number): number {
    return id % FUTS;
  }
  rang(id: number): number {
    return this.fut(id) * PAS + (this.k(id) % this.longueurDe(this.fut(id)));
  }
  idA(k: number, note: number): number {
    return k * FUTS + note;
  }
  private pasDe(id: number): Pas {
    return this.motif[this.rang(id)] ?? PAS_VIDE;
  }
  notesEntre(de: number, a: number): NoteVue[] {
    const l: NoteVue[] = [];
    for (let k = Math.max(0, Math.ceil(de / this.d)); k * this.d < a; k++)
      for (let f = 0; f < FUTS; f++) {
        const id = this.idA(k, f);
        const p = this.pasDe(id);
        if (frappe(p)) l.push({ id, k, note: f, duree: 1, velocite: v(p, 'frappe.velocite'), faible: false });
      }
    return l;
  }
  /** Une seule rangée tient dans la voie : celle du fût choisi. */
  forces(notes: readonly NoteVue[]): NoteVue[] {
    const f = this.fut(this.ici);
    return notes.filter((n) => n.note === f);
  }
  nom(id: number): string {
    return frappe(this.pasDe(id)) ? nomDuFut(this.fut(id)) : '';
  }
  place(id: number): string {
    return this.e.partition.nom(this.k(id));
  }

  choisir(id: number): void {
    this.choisis = [id];
    this.ici = id;
  }
  prendre(id: number): void {
    if (this.choisis.includes(id)) this.ici = id;
  }
  ajouter(id: number): void {
    const autres = this.choisis.filter((x) => x !== id);
    if (autres.length === this.choisis.length) {
      this.choisis = ranger([...autres, id]);
      this.ici = id;
    } else if (autres.length > 0) {
      this.choisis = autres;
      if (this.ici === id) this.ici = autres.at(-1) ?? id;
    }
  }
  choisirCeux(ids: readonly number[]): void {
    if (ids.length === 0) return;
    this.choisis = ranger(ids);
    if (!this.choisis.includes(this.ici)) this.ici = Math.min(...ids);
  }
  /** Tout ce qui frappe dans le tour du motif où l'on est. */
  toutChoisir(): void {
    const ici = this.k(this.ici);
    this.choisirCeux(
      this.occupees().map((rang) => {
        const f = Math.floor(rang / PAS);
        return this.idA(ici - (ici % this.longueurDe(f)) + (rang % PAS), f);
      }),
    );
  }
  private occupees(): number[] {
    return this.motif.flatMap((p, rang) =>
      rang % PAS < this.longueurDe(Math.floor(rang / PAS)) && occupe(p) ? [rang] : [],
    );
  }
  voisin(dk: number, etendre: boolean): void {
    const k = Math.min(Math.max(this.k(this.ici) + dk, 0), Math.ceil(this.periode / this.d) - 1);
    const id = this.idA(k, this.fut(this.ici));
    this.choisis = etendre ? ranger([...this.choisis, id]) : [id];
    this.ici = id;
  }

  // Changer

  private avantLe(geste: number): Motif {
    if (this.depart?.geste !== geste) this.depart = { geste, avant: this.motif };
    return this.depart.avant;
  }
  private poserMotif(apres: Motif, geste: number, autres: readonly Operation[] = []): void {
    const o = versCela(this.tranche, this.motif, apres);
    const l = o === null ? autres : [...autres, o];
    const [une] = l;
    if (une !== undefined)
      this.e.a.faire(l.length === 1 ? une : { op: 'ensemble', nom: 'frappes', operations: l }, geste);
  }
  private surLesChoisis(f: (p: Pas, fut: number) => Pas, geste: number): void {
    this.poserMotif(
      this.avantLe(geste).map((p, rang) => (this.rangs.includes(rang) ? f(p, Math.floor(rang / PAS)) : p)),
      geste,
    );
  }

  poser(k: number, note: number, geste: number): void {
    const id = this.idA(k, note);
    const rang = this.rang(id);
    // Dans un même geste, un trait en pose plusieurs : il part de ce qu'il a déjà fait.
    this.poserMotif(
      this.motif.map((p, i) => (i === rang ? avec(p, { 'frappe.actif': 1 }) : p)),
      geste,
    );
    this.choisir(id);
  }

  mener(depuis: Depuis, dk: number, montee: Montee | null, geste: number, copie = false): void {
    const avant = this.avantLe(geste);
    const places = depuis.choisis.map((id) => ({ k: this.k(id), f: this.fut(id), rang: this.rang(id) }));
    const juste = Math.max(dk, -Math.min(...places.map((p) => p.k)));
    // Vers le haut de l'écran : un fût de rang plus petit. Le groupe s'arrête au bord, sans se tasser.
    const voulu = montee === null ? 0 : 'crans' in montee ? -montee.crans : montee.a - montee.de;
    const df = Math.min(
      Math.max(voulu, -Math.min(...places.map((p) => p.f))),
      FUTS - 1 - Math.max(...places.map((p) => p.f)),
    );
    const pleines = places.filter((p) => occupe(avant[p.rang]));
    const apres = [...avant];
    const bouge = df !== 0 || places.some((p) => juste % this.longueurDe(p.f) !== 0);
    if (!(copie && bouge)) for (const p of pleines) apres[p.rang] = PAS_VIDE;
    for (const { k, f, rang } of pleines)
      apres[this.rang(this.idA(k + juste, f + df))] = verrousAuFut(avant[rang] ?? PAS_VIDE, f + df);
    this.poserMotif(apres, geste);
    this.choisis = ranger(places.map(({ k, f }) => this.idA(k + juste, f + df)));
    this.ici = this.idA(this.k(depuis.ici) + juste, this.fut(depuis.ici) + df);
  }
  pousser(dk: number, crans: number, geste: number): void {
    const { choisis, ici } = this;
    if (this.poussee?.geste !== geste) this.poussee = { geste, choisis, ici, dk: 0, crans: 0 };
    const p = this.poussee;
    p.dk += dk;
    p.crans += crans;
    this.mener(p, p.dk, { crans: p.crans }, geste);
  }
  /** Une frappe n'a pas de durée. */
  etirer(): void {
    return;
  }
  etirerEncore(): void {
    return;
  }
  effacer(): void {
    this.gommer(this.choisis, nouveauGeste());
    this.choisir(this.ici);
  }
  gommer(ids: readonly number[], geste: number): void {
    const deja = this.gommes?.geste === geste ? this.gommes.rangs : [];
    const rangs = [...deja, ...ids.map((id) => this.rang(id))];
    this.gommes = { geste, rangs };
    this.poserMotif(
      this.avantLe(geste).map((p, i) => (rangs.includes(i) && p !== PAS_VIDE ? PAS_VIDE : p)),
      geste,
    );
  }
  basculer(): void {
    const actif = this.actif ? 0 : 1;
    this.surLesChoisis((p) => avec(p, { 'frappe.actif': actif }), nouveauGeste());
  }

  id(court: CourtCommun): IdReglage {
    return `frappe.${court}`;
  }
  valeur(id: IdReglage): number {
    return v(this.pas, id);
  }
  regler(id: IdReglage, valeur: number, geste = nouveauGeste()): void {
    const r = reglage(id);
    const de = v(this.avantLe(geste)[this.rang(this.ici)], id);
    this.surLesChoisis((p) => avec(p, { [id]: bouger(r, v(p, id), de, valeur) }), geste);
  }
  peindreForce(ids: readonly number[], velocite: number | null, geste: number): void {
    const r = reglage('frappe.velocite');
    const rangs = ids.map((id) => this.rang(id));
    this.poserMotif(
      this.motif.map((p, i) =>
        rangs.includes(i) && frappe(p) ? avec(p, { 'frappe.velocite': borner(r, velocite ?? r.defaut) }) : p,
      ),
      geste,
    );
  }

  // Les verrous. Celui d'un réglage de fût vise toujours le fût de sa frappe.

  /** Ce qui est gardé ne dit pas le fût ; une voie d'instrument (celles du départ) n'a pas de sens ici. */
  readonly cibles: readonly (Cible | null)[] = $derived.by(() =>
    this.e.vue.voies.map((t, i) => this.cible(t) ?? this.cible(VOIES_DU_DEPART[i] ?? '')),
  );
  private cible(texte: string, f = this.fut(this.ici)): Cible | null {
    return cibleDe(this.e.a.projet, this.tranche, auFut(texte, f));
  }
  get tenue(): number {
    return this.e.vue.tenue;
  }
  tenir(voie: number): void {
    this.e.vue.tenue = voie;
  }
  montrerVoie(voie: number, c: Cible): void {
    const l = this.cibles.map((x) => auFut(x?.texte ?? '', 0));
    const texte = auFut(c.texte, 0);
    const autre = l.indexOf(texte);
    if (autre >= 0) l[autre] = l[voie] ?? texte;
    l[voie] = texte;
    this.e.vue.voies = l;
    this.tenir(voie);
  }
  get coteDs(): boolean {
    return this.e.coteDs;
  }
  valeurDe(c: Cible): { valeur: number; verrouille: boolean } {
    const x = verrouDe(this.pas, c.texte);
    return x === null
      ? { valeur: valeurDeBase(this.e.a.projet, this.tranche, c), verrouille: false }
      : { valeur: borner(c.r, x), verrouille: true };
  }
  readonly verrousDuPas: readonly Cible[] = $derived.by(() =>
    Object.keys(this.pas.verrous).flatMap((t) => cibleDe(this.e.a.projet, this.tranche, t) ?? []),
  );
  private base(texte: string, f: number): number {
    const c = this.cible(texte, f);
    return c === null ? 0 : valeurDeBase(this.e.a.projet, this.tranche, c);
  }
  verrouillerA(c: Cible, valeur: number, geste = nouveauGeste()): void {
    const f0 = this.fut(this.ici);
    const de = verrouDe(this.avantLe(geste)[this.rang(this.ici)] ?? PAS_VIDE, c.texte) ?? this.base(c.texte, f0);
    this.surLesChoisis((p, f) => {
      const texte = auFut(c.texte, f);
      const x = verrouDe(p, texte) ?? this.base(texte, f);
      return { ...p, verrous: { ...p.verrous, [texte]: bouger(c.r, x, de, valeur) } };
    }, geste);
  }
  verrouiller(c: Cible): void {
    this.surLesChoisis((p, f) => {
      const texte = auFut(c.texte, f);
      if (verrouDe(p, texte) !== null) return p;
      return { ...p, verrous: { ...p.verrous, [texte]: this.base(texte, f) } };
    }, nouveauGeste());
    this.montrerVoie(this.tenue, c);
  }
  liberer(cibles: readonly Cible[]): void {
    this.surLesChoisis(
      (p, f) =>
        sansVerrou(
          p,
          cibles.map((c) => auFut(c.texte, f)),
        ),
      nouveauGeste(),
    );
  }
  peindreVerrou(ids: readonly number[], c: Cible, part: number | null, geste: number): void {
    const rangs = ids.map((id) => this.rang(id));
    this.poserMotif(
      this.motif.map((p, i) => {
        if (!rangs.includes(i)) return p;
        const texte = auFut(c.texte, Math.floor(i / PAS));
        if (part === null) return sansVerrou(p, [texte]);
        return { ...p, verrous: { ...p.verrous, [texte]: deNorme(c.r, part) } };
      }),
      geste,
    );
  }
  barres(ks: readonly number[], c: Cible): Barre[] {
    const f = this.fut(this.ici);
    return ks.map((k) => {
      const id = this.idA(k, f);
      const x = verrouDe(this.pasDe(id), c.texte);
      return { id, k, part: x === null ? null : versNorme(c.r, x) };
    });
  }
  /** Les couches du fût choisi d'abord, puis ce que toute la batterie partage. */
  groupes(): Groupe[] {
    const par: Groupe[] = [];
    for (const r of REGLAGES) {
      const c = r.portee === 'fut' ? this.cible(r.id) : null;
      if (c === null) continue;
      const nom = c.long.slice(0, c.long.indexOf(', '));
      const g = par.find((x) => x.nom === nom);
      if (g === undefined) par.push({ nom, cibles: [c] });
      else g.cibles.push(c);
    }
    return [...par, ...groupes(this.e.a.projet, this.tranche)];
  }
  proposees(): Cible[] {
    const pris = this.motif.flatMap((p) => Object.keys(p.verrous).map((t) => auFut(t, this.fut(this.ici))));
    const l = [...pris, ...USUELS.map((t) => auFut(t, this.fut(this.ici)))];
    return l.filter((t, i) => l.indexOf(t) === i).flatMap((t) => this.cible(t) ?? []);
  }

  // Copier, coller, doubler

  copier(): boolean {
    const debut = Math.min(...this.choisis.map((id) => this.k(id)));
    const l = this.choisis
      .map((id) => ({ dk: this.k(id) - debut, f: this.fut(id), pas: this.pasDe(id) }))
      .filter((x) => occupe(x.pas));
    if (l.length > 0) this.presse = l;
    return l.length > 0;
  }
  couper(): void {
    if (this.copier()) this.effacer();
  }
  coller(): void {
    if (this.presse !== null) this.collerA(this.presse, this.k(this.ici));
  }
  /** Chaque frappe garde son fût. Ce qui dépasse la fin du motif n'est pas collé. */
  private collerA(presse: readonly { dk: number; f: number; pas: Pas }[], k: number): void {
    const dedans = presse.filter((x) => (k % this.longueurDe(x.f)) + x.dk < this.longueurDe(x.f));
    if (dedans.length === 0) return;
    const apres = [...this.motif];
    for (const x of dedans) apres[this.rang(this.idA(k + x.dk, x.f))] = x.pas;
    this.poserMotif(apres, nouveauGeste());
    const ids = dedans.map((x) => this.idA(k + x.dk, x.f));
    this.ici = Math.min(...ids);
    this.choisirCeux(ids);
  }
  dupliquer(): void {
    const occupees = this.occupees();
    if (this.peutDoubler && occupees.length > 1 && occupees.every((r) => this.rangs.includes(r))) {
      this.doubler();
      return;
    }
    const garde = this.presse;
    const ks = this.choisis.map((id) => this.k(id));
    if (this.copier() && this.presse !== null) this.collerA(this.presse, Math.max(...ks) + 1);
    this.presse = garde;
  }
  get peutDoubler(): boolean {
    return 2 * this.longueur <= PAS;
  }
  doubler(): void {
    const l = this.longueur;
    if (!this.peutDoubler) return;
    const apres = this.motif.map((p, i) =>
      this.suit(Math.floor(i / PAS)) && i % PAS >= l && i % PAS < 2 * l ? (this.motif[i - l] ?? p) : p,
    );
    const adresse = { tranche: this.tranche, rang: 0, id: 'motif.longueur' } as const;
    this.poserMotif(apres, nouveauGeste(), [{ op: 'regler', adresse, valeur: 2 * l }]);
  }
}
