// Une piste d'instrument dans le rouleau. Tout ce que l'écran Pas sait faire vient de lui (ecrans/pas/edition :
// choisir, étirer, régler, verrouiller, copier, coller) ; ce qui est écrit ici est ce qu'il n'a pas : monter dans la
// gamme, passer d'un degré à l'autre, dessiner une note d'un trait, gommer.
import { reglage, versNorme, type IdReglage } from '../../../../../gen/registre';
import type { Pas } from '../../../../../modele';
import { nomDeNote } from '../../../../composants/touches';
import { Partition, valeurDuPas } from '../../../../ecrans/pas/partition';
import type { Edition } from '../../../../ecrans/pas/edition.svelte';
import { avec, deplacer, doubler, effacer, ranger, versCela, type Motif } from '../../../../ecrans/pas/motifs';
import { groupes, proposees, verrouDe, type Cible, type Groupe } from '../../../../ecrans/pas/verrous';
import { echelon, noteDeLEchelon, type Gamme } from '../../../../ecrans/morceau/gamme';
import { partitionDe } from './partitions';
import type { Barre, CourtCommun, Depuis, Editeur, Montee, NoteVue } from './editeur';

const VELOCITE = reglage('pas.velocite');
const OCTAVE = 12;

/** Cette note, « crans » échelons de la gamme plus haut. Partie d'entre deux échelons, elle y rentre. */
export function dansLaGamme(g: Gamme, note: number, crans: number): number {
  if (crans === 0) return note;
  const vise = echelon(g, note) + crans;
  return noteDeLEchelon(g, crans > 0 ? Math.floor(vise) : Math.ceil(vise));
}

/** Où va une note quand on monte. Traînée, celle qu'on tient va juste où est la main ; les autres, d'autant. */
export function monter(g: Gamme | null, note: number, m: Montee): number {
  if ('crans' in m) return g === null ? note + m.crans : dansLaGamme(g, note, m.crans);
  if (m.a === m.de) return note;
  if (g === null) return note + m.a - m.de;
  return note === m.de ? m.a : dansLaGamme(g, note, echelon(g, m.a) - echelon(g, m.de));
}

/** La note d'à côté parmi celles que ce pas sait jouer, quand il joue un degré de l'accord. */
function degreVoisin(q: Partition, k: number, note: number, crans: number): number {
  const degre = (n: number): number | undefined => q.pourJouer(k, n)['pas.degre'];
  const sens = Math.sign(crans);
  let n = note;
  for (let reste = Math.abs(crans); reste > 0; reste--) {
    const ici = degre(n);
    let vers = n + sens;
    while (Math.abs(vers - n) <= OCTAVE && degre(vers) === ici) vers += sens;
    if (Math.abs(vers - n) > OCTAVE) break;
    n = vers;
  }
  return n;
}

export class Notes implements Editeur {
  readonly futs = false;
  private depart: { geste: number; tranche: number; avant: Motif } | null = null;
  private poussee: (Depuis & { geste: number; dk: number; crans: number }) | null = null;
  private gommes: { geste: number; rangs: readonly number[] } | null = null;

  constructor(
    private readonly e: Edition,
    /** La gamme quand on n'écrit que dans elle ; null : toutes les notes. */
    private readonly gamme: () => Gamme | null = () => null,
  ) {}

