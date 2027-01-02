// La banque ouverte : ce qu'on y regarde, et le son qu'on y essaie. Cliquer un son le fait entendre sur le bras sans rien
// écrire ; VARY et BLEND partent de lui ; DONE l'écrit, d'une annulation ; BACK, Échap, aller ailleurs rendent celui d'avant.
//
// L'essai d'un instrument est celui de la sonothèque (« ecouter », « essayerInvente ») ; un kit se compose ici, un fût pris
// dans un kit, un autre dans un autre. Tout change en sourdine (atelier.enSourdine) : sans elle, une note tenue claque.
import { untrack } from 'svelte';

import {
  appliquer,
  aUnKit,
  estUneBoucle,
  type Caractere,
  type FichierSon,
  type Operation,
  type Projet,
} from '../../../modele';
import { poserLesMacros } from '../../../modele/macros';
import type { SonAMoi } from '../../../pont/api';
import { estAMoi, fichiers } from '../../bras/fichiers/fichiers.svelte';
import { prendre } from '../../bras/sound/prendre';
import { epingles } from '../../ecrans/batterie/choix';
import { entreeDe, type Entree } from '../../ecrans/sonotheque/catalogue';
import { nomSansVariation, operationCharger } from '../../ecrans/sonotheque/charger';
import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
import { auCiel, CONSTELLATIONS } from '../../etabli/sections/sound/ciel';
import { atelier } from '../../etat/atelier.svelte';
import { futs } from '../../etat/futs.svelte';
import { lignesDesKits, prendreLaCase, type LigneDeKit } from '../../modes/zones/futs/kits/kits';
import { SONOTHEQUE } from '../../textes/sonotheque';
import { BANQUE as T } from '../../textes/bureau-banque';
import { ICI } from '../dessin';
import { compose } from '../compose/etat.svelte';
import { bureau } from '../etat.svelte';
import { idee } from '../harmonie/idee.svelte';
import { A_MOI, gardes } from './gardes.svelte';
import { chercher, chercherDesFichiers, MOTS, type Rayon } from './liste';
import { mesures } from './mesures.svelte';

/** Le nom de sa feuille, et de son panneau. */
export const BANQUE = 'banque';
/** Combien de variations VARY passe en revue. */
export const VARIATIONS = 9;
/** Entre deux mélanges d'un même geste, en ms : un mélange en prend une quinzaine. */
const ENTRE_DEUX = 60;

/** Ce qu'on a demandé, et pour quel bras : un son se lit d'un fichier, et l'on passe vite d'un bras à l'autre. */
interface Demande {
  readonly tour: number;
  readonly tranche: number;
  /** Un kit ne va qu'à un kit, un son qu'à un instrument. */
  readonly kit: boolean;
}
/** Ce bras prend-il encore ce qu'on lui destinait ? Il a pu s'en aller, ou changer de type. */
const prendrait = ({ tranche, kit }: Omit<Demande, 'tour'>): boolean => {
  const p = atelier.projet;
  return p.pistes[tranche] !== undefined && !estUneBoucle(p, tranche) && aUnKit(p, tranche) === kit;
};

interface Melange {
  readonly tranche: number;
  readonly varie: number;
  /** De 0, le son choisi, à 100, celui d'avant. */
  readonly mele: number;
}
const SANS = { tranche: -1, varie: 0, mele: 0 } as const;

