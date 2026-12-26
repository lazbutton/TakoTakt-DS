// Ce qui passe à l'écran du Pupitre, et quand. Une seule règle : il montre ce qu'on fait ; quand on ne fait rien, il
// regarde le morceau.
//
//   on touche un réglage      son dessin, sa vraie valeur ; il reste un moment, puis la pieuvre qui s'y cache sort
//   on fait quelque chose     une annonce d'une seconde ou deux (couper, annuler, enregistrer, ajouter une piste…)
//   une scène commence        son carton ; quatre mesures avant un drop, elle compte
//   rien, et ça joue          une vue du Live, une autre à chaque scène, ou toutes les seize mesures
//   rien, et rien ne joue     la pieuvre vit sa vie
//
// Il ne demande rien à personne : il regarde ce que l'atelier, le live et le magasin savent déjà. Personne ne l'appelle,
// et il ne change rien au morceau.
import { untrack } from 'svelte';

import { MODULES, reglage } from '../../gen/registre';
import {
  auMorceau,
  aUnKit,
  lesPistes,
  nomDeLaPiste,
  placeDeLaTranche,
  sorteDe,
  valeurDe,
  type Operation,
  type Projet,
} from '../../modele';
import type { MessageDeLInterface, MessageDuMoteur } from '../../pont/api';
import { atelier } from '../etat/atelier.svelte';
import { live, type Effet } from '../etat/live.svelte';
import { magasin } from '../etat/magasin.svelte';
import { SILENCE } from '../etat/niveaux.svelte';
import { nomDuSon } from '../etat/vues';
import { court } from './ecrans/lettres.js';
import { CARTONS, PIEUVRE, VUES } from './ecrans/pages.js';
import { DUREE } from './ecrans/passages.js';
import type { ToileCanvas } from './ecrans/toile-hd.js';
import { ECRANS, type Etat, type Molette } from './ecrans/tous.js';
import {
  dessinerA,
  jouerALaMain,
  mesureDe,
  nombreDePistes,
  nomsDesScenes,
  quiJouent,
  ranger,
  secondes,
  suivre,
  type Instant,
} from './morceau';
import {
  nomDuFut,
  pageDe,
  pageDeLaChaine,
  pageDeLEffet,
  pageDeLOrdre,
  pageDesFuts,
  pageDesPistes,
  pageDuCode,
  pageDuJeu,
  pageDuLive,
  pageDUnAccord,
  pageDUneFrappe,
  pageDUnFil,
  pageDUnNom,
  pageDUnPas,
  premierPasChange,
  type Direct,
  type Page,
} from './pages';

/** En secondes. Un dessin qu'on a touché reste ; sa molette s'éteint avant lui, et la pieuvre qui s'y cache sort alors. */
const TENUE = 4.5;
const MAIN = 1.2;
const SORTIE = 1.8;
/** Rien ne joue et rien ne bouge : au bout de ce temps, la pieuvre vit sa vie ; elle change d'occupation. */
const ARRET = 9;
const VEILLE = 24;
/** Une vue, en pas : seize mesures. */
const TOUR_DE_VUE = 16 * 16;
const CARTON = 2.4;
const ALLUMAGE = 2.3;
/** La part du temps que le calcul du son ne doit pas dépasser. */
const CHARGE = 0.9;
/** Entre deux alertes de la même sorte (ça sature, le calcul déborde). */
const REPIT = 30;
/** La position arrive par à-coups : on la rejoint doucement, ou d'un saut quand elle est ailleurs. */
const SAUT = 0.75;

/** Ceux qui veulent les pistes à leurs places, et non par rôle. */
const AUX_PLACES = new Set(['bougies', 'bras-mixage', 'bras-pistes']);

/** Ce qui passe en ce moment. Deux fois la même clé : rien ne change à l'écran, que ce qui bouge. */
interface Sujet {
  readonly cle: string;
  readonly ecran: string;
  readonly t: number;
  readonly tranche: number;
  readonly etat: Etat;
  readonly noms?: readonly string[];
  /** La pieuvre cachée peut sortir. */
  readonly calme?: boolean;
}
interface Annonce {
  readonly cle: string;
  readonly ecran: string;
  readonly etat: Readonly<Record<string, unknown>>;
  readonly debut: number;
  readonly duree: number;
  /** Elle suit les temps du morceau, depuis ce pas. */
  readonly auPas?: number;
}

