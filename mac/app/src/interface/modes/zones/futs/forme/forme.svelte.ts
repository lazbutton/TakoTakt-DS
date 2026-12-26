// « Shape », la frappe en grand (S320) : ce qu'elle montre du fût choisi, et ce que font ses poignées et ses cartes. Sans
// écran : Piece.svelte lui dit où est la main. Un geste, une annulation. Les lois : lois.ts.
import { reglage, type IdReglage } from '../../../../../gen/registre';
import {
  appliquer,
  joueTelQuel,
  menerLesHuit,
  reglageDuNiveau,
  valeurParmi,
  type Operation,
  type Reglages,
} from '../../../../../modele';
import { FIN, nouveauGeste } from '../../../../composants/gestes';
import { passerEnCouches } from '../../../../ecrans/batterie/fut';
import { atelier } from '../../../../etat/atelier.svelte';
import { futs } from '../../../../etat/futs.svelte';
import { modes } from '../../../../etat/modes.svelte';
import { cleDuSample, ondes, type Onde } from '../../../../etat/ondes.svelte';
import { FUTS_FORME } from '../../../../textes/futs-forme';
import { loupe } from '../loupe/loupe.svelte';
import {
  ACTIF,
  baseDe,
  cranDe,
  geometrieDe,
  MATIERE,
  NIVEAU,
  niveauDe,
  poigneesDe,
  tirer,
  unSample,
  type CoucheDeForme,
  type Geometrie,
  type NomDePoignee,
  type Poignee,
} from './lois';

type Ecrits = Readonly<Partial<Record<IdReglage, number>>>;
/** Une couche du dessin : son onde entière, et son début vu de plus près (le temps y est étalé). */
export interface CoucheVue {
  readonly couche: 'corps' | 'claque' | 'bruit';
  readonly tout: Onde;
  readonly debut: Onde | null;
}

const COLONNES = 2048;
/** Le début vu de près : cette part du dessin. */
const DEBUT = 16;
/** À l'arrêt, un glissé refait entendre le fût à cet écart, en ms. */
const REDIRE = 140;
/** Le bandeau du rythme, les cartes et ce qui les sépare. */
const [CARTES, ENTRE] = [84, 10];

export class Forme {
  readonly taille = $derived.by(() => modes.taille.futs);
  readonly bandeau = $derived.by(() => (modes.taille.grand ? 92 : 70));
  readonly fut = $derived.by(() => futs.choisi);
  /** Les réglages du fût, tels qu'il les a. */
  readonly siens = $derived.by((): Reglages => atelier.projet.pistes[atelier.piste]?.futs[this.fut]?.reglages ?? {});
  /** Les mêmes, en couches : ce qu'on tire. Un son de la DS joué tel quel les prend au premier geste. */
  readonly base = $derived.by((): Reglages => {
    const { siens: r, fut } = this;
    if (!joueTelQuel(r)) return r;
    const { projet } = appliquer(atelier.projet, passerEnCouches(atelier.piste, fut, r));
    return projet.pistes[atelier.piste]?.futs[fut]?.reglages ?? r;
  });
  /** Ce qu'on en entend, les huit molettes comprises. */
  readonly vus = $derived.by(() => menerLesHuit(this.base));

  /** Son sample, s'il en joue un : deux samples sous les mêmes réglages n'ont pas la même onde. */
  private readonly sonSample = $derived.by(() => ({
    tranche: atelier.piste,
    echantillon: cleDuSample(atelier.projet.pistes[atelier.piste]?.futs[this.fut]?.echantillon),
  }));
  private readonly dure = $derived.by(
    () => ondes.de(this.fut, this.siens, { colonnes: 8, place: 'forme durée', ...this.sonSample })?.duree ?? 300,
  );
  private readonly libre = $derived.by((): Geometrie => {
    const t = this.taille;
    const h = t.pieces.forme.hauteur - this.bandeau - CARTES - 2 * ENTRE;
    return geometrieDe(t.pas.largeur, Math.max(h, 60), this.dure, loupe.parPas);
  });
  /** Le dessin garde son échelle tant qu'on tire : la poignée reste sous le doigt. */
  readonly geometrie = $derived.by(() => this.prise?.g ?? this.libre);

  readonly couches = $derived.by((): readonly CoucheVue[] => {
    const { fut, siens, geometrie: g, vus } = this;
    const l: CoucheVue[] = [];
    const telQuel = joueTelQuel(siens);
    for (const couche of ['bruit', 'corps', 'claque'] as const) {
      const la = telQuel || (couche === 'corps' && unSample(vus)) ? couche === 'corps' : niveauDe(vus, couche) > 0;
      if (!la) continue;
      const commun = { couche, colonnes: COLONNES, ...this.sonSample };
      const tout = ondes.de(fut, siens, { ...commun, ms: g.duree, place: `forme ${couche}` });
      const debut = ondes.de(fut, siens, { ...commun, ms: g.duree / DEBUT, place: `forme ${couche} de près` });
      // Une onde d'une autre échelle ou d'un autre fût ne se pose pas sur celle-ci.
      if (tout === null || Math.abs(tout.couverte - g.duree) > 1) continue;
      l.push({ couche, tout, debut });
    }
    return l;
  });
  /** La plus haute crête des couches : elle remplit le dessin. */
  readonly crete = $derived.by(() => Math.max(...this.couches.map((c) => c.tout.crete), 1e-6));
  private readonly corps = $derived.by(
    () => (this.couches.find((c) => c.couche === 'corps')?.tout.crete ?? this.crete) / this.crete,
  );
  /** Le corps sur tout le dessin ; pendant qu'on tire, ce qu'il était. */
  readonly partDuCorps = $derived.by(() => this.prise?.corps ?? this.corps);
  readonly poignees = $derived.by(() => poigneesDe(this.geometrie, this.vus, this.partDuCorps));

