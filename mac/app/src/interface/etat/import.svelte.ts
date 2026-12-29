// L'import de la DS : les projets de la carte, d'un dossier, ou envoyés par le Wi-Fi, relus un par un par le moteur
// (l'app en fait la queue, quatre à la fois), celui qu'on regarde, ceux qu'on a cochés. Rien n'est lu avant que
// l'écran ne s'ouvre : c'est là que macOS peut demander l'accès au volume. De même, l'app n'écoute le réseau qu'une
// fois ce choix fait à l'écran ; elle s'en souvient au lancement suivant.
import { SvelteMap, SvelteSet } from 'svelte/reactivity';

import { ErreurProjet, importerProjet, lesPistes, samplesDeLaDs, type Projet } from '../../modele';
import type { DossierSds, EtatWifi, FichierSds, Pont } from '../../pont/api';
import { COQUE } from '../textes/coque';
import { atelier, type Atelier } from './atelier.svelte';

export type Source = 'carte' | 'dossier' | 'wifi';

/** Ce qu'on sait d'un fichier de la liste. */
export type Lecture =
  | { etat: 'lecture' }
  /** « incomplet » : un sample qu'il nomme n'y était pas. Il a pu arriver depuis : on le relit quand on revient. */
  | { etat: 'lu'; projet: Projet; sds: Uint8Array; incomplet: boolean }
  /** Il ne se lit pas ; le mot pour le dire. */
  | { etat: 'echec'; pourquoi: string; aRetenter: boolean };

/** Les écrans de la DS pour un projet : l'image, ou null s'ils ne se dessinent pas. */
export type Apercu = string | null;
/** Combien on en garde, pour revenir en arrière sans attendre : une image pèse 1,6 Mo. */
const APERCUS_GARDES = 8;

const EN_LECTURE: Lecture = { etat: 'lecture' };

const incomplet = (p: Projet): boolean =>
  lesPistes(p).some(({ tranche }) => samplesDeLaDs(p, tranche).some((s) => s.sort === 'manque'));

/** Où l'on se souvient que l'app écoute le Wi-Fi : « oui » ou « non », dans le localStorage de l'app. */
export const CLE_WIFI = 'import.wifi';
const choixDuWifi = (): string | null => (typeof localStorage === 'undefined' ? null : localStorage.getItem(CLE_WIFI));

/** Un fichier changé est un autre fichier. */
export const cleDe = (f: FichierSds): string => `${f.chemin} ${f.modifie} ${f.taille}`;

export class Import {
  source = $state<Source>(choixDuWifi() === 'oui' ? 'wifi' : 'carte');
  /** Les cartes branchées ; null : pas encore regardé. */
  cartes = $state.raw<readonly DossierSds[] | null>(null);
  dossier = $state.raw<DossierSds | null>(null);
  /** Ce que les DS ont envoyé par le Wi-Fi ; null : pas encore regardé. */
  recus = $state.raw<DossierSds | null>(null);
  /** L'écoute du Wi-Fi, et ce qui en arrive. */
  wifi = $state.raw<EtatWifi>({ ecoute: 'non', adresses: [], arrive: null, fini: null });
  /** Ce que fait la fenêtre quand il change (etat/recus.ts). */
  auWifi: (etat: EtatWifi, avant: EtatWifi) => void = () => undefined;
  /** L'écran qui les montre, quand ce n'est pas la feuille de la fenêtre d'avant (bureau/feuilles/importer/). */
  ecran: { ouvert(): boolean; montrer(): void; ranger(): void } | null = null;
  readonly coches = new SvelteSet<string>();
  private readonly lectures = new SvelteMap<string, Lecture>();
  private readonly apercus = new SvelteMap<string, Apercu>();
  private dessine = false;
  private regarde = $state<string | null>(null);

  readonly vu = $derived(
    this.source === 'carte' ? (this.cartes?.[0] ?? null) : this.source === 'wifi' ? this.recus : this.dossier,
  );
  /** Le plus récent d'abord. */
  readonly fichiers = $derived((this.vu?.fichiers ?? []).toSorted((a, b) => b.modifie - a.modifie));
  /** Le rang de celui qu'on regarde ; −1 : la liste est vide. */
  readonly choisi = $derived(
    Math.max(
      this.fichiers.findIndex((f) => cleDe(f) === this.regarde),
      Math.min(0, this.fichiers.length - 1),
    ),
  );
  readonly fichier = $derived(this.fichiers[this.choisi] ?? null);
  readonly lecture = $derived(this.lireUn(this.fichier));
  /** Ses écrans sur la DS ; undefined : pas encore dessinés. Un fichier qui ne se lit pas n'en a pas. */
  readonly apercu = $derived.by((): Apercu | undefined => {
    if (this.fichier === null) return undefined;
    return this.lecture.etat === 'echec' ? null : this.apercus.get(cleDe(this.fichier));
  });
  /** Ceux qu'on importerait : les cochés, sinon celui qu'on regarde ; le regardé d'abord. */
  readonly cibles = $derived.by(() => {
    const coches = this.fichiers.filter((f) => this.coches.has(cleDe(f)));
    const l = coches.length > 0 ? coches : this.fichier === null ? [] : [this.fichier];
    return l
      .toSorted((a, b) => Number(b === this.fichier) - Number(a === this.fichier))
      .flatMap((f) => {
        const lu = this.lireUn(f);
        return lu.etat === 'lu' ? [lu.projet] : [];
      });
  });