const hasard = (n: number): number => Math.floor(Math.random() * n);
function melanger<T>(l: readonly T[]): T[] {
  const r = [...l];
  for (let i = r.length - 1; i > 0; i--) {
    const j = hasard(i + 1);
    const [a, b] = [r[i], r[j]];
    if (a !== undefined && b !== undefined) [r[i], r[j]] = [b, a];
  }
  return r;
}
const borne = (x: number): number => Math.min(Math.max(x, 0), 1);

/** Un niveau en dB, tel que le montrent les dessins : de 0 à 1. */
const enForce = (db: number): number => borne((db + 42) / 36) ** 1.2;

/** Les scènes que les cartons savent jouer, et à quoi on les reconnaît dans le nom d'une scène. */
const GENRES: readonly (readonly [genre: string, mots: RegExp])[] = [
  ['INTRO', /INTRO|START|OPEN|DEBUT/],
  ['VERSE', /VERSE|COUPLET|VOCAL|THEME|GROOVE/],
  ['BUILD', /BUILD|MONT|PRE/],
  ['DROP', /DROP|CHORUS|REFRAIN|HOOK/],
  ['BREAK', /BREAK|PONT|BRIDGE|CALM/],
  ['RISE', /RISE|LIFT/],
  ['PEAK', /PEAK|CLIMAX|FULL/],
  ['OUTRO', /OUTRO|END|FIN/],
];
const energieDe = (p: Projet, scene: number): number => valeurDe(p, auMorceau('scene.energie', scene));
/** Ce qu'est une scène : son nom le dit, sinon sa place et son énergie. */
export function genreDe(p: Projet, scene: number): string {
  const nom = court(p.morceau.scenes[scene]?.nom ?? '');
  const dit = GENRES.find(([, mots]) => mots.test(nom))?.[0];
  if (dit !== undefined) return dit;
  const n = valeurDe(p, auMorceau('morceau.nb_scenes'));
  if (scene === 0) return 'INTRO';
  if (scene === n - 1) return 'OUTRO';
  const e = energieDe(p, scene);
  return e >= 10 ? 'DROP' : e <= -20 ? 'BREAK' : 'VERSE';
}
/** La scène d'après frappe-t-elle plus fort ? Alors on la compte. */
export const monte = (p: Projet, de: number, vers: number): boolean =>
  /DROP|PEAK/.test(genreDe(p, vers)) || energieDe(p, vers) - energieDe(p, de) >= 15;

const CARTONS_DU_GENRE = new Map(
  GENRES.map(([genre]) => [
    genre,
    [...PIEUVRE.cartons, ...CARTONS].filter((f) => ECRANS[f]?.FICHE.repos['nom'] === genre),
  ]),
);
/** Ce qui compte les quatre dernières mesures. */
const COMPTES = ['carton-compte', 'plongeoir'] as const;

/** Une opération, en un mot : ce qu'écrivent les annonces d'annuler et de refaire. */
export function motDe(o: Operation, p: Projet): string {
  switch (o.op) {
    case 'regler': {
      const { tranche, rang, id } = o.adresse;
      const r = reglage(id);
      // Une macro porte le nom qu'on lui a donné ; un interrupteur, celui de ce qu'il allume.
      if (r.module === 'macro') return court(p.pistes[tranche]?.son.macros[rang]?.nom ?? '') || 'KNOB';
      return court((r.court === 'actif' ? MODULES.find((m) => m.module === r.module)?.nom : undefined) ?? r.nom);
    }
    case 'verrouiller':
      return 'LOCK';
    case 'poser_pas':
    case 'vider_motif':
      return 'STEPS';
    case 'poser_effet':
    case 'deplacer_effet':
    case 'garder_etat':
      return 'EFFECT';
    case 'poser_fil':
    case 'dessiner':
      return 'LINK';
    case 'poser_son':
      return 'SOUND';
    case 'poser_fut':
      return 'DRUM';
    case 'inserer_accord':
    case 'retirer_accord':
    case 'deplacer_accord':
      return 'CHORD';
    case 'inserer_scene':
    case 'retirer_scene':
    case 'deplacer_scene':
      return 'SCENE';
    case 'nommer':
      return 'NAME';
    case 'teinter_piste':
      return 'COLOR';
    case 'ajouter_piste':
    case 'retirer_piste':
    case 'dupliquer_piste':
    case 'deplacer_piste':
      return 'TRACK';
    case 'ensemble':
      return court(o.nom) || (o.operations[0] === undefined ? 'CHANGE' : motDe(o.operations[0], p));
    case 'remettre':
      return 'CHANGE';
  }
}

