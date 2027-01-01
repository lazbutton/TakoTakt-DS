// FILES : les sons à soi dans la liste des instruments (S710). Ce qu'il y a, ce qu'on regarde, ce qu'un doigt y fait entendre et
// y prend. Les fichiers sont au pont (pont/api.ts, « sons »), ce qu'on en fait est dans loi.ts ; ici, à qui cela va :
//
//   un sample, un son du Lab    au bras choisi ; sur un kit, à son fût ; d'une boucle, il refait un instrument
//   une boucle                  le bras choisi devient LOOP, au tempo du morceau ; un vrai kit ne se remplace pas : un bras de plus
//   ouvert depuis « + »         un bras de plus, MELODY ou LOOP
//
// Le doigt fait comme dans toute la liste (../sound/essayer.ts) : il passe d'un nom à l'autre et chacun s'entend, le dernier est
// pris quand il se lève, d'un seul « défaire ». Un fichier se lit et se travaille en un dixième de seconde : le nom qu'on a
// quitté entre-temps ne vient plus.
import {
  allegerSonLab,
  appliquer,
  aUnKit,
  attraper,
  aUnePiste,
  deBase64,
  ErreurOperation,
  EtatsTropLourds,
  estUneBoucle,
  sonDuFut,
  sorteDe,
  trancheDeLaBoucle,
  trancheEnSorte,
  tranchePour,
  valeurDe,
  valeurParmi,
  variationDeScene,
  type Boucle,
  type Echantillon,
  type FichierSon,
  type Operation,
  SAMPLE_SECONDES_MAX,
  type Projet,
  type Sorte,
} from '../../../modele';
import { reglage, type IdReglage } from '../../../gen/registre';
import type { SonAMoi, SorteDeSonAMoi } from '../../../pont/api';
import { decoder, SampleRefuse, type Sons } from '../../ecrans/batterie/sample';
import { estTelle } from '../../ecrans/prise/telles';
import { operationCharger } from '../../ecrans/sonotheque/charger';
import { briques } from '../../etabli/briques.svelte';
import { avant } from '../../etabli/sections/sound/garde.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { futs } from '../../etat/futs.svelte';
import { serrerLeFut, serrerLeSon } from '../../etat/serre.svelte';
import { prendreUnSample } from '../../modes/zones/futs/samples.svelte';
import { FICHIERS as T } from '../../textes/bras-fichiers';
import { capture, laFaireJouer } from '../boucle/capture.svelte';
import { sortirDeLaBoucle } from '../boucle/loi';
import { ICI } from '../ecran.svelte';
import { bras } from '../etat.svelte';
import { volumes } from '../live/volumes.svelte';
import { choisie, laDecoupe, partout } from '../sound/decoupe.svelte';
import { sound } from '../sound/etat.svelte';
import { CROISE, PREMIERE } from './decoupe';
import { FICHIERS_MAX, laSerie, leReste, sonDesTouches } from './touches';
import {
  boucleDuFichier,
  ceQuIlDit,
  chopDuFichier,
  futDuFichier,
  futDuLab,
  lireLeRelu,
  lireOrigine,
  mesuresDe,
  origineDe,
  SECONDES,
  sonDuFichier,
  sonDuLab,
  tempsDe,
  type Chop,
  type Lecture,
} from './loi';

export const PAR_PAGE = 10;
/** Un doigt qui reste ce temps-là sur un nom l'entend avant de le prendre, en ms. */
const TENIR = 160;
/** Les colonnes de l'onde : celles du ruban. */
const COLONNES = 56;
/** Combien de fichiers dépliés on garde : ceux entre lesquels un doigt hésite. */
const GARDES = 6;

type Mot = keyof typeof T.rate;
class Refus extends Error {
  constructor(readonly mot: Mot) {
    super(mot);
  }
}
/** Un fichier lu : son onde pour le dessin, et ce qu'on en dit. */
export interface Lu {
  readonly forme: readonly number[];
  readonly secondes: number;
  /** Une boucle : ce qu'elle dure, et à quel tempo elle a été faite. */
  readonly mesures: number | null;
  readonly tempo: number | null;
}
interface Matiere extends Lu {
  readonly sons: Sons | null;
  readonly octets: Uint8Array<ArrayBuffer>;
  readonly lab: { readonly son: FichierSon; readonly echantillon: Echantillon | null } | null;
}
/** Ce qu'on a tiré d'un fichier pour ce bras-là, déjà serré s'il est long ; vide : une boucle, qui se fait en la posant. */
interface Fait {
  readonly chop?: Chop;
  readonly fut?: { readonly echantillon: Echantillon; readonly coupe: boolean };
  readonly instrument?: { readonly son: FichierSon; readonly coupe: boolean };
}
/** Une opération prête, et la piste où l'entendre et où aller ensuite. « note » : null, un fût ou une boucle. */
interface Pret {
  readonly operation: Operation;
  readonly vers: number;
  readonly note: number | null;
  readonly boucle: Boucle | null;
  readonly fut: number | null;
  readonly coupe: number | null;
  /** Un son découpé : ses pas le jouent. */
  readonly chop?: boolean;
}
export type Facon = 'entier' | 'decoupe' | 'touches';