class Banque {
  recherche = $state('');
  /** Les mots allumés : un son les a tous. Ils restent d'une famille à l'autre, et quand on tape. */
  caracteres = $state.raw<readonly Caractere[]>([]);
  /** REC SAMPLE est ouvert, à la place de la liste de ses fichiers (enregistrer.svelte.ts). */
  enregistre = $state(false);
  private va = $state.raw<{ readonly tranche: number; readonly rayon: Rayon } | null>(null);
  /** La première rangée qu'on voit ; null : on n'a pas fait défiler, celle du son du bras se voit. */
  haut = $state<number | null>(null);
  /** Dans ses fichiers : le sous-dossier qu'on regarde ; null : tous. */
  dossier = $state<string | null>(null);
  private melange = $state.raw<Melange>(SANS);
  /** Un mélange se fait : ses réglages se lisent déjà. */
  private enRoute = $state(false);
  /** Le morceau qu'on entend ; « operation » : ce que DONE écrit, pour un kit. */
  private x = $state.raw<{ readonly essai: Projet; readonly operation: Operation | null } | null>(null);
  /** Chaque geste a son numéro : un son lu trop tard ne fait rien. */
  private tour = 0;
  /** DONE est en train d'écrire : ce qui se referme ne rend rien. */
  private prend = false;

  // --- Ouverte -------------------------------------------------------------------------------------------------------

  /** Elle est la bande de COMPOSE, entre la grille et le son. */
  get enBande(): boolean {
    return compose.banque && bureau.feuille === null && bureau.lieu === 'compose';
  }
  /** En bande, ou à la place d'un lieu. */
  get ouverte(): boolean {
    return this.enBande || bureau.feuille === BANQUE;
  }
  /** Le nom du son la demande : la bande dans COMPOSE, la feuille ailleurs ; redemandée, elle se referme. L'app n'essaie
   * qu'une chose à la fois : une idée qui attendait est rendue (plus bas). */
  ouvrir(): void {
    if (bureau.lieu !== 'compose') return bureau.ouvrir(BANQUE);
    if (this.enBande) return this.revenir();
    bureau.fermer();
    compose.banque = true;
  }
  /** Dans la bande : les familles, à la place de la liste. */
  choisitLaFamille = $state(false);
  /** Referme, en bande ou en feuille : « fermee » rend ce qu'on essayait. */
  private fermer(): void {
    compose.banque = false;
    if (bureau.feuille === BANQUE) bureau.fermer();
  }

  // --- Ce qu'on regarde ------------------------------------------------------------------------------------------