/** L'instrument que prend la pieuvre pour une piste. */
function instrumentDe(p: Projet, tranche: number): string {
  if (aUnKit(p, tranche)) return 'joue-batterie';
  if (p.pistes[tranche]?.son.sample !== undefined) return 'joue-platine';
  switch (sorteDe(p, tranche)) {
    case 'accords':
      return 'joue-piano';
    case 'basse':
      return 'joue-contrebasse';
    case 'arpege':
      return 'joue-harpe';
    default:
      return (
        ['joue-trompette', 'joue-violon', 'joue-micro'][(placeDeLaTranche(p, tranche) ?? 1) % 3] ?? 'joue-trompette'
      );
  }
}

export class Regie {
  /** Les dessins qui ont échoué, et pourquoi : ils ne passent plus. */
  readonly erreurs: Record<string, string> = {};
  /** Le dessin qui passe. */
  ecran = '';
  private n = 0;
  private direct: Direct | null = null;
  private instant: Instant | null = null;
  private allumage: Annonce | null = null;
  private annonce: Annonce | null = null;
  private touche: { page: Page; vu: number } | null = null;
  private veille: { ecran: string; debut: number; place: number } | null = null;
  private passage: { ecran: string; avant: HTMLCanvasElement; debut: number } | null = null;
  private cle = '';
  private vie = 0;
  /** Les vues, la pieuvre une fois sur deux, dans un ordre qui change à chaque ouverture. */
  private readonly vues: readonly string[];
  private vue = 0;
  private vueDepuis = 0;
  private passages = hasard(PIEUVRE.passages.length);
  private cartons = hasard(2);
  /** Où l'on en est, et la dernière position dite. */
  private pas = 0;
  private dite: { pas: number; recue: number; joue: boolean } | null = null;
  private position: typeof magasin.position = null;
  private bougeA = 0;
  private readonly alertes: Record<string, number> = {};
  private crete = 0;
  /** La dernière fois que le calcul avait de la marge. */
  private chargeA = 0;
  /** Les réglages partis au moteur depuis la dernière image. */
  private envois: Extract<MessageDeLInterface, { type: 'reglage' }>[] = [];
  private vu: { p: Projet; o: Operation | null; r: Operation | null } | null = null;

  constructor(
    private readonly principale: ToileCanvas,
    private readonly autre: ToileCanvas,
  ) {
    const [siennes, autres] = [melanger(PIEUVRE.vues), melanger(VUES)];
    this.vues = siennes.flatMap((v, i) => [v, ...(autres[i] === undefined ? [] : [autres[i]])]);
  }

  // --- Regarder ce qu'on fait ---------------------------------------------------------------------

  /** Se met à regarder l'app ; rend de quoi arrêter. */
  brancher(): () => void {
    this.n = performance.now() / 1000;
    const bonjours = ['pieuvre', ...PIEUVRE.allumages.filter((f) => f.startsWith('allume'))];
    this.allumage = {
      cle: 'bonjour',
      ecran: bonjours[hasard(bonjours.length)] ?? 'pieuvre',
      etat: {},
      debut: this.n,
      duree: ALLUMAGE,
    };
    const fins = [
      magasin.suivreEnvois((m) => {
        if (m.type === 'reglage' && this.envois.length < 8) this.envois.push(m);
      }),
      magasin.entendre(this.entendre),
      () => this.regarderLeSpectre(false),
      $effect.root(() => {
        $effect(() => {
          const [p, o, r] = [atelier.projet, atelier.aAnnuler, atelier.aRefaire];
          untrack(() => this.voirLeProjet(p, o, r));
        });
        // Chacun ne dit que ce qui change : à l'ouverture, rien.
        this.auChangement(
          () => live.doses,
          (d, avant) => this.voirLesDoses(d, avant),
        );
        this.auChangement(
          () => live.energie,
          () => this.toucher(pageDuJeu(4, 0)),
        );
        this.auChangement(
          () => live.fill,
          (f) => f !== null && this.annoncer('bras-relance', { v: [f + 1, 0, 0, 0] }, 1.8, true),
        );
        this.auChangement(
          () => atelier.piste,
          (t) => this.voirLaPiste(t),
        );
        this.auChangement(
          () => atelier.joue,
          (joue) => this.voirLaLecture(joue),
        );
        this.auChangement(
          () => (live.moment.quoi === 'arret' ? null : live.moment.scene),
          (scene, avant) => scene !== null && avant !== null && this.voirLaScene(scene),
        );
        this.auChangement(
          () => atelier.modifie,
          (modifie) => {
            if (!modifie && atelier.fichier !== null && this.vu?.p === atelier.projet)
              this.annoncer('annonce-coffre', { nom: court(atelier.titre) }, 2.3);
          },
        );
        this.auChangement(
          () => magasin.exportFini,
          (e) => e?.ok === 1 && this.annoncer('annonce-bravo', { quoi: 'EXPORT' }, 2.2),
        );
      }),
    ];
    return () => {
      for (const f of fins) f();
    };
  }
  /** Appelle « suite » quand ce qui se lit là change ; pas la première fois. */
  private auChangement<T>(lire: () => T, suite: (v: T, avant: T) => unknown): void {
    let avant: { v: T } | null = null;
    $effect(() => {
      const v = lire();
      const a = avant;
      avant = { v };
      if (a !== null && a.v !== v) untrack(() => suite(v, a.v));
    });
  }