const tempoDe = (p: Projet): number => valeurDe(p, { tranche: 255, rang: 0, id: 'morceau.tempo' });
const cleDe = (x: SonAMoi): string => `${x.chemin} ${x.modifie}`;

class Fichiers {
  private tous = $state.raw<readonly SonAMoi[]>([]);
  private choisi = $state<SorteDeSonAMoi>('sample');
  private pages = $state.raw<Readonly<Partial<Record<SorteDeSonAMoi, number>>>>({});
  /** L'écran où passe ce qui s'annonce : celui de l'iPhone, ou celui que la banque du Mac dit. */
  ou = ICI;
  /** On lit un fichier, ou le sélecteur est ouvert. */
  occupe = $state(false);
  /** Ce qu'on a lu, par fichier : le dessin du haut le montre. */
  private lus = $state.raw<Readonly<Record<string, Lu>>>({});
  /** Le nom sous le doigt, ou le dernier pris. */
  private montre = $state.raw<SonAMoi | null>(null);
  /** Ouvert depuis « + » : la tranche choisie à ce moment-là ; en choisir une autre, et l'on n'ajoute plus rien. */
  private depuis = $state<number | null>(null);
  /** Ce qu'on fait d'un fichier : le prendre tel quel ; CHOP, à ses coups ; KEYS, avec d'autres. */
  private voulu = $state<Facon>('entier');
  private readonly matieres = new Map<string, Promise<Matiere>>();

  get rayon(): SorteDeSonAMoi {
    return this.choisi;
  }
  set rayon(r: SorteDeSonAMoi) {
    this.choisi = r;
    this.montre = null;
    this.coches = [];
  }
  /** Ceux qu'on a pris pour KEYS. */
  coches = $state.raw<readonly SonAMoi[]>([]);
  /** Un son du Lab a déjà ses notes et sa forme. */
  get facon(): Facon {
    if (this.choisi === 'lab' || (this.voulu === 'touches' && this.choisi !== 'sample')) return 'entier';
    return this.voulu;
  }
  /** Allume CHOP ou KEYS ; déjà allumé, il s'éteint. */
  vouloir(f: Facon): void {
    this.voulu = this.voulu === f ? 'entier' : f;
    this.coches = [];
  }
  /** Le premier nom amène toute sa série ; les suivants s'ajoutent ou s'en vont. */
  private cocher(x: SonAMoi): void {
    const l = this.coches;
    if (l.length === 0) this.coches = laSerie(x, this.liste);
    else if (l.includes(x)) this.coches = l.filter((y) => y !== x);
    else if (l.length < FICHIERS_MAX) this.coches = [...l, x];
  }
  readonly liste = $derived(this.tous.filter((x) => x.sorte === this.choisi));
  get combien(): number {
    return Math.max(Math.ceil(this.liste.length / PAR_PAGE), 1);
  }
  get page(): number {
    return Math.min(this.pages[this.choisi] ?? 0, this.combien - 1);
  }
  set page(n: number) {
    this.pages = { ...this.pages, [this.choisi]: Math.min(Math.max(n, 0), this.combien - 1) };
  }
  /** Un bras de plus, plutôt que celui qu'on a choisi. */
  get neuf(): boolean {
    return this.depuis !== null && (this.depuis === atelier.piste || atelier.places.length === 0);
  }
  /** Celui que joue le bras choisi, ou son fût ; null : aucun de la liste. */
  readonly sien = $derived.by((): SonAMoi | null => {
    const p = atelier.projet;
    const t = atelier.piste;
    if (this.neuf || p.pistes[t] === undefined) return null;
    if (aUnKit(p, t) && !estUneBoucle(p, t)) {
      const s = sonDuFut(p, t, futs.choisi);
      return s.sorte === 'sample' ? (this.liste.find((x) => x.nom === s.nom) ?? null) : null;
    }
    const { origine } = p.pistes[t].son;
    const chemin = lireOrigine(origine)?.chemin;
    return this.liste.find((x) => x.chemin === chemin) ?? null;
  });
  /** Celui que montre le dessin du haut, et ce qu'on en sait (null : pas encore lu). */
  get enHaut(): { readonly x: SonAMoi; readonly lu: Lu | null } | null {
    const x = this.montre ?? this.sien;
    return x === null ? null : { x, lu: this.lus[cleDe(x)] ?? null };
  }

  // --- La feuille -----------------------------------------------------------------------------------------------------------