  private pont: Pont | null = null;
  private tour = 0;

  constructor(private readonly atelier: Atelier) {}

  brancher(pont: Pont): () => void {
    this.pont = pont;
    const fin = pont.ds.suivreCartes(() => {
      if (this.cartes !== null) void this.regarderLesCartes();
    });
    const finWifi = pont.ds.suivreLeWifi((etat) => {
      const avant = this.wifi;
      this.wifi = etat;
      this.auWifi(etat, avant);
    });
    if (choixDuWifi() === 'oui') void this.ecouterLeWifi(true);
    return () => {
      fin();
      finWifi();
      this.pont = null;
    };
  }

  lireUn(f: FichierSds | null): Lecture {
    return (f === null ? undefined : this.lectures.get(cleDe(f))) ?? EN_LECTURE;
  }

  /** L'écran s'ouvre, ou une carte arrive ou part. */
  async regarderLesCartes(): Promise<void> {
    if (this.pont === null) return;
    const tour = ++this.tour;
    const cartes = await this.pont.ds.cartes();
    if (tour !== this.tour) return;
    this.cartes = cartes;
    this.oublierLesAbsents();
    void this.toutLire();
  }

  /** Écoute les DS du réseau, ou cesse ; l'app s'en souvient. */
  async ecouterLeWifi(oui: boolean): Promise<void> {
    if (this.pont === null) return;
    if (typeof localStorage !== 'undefined') localStorage.setItem(CLE_WIFI, oui ? 'oui' : 'non');
    this.wifi = await this.pont.ds.ecouterLeWifi(oui);
  }

  /** L'écran s'ouvre : ce qui est arrivé, et l'adresse du Mac, qui a pu changer de réseau depuis. */
  async regarderLeWifi(): Promise<void> {
    if (choixDuWifi() === 'oui') void this.ecouterLeWifi(true);
    await this.regarderLesRecus();
  }

  /** Les morceaux arrivés par le Wi-Fi ; « chemin » : celui qu'on veut voir. */
  async regarderLesRecus(chemin?: string): Promise<void> {
    if (this.pont === null) return;
    this.recus = await this.pont.ds.recus();
    const f = this.recus.fichiers.find((x) => x.chemin === chemin);
    if (f !== undefined) {
      this.atelier.finirEcoute();
      this.regarde = cleDe(f);
      this.source = 'wifi';
    }
    this.oublierLesAbsents();
    void this.toutLire();
  }

  async choisirDossier(): Promise<void> {
    if (this.pont === null) return;
    const r = await this.pont.ds.choisirDossier();
    if (!r.ok) {
      if (r.raison !== 'annule') this.atelier.annoncer(COQUE.fichiers[r.raison], true);
      return;
    }
    this.dossier = r.dossier;
    this.prendre('dossier');
  }

  /** Un `.sds` donné par macOS, seul dans sa liste, prend la place du dossier choisi. */
  recevoir(dossier: DossierSds): void {
    this.dossier = dossier;
    this.prendre('dossier');
  }

  async choisirSource(source: Source): Promise<void> {
    if (source === 'dossier' && this.dossier === null) return this.choisirDossier();
    this.prendre(source);
    if (source !== 'wifi') return;
    // Y venir, c'est vouloir recevoir ; sauf si on l'a éteint.
    if (choixDuWifi() !== 'non') void this.ecouterLeWifi(true);
    await this.regarderLesRecus();
  }
  private prendre(source: Source): void {
    if (source !== this.source) this.atelier.finirEcoute();
    this.source = source;
    this.oublierLesAbsents();
    void this.toutLire();
  }

  choisir(rang: number): void {
    const f = this.fichiers[rang];
    if (f === undefined || f === this.fichier) return;
    this.atelier.finirEcoute();
    this.regarde = cleDe(f);
    // Un dessin raté (le programme n'a pas répondu) se retente quand on y revient.
    if (this.apercus.get(this.regarde) === null) this.apercus.delete(this.regarde);
  }