  private readonly entendre = (m: MessageDuMoteur): void => {
    if (m.type === 'note_jouee') {
      jouerALaMain(m.tranche, m.note, m.velocite, performance.now() / 1000);
      this.bougeA = this.n;
    }
  };

  private annoncer(ecran: string, etat: Annonce['etat'], duree: number, enMesure = false): void {
    this.touche = this.allumage = null;
    this.bougeA = this.n;
    this.annonce = {
      cle: `${ecran} ${this.n}`,
      ecran,
      etat,
      debut: this.n,
      duree,
      // Au temps près : elle commence sur celui qui joue.
      ...(enMesure ? { auPas: Math.floor(this.pas / 4) * 4 } : {}),
    };
  }
  private toucher(page: Page | null): void {
    if (page === null || page.ecran in this.erreurs) return;
    this.annonce = null;
    this.allumage = null;
    this.bougeA = this.n;
    this.touche = { page, vu: this.n };
  }

  private voirLeProjet(p: Projet, o: Operation | null, r: Operation | null): void {
    const { vu } = this;
    this.vu = { p, o, r };
    const envois = this.envois.splice(0);
    if (vu === null || vu.p === p || atelier.ecoute !== null) return;
    if (r !== null && r === vu.o) return this.annoncer('yoyo', { sens: -1, quoi: motDe(r, p) }, 1.2);
    if (o !== null && o === vu.r) return this.annoncer('annonce-refait', { quoi: motDe(o, p) }, 1.4);
    if (o === null) return this.voirUnAutreMorceau(p);
    const dernier = envois.at(-1);
    if (o.op === 'regler' && dernier !== undefined && envois.length <= 4) {
      const coupe = this.voirUneCoupure(p, o);
      if (!coupe) this.toucher(pageDuCode(p, dernier.tranche, dernier.rang, dernier.id) ?? pageDe(p, o.adresse));
      return;
    }
    this.voirLOperation(o, vu.p, p);
  }
  private voirUnAutreMorceau(p: Projet): void {
    const nom = court(atelier.titre);
    if (atelier.fichier !== null) this.annoncer('pieuvre-attend', { morceau: nom }, 1.8);
    else if (p.origine !== null) this.annoncer('pigeon', { nom }, 2.6);
    else this.annoncer('annonce-oeuf', { nom }, 2.4);
  }
  /** Couper, écouter seul : une annonce, et les bras quand on revient en arrière. */
  private voirUneCoupure(p: Projet, o: Extract<Operation, { op: 'regler' }>): boolean {
    const { tranche, rang, id } = o.adresse;
    const fut = id === 'fut_jeu.muet' || id === 'fut_jeu.solo';
    if (!fut && id !== 'tranche.muet' && id !== 'tranche.solo') return false;
    const piste = fut ? nomDuFut(rang) : court(nomDeLaPiste(p, tranche)) || 'RETURN';
    const allume = valeurDe(p, o.adresse) !== 0;
    if (allume) this.annoncer(id.endsWith('muet') ? 'pieuvre-chut' : 'pieuvre-seule', { piste }, 1.3);
    else if (!fut && placeDeLaTranche(p, tranche) !== null) this.toucher(pageDesPistes(tranche, -1));
    return true;
  }