  /** Ouvre la feuille ; « neuf » : ce qu'on prendra fera un bras de plus. */
  ouvrir(neuf = false): void {
    void this.arriver(neuf);
    if (bras.feuille !== 'fichiers') bras.ouvrir('fichiers');
  }
  /** On vient regarder ses fichiers, de l'iPhone ou de la banque du Mac : où l'on en est, et la liste relue. */
  arriver(neuf = false): Promise<void> {
    this.depuis = neuf ? atelier.piste : null;
    this.montre = null;
    this.coches = [];
    const t = atelier.piste;
    this.voulu = !neuf && laDecoupe(atelier.projet, t) !== null ? 'decoupe' : 'entier';
    const saSorte = (): void => {
      if (neuf || atelier.projet.pistes[t] === undefined) return;
      const { origine } = atelier.projet.pistes[t].son;
      const sorte = this.tous.find((x) => x.chemin === lireOrigine(origine)?.chemin)?.sorte;
      if (sorte !== undefined) this.choisi = sorte;
      else if (estUneBoucle(atelier.projet, t)) this.choisi = 'boucle';
    };
    saSorte();
    const neuve = this.tous.length === 0;
    return this.relire().then(() => {
      // La première fois, la liste n'y était pas encore pour le dire.
      if (neuve) saSorte();
      const ici = this.sien;
      if (ici === null) return;
      this.pages = { ...this.pages, [this.choisi]: Math.floor(this.liste.indexOf(ici) / PAR_PAGE) };
      void this.regarder(ici);
    });
  }
  /** Relit le dossier : on a pu y poser des fichiers depuis l'app Fichiers. */
  async relire(): Promise<void> {
    this.tous = (await window.atelier.sons?.lister()) ?? [];
  }
  async importer(): Promise<void> {
    const { sons } = window.atelier;
    const sorte = this.choisi;
    if (sons === undefined || sorte === 'lab' || this.occupe) return;
    this.occupe = true;
    try {
      const r = await sons.importer(sorte);
      if (!r.ok) {
        if (r.raison !== 'annule') this.dire(r.raison === 'trop_grand' ? 'trop_gros' : r.raison === 'illisible' ? 'pas_du_son' : 'fichier'); // prettier-ignore
        return;
      }
      await this.relire();
      const [premier] = r.sons;
      const rang = this.liste.findIndex((x) => x.chemin === premier?.chemin);
      if (rang < 0) return;
      this.page = Math.floor(rang / PAR_PAGE);
      // Un seul choisi : c'est pour s'en servir. Plusieurs : on les écoute d'abord.
      const [x] = this.liste.slice(rang, rang + 1);
      if (x === undefined) return;
      this.montre = x;
      // Un fichier choisi seul qui n'est pas un son ne reste pas dans la liste.
      if (r.sons.length === 1 && (await this.matiere(x).catch((e: unknown) => e)) instanceof SampleRefuse) {
        await sons.retirer(x.chemin);
        this.montre = null;
        await this.relire();
        return this.dire('pas_du_son');
      }
      if (r.sons.length === 1 && bras.feuille === 'fichiers') void this.prendre(x);
      else void this.regarder(x);
    } finally {
      this.occupe = false;
    }
  }
  /** Sur le Mac : le dossier de ce rayon, choisi (ou changé) par l'utilisateur, lu sur place. */
  async choisirLeDossier(): Promise<void> {
    const { sons } = window.atelier;
    if (sons === undefined || this.occupe) return;
    this.rendre();
    this.occupe = true;
    try {
      const r = await sons.importer(this.choisi);
      if (!r.ok) {
        if (r.raison !== 'annule') this.dire('fichier');
        return;
      }
      this.coches = [];
      await this.relire();
    } finally {
      this.occupe = false;
    }
  }
  /** Le Lab prend l'écran et le son ; au retour, ce qu'on y a gardé est dans la liste. */
  async ouvrirLeLab(): Promise<void> {
    if (this.occupe) return;
    this.occupe = true;
    try {
      this.taire();
      await arretee();
      const deja = new Set(this.tous.map(cleDe));
      const r = await window.atelier.sons?.ouvrirLeLab();
      if (r === undefined || !r.ok) return this.dire('lab');
      await this.relire();
      const neuf = this.liste.filter((x) => !deja.has(cleDe(x))).toSorted((a, b) => b.modifie - a.modifie)[0];
      if (neuf === undefined) return;
      this.page = Math.floor(this.liste.indexOf(neuf) / PAR_PAGE);
      this.montre = neuf;
      void this.regarder(neuf);
    } finally {
      this.occupe = false;
    }
  }
  /** Montre ce fichier dans la liste, la sienne. */
  montrer(x: SonAMoi): void {
    this.choisi = x.sorte;
    this.montre = this.liste.find((y) => y.chemin === x.chemin) ?? null;
    if (this.montre !== null) this.page = Math.floor(this.liste.indexOf(this.montre) / PAR_PAGE);
  }
  private dire(mot: Mot): void {
    briques.passer('annonce-oups', { quoi: T.rate[mot] }, 1.8, this.ou);
  }

  // --- Un fichier -------------------------------------------------------------------------------------------------------------