  get rayon(): Rayon {
    // On enregistre, quel que soit le bras qu'on choisit pendant ce temps.
    if (this.enregistre) return { quoi: 'fichiers' };
    if (this.va?.tranche === atelier.piste) return this.va.rayon;
    // Le son du bras vient d'un de ses fichiers : c'est là qu'on ouvre. Pas la bande, où FILES n'est pas.
    if (this.enBande && estAMoi(atelier.projet, atelier.piste)) return { quoi: 'tous' };
    if (atelier.projet.pistes[atelier.piste] !== undefined && estAMoi(atelier.projet, atelier.piste))
      return { quoi: 'fichiers' };
    const { famille } = auCiel(atelier.projet, atelier.piste);
    return { quoi: 'famille', famille: CONSTELLATIONS[famille] ?? '' };
  }
  aller(rayon: Rayon): void {
    // FILES et REC SAMPLE demandent toute la place : la bande devient la feuille, et ce qu'on essaie reste.
    if (rayon.quoi === 'fichiers' && this.enBande) {
      bureau.ouvrir(BANQUE);
      compose.banque = false;
    }
    this.va = { tranche: atelier.piste, rayon };
    this.choisitLaFamille = false;
    this.recherche = '';
    this.haut = null;
    this.dossier = null;
  }
  /** On regarde ses fichiers, pour un bras comme sous un fût. */
  readonly desFichiers = $derived.by((): boolean => this.rayon.quoi === 'fichiers');
  readonly fichiersMontres = $derived.by((): readonly SonAMoi[] =>
    chercherDesFichiers(fichiers.liste, this.dossier, this.recherche),
  );
  voirLeDossier(dossier: string | null): void {
    this.dossier = dossier;
    this.recherche = '';
    this.haut = null;
  }
  /** SAMPLES, LOOPS, LAB. */
  voirLaSorte(sorte: SonAMoi['sorte']): void {
    if (fichiers.rayon === sorte) return;
    this.lacherLesFichiers();
    fichiers.rayon = sorte;
    this.dossier = null;
    this.haut = null;
  }
  /** Un fichier : on l'entend sur le bras. Le son de la banque qu'on lisait encore ne vient plus. */
  essayerUnFichier(x: SonAMoi): Promise<void> {
    clearTimeout(this.attente);
    this.tour++;
    this.enRoute = false;
    this.melange = SANS;
    return fichiers.essayer(x);
  }
  /** CHOP, KEYS : ce qu'on entend se refait aussitôt à sa nouvelle façon. */
  vouloir(facon: 'decoupe' | 'touches'): void {
    const x = fichiers.essaye;
    fichiers.vouloir(facon);
    if (x === null) return;
    if (fichiers.facon === 'touches') fichiers.rendre();
    else void this.essayerUnFichier(x);
  }
  /** Double clic, TAKE : ce fichier (ou ceux qu'on a cochés) s'écrit, et la banque se referme. */
  async prendreUnFichier(x: SonAMoi): Promise<void> {
    await this.finir(() => fichiers.prendre(x));
  }
  /** Rend au bras son son, s'il en essaie un des fichiers. */
  lacherLesFichiers(): void {
    if (fichiers.vise !== null) fichiers.rendre();
  }
  ecrire(recherche: string): void {
    this.choisitLaFamille = false;
    this.recherche = recherche;
    this.haut = null;
  }
  basculerLeMot(c: Caractere): void {
    this.caracteres = this.caracteres.includes(c) ? this.caracteres.filter((x) => x !== c) : [...this.caracteres, c];
    this.haut = null;
  }
  /** Échap : ce qu'on cherche s'efface, la frappe d'abord, puis les mots. Faux : il n'y avait rien. */
  effacerLaRecherche(): boolean {
    if (this.choisitLaFamille) this.choisitLaFamille = false;
    else if (this.recherche !== '') this.ecrire('');
    else if (this.caracteres.length > 0 && !this.desFichiers) {
      this.caracteres = [];
      this.haut = null;
    } else return false;
    return true;
  }
  readonly liste = $derived.by(() =>
    chercher(sonotheque.pourLaPiste(atelier.piste, { montrer: 'tous' }), this.rayon, this.recherche, {
      caracteres: this.caracteres,
      favoris: gardes.favoris,
      recents: gardes.recents,
    }),
  );
  /** Les mots qu'un son de la liste a : en allumer un autre la viderait. */
  readonly motsPossibles = $derived.by(() => MOTS.filter((c) => this.liste.some((e) => e.son.caracteres.includes(c))));
  readonly kits = $derived.by((): readonly LigneDeKit[] =>
    lignesDesKits(sonotheque.entrees, (id) => sonotheque.dejaLu(id)),
  );
  /** Celui du bras, ou celui qu'on y essaie. */
  readonly ici = $derived.by((): Entree | null => {
    const id = this.tient ? sonotheque.ecoute?.id : undefined;
    if (id !== undefined && id !== '') return entreeDe(sonotheque.entrees, id);
    return sonotheque.deLaPiste(atelier.projet, atelier.piste);
  });

  // --- L'essai ---------------------------------------------------------------------------------------------------------