  private voirLOperation(o: Operation, avant: Projet, p: Projet): void {
    switch (o.op) {
      case 'regler':
        if (!this.voirUneCoupure(p, o)) this.toucher(pageDe(p, o.adresse));
        return;
      case 'verrouiller':
        return this.toucher(
          aUnKit(p, o.tranche) ? pageDUneFrappe(o.tranche, o.pas, 0) : pageDUnPas(o.tranche, o.pas, 0),
        );
      case 'poser_pas': {
        const k = premierPasChange(avant, p, o.tranche);
        if (k !== null)
          this.toucher(aUnKit(p, o.tranche) ? pageDUneFrappe(o.tranche, k, 0) : pageDUnPas(o.tranche, k, 0));
        return;
      }
      case 'poser_effet':
        return this.toucher(
          (o.effet === null ? null : pageDeLEffet(o.tranche, o.emplacement, o.effet.sorte)) ??
            pageDeLaChaine(o.tranche, o.emplacement, 1),
        );
      case 'deplacer_effet':
        return this.toucher(pageDeLaChaine(o.tranche, o.vers, 0));
      case 'poser_fil':
        return this.toucher(pageDUnFil(o.tranche, o.rang));
      case 'dessiner':
        return this.toucher(pageDe(p, { tranche: o.tranche, rang: 0, id: `${o.lfo}.forme` }));
      case 'poser_son':
        return this.annoncer('bocal', { quoi: 'KEPT', nom: court(nomDuSon(p, o.tranche)) }, 1.7);
      case 'poser_fut':
        return this.toucher(pageDesFuts(o.tranche, o.fut, 1));
      case 'inserer_accord':
      case 'retirer_accord':
        return this.toucher(pageDUnAccord(o.rang, 0));
      case 'deplacer_accord':
        return this.toucher(pageDUnAccord(o.vers, 0));
      case 'inserer_scene':
      case 'retirer_scene':
        return this.toucher(pageDeLOrdre(o.rang, 0));
      case 'deplacer_scene':
        return this.toucher(pageDeLOrdre(o.vers, 0));
      case 'nommer':
        return this.toucher(pageDUnNom(o.cible, o.nom));
      case 'ajouter_piste': {
        const place = lesPistes(p).find((x) => avant.pistes[x.tranche] === undefined)?.place ?? p.places.length;
        if (p.places.length >= 8) this.annoncer('annonce-plateau', { quoi: 'TRACKS' }, 2);
        else this.annoncer('annonce-pousse', { rang: place }, 1.8);
        return;
      }
      case 'retirer_piste':
      case 'vider_motif':
        return this.annoncer('annonce-balai', { quoi: court(nomDeLaPiste(avant, o.tranche)) }, 2.2);
      case 'dupliquer_piste':
        return this.annoncer('annonce-copie', { quoi: court(nomDeLaPiste(p, o.tranche)) }, 1.8);
      case 'deplacer_piste':
        return this.toucher(pageDesPistes(o.tranche, 0));
      case 'ensemble': {
        const premiere = o.operations.find((x) => x.op !== 'teinter_piste');
        if (premiere !== undefined) this.voirLOperation(premiere, avant, p);
        return;
      }
      case 'garder_etat':
      case 'teinter_piste':
      case 'remettre':
        return;
    }
  }

  private voirLesDoses(d: Readonly<Record<Effet, number>>, avant: Readonly<Record<Effet, number>>): void {
    const lequel = (Object.keys(d) as Effet[]).find((e) => d[e] !== avant[e]);
    // Tout relâché d'un coup (un moteur neuf) n'est pas un geste.
    if (lequel !== undefined) this.toucher(pageDuLive(lequel));
  }
  private voirLaPiste(tranche: number): void {
    const p = atelier.projet;
    if (p.pistes[tranche] === undefined || this.touche !== null) return;
    const ecran = instrumentDe(p, tranche);
    const etat = { piste: court(nomDeLaPiste(p, tranche)), son: court(nomDuSon(p, tranche)), notes: mesureDe(tranche) };
    this.annoncer(ecran, etat, 1.8, true);
  }
  private voirLaLecture(joue: boolean): void {
    const mesure = Math.floor(this.pas / 16) + 1;
    const scene = nomsDesScenes(atelier.entendu)[live.moment.scene] ?? '';
    this.annoncer(
      'chat',
      { joue: joue ? 1 : 0, ou: joue ? scene : `BAR ${mesure}`, film: '', depuis: 0 },
      joue ? 1.5 : 2.2,
    );
    if (joue) this.changerDeVue();
  }
  private voirLaScene(scene: number): void {
    this.changerDeVue();
    if (this.touche !== null) return;
    const p = atelier.entendu;
    const l = CARTONS_DU_GENRE.get(genreDe(p, scene)) ?? [];
    const ecran = l[this.cartons++ % Math.max(l.length, 1)];
    if (ecran !== undefined) this.annoncer(ecran, { nom: court(nomsDesScenes(p)[scene] ?? '', 9) }, CARTON, true);
  }