  /** Le lit pour le montrer, sans le faire entendre. */
  private async regarder(x: SonAMoi): Promise<void> {
    await this.matiere(x).catch(() => undefined);
  }
  private matiere(x: SonAMoi): Promise<Matiere> {
    const cle = cleDe(x);
    let m = this.matieres.get(cle);
    if (m === undefined) {
      m = this.lire(x);
      m.catch(() => this.matieres.delete(cle));
    }
    // Le plus récent à la fin : les autres s'en vont les premiers.
    this.matieres.delete(cle);
    this.matieres.set(cle, m);
    for (const vieux of this.matieres.keys()) {
      if (this.matieres.size <= GARDES) break;
      this.matieres.delete(vieux);
    }
    return m;
  }
  private async lire(x: SonAMoi): Promise<Matiere> {
    const pont = window.atelier.sons;
    if (pont === undefined) throw new Refus('fichier');
    let m: Matiere;
    if (x.sorte === 'lab') {
      const r = await pont.lireDuLab(x.chemin);
      const relu = r.ok ? lireLeRelu(r.relu) : null;
      if (!r.ok || relu === null) throw new Refus('fichier');
      const octets = Uint8Array.from(allegerSonLab(r.octets));
      const echantillon = futDuLab(relu.nom, octets);
      const sons = echantillon === null ? null : enSons(echantillon);
      m = {
        ...regard(sons),
        mesures: null,
        tempo: null,
        sons,
        octets,
        lab: { son: sonDuLab(relu, octets), echantillon },
      };
    } else {
      const r = await pont.lire(x.chemin);
      if (!r.ok) throw new Refus(r.raison === 'trop_grand' ? 'trop_gros' : 'fichier');
      const sons = await decoder(r.octets);
      const vu = regard(sons);
      const boucle = x.sorte === 'boucle' && vu.secondes > 0 ? mesuresDe(vu.secondes, tempoDe(atelier.projet), ceQuIlDit(x.nom, r.octets)) : null; // prettier-ignore
      m = {
        ...vu,
        mesures: boucle?.mesures ?? null,
        tempo: boucle === null ? null : (240 * boucle.mesures) / boucle.fois / boucle.secondes,
        sons,
        octets: r.octets,
        lab: null,
      };
    }
    const { forme, secondes, mesures, tempo } = m;
    this.lus = { ...this.lus, [cleDe(x)]: { forme, secondes, mesures, tempo } };
    return m;
  }

  /** Le dernier façonné : ce qu'on vient d'entendre se prend sans le refaire. */
  private dernier: { readonly cle: string; readonly fait: Promise<Fait> } | null = null;
  /** Tire de ce fichier ce qu'en fera ce bras ; lève un Refus. */
  private faconner(x: SonAMoi, m: Matiere, t: number, neuf: boolean, facon: Facon): Promise<Fait> {
    const p = atelier.projet;
    const kit = !neuf && aUnePiste(p, t) && aUnKit(p, t) && !estUneBoucle(p, t);
    const pour = facon === 'decoupe' ? tempoDe(p) : x.sorte === 'boucle' ? 'boucle' : kit ? 'fut' : sorteQuiPrend(p, t, neuf); // prettier-ignore
    const cle = `${cleDe(x)} ${facon} ${pour}`;
    if (this.dernier?.cle !== cle) {
      const fait = this.tirer(x, m, pour);
      this.dernier = { cle, fait };
      fait.catch(() => (this.dernier = null));
    }
    return this.dernier.fait;
  }
  private async tirer(x: SonAMoi, m: Matiere, pour: number | 'boucle' | 'fut' | Sorte): Promise<Fait> {
    if (pour === 'boucle') return {};
    if (typeof pour === 'number') {
      if (m.sons === null) throw new Refus('pas_du_son');
      const chop = chopDuFichier(m.sons, x.nom, pour, ceQuIlDit(x.nom, m.octets), estTelle(x));
      return { chop: { ...chop, son: await serrerLeSon(chop.son, CROISE) } };
    }
    if (pour === 'fut') {
      if (m.lab !== null) {
        if (m.lab.echantillon === null) throw new Refus('sans_sample');
        return { fut: { echantillon: await serrerLeFut({ ...m.lab.echantillon, nom: x.nom }), coupe: false } };
      }
      if (m.sons === null) throw new Refus('pas_du_son');
      const { echantillon, coupe } = futDuFichier(m.sons, x.nom);
      return { fut: { echantillon: await serrerLeFut(echantillon), coupe } };
    }
    const lu = m.lab !== null ? { son: m.lab.son, coupe: false } : m.sons === null ? null : sonDuFichier(m.sons, x.nom, pour, estTelle(x)); // prettier-ignore
    if (lu === null) throw new Refus('pas_du_son');
    return { instrument: { son: await serrerLeSon(lu.son), coupe: lu.coupe } };
  }