  /** On entend un son qui n'est pas écrit, et c'est d'ici. */
  get tient(): boolean {
    return this.x !== null && atelier.essai === this.x.essai;
  }
  /** Ce qu'une molette doit écrire d'abord : le son ou le kit qu'on essaie. Y toucher, c'est le prendre. */
  get aPrendre(): Operation | null {
    return this.tient ? (this.x?.operation ?? this.ceSon()) : null;
  }
  /** Le kit qu'on essaie, fût par fût. */
  private get leKit(): Operation | null {
    return this.tient ? (this.x?.operation ?? null) : null;
  }
  /** Le son qu'on essaie, comme DONE l'écrirait, et ses huit molettes s'il est d'avant elles. */
  private ceSon(): Operation | null {
    const e = sonotheque.ecoute;
    if (e === null) return null;
    const { projet, piste } = atelier;
    const son = e.invente ? { ...e.son, nom: e.nom } : e.son;
    const { operation } = operationCharger(projet, piste, e.id, son, e.garderLeFader, epingles.lire());
    const molettes = poserLesMacros(appliquer(projet, operation).projet, piste);
    return molettes === null ? operation : { op: 'ensemble', nom: 'son', operations: [operation, molettes] };
  }
  private demander(kit: boolean): Demande {
    return { tour: ++this.tour, tranche: atelier.piste, kit };
  }
  /** Rien d'autre n'a été demandé, on est toujours sur ce bras, il est ce qu'il était. */
  private tientEncore(d: Demande): boolean {
    return d.tour === this.tour && atelier.piste === d.tranche && this.ouverte && prendrait(d);
  }
  /** Change ce qu'on essaie. « doux » : en sourdine. */
  private async changer(d: Demande, faire: () => void | Promise<void>, doux = true): Promise<void> {
    if (!this.tientEncore(d)) return;
    const poser = async (): Promise<void> => {
      if (this.tientEncore(d)) await faire();
    };
    await (doux ? atelier.enSourdine(d.tranche, poser) : poser());
  }
  private noter(operation: Operation | null = null): void {
    const { essai } = atelier;
    this.enRoute = false;
    this.x = essai === null ? null : { essai, operation };
  }
  /** Fait entendre ce son ; rien n'est écrit. Celui du bras rend le bras comme il est. */
  async essayer(e: Entree): Promise<void> {
    fichiers.oublier();
    this.melange = SANS;
    const d = this.demander(false);
    if ((await sonotheque.fichier(this.idDe(e))) === null) return;
    await this.changer(d, async () => {
      await sonotheque.ecouter(e);
      this.noter();
    });
    // Un des siens, gardé avant que la banque ne les mesure.
    if (e.origine === 'miens') void mesures.demander(e);
  }
  private idDe = (e: Entree): string => (sonotheque.estPousse(e) ? (e.pousse?.id ?? e.son.id) : e.son.id);
  /** ORIGINAL, PUSHED : l'autre version du même son. */
  pousser(e: Entree, oui: boolean): Promise<void> {
    sonotheque.choisirPousse(e, oui);
    return this.essayer(e);
  }

  // --- VARY, BLEND ----------------------------------------------------------------------------------------------------

  private get ceMelange(): Melange {
    return this.melange.tranche === atelier.piste && (this.tient || this.enRoute) ? this.melange : SANS;
  }
  get varie(): number {
    return this.ceMelange.varie;
  }
  get mele(): number {
    return this.ceMelange.mele;
  }
  /** Le son qu'a le bras, tant qu'on en essaie un autre : celui auquel BLEND mêle. */
  readonly avant = $derived.by((): FichierSon | null => {
    const e = this.tient ? sonotheque.ecoute : null;
    // Une variation du son qu'a le bras en garde le fader : il n'y a pas d'autre son à y mêler.
    if (e === null || e.garderLeFader || e.id === atelier.projet.pistes[atelier.piste]?.son.origine) return null;
    return sonotheque.sonDeLaPiste(atelier.projet, atelier.piste);
  });
  private attente: ReturnType<typeof setTimeout> | undefined;
  private dernier = 0;
  varier(varie: number): void {
    if (varie === this.varie) return;
    this.melange = { ...this.ceMelange, tranche: atelier.piste, varie };
    this.refaire(true);
  }
  meler(mele: number): void {
    if (mele === this.mele || this.avant === null) return;
    this.melange = { ...this.ceMelange, tranche: atelier.piste, mele };
    this.refaire(false);
  }
  /** Un mélange à la fois, le dernier toujours. */
  private refaire(doux: boolean): void {
    clearTimeout(this.attente);
    this.enRoute = true;
    const m = this.melange;
    const reste = Math.max(0, this.dernier + ENTRE_DEUX - performance.now());
    this.attente = setTimeout(() => {
      this.dernier = performance.now();
      // Le bras où l'on a commencé : le mélange n'est à aucun autre.
      if (atelier.piste !== m.tranche) return void (this.enRoute = false);
      void this.changer(this.demander(false), () => this.mettre(m), doux);
    }, reste);
  }
  private async mettre(m: Melange): Promise<void> {
    const { depart, ecart, aGarder, melangeurs } = sonotheque;
    const avant = this.avant;
    if (m.varie === 0 && m.mele === 0) {
      const e = entreeDe(sonotheque.entrees, depart.id);
      // Parti du son du bras : il le retrouve.
      if (e === null || depart.garderLeFader) sonotheque.rendre();
      else await sonotheque.ecouter(e);
      return this.noter();
    }
    const base = nomSansVariation(depart.son.nom);
    let son = depart.son;
    let nom = base;
    if (m.varie > 0) {
      son = melangeurs.uneVariation(son, m.varie, ecart / 100, aGarder);
      nom = SONOTHEQUE.varier.variationDe(base, m.varie);
    }
    if (m.mele > 0 && avant !== null) {
      son = melangeurs.croiser([son, avant, son, avant], m.mele / 100, 0);
      nom = T.mele(base);
    }
    sonotheque.essayerInvente({ ...son, nom }, nom, m.mele === 0 || !atelier.joue);
    this.noter();
  }