  // --- Les vues -----------------------------------------------------------------------------------

  private changerDeVue(): void {
    this.vue = (this.vue + 1) % this.vues.length;
    this.vueDepuis = this.pas;
  }
  /** On a cliqué : ce qui passe laisse sa place à la vue d'après. */
  suivante(): void {
    this.bougeA = this.n;
    if (this.veille !== null) {
      this.veille = null;
      this.bougeA = this.n - ARRET;
      return;
    }
    if (this.allumage === null && this.annonce === null && this.touche === null) this.changerDeVue();
    this.allumage = this.annonce = this.touche = null;
  }

  // --- À chaque image -----------------------------------------------------------------------------

  /** La largeur de l'image, en points de l'écran. */
  tailler(largeur: number): void {
    this.principale.tailler(largeur);
    this.autre.tailler(largeur);
  }

  /** Une image de plus ; « ms » : l'instant que donne la boucle. */
  image(ms: number): void {
    const n = ms / 1000;
    const dt = Math.min(Math.max(n - this.n, 0), 0.1);
    this.n = n;
    this.envois.length = 0;
    this.avancer(dt);
    const s = this.sujet();
    this.ecran = s.ecran;
    if (s.cle !== this.cle) {
      if (this.cle !== '') {
        const l = PIEUVRE.passages;
        this.passage = { ecran: l[this.passages++ % l.length] ?? '', avant: this.principale.photo(), debut: n };
      }
      this.cle = s.cle;
      this.vie = 0;
    }
    this.vie = borne(this.vie + (s.calme === true ? dt : -4 * dt));
    if (this.passage !== null && n - this.passage.debut >= DUREE) this.passage = null;
    const { passage } = this;
    const melange = passage === null ? undefined : ECRANS[passage.ecran];
    if (passage === null || melange === undefined) return this.dessiner(this.principale, s);
    this.dessiner(this.autre, s);
    this.principale.effacer();
    const k = Math.min((n - passage.debut) / DUREE, 0.999);
    const etat = { v: [0, 0, 0, 0], actif: -1, avant: passage.avant, apres: this.autre.canvas, k };
    melange.dessiner(this.principale, { ...melange.FICHE.repos, ...etat }, n);
    this.principale.finir();
  }