  /** Ce que ferait ce fichier au morceau tel qu'il est ; lève un Refus. « neuf » : un bras de plus. */
  private preparer(x: SonAMoi, m: Matiere, fait: Fait, t: number, neuf: boolean): Pret {
    const p = atelier.projet;
    if (fait.chop !== undefined) return this.decouper(x, fait.chop, t, neuf);
    const id = origineDe(x.chemin);
    const kit = !neuf && aUnePiste(p, t) && aUnKit(p, t);
    const enBoucle = kit && estUneBoucle(p, t);
    const rien = { note: null, boucle: null, fut: null, coupe: null } as const;
    if (x.sorte === 'boucle') {
      if (m.sons === null) throw new Refus('pas_du_son');
      const b = boucleDuFichier(
        m.sons,
        x.nom,
        x.chemin,
        tempoDe(p),
        ceQuIlDit(x.nom, m.octets),
        undefined,
        estTelle(x),
      );
      const ou = !neuf && aUnePiste(p, t) && (!kit || enBoucle) && capture.prendrait(t) ? { tranche: t } : {};
      const vers = trancheDeLaBoucle(p, ou);
      if (vers === null) throw new Refus('pistes');
      const prise = attraper(p, b, ou);
      const operations = [...prise.operations, ...laFaireJouer(vers, ou.tranche)];
      return { ...rien, operation: { ...prise, operations }, vers, boucle: b };
    }
    if (kit && !enBoucle) {
      const fut = futs.choisi;
      if (fait.fut === undefined) throw new Refus('fichier');
      const { echantillon, coupe } = fait.fut;
      return { ...rien, operation: prendreUnSample(p, t, fut, echantillon), vers: t, fut, coupe: coupe ? SAMPLE_SECONDES_MAX : null }; // prettier-ignore
    }
    // Le bras a changé de type le temps de lire le fichier.
    const lu = fait.instrument;
    if (lu === undefined) throw new Refus('fichier');
    const { son } = lu;
    const suite = { ...rien, note: son.note, coupe: lu.coupe ? SECONDES : null };
    if (neuf || !aUnePiste(p, t)) {
      const vers = tranchePour(p, 'melodie');
      if (vers === null) throw new Refus('pistes');
      return { ...suite, operation: { op: 'ajouter_piste', sorte: 'melodie', son: { id, fichier: son } }, vers };
    }
    if (enBoucle) {
      const vers = trancheEnSorte(p, t, 'melodie');
      if (vers === null) throw new Refus('pistes');
      const change = sortirDeLaBoucle(p, t, { op: 'changer_sorte', tranche: t, sorte: 'melodie', son: { id, fichier: son } }); // prettier-ignore
      // Le modèle a pu lui rendre un son d'avant : c'est celui-ci qu'on veut.
      const operations = [change, operationCharger(appliquer(p, change).projet, vers, id, son).operation];
      return { ...suite, operation: { op: 'ensemble', nom: 'changer_sorte', operations }, vers };
    }
    return { ...suite, operation: operationCharger(p, t, id, son).operation, vers: t };
  }

  /** CHOP : le bras devient une mélodie dont chaque touche joue une tranche, et ses pas rejouent le fichier. Un vrai kit garde
   * sa place : c'est alors un bras de plus. */
  private decouper(x: SonAMoi, { son, pas }: Chop, t: number, neuf: boolean): Pret {
    const p = atelier.projet;
    const id = origineDe(x.chemin, { temps: pas.length / 4, depart: 0 });
    const { arriver, vers, ici } = this.enMelodie(p, t, neuf, id, son);
    const q = appliquer(p, arriver).projet;
    const mener = (id_: IdReglage, valeur: number | null, tranche = vers, rang = 0): Operation => ({ op: 'regler', adresse: { tranche, rang, id: id_ }, valeur }); // prettier-ignore
    const variation = variationDeScene(vers);
    const operations = [
      arriver,
      { op: 'poser_pas', tranche: vers, rang: 0, pas: partout(pas) } as const,
      // Ses pas tombent où tombent ses coups : ni swing, ni transposition, ni sens de lecture d'avant.
      ...Object.keys(q.pistes[vers]?.motif ?? {}).map((r) => mener(r as IdReglage, null)),
      mener('motif.sens', reglage('motif.sens').choix.indexOf('As played')),
      mener('motif.suit', 0),
      mener('motif.longueur', pas.length),
      ...q.morceau.scenes.flatMap((s, rang) => (variation !== null && variation in s.reglages ? [mener(variation, null, 255, rang)] : [])), // prettier-ignore
      ...laFaireJouer(vers, ici),
    ];
    const operation: Operation = { op: 'ensemble', nom: 'changer_sorte', operations };
    return { operation, vers, note: PREMIERE, boucle: null, fut: null, coupe: null, chop: true };
  }
  /** Ce qui met ce son sur un bras MELODY : celui qu'on a choisi, qui le devient au besoin, ou un de plus. */
  private enMelodie(p: Projet, t: number, neuf: boolean, id: string, son: FichierSon) {
    const boucle = aUnePiste(p, t) && estUneBoucle(p, t);
    if (neuf || !aUnePiste(p, t) || (aUnKit(p, t) && !boucle)) {
      const vers = tranchePour(p, 'melodie');
      if (vers === null) throw new Refus('pistes');
      return { arriver: { op: 'ajouter_piste', sorte: 'melodie', son: { id, fichier: son } } as const, vers };
    }
    if (sorteDe(p, t) === 'melodie') return { arriver: operationCharger(p, t, id, son).operation, vers: t, ici: t };
    const vers = trancheEnSorte(p, t, 'melodie');
    if (vers === null) throw new Refus('pistes');
    const devenir = { op: 'changer_sorte', tranche: t, sorte: 'melodie', son: { id, fichier: son } } as const;
    const change = boucle ? sortirDeLaBoucle(p, t, devenir) : devenir;
    // Le modèle a pu lui rendre un son d'avant : c'est celui-ci qu'on veut.
    const operations = [change, operationCharger(appliquer(p, change).projet, vers, id, son).operation];
    return { arriver: { op: 'ensemble', nom: 'changer_sorte', operations } as const, vers, ici: t };
  }