  // --- Les kits ----------------------------------------------------------------------------------------------------------

  /** Le kit entier ; « fut » : ce fût seul, le reste de ce qu'on essaie ne bouge pas. */
  async essayerUnKit(l: LigneDeKit, fut: number | null = null): Promise<void> {
    fichiers.oublier();
    const id = this.idDe(l.entree);
    const d = this.demander(true);
    const { tranche } = d;
    const son = fut === null ? await sonotheque.fichier(id) : null;
    if (fut === null && son === null) return;
    await this.changer(d, () => {
      const p = (this.tient ? atelier.essai : null) ?? atelier.projet;
      const o =
        fut !== null
          ? prendreLaCase(p, tranche, fut, l)
          : son && operationCharger(p, tranche, id, son, false, epingles.lire()).operation;
      if (o === null) return;
      // Un kit entier efface ce qu'on essayait ; un fût s'y ajoute.
      const deja = fut === null || this.leKit === null ? [] : [this.leKit];
      const operation: Operation = { op: 'ensemble', nom: 'kit', operations: [...deja, o] };
      atelier.essayer(operation);
      this.noter(operation);
    });
    if (!this.tientEncore(d)) return;
    if (fut !== null) futs.choisir(fut);
    if (!atelier.joue && this.tient) futs.toucher(futs.choisi, { entendre: true });
  }

  // --- Prendre, rendre ---------------------------------------------------------------------------------------------