  private avancer(dt: number): void {
    const p = atelier.entendu;
    const { position } = magasin;
    const tempo = position?.tempo ?? valeurDe(p, auMorceau('morceau.tempo'));
    const joue = position?.lecture === 1;
    if (position !== this.position) {
      this.position = position;
      this.dite = position === null ? null : { pas: position.pas_morceau, recue: this.n, joue };
    }
    if (joue && this.dite !== null) {
      const cible = this.dite.pas + ((this.n - this.dite.recue) * tempo) / 15;
      const ici = this.pas + (dt * tempo) / 15;
      this.pas = Math.abs(cible - ici) > SAUT ? cible : ici + (cible - ici) * 0.15;
    }
    const m = live.moment;
    const notre = atelier.ecoute === null;
    const niveaux = atelier.niveaux.tranches.map(([g, d]) => {
      const db = Math.max(g, d);
      return db <= SILENCE ? 0 : enForce(db);
    });
    const entendues = notre ? atelier.entendues : p.pistes.map(() => true);
    this.instant = {
      projet: p,
      pas: this.pas,
      joue,
      entendues,
      futs: notre ? atelier.futsEntendus : [],
      niveaux,
      scene: m.scene,
    };
    suivre(this.instant, this.n);
    this.direct = {
      montre: this.n,
      pas: Math.max(this.pas, 0),
      niveaux,
      baisses: magasin.baisses?.tranches ?? [],
      entendues,
      scene: m.scene,
      suivante: m.suivante,
      faites: m.avance * m.mesures,
      reste: m.reste,
      doses: live.doses,
      energie: live.energie,
    };
    if (joue && Math.abs(this.pas - this.vueDepuis) >= TOUR_DE_VUE) this.changerDeVue();
    this.alerter();
  }
  /** Ce qui va mal, une fois de temps en temps. */
  private alerter(): void {
    const dire = (quoi: string, oui: boolean, faire: () => void): void => {
      if (!oui || this.touche !== null || this.annonce !== null || this.allumage !== null) return;
      if (this.n - (this.alertes[quoi] ?? -REPIT) < REPIT) return;
      this.alertes[quoi] = this.n;
      faire();
    };
    // La crête est la plus haute depuis qu'on lit : une fois dite, elle ne se redit que si elle monte encore.
    const trop = atelier.niveaux.crete;
    if (trop < this.crete) this.crete = 0;
    dire('sature', atelier.joue && trop > this.crete + 0.1, () => {
      this.crete = trop;
      this.annoncer('volcan', { trop: Math.min(Math.round(trop * 10) / 10, 12), ou: 'MASTER', coup: 0 }, 2.2);
    });
    // Une pointe ne compte pas : il faut que ça dure.
    const part = magasin.charge?.part ?? 0;
    if (part <= CHARGE) this.chargeA = this.n;
    dire('charge', atelier.joue && this.n - this.chargeA > 2, () =>
      this.annoncer('pieuvre-noeud', { charge: Math.min(Math.round(part * 100), 100) }, 2.4),
    );
  }

  private sujet(): Sujet {
    const { n, direct: d } = this;
    const p = atelier.entendu;
    if (this.allumage !== null && n >= this.allumage.debut + this.allumage.duree) this.allumage = null;
    if (this.annonce !== null && n >= this.annonce.debut + this.annonce.duree) this.annonce = null;
    if (this.touche !== null && n >= this.touche.vu + TENUE) this.touche = null;
    const a = this.allumage ?? this.annonce;
    if (a !== null) return this.sujetDeLAnnonce(a);
    if (d === null) return this.sujetDeLaVue(p);
    if (this.touche !== null) {
      const { page, vu } = this.touche;
      const { v, ...reste } = page.etat(p, d);
      const noms = page.noms?.(p);
      return {
        cle: page.cle,
        ecran: page.ecran,
        t: secondes(page.pas?.(p, d) ?? d.pas),
        tranche: page.tranche,
        etat: { ...reste, v, actif: n < vu + MAIN ? page.molette : -1 },
        calme: n > vu + SORTIE,
        ...(noms === undefined ? {} : { noms }),
      };
    }
    if (p.places.length === 0) return this.simple('cactus', n % 60, {});
    if (magasin.exportAvance !== null) {
      const fait = Math.round(magasin.exportAvance * 100);
      return this.simple('bouteille', n % 60, { fait, nom: court(atelier.titre), film: 0 });
    }
    if (atelier.essai !== null) {
      const t = atelier.piste;
      const etat = { nom: court(nomDuSon(atelier.essai, t)), piste: court(nomDeLaPiste(p, t)) };
      return this.simple('annonce-casque', secondes(d.pas), etat, t);
    }
    if (this.instant?.joue === true) {
      this.veille = null;
      const compte = COMPTES[d.scene % COMPTES.length] ?? 'carton-compte';
      if (atelier.joueLeMorceau && d.reste <= 4 && d.suivante !== null && monte(p, d.scene, d.suivante))
        return this.simple(compte, secondes(d.pas % 16), { reste: d.reste });
      return this.sujetDeLaVue(p);
    }
    if (n < this.bougeA + ARRET) return this.sujetDeLaVue(p);
    if (this.veille === null || n >= this.veille.debut + VEILLE)
      this.veille = {
        ecran: this.parmi(PIEUVRE.veilles, this.veille?.ecran),
        debut: n,
        place: Math.random() * 2 - 1,
      };
    const { ecran, debut, place } = this.veille;
    return { ...this.simple(ecran, n - debut, { place }), cle: `${ecran} ${debut}` };
  }
  /** Un de la liste, qui n'est ni celui-là, ni l'un de ceux qui ont échoué. */
  private parmi(l: readonly string[], sauf?: string): string {
    const bons = l.filter((e) => e !== sauf && !(e in this.erreurs));
    return bons[hasard(bons.length)] ?? 'veille';
  }
  private simple(ecran: string, t: number, etat: Readonly<Record<string, unknown>>, tranche = -1): Sujet {
    return { cle: ecran, ecran, t, tranche, etat: { v: [0, 0, 0, 0], ...etat, actif: -1 } };
  }
  private sujetDeLAnnonce(a: Annonce): Sujet {
    const t = a.auPas === undefined ? this.n - a.debut : secondes(Math.max(this.pas - a.auPas, 0));
    // Une annonce au temps du morceau s'arrête avec lui : à l'arrêt, elle va à la montre.
    const joue = this.instant?.joue === true;
    const s = this.simple(a.ecran, joue || a.auPas === undefined ? t : this.n - a.debut, a.etat, atelier.piste);
    return { ...s, cle: a.cle };
  }
  private sujetDeLaVue(p: Projet): Sujet {
    let ecran = this.vues[this.vue] ?? 'vue-danse';
    for (let k = 0; ecran in this.erreurs && k < this.vues.length; k++) {
      this.changerDeVue();
      ecran = this.vues[this.vue] ?? 'vue-danse';
    }
    // Le moteur ne calcule un spectre que si on le lui demande : une seule vue s'en sert.
    this.regarderLeSpectre(ecran === 'aurore');
    const jouent = this.instant === null ? [] : quiJouent(this.instant);
    const combien = jouent.reduce((s, x) => s + x, 0) / Math.max(nombreDePistes(), 1);
    const scene = this.direct?.scene ?? 0;
    const energie = borne(0.1 + 0.65 * combien + energieDe(p, scene) / 100 + live.energie / 4);
    const bandes = this.bandes();
    const etat = {
      nb: Math.max(nombreDePistes(), 1),
      jouent,
      energie,
      scenes: [nomsDesScenes(p)[scene] ?? ''],
      ...(bandes === null ? {} : { bandes }),
    };
    return this.simple(ecran, secondes(this.pas), etat);
  }
  private regard: (() => void) | null = null;
  private regarderLeSpectre(oui: boolean): void {
    if (oui === (this.regard !== null)) return;
    if (oui) this.regard = atelier.regards.ajouter({ spectres: true });
    else {
      this.regard?.();
      this.regard = null;
    }
  }
  /** Le spectre de la sortie en trente-deux bandes, de 0 à 1 ; null : le moteur n'en dit rien. */
  private bandes(): number[] | null {
    const l = atelier.regards.spectre(7);
    if (l === null || l.length < 2) return null;
    return Array.from({ length: 32 }, (_, i) => {
      const x = (i / 31) * (l.length - 1);
      const [a, b] = [l[Math.floor(x)] ?? -90, l[Math.min(Math.ceil(x), l.length - 1)] ?? -90];
      return borne((a + (b - a) * (x % 1) + 66) / 54);
    });
  }