  // --- Le doigt ---------------------------------------------------------------------------------------------------------------

  private doigt: { readonly tranche: number; readonly neuf: boolean; vise: SonAMoi | null; entendu: boolean } | null =
    null;
  private attente: ReturnType<typeof setTimeout> | undefined;
  private tour = 0;
  private coups: ReturnType<typeof setTimeout>[] = [];

  /** Le doigt est sur ce nom ; null : entre deux, on garde le dernier ; « dehors » : il n'en vise plus aucun. */
  viser(x: SonAMoi | null, debut: boolean, dehors = false): void {
    if (debut) {
      this.lacher(true);
      this.doigt = { tranche: atelier.piste, neuf: this.neuf, vise: x, entendu: false };
      if (x !== null) this.attente = setTimeout(() => void this.entendre(x), TENIR);
      return;
    }
    const d = this.doigt;
    if (d === null) return;
    if (dehors) {
      clearTimeout(this.attente);
      d.vise = null;
      if (d.entendu) this.rendre();
      d.entendu = false;
      return;
    }
    if (x === null || x === d.vise) return;
    clearTimeout(this.attente);
    d.vise = x;
    void this.entendre(x);
  }
  /** « annule » : le système a repris le doigt. */
  lacher(annule: boolean): void {
    clearTimeout(this.attente);
    const d = this.doigt;
    this.doigt = null;
    if (d === null) return;
    this.tour++;
    if (!annule && d.vise !== null && this.facon === 'touches') {
      if (d.entendu) this.rendre();
      this.cocher(d.vise);
      this.montre = d.vise;
      void this.regarder(d.vise);
    } else if (!annule && d.vise !== null) void this.prendre(d.vise, d.tranche, d.neuf);
    else if (d.entendu) this.rendre();
  }
  /** Le bras retrouve son son : ce qu'on essayait n'est pas écrit. */
  rendre(): void {
    this.tour++;
    this.essayee = null;
    this.montre = null;
    this.taire();
    avant.rendre();
  }
  /** Un autre essai va prendre la place de celui-ci (un son de la banque) : on n'en rend rien, mais ce qui se lit encore ne
   * vient plus. */
  oublier(): void {
    this.tour++;
    this.essayee = null;
    this.montre = null;
    this.taire();
  }

  // --- La souris (la banque du Mac) ----------------------------------------------------------------------------------------