  private get tranche(): number {
    return this.e.a.piste;
  }
  /** Celle de l'écran Pas, gardée d'une image à l'autre. */
  private get q(): Partition {
    const { morceau, pistes } = this.e.a.projet;
    const piste = pistes[this.tranche];
    return piste === undefined ? this.e.partition : partitionDe(morceau, piste, this.tranche);
  }
  get d(): number {
    return this.e.partition.d;
  }
  get longueur(): number {
    return this.e.partition.longueur;
  }
  get periode(): number {
    return this.e.periode;
  }
  get choisis(): readonly number[] {
    return this.e.vue.choisis;
  }
  get ici(): number {
    return this.e.vue.ici;
  }
  get pas(): Pas {
    return this.e.pas;
  }
  get actif(): boolean {
    return this.e.actif;
  }
  k(id: number): number {
    return id;
  }
  rang(id: number): number {
    return this.e.partition.rang(id);
  }
  idA(k: number): number {
    return k;
  }
  notesEntre(de: number, a: number): NoteVue[] {
    return this.q
      .joues(de, a)
      .flatMap(({ k, duree, velocite, notes, uneSeule }) =>
        notes.map((note) => ({ id: k, k, note, duree, velocite, faible: uneSeule })),
      );
  }
  /** Un accord n'a qu'une force : celle de sa première note. */
  forces(notes: readonly NoteVue[]): NoteVue[] {
    return notes.filter((n, i) => notes[i - 1]?.id !== n.id);
  }
  nom(id: number): string {
    const { q } = this;
    if (!q.joue(id)) return '';
    const { notes, uneSeule } = q.notes(id);
    const [premiere = 0] = notes;
    return notes.length === 1 || uneSeule ? nomDeNote(premiere) : `${nomDeNote(premiere)}+${notes.length - 1}`;
  }
  place(id: number): string {
    return this.e.partition.nom(id);
  }

  choisir(id: number): void {
    this.e.choisir(id);
  }
  prendre(id: number): void {
    if (this.choisis.includes(id)) this.e.vue.ici = id;
  }
  ajouter(id: number): void {
    this.e.ajouter(id);
  }
  choisirCeux(ids: readonly number[]): void {
    this.e.choisirCeux(ids);
  }
  toutChoisir(): void {
    this.e.toutChoisir();
  }
  voisin(dk: number, etendre: boolean): void {
    this.e.voisin(dk, etendre);
  }

  // Changer

  private avantLe(geste: number): Motif {
    if (this.depart?.geste !== geste || this.depart.tranche !== this.tranche)
      this.depart = { geste, tranche: this.tranche, avant: this.e.motif };
    return this.depart.avant;
  }
  private poserMotif(apres: Motif, geste: number): void {
    const o = versCela(this.tranche, this.e.motif, apres);
    if (o !== null) this.e.a.faire(o, geste);
  }

  poser(k: number, note: number, geste: number, duree?: number): void {
    const { partition: q } = this.e;
    const i = q.rang(k);
    const v = {
      'pas.actif': 1,
      ...q.pourJouer(k, note),
      ...(duree === undefined ? {} : { 'pas.duree': Math.min(Math.max(duree, 1), q.longueur) }),
    };
    this.poserMotif(
      this.avantLe(geste).map((p, j) => (j === i ? avec(p, v) : p)),
      geste,
    );
    this.choisir(k);
  }

  mener(depuis: Depuis, dk: number, montee: Montee | null, geste: number, copie = false): void {
    const { partition: q, vue: v } = this.e;
    const juste = Math.max(dk, -Math.min(...depuis.choisis));
    const avant = this.avantLe(geste);
    const piste = this.e.a.projet.pistes[this.tranche];
    // Le degré qu'ils jouaient là d'où ils partent : l'accord y donnait leur hauteur.
    const depart =
      piste === undefined ? q : new Partition(this.e.a.projet.morceau, { ...piste, pas: avant }, this.tranche);
    const apres = deplacer(avant, q.longueur, ranger(depuis.choisis.map((k) => q.rang(k))), juste, {
      copie: copie && juste % q.longueur !== 0,
      hauteur: (p, rang) => {
        if (montee === null || q.hauteur === 'accord') return p;
        const k = depuis.choisis.find((x) => q.rang(x) === rang) ?? rang;
        if (q.hauteur === 'note') {
          const note = valeurDuPas(p, 'pas.note') + q.plus;
          const vers = monter(this.gamme(), note, montee);
          return vers === note ? p : avec(p, q.pourJouer(k + juste, vers));
        }
        const [note = 0] = depart.notes(k).notes;
        if (!('crans' in montee)) return avec(p, q.pourJouer(k + juste, note + montee.a - montee.de));
        return montee.crans === 0 ? p : avec(p, q.pourJouer(k + juste, degreVoisin(q, k + juste, note, montee.crans)));
      },
    });
    this.poserMotif(apres, geste);
    v.choisis = depuis.choisis.map((k) => k + juste);
    v.ici = depuis.ici + juste;
  }