  /** DONE : ce qu'on entend s'écrit, et la banque se referme. */
  async prendre(): Promise<void> {
    await this.finir(async () => {
      // KEYS : les fichiers cochés font un instrument ; rien de coché, rien à prendre.
      if (this.desFichiers && fichiers.facon === 'touches') {
        if (fichiers.coches.length > 0) await fichiers.prendreLesTouches();
        else this.lacherLesFichiers();
        return;
      }
      const v = fichiers.vise;
      if (v !== null) await fichiers.prendre(v.x, v.tranche, v.neuf, v.facon);
      else await this.ecrireLEssai();
    });
  }
  private async finir(ecrire: () => Promise<void>): Promise<void> {
    if (this.prend) return;
    this.prend = true;
    clearTimeout(this.attente);
    try {
      await ecrire();
    } finally {
      this.prend = false;
      this.x = null;
      this.enregistre = false;
      if (this.ouverte) this.fermer();
      else this.fermee();
    }
  }
  private async ecrireLEssai(): Promise<void> {
    if (!this.tient) return;
    const tranche = atelier.piste;
    const { leKit } = this;
    const e = sonotheque.ecoute;
    // Le bras se baisse avant qu'on écrive : d'ici là, il a pu devenir autre chose.
    const bon = (kit: boolean): boolean => atelier.piste === tranche && prendrait({ tranche, kit });
    if (leKit !== null)
      return atelier.enSourdine(tranche, () => {
        if (bon(true)) atelier.faire(leKit);
      });
    const venu = e === null ? null : entreeDe(sonotheque.entrees, e.id);
    if (venu !== null) gardes.noter(venu.son.id);
    const entree = e?.invente === true ? null : venu;
    // Un son tel quel se prend comme partout ; une variation, un mélange portent leur nom à eux.
    if (entree !== null) return prendre(entree, tranche);
    return atelier.enSourdine(tranche, () => {
      if (bon(false)) sonotheque.chargerEcoute();
    });
  }
  /** BACK : le son d'avant revient, et la banque se referme. */
  revenir(): void {
    this.rendre();
    this.fermer();
  }
  /** Le bras retrouve son son. Rien n'a été écrit : il n'y a rien à défaire. */
  rendre(): void {
    clearTimeout(this.attente);
    this.tour++;
    this.enRoute = false;
    this.melange = SANS;
    this.lacherLesFichiers();
    if (!this.tient) return;
    const essai = atelier.essai;
    void atelier.enSourdine(atelier.piste, () => {
      if (atelier.essai === essai) sonotheque.rendre();
    });
  }
  /** Elle s'est refermée, par quelque chemin que ce soit : ce qu'on essayait est rendu, ce qu'on cherchait oublié. */
  fermee(): void {
    if (this.prend) return;
    this.rendre();
    // Une feuille a pris sa place : elle ne revient pas d'elle-même.
    compose.banque = false;
    this.choisitLaFamille = false;
    this.enregistre = false;
    this.va = null;
    this.recherche = '';
    this.caracteres = [];
    this.haut = null;
    this.dossier = null;
  }

  // --- KEEP IN YOUR SOUNDS ------------------------------------------------------------------------------------------

  /** Range ce qu'on entend dans les miens, sous ce nom, et c'est désormais lui qu'on essaie. */
  async garder(nom: string): Promise<void> {
    const e = this.tient ? sonotheque.ecoute : null;
    const son = e?.son ?? sonotheque.sonDeLaPiste(atelier.projet, atelier.piste);
    const deja = new Set(sonotheque.entrees.map((x) => x.son.id));
    sonotheque.essayerInvente({ ...son, nom }, nom, false);
    sonotheque.garder();
    this.noter();
    const neuf = sonotheque.entrees.find((x) => x.origine === 'miens' && !deja.has(x.son.id));
    if (neuf === undefined) return;
    this.aller({ quoi: 'miens' });
    await this.essayer(neuf);
  }
}
export const banque = new Banque();
// Ce que les fichiers annoncent (pas un son, coupé à une minute) passe sur la pieuvre de la fenêtre.
fichiers.ou = ICI;

$effect.root(() => {
  $effect(() => {
    if (!banque.ouverte) untrack(() => banque.fermee());
  });
  // La bande s'ouvre à côté de la grille : l'idée qui y attendait est rendue, l'app n'essaie qu'une chose à la fois.
  $effect(() => {
    if (banque.enBande) untrack(() => idee.revenir());
  });
  // Un son à soi qu'on efface emporte son étoile et ses mesures : un autre pourra prendre son identifiant.
  $effect(() => {
    const miens = sonotheque.entrees.filter((e) => e.son.id.startsWith(A_MOI)).map((e) => e.son.id);
    untrack(() => {
      gardes.ranger(miens);
      mesures.ranger(miens);
    });
  });
  // On arrive dans ses fichiers, ou l'on change de bras pendant qu'on y est : la liste se relit.
  $effect(() => {
    if (bureau.feuille !== BANQUE || !banque.desFichiers) return;
    void atelier.piste;
    untrack(() => void fichiers.arriver());
  });
});