  /** Ce qu'un clic a fait entendre ; « essai » null : il se lit encore. */
  private essayee = $state.raw<{
    readonly x: SonAMoi;
    readonly tranche: number;
    readonly neuf: boolean;
    readonly facon: Facon;
    readonly essai: Projet | null;
  } | null>(null);
  /** Ce que DONE prendrait : le fichier cliqué, tant que rien n'a pris sa place. */
  get vise() {
    const e = this.essayee;
    if (e === null || atelier.piste !== e.tranche) return null;
    return e.essai === null || atelier.essai === e.essai ? e : null;
  }
  /** Celui qu'on entend sans qu'il soit écrit. */
  get essaye(): SonAMoi | null {
    const e = this.vise;
    return e === null || e.essai === null ? null : e.x;
  }
  /** Un clic : on l'entend sur le bras, rien n'est écrit. Avec KEYS allumé, il se coche aussi. */
  async essayer(x: SonAMoi): Promise<void> {
    const [tranche, neuf, facon] = [atelier.piste, this.neuf, this.facon];
    if (facon === 'touches') this.cocher(x);
    const demande = { x, tranche, neuf, facon, essai: null };
    this.essayee = demande;
    await this.entendre(x, { tranche, neuf, vise: x, entendu: false });
    // Pas un son, ou plus de place : il n'y a rien à prendre.
    if (this.essayee === demande) this.essayee = null;
  }
  private taire(): void {
    for (const c of this.coups.splice(0)) clearTimeout(c);
  }
  private async entendre(x: SonAMoi, d = this.doigt): Promise<void> {
    if (d === null) return;
    d.entendu = true;
    this.montre = x;
    const moi = ++this.tour;
    const encore = (): boolean => moi === this.tour && (d.neuf || atelier.piste === d.tranche);
    try {
      const m = await this.matiere(x);
      if (!encore()) return;
      const fait = await this.faconner(x, m, d.tranche, d.neuf, this.facon);
      if (!encore()) return;
      let pret: Pret | null = null;
      await atelier.enSourdine(d.tranche, () => {
        if (!encore()) return;
        pret = this.preparer(x, m, fait, d.tranche, d.neuf);
        atelier.essayer(pret.operation);
      });
      if (!encore() || pret === null || atelier.essai === null) return;
      if (this.essayee !== null) this.essayee = { ...this.essayee, essai: atelier.essai };
      this.jouer(pret);
    } catch (e) {
      if (encore()) this.refuser(e);
    }
  }
  /** Prend ce son : au bras où était le doigt, d'un seul « défaire ». */
  async prendre(x: SonAMoi, tranche = atelier.piste, neuf = this.neuf, facon = this.facon): Promise<void> {
    await this.donner(x, tranche, neuf, facon);
  }
  /** De même ; rend faux si rien n'est venu. */
  donner(x: SonAMoi, tranche: number, neuf: boolean, facon: Facon): Promise<boolean> {
    this.essayee = null;
    this.montre = x;
    return this.poser(tranche, neuf, async () => {
      const m = await this.matiere(x);
      const fait = await this.faconner(x, m, tranche, neuf, facon);
      return () => this.preparer(x, m, fait, tranche, neuf);
    });
  }
  /** TAKE : ceux qu'on a pris, un seul instrument. */
  async prendreLesTouches(): Promise<void> {
    const l = this.coches;
    const [premier] = l;
    if (premier === undefined || this.occupe) return;
    const [tranche, neuf] = [atelier.piste, this.neuf];
    this.essayee = null;
    await this.poser(tranche, neuf, async () => {
      const lus: { readonly nom: string; readonly sons: Sons }[] = [];
      for (const x of l) {
        const { sons } = await this.matiere(x);
        if (sons === null) throw new Refus('pas_du_son');
        lus.push({ nom: x.nom, sons });
      }
      const { son: entier, coupe } = sonDesTouches(lus, leReste(premier.nom) || premier.nom);
      const son = await serrerLeSon(entier);
      const id = origineDe(premier.chemin);
      return () => {
        const p = atelier.projet;
        const garde = !neuf && aUnePiste(p, tranche) && !aUnKit(p, tranche);
        const { arriver, vers } = garde
          ? { arriver: operationCharger(p, tranche, id, son).operation, vers: tranche }
          : this.enMelodie(p, tranche, neuf, id, son);
        return { operation: arriver, vers, note: son.note, boucle: null, fut: null, coupe };
      };
    });
  }
  private async poser(tranche: number, neuf: boolean, lire: () => Promise<() => Pret>): Promise<boolean> {
    const moi = ++this.tour;
    this.taire();
    this.occupe = true;
    try {
      const preparer = await lire();
      let pret = null as Pret | null;
      const faire = (): void => {
        if (moi !== this.tour || (!neuf && !aUnePiste(atelier.projet, tranche))) return;
        const voulu = preparer();
        volumes.pendant(() => atelier.faire(voulu.operation));
        pret = voulu;
      };
      if (neuf) faire();
      else await atelier.enSourdine(tranche, faire);
      if (pret === null) return false;
      this.depuis = null;
      if (pret.boucle !== null || pret.chop === true) atelier.lancerLaCase(pret.vers, null);
      if (atelier.piste === tranche || neuf) {
        if (pret.vers !== atelier.piste) atelier.choisirPiste(pret.vers);
        // Derrière la feuille, SOUND montre déjà ce qu'on peut en faire.
        if (pret.boucle === null) sound.auSample();
        choisie.prendre(pret.vers, 0);
        this.jouer(pret);
      }
      if (pret.coupe !== null) briques.passer('annonce-tampon', { quoi: T.coupe(pret.coupe) }, 1.4, this.ou);
      return true;
    } catch (e) {
      if (atelier.essai !== null) avant.rendre();
      this.refuser(e);
      return false;
    } finally {
      this.occupe = false;
    }
  }
  /** Celui d'à côté dans son rayon : ‹ et ›. */
  async voisin(sens: -1 | 1): Promise<void> {
    if (this.tous.length === 0) await this.relire();
    const { origine } = atelier.projet.pistes[atelier.piste]?.son ?? { origine: '' };
    const la = this.tous.find((x) => x.chemin === lireOrigine(origine)?.chemin);
    const l = this.tous.filter((x) => x.sorte === (la?.sorte ?? 'boucle'));
    const rang = la === undefined ? (sens > 0 ? -1 : 0) : l.indexOf(la);
    const x = l[(rang + sens + l.length) % Math.max(l.length, 1)];
    const facon = laDecoupe(atelier.projet, atelier.piste) === null ? 'entier' : 'decoupe';
    if (x !== undefined && x !== la) await this.prendre(x, atelier.piste, false, facon);
  }
  /** Le fichier d'où vient la boucle de ce bras, et comment on la lit ; null : on l'a attrapée, ou il n'est plus là. */
  async deLaBoucle(
    tranche: number,
  ): Promise<{ readonly refaire: (l: Lecture) => Boucle; readonly lecture: Lecture } | null> {
    const o = lireOrigine(atelier.projet.pistes[tranche]?.son.origine ?? '');
    if (o === null) return null;
    if (this.tous.length === 0) await this.relire();
    const x = this.tous.find((y) => y.chemin === o.chemin);
    const m = x === undefined ? null : await this.matiere(x).catch(() => null);
    if (x === undefined || m === null || m.sons === null) return null;
    const { sons, octets } = m;
    const dit = ceQuIlDit(x.nom, octets);
    const duree = (sons.voies[0]?.length ?? 0) / sons.frequence;
    const tempo = tempoDe(atelier.projet);
    // Une prise se reconnaît au gain de ses fûts, qui lui rend son niveau : une boucle de la liste n'en a pas.
    const futs = atelier.projet.pistes[tranche]?.futs ?? [];
    const telle = valeurParmi(futs[0]?.reglages ?? {}, reglage('fut_echantillon.gain')) > 0;
    return {
      lecture: o.lecture ?? { temps: tempsDe(duree, mesuresDe(duree, tempo, dit, telle ? 8 : 4)), depart: 0 },
      refaire: (l) => boucleDuFichier(sons, x.nom, x.chemin, tempo, dit, l, telle),
    };
  }
  /** À l'arrêt, la boucle qu'on vient de changer s'entend une fois. */
  entendreLaBoucle(vers: number, { mesures, tempo }: Pick<Boucle, 'mesures' | 'tempo'>): void {
    this.taire();
    if (atelier.joue) return;
    const ecart = (mesures * 240_000) / tempo / 8;
    // Les huit tranches, une fois : la boucle comme elle tournera.
    this.coups = Array.from({ length: 8 }, (_, f) =>
      setTimeout(() => {
        if (atelier.joue) return this.taire();
        atelier.jeu.frapper(vers, f, 127, false);
        atelier.jeu.lever(f);
      }, f * ecart),
    );
  }
  refuser(e: unknown): void {
    if (e instanceof EtatsTropLourds) this.dire('poids');
    else if (e instanceof Refus) this.dire(e.mot);
    else if (e instanceof SampleRefuse) this.dire(e.raison);
    else if (e instanceof ErreurOperation) this.dire('fichier');
    else throw e;
  }