  pousser(dk: number, crans: number, geste: number): void {
    const { choisis, ici } = this;
    if (this.poussee?.geste !== geste) this.poussee = { geste, choisis, ici, dk: 0, crans: 0 };
    const p = this.poussee;
    p.dk = Math.max(p.dk + dk, -Math.min(...p.choisis));
    p.crans += crans;
    this.mener(p, p.dk, p.crans === 0 ? null : { crans: p.crans }, geste);
  }
  etirer(dp: number, geste: number): void {
    this.e.etirer(dp, geste);
  }
  etirerEncore(dp: number, geste: number): void {
    this.e.etirerEncore(dp, geste);
  }
  effacer(): void {
    this.e.effacer();
  }
  gommer(ids: readonly number[], geste: number): void {
    const deja = this.gommes?.geste === geste ? this.gommes.rangs : [];
    const rangs = ranger([...deja, ...ids.map((k) => this.rang(k))]);
    this.gommes = { geste, rangs };
    this.poserMotif(effacer(this.avantLe(geste), rangs), geste);
  }
  basculer(): void {
    this.e.basculer();
  }

  id(court: CourtCommun): IdReglage {
    return `pas.${court}`;
  }
  valeur(id: IdReglage): number {
    return valeurDuPas(this.pas, id);
  }
  regler(id: IdReglage, valeur: number, geste?: number): void {
    this.e.regler(id, valeur, geste);
  }
  peindreForce(ids: readonly number[], velocite: number | null, geste: number): void {
    this.e.peindre(0, ids, velocite === null ? null : velocite / VELOCITE.max, geste);
  }

  // Les verrous

  get cibles(): readonly (Cible | null)[] {
    return this.e.cibles;
  }
  get tenue(): number {
    return this.e.vue.tenue;
  }
  tenir(voie: number): void {
    this.e.vue.tenue = voie;
  }
  montrerVoie(voie: number, c: Cible): void {
    this.e.montrerVoie(voie, c.texte);
    this.tenir(voie);
  }
  get coteDs(): boolean {
    return this.e.coteDs;
  }
  valeurDe(c: Cible): { valeur: number; verrouille: boolean } {
    return this.e.valeurDe(c);
  }
  get verrousDuPas(): readonly Cible[] {
    return this.e.verrousDuPas;
  }
  verrouillerA(c: Cible, valeur: number, geste?: number): void {
    this.e.verrouillerA(c, valeur, geste);
  }
  verrouiller(c: Cible): void {
    this.e.verrouiller(c);
  }
  liberer(cibles: readonly Cible[]): void {
    this.e.liberer(cibles.map((c) => c.texte));
  }
  peindreVerrou(ids: readonly number[], c: Cible, part: number | null, geste: number): void {
    const voie = this.cibles.findIndex((x) => x?.texte === c.texte);
    if (voie >= 0) this.e.peindre(voie + 1, ids, part, geste);
  }
  barres(ks: readonly number[], c: Cible): Barre[] {
    const q = this.e.partition;
    return ks.map((k) => {
      const v = verrouDe(q.pas(k), c.texte);
      return { id: k, k, part: v === null ? null : versNorme(c.r, v) };
    });
  }
  groupes(): Groupe[] {
    return groupes(this.e.a.projet, this.tranche);
  }
  proposees(): Cible[] {
    return proposees(this.e.a.projet, this.tranche);
  }

  // Copier, coller, doubler

  copier(): boolean {
    return this.e.copier();
  }
  couper(): void {
    this.e.couper();
  }
  coller(): void {
    this.e.coller();
  }
  dupliquer(): void {
    this.e.dupliquer();
  }
  get peutDoubler(): boolean {
    return doubler(this.e.motif, this.longueur) !== null;
  }
  doubler(): void {
    const l = this.longueur;
    const apres = doubler(this.e.motif, l);
    if (apres === null) return;
    const longueur = {
      op: 'regler',
      adresse: { tranche: this.tranche, rang: 0, id: 'motif.longueur' },
      valeur: 2 * l,
    } as const;
    const pas = versCela(this.tranche, this.e.motif, apres);
    this.e.a.faire(pas === null ? longueur : { op: 'ensemble', nom: 'pas', operations: [longueur, pas] });
  }
}