  cocher(rang: number): void {
    const f = this.fichiers[rang];
    if (f === undefined || this.lireUn(f).etat !== 'lu') return;
    const cle = cleDe(f);
    if (!this.coches.delete(cle)) this.coches.add(cle);
  }
  /** Les coche tous, ou aucun s'ils le sont déjà. */
  toutCocher(): void {
    const tous = this.tousCoches;
    this.coches.clear();
    if (!tous) for (const f of this.fichiers) if (this.lireUn(f).etat === 'lu') this.coches.add(cleDe(f));
  }
  get tousCoches(): boolean {
    const lus = this.fichiers.filter((f) => this.lireUn(f).etat === 'lu');
    return lus.length > 0 && lus.every((f) => this.coches.has(cleDe(f)));
  }

  /** On entend celui qu'on regarde. */
  get enEcoute(): boolean {
    return this.fichier !== null && this.atelier.ecoute?.cle === cleDe(this.fichier);
  }
  basculerEcoute(): void {
    if (this.enEcoute) this.atelier.finirEcoute();
    else if (this.fichier !== null && this.lecture.etat === 'lu') {
      const { projet, sds } = this.lecture;
      this.atelier.ecouter({ cle: cleDe(this.fichier), projet, sds });
    }
  }

  async importer(): Promise<void> {
    if (await this.atelier.ouvrirImportes(this.cibles)) this.coches.clear();
  }
  /** Un double clic : celui-là seul. */
  async importerLe(rang: number): Promise<void> {
    const lu = this.lireUn(this.fichiers[rang] ?? null);
    if (lu.etat === 'lu') await this.atelier.ouvrirImporte(lu.projet);
  }

  /**
   * Dessine les écrans de celui qu'on regarde. Un seul dessin à la fois : si on en a regardé d'autres
   * entre-temps, c'est le dernier qui suit, pas tous ceux d'entre deux.
   */
  async dessinerApercu(): Promise<void> {
    if (this.dessine) return;
    this.dessine = true;
    try {
      for (;;) {
        const { fichier, lecture, pont } = this;
        if (pont === null || fichier === null || lecture.etat !== 'lu' || this.apercus.has(cleDe(fichier))) return;
        const r = await pont.ds.apercu(lecture.sds);
        if (!r.ok) console.warn(`${fichier.nom} : pas d’aperçu : ${r.raison}, ${r.detail}`);
        this.apercus.set(cleDe(fichier), r.ok ? r.image : null);
        const [ancien] = this.apercus.keys();
        if (this.apercus.size > APERCUS_GARDES && ancien !== undefined) this.apercus.delete(ancien);
      }
    } finally {
      this.dessine = false;
    }
  }

  private oublierLesAbsents(): void {
    const la = this.fichiers.map(cleDe);
    for (const c of [...this.coches]) if (!la.includes(c)) this.coches.delete(c);
    // La carte retirée pendant qu'on l'écoute : ce qui jouait n'est plus dans la liste.
    if (this.atelier.ecoute !== null && !la.includes(this.atelier.ecoute.cle)) this.atelier.finirEcoute();
  }

  private async toutLire(): Promise<void> {
    const aLire = this.fichiers.filter((f) => {
      const l = this.lectures.get(cleDe(f));
      return l === undefined || (l.etat === 'echec' && l.aRetenter) || (l.etat === 'lu' && l.incomplet);
    });
    await Promise.all(aLire.map((f) => this.relire(f)));
  }

  private async relire(f: FichierSds): Promise<void> {
    const cle = cleDe(f);
    if (this.pont === null) return;
    // Celui qu'on relit pour un sample reste montré tel qu'il est en attendant.
    if (this.lectures.get(cle)?.etat !== 'lu') this.lectures.set(cle, EN_LECTURE);
    const r = await this.pont.ds.importer(f.chemin);
    if (!r.ok) {
      console.warn(`${f.nom} : ${r.raison}, ${r.detail}`);
      // Un fichier illisible le restera ; une carte arrachée ou un moteur occupé, non.
      const aRetenter = r.raison !== 'illisible';
      this.lectures.set(cle, { etat: 'echec', pourquoi: COQUE.fichiers[r.raison], aRetenter });
      return;
    }
    try {
      const projet = importerProjet(r.projet, r.sds, r.sons);
      this.lectures.set(cle, { etat: 'lu', projet, sds: r.sds, incomplet: incomplet(projet) });
    } catch (e) {
      if (!(e instanceof ErreurProjet)) throw e;
      console.warn(`${f.nom} : ${e.message}`);
      this.lectures.set(cle, { etat: 'echec', pourquoi: COQUE.fichiers.illisible, aRetenter: false });
    }
  }
}

export const imports = new Import(atelier);