  /** À l'arrêt, ce qu'on vient de choisir s'entend ; en lecture, le morceau le joue. */
  private jouer(pret: Pret): void {
    this.taire();
    if (atelier.joue) return;
    if (pret.fut !== null) {
      futs.toucher(pret.fut, { entendre: true });
      return;
    }
    if (pret.boucle === null) return avant.entendre(pret.vers, pret.note ?? undefined);
    this.entendreLaBoucle(pret.vers, pret.boucle);
  }
}
export const fichiers = new Fichiers();
/** Le son de ce bras est-il un des siens ? */
export const estAMoi = (p: Projet, tranche: number): boolean =>
  lireOrigine(p.pistes[tranche]?.son.origine ?? '') !== null;

/** Arrête la lecture, et attend que le moteur l'ait fait : endormi avant, il la croirait encore en route à son réveil. Elle a pu
 * être demandée à l'instant, sans que « joue » le dise déjà : un court moment, quoi qu'il en soit. */
async function arretee(): Promise<void> {
  const attendre = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
  atelier.arreter();
  await attendre(120);
  for (let i = 0; i < 40 && atelier.joue; i++) await attendre(25);
}
/** Ce que sera le bras : d'une boucle ou d'un bras de plus, une mélodie. */
const sorteQuiPrend = (p: Projet, tranche: number, neuf: boolean): Sorte => {
  const s = neuf ? null : sorteDe(p, tranche);
  return s === null || s === 'batterie' ? 'melodie' : s;
};
/** Les échantillons d'un son du Lab, comme un fichier déplié : pour en dessiner l'onde. */
function enSons({ octets, canaux, frequence }: Echantillon): Sons {
  const o = deBase64(octets);
  const v = new DataView(o.buffer, o.byteOffset, o.byteLength);
  const trames = Math.floor(o.length / 2 / canaux);
  const voie = Float32Array.from({ length: trames }, (_, i) => v.getInt16(2 * i * canaux, true) / 32_768);
  return { frequence, voies: [voie] };
}
/** L'onde en cinquante-six crêtes, ramenée à la plus forte. */
function regard(s: Sons | null): Pick<Lu, 'forme' | 'secondes'> {
  const v = s?.voies[0];
  if (s === null || v === undefined || v.length === 0)
    return { forme: Array.from({ length: COLONNES }, () => 0.03), secondes: 0 };
  const l = Array.from({ length: COLONNES }, (_, i) => {
    let m = 0;
    const fin = Math.floor(((i + 1) * v.length) / COLONNES);
    for (let k = Math.floor((i * v.length) / COLONNES); k < fin; k++) m = Math.max(m, Math.abs(v[k] ?? 0));
    return m;
  });
  const fort = Math.max(...l, 1e-6);
  return { forme: l.map((x) => Math.max(x / fort, 0.03)), secondes: v.length / s.frequence };
}