  // --- Écrire ----------------------------------------------------------------------------------------------

  private ecrire(v: Ecrits, geste: number): void {
    const [tranche, rang, { siens }] = [atelier.piste, this.fut, this];
    const { base } = this;
    const operations: Operation[] = (Object.entries(v) as [IdReglage, number][])
      .filter(([id, x]) => valeurParmi(base, reglage(id)) !== x)
      .map(([id, valeur]) => ({ op: 'regler', adresse: { tranche, rang, id }, valeur }));
    if (operations.length === 0) return;
    if (joueTelQuel(siens)) {
      operations.unshift(passerEnCouches(tranche, rang, siens));
      atelier.annoncer(FUTS_FORME.enCouches);
    }
    atelier.faire({ op: 'ensemble', nom: 'forme', operations }, geste);
  }

  private derniere = -Infinity;
  /** À l'arrêt, le fût se fait entendre ; en lecture, la boucle le joue. */
  private entendre(toujours: boolean): void {
    if (atelier.joue) return;
    const t = performance.now();
    if (!toujours && t - this.derniere < REDIRE) return;
    this.derniere = t;
    futs.toucher(this.fut, { entendre: true });
  }

  // --- Les poignées ----------------------------------------------------------------------------------------

  private prise = $state.raw<{
    readonly geste: number;
    readonly p: Poignee;
    readonly r: Reglages;
    readonly g: Geometrie;
    readonly corps: number;
  } | null>(null);
  private main = { x: 0, y: 0, dx: 0, dy: 0 };
  readonly tenue = $derived.by((): NomDePoignee | null => this.prise?.p.nom ?? null);

  prendre(nom: NomDePoignee, x: number, y: number): void {
    const p = this.poignees.find((q) => q.nom === nom);
    if (p === undefined) return;
    this.main = { x, y, dx: 0, dy: 0 };
    this.prise = { geste: nouveauGeste(), p, r: this.base, g: this.geometrie, corps: this.partDuCorps };
  }
  glisser(x: number, y: number, fin = false): void {
    const { prise, main } = this;
    if (prise === null) return;
    const part = fin ? FIN : 1;
    this.main = { x, y, dx: main.dx + (x - main.x) * part, dy: main.dy + (y - main.y) * part };
    this.ecrire(tirer(prise.g, prise.r, prise.p, this.main.dx, this.main.dy, prise.corps), prise.geste);
    this.entendre(false);
  }
  lacher(): void {
    if (this.prise === null) return;
    this.prise = null;
    this.entendre(true);
  }
  private gesteTenu = 0;
  /** Une flèche mène la poignée d'un cran ; celle qui n'a qu'un sens l'entend des quatre. */
  touche(nom: NomDePoignee, key: string, fin: boolean, repetee: boolean): boolean {
    const p = this.poignees.find((q) => q.nom === nom);
    const dx = { ArrowLeft: -1, ArrowRight: 1 }[key] ?? 0;
    const dy = { ArrowUp: -1, ArrowDown: 1 }[key] ?? 0;
    if (p === undefined || (dx === 0 && dy === 0)) return false;
    const cran = cranDe(this.geometrie, nom) * (fin && nom !== 'note' ? 0.25 : 1);
    if (!repetee || this.gesteTenu === 0) this.gesteTenu = nouveauGeste();
    const x = p.sens === 'x' ? dx - dy : p.sens === 'y' ? 0 : dx;
    const y = p.sens === 'y' ? dy - dx : p.sens === 'x' ? 0 : dy;
    this.ecrire(tirer(this.geometrie, this.base, p, x * cran, y * cran, this.partDuCorps), this.gesteTenu);
    this.entendre(false);
    return true;
  }

  // --- Les cartes ------------------------------------------------------------------------------------------

  reglerLaCouche(c: CoucheDeForme, niveau: number, geste: number): void {
    const { base } = this;
    const v: Partial<Record<IdReglage, number>> = { [NIVEAU[c]]: baseDe(base, NIVEAU[c], niveau) };
    if (niveau > 0 && valeurParmi(base, reglage(ACTIF[c])) < 0.5) {
      v[ACTIF[c]] = 1;
      // La couleur éteinte se rallume avec sa seule saturation.
      if (c === 'couleur') v['fut_couleur.ecrase'] = v['fut_couleur.graves'] = v['fut_couleur.aigus'] = 0;
    }
    this.ecrire(v, geste);
    this.entendre(false);
  }
  choisirLaMatiere(c: CoucheDeForme, rang: number): void {
    this.ecrire({ [MATIERE[c]]: rang }, nouveauGeste());
    this.entendre(true);
  }
  /** Le niveau du fût, de 0 à 1 de la course de son réglage. */
  readonly dose = $derived.by(() => {
    const r = reglage(reglageDuNiveau(this.siens));
    return valeurParmi(this.siens, r) / r.max;
  });
  reglerLeNiveau(dose: number, geste: number): void {
    const { id, max } = reglage(reglageDuNiveau(this.siens));
    atelier.regler({ tranche: atelier.piste, rang: this.fut, id: id as IdReglage }, dose * max, geste);
  }

  quitter(): void {
    this.prise = null;
  }
}

export const forme = new Forme();