  private dessiner(toile: ToileCanvas, s: Sujet): void {
    const e = ECRANS[s.ecran];
    toile.effacer();
    if (e === undefined || s.ecran in this.erreurs) {
      toile.finir();
      return;
    }
    const molettes = e.FICHE.molettes as (Molette & { nom?: string })[];
    const siens = molettes.map((m) => m.nom);
    s.noms?.forEach((nom, i) => {
      const m = molettes[i];
      if (m !== undefined && nom !== '') m.nom = nom;
    });
    ranger(AUX_PLACES.has(s.ecran));
    dessinerA(s.t, s.tranche);
    try {
      // Ce qu'il lui manque, sa fiche le dit : mais jamais un chiffre de démonstration à la place d'un vrai.
      const etat = { ...e.FICHE.repos, ...s.etat };
      e.dessiner(toile, etat, s.t);
      if (e.cachette !== undefined && this.vie > 0) {
        const nul = e.FICHE.calme !== undefined && s.etat.v.every((x) => x === 0);
        e.cachette(toile, nul ? { ...etat, ...e.FICHE.calme } : etat, s.t, this.vie);
      }
    } catch (x) {
      // Un dessin qui échoue ne passe plus ; le morceau, lui, continue.
      this.erreurs[s.ecran] = String(x);
      console.error(`pupitre, ${s.ecran} :`, x);
      this.touche = this.annonce = this.allumage = this.veille = null;
    }
    molettes.forEach((m, i) => {
      const nom = siens[i];
      if (nom !== undefined) m.nom = nom;
    });
    toile.finir();
  }
}
