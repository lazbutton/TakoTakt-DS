// Ce qui passe à l'écran du Pupitre, et quand. Une seule règle : il montre ce qu'on fait ; quand on ne fait rien, il
// regarde le morceau.
//
//   on touche un réglage      son dessin, sa vraie valeur ; il reste un moment, puis la pieuvre qui s'y cache sort
//   on fait quelque chose     une annonce d'une seconde ou deux (couper, annuler, enregistrer, ajouter une piste…)
//   une scène commence        son carton ; quatre mesures avant un drop, elle compte
//   rien, et ça joue          une vue du Live, une autre à chaque scène, ou toutes les seize mesures
//   on arrête                 la pieuvre nous suit des yeux ; on la touche, elle rit
//   rien, et rien ne joue     la pieuvre vit sa vie, et vient parfois toquer à la vitre
//
// Il ne demande rien à personne : il regarde ce que l'atelier, le live et le magasin savent déjà. Personne ne l'appelle,
// et il ne change rien au morceau. Il ne dessine pas non plus : la mini-fenêtre (projecteur.ts) et l'iPad
// (../etat/aquarium.svelte.ts) ont chacun le leur, et lui demandent à chaque image ce qui passe.
import { untrack } from 'svelte';

import { MODULES, NOMBRES, reglage, TRANCHES } from '../../gen/registre';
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
import { futs } from '../etat/futs.svelte';
import { live, type Effet } from '../etat/live.svelte';
import { magasin } from '../etat/magasin.svelte';
import { SILENCE } from '../etat/niveaux.svelte';
import { nomDuSon } from '../etat/vues';
import { court } from './ecrans/lettres.js';
import { CARTONS, PIEUVRE, VUES } from './ecrans/pages.js';
import type { Contenu } from '../../aquarium/disposition';
import type { Nature, Sujet } from './dessin';
import { ECRANS } from './ecrans/tous.js';
import { Suivi, SUIT } from './suivi';
import {
  jouerALaMain,
  lireLeMotif,
  mesureDe,
  motifDe,
  nombreDePistes,
  nomsDesScenes,
  quiJouent,
  secondes,
  suivre,
  TEMPO,
  type Instant,
} from './morceau';
import {
  leSon,
  lHarmonie,
  nomDuFut,
  ouOnEnEst,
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
  quiJoue,
  type Direct,
  type Page,
  type Touche,
} from './pages';

/** En secondes. Un dessin qu'on a touché reste ; sa molette s'éteint avant lui, et la pieuvre qui s'y cache sort alors. */
const TENUE = 4.5;
const MAIN = 1.2;
const SORTIE = 1.8;
/** Rien ne joue et rien ne bouge : au bout de ce temps, la pieuvre vit sa vie ; elle change d'occupation. */
const ARRET = 9;
const VEILLE = 24;
/** Ses yeux disent qu'on lance ou qu'on arrête : le temps de les voir, pas plus. */
const LANCE = 1.25;
const STOPPE = 1.45;
/** On va vite : ce qui arrive moins de ce temps après un autre geste s'annonce deux fois plus court. */
const PRESSE = 1.2;
/** Le réglage qu'on a touché reste écrit sur l'écran du son ; le pas qu'on a posé garde la page sous les yeux. */
const ECRIT = 3;
const POSE = 2.5;
/** Le temps d'un passage d'un dessin à l'autre, à peu près. */
const PASSAGE = 0.25;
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

interface Annonce {
  readonly cle: string;
  readonly ecran: string;
  readonly etat: Readonly<Record<string, unknown>>;
  readonly nature: Nature;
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
/** Le carton d'une scène qui part : un de ceux qui vont à son genre, chacun son « tour » ; null : aucun ne lui va. */
export function cartonDe(p: Projet, scene: number, tour: number): string | null {
  const l = CARTONS_DU_GENRE.get(genreDe(p, scene)) ?? [];
  return l[tour % Math.max(l.length, 1)] ?? null;
}
/** Un spectre en trente-deux bandes, de 0 à 1 ; null : le moteur n'en dit rien. */
export function enBandes(l: readonly number[] | null): number[] | null {
  if (l === null || l.length < 2) return null;
  return Array.from({ length: 32 }, (_, i) => {
    const x = (i / 31) * (l.length - 1);
    const [a, b] = [l[Math.floor(x)] ?? -90, l[Math.min(Math.ceil(x), l.length - 1)] ?? -90];
    return borne((a + (b - a) * (x % 1) + 66) / 54);
  });
}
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
    case 'tenir_bouton':
    case 'garder_bouton':
      return 'EFFECT';
    case 'poser_fil':
    case 'dessiner':
      return 'LINK';
    case 'imprimer':
      return 'PRINT';
    case 'poser_son':
      return 'SOUND';
    case 'poser_fut':
      return 'DRUM';
    case 'inserer_accord':
    case 'retirer_accord':
    case 'deplacer_accord':
      return 'CHORD';
    case 'retenir':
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
    case 'changer_sorte':
      return 'TYPE';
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
  /** « touche » : l'instant où on l'a touchée, dans son temps à elle. */
  private veille: { ecran: string; debut: number; fin: number; place: number; touche: number } | null = null;
  private nature: Nature = 'vue';
  private readonly suivi = new Suivi();
  private vise: readonly [number, number] | null = null;
  /** Les vues, la pieuvre une fois sur deux, dans un ordre qui change à chaque ouverture. */
  private readonly vues: readonly string[];
  private vue = 0;
  private vueDepuis = 0;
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

  private tempo = TEMPO;
  /** Le dernier geste ; le dernier réglage touché ; le dernier pas posé, ou réglé. */
  private gesteA = -PRESSE;
  private regle: (Touche & { vu: number }) | null = null;
  private pose: { tranche: number; pas: number; fut: number; vu: number } | null = null;

  constructor() {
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
      nature: 'annonce',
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

  private annoncer(
    ecran: string,
    etat: Annonce['etat'],
    duree: number,
    enMesure = false,
    nature: Nature = 'annonce',
  ): void {
    const vite = nature === 'annonce' && this.n - this.gesteA < PRESSE;
    this.gesteA = this.n;
    this.touche = this.allumage = null;
    this.bougeA = this.n;
    this.annonce = {
      cle: `${ecran} ${this.n}`,
      ecran,
      etat,
      nature,
      debut: this.n,
      duree: vite ? duree / 2 : duree,
      // Au temps près : elle commence sur celui qui joue.
      ...(enMesure ? { auPas: Math.floor(this.pas / 4) * 4 } : {}),
    };
  }
  private toucher(page: Page | null): void {
    if (page === null || page.ecran in this.erreurs) return;
    this.annonce = null;
    this.allumage = null;
    this.bougeA = this.gesteA = this.n;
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
    this.noter(o, vu.p, p);
    const dernier = envois.at(-1);
    if (o.op === 'regler' && dernier !== undefined && envois.length <= 4) {
      const coupe = this.voirUneCoupure(p, o);
      if (!coupe) this.toucher(pageDuCode(p, dernier.tranche, dernier.rang, dernier.id) ?? pageDe(p, o.adresse));
      return;
    }
    this.voirLOperation(o, vu.p, p);
  }
  /** Ce que l'écran du son et celui de la phrase en retiennent. */
  private noter(o: Operation, avant: Projet, p: Projet): void {
    // D'un kit, une frappe se range par fût, puis par pas.
    const poser = (tranche: number, rang: number): void => {
      this.pose = { tranche, pas: rang % NOMBRES.pas, fut: Math.floor(rang / NOMBRES.pas), vu: this.n };
    };
    if (o.op === 'ensemble') for (const x of o.operations) this.noter(x, avant, p);
    else if (o.op === 'verrouiller') poser(o.tranche, o.pas);
    else if (o.op === 'regler' && /^(pas|frappe)\./.test(o.adresse.id)) poser(o.adresse.tranche, o.adresse.rang);
    else if (o.op === 'regler') this.regle = { adresse: o.adresse, valeur: valeurDe(p, o.adresse), vu: this.n };
    else if (o.op === 'poser_pas') {
      const rang = premierPasChange(avant, p, o.tranche);
      if (rang !== null) poser(o.tranche, rang);
    }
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
      case 'retenir':
        return this.toucher(pageDeLOrdre(o.scene, 0));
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
      case 'changer_sorte':
        // Sa tranche a pu changer, pas sa place.
        return this.toucher(pageDesPistes(p.places[avant.places.indexOf(o.tranche)] ?? o.tranche, 0));
      case 'ensemble': {
        const premiere = o.operations.find((x) => x.op !== 'teinter_piste');
        if (premiere !== undefined) this.voirLOperation(premiere, avant, p);
        return;
      }
      case 'garder_etat':
      case 'tenir_bouton':
      case 'garder_bouton':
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
      'lance-yeux',
      { joue: joue ? 1 : 0, ou: joue ? scene : `BAR ${mesure}`, film: '', depuis: 0 },
      joue ? LANCE : STOPPE,
    );
    if (joue) return this.changerDeVue();
    // Elle vient tout de suite, sans attendre qu'on ne fasse plus rien.
    this.occuper(SUIT);
    this.bougeA = this.n - ARRET;
  }
  private voirLaScene(scene: number): void {
    this.changerDeVue();
    if (this.touche !== null) return;
    const p = atelier.entendu;
    const ecran = cartonDe(p, scene, this.cartons++);
    if (ecran !== null) this.annoncer(ecran, { nom: court(nomsDesScenes(p)[scene] ?? '', 9) }, CARTON, true, 'scene');
  }

  // --- Les vues -----------------------------------------------------------------------------------

  private changerDeVue(): void {
    this.vue = (this.vue + 1) % this.vues.length;
    this.vueDepuis = this.pas;
  }
  /** On a cliqué : ce qui passe laisse sa place à la vue d'après. */
  suivante(): void {
    if (this.attend) return this.chatouiller();
    this.bougeA = this.n;
    if (this.allumage === null && this.annonce === null && this.touche === null) this.changerDeVue();
    this.allumage = this.annonce = this.touche = null;
  }

  /** La souris, ou le doigt : en points de la dalle, même hors d'elle. */
  viser(x: number, y: number): void {
    this.suivi.viser(x, y, this.n);
  }
  /** Rien ne joue : la pieuvre est là, et un clic est pour elle. */
  get attend(): boolean {
    return this.nature === 'veille';
  }
  /** On a cliqué pendant qu'elle attend : elle rit. Si elle faisait autre chose, elle vient d'abord. */
  private chatouiller(): void {
    const { n } = this;
    const la = this.veille?.ecran === SUIT;
    if (!la) this.occuper(SUIT);
    // Venue d'un autre dessin, elle attend d'être là pour rire.
    if (this.veille !== null)
      this.veille = { ...this.veille, fin: n + VEILLE, touche: la ? n - this.veille.debut : PASSAGE };
  }
  private occuper(voulue?: string): void {
    const ecran =
      voulue !== undefined && !(voulue in this.erreurs) ? voulue : this.parmi(PIEUVRE.veilles, this.veille?.ecran);
    this.veille = { ecran, debut: this.n, fin: this.n + VEILLE, place: Math.random() * 2 - 1, touche: -99 };
  }

  // --- À chaque image -----------------------------------------------------------------------------

  /** Une image de plus ; « ms » : l'instant que donne la boucle. Rend ce qui passe. */
  voir(ms: number): Sujet {
    const n = ms / 1000;
    const dt = Math.min(Math.max(n - this.n, 0), 0.1);
    this.n = n;
    this.envois.length = 0;
    this.avancer(dt);
    this.vise = this.suivi.avancer(n, dt);
    const s = this.sujet();
    this.ecran = s.ecran;
    this.nature = s.nature;
    return s;
  }
  /** Ce que montre une case de l'iPad ; null : ce qui passe, qui suit nos gestes. */
  contenu(c: Contenu): Sujet | null {
    const { direct: d, n } = this;
    if (d === null || c === 'suit') return null;
    const p = atelier.entendu;
    const joue = this.instant?.joue === true;
    const { piste } = atelier;
    const poser = (ecran: string, etat: Readonly<Record<string, unknown>>): Sujet =>
      this.simple('vue', ecran, secondes(this.pas), this.allure, etat, piste);
    switch (c) {
      case 'joue':
        return poser('tablette-joue', quiJoue(p, d, piste, joue));
      case 'chemin':
        return poser('tablette-chemin', ouOnEnEst(live.moment, joue));
      case 'son': {
        const regle = this.regle !== null && n < this.regle.vu + ECRIT ? this.regle : null;
        return poser('tablette-son', leSon(p, piste, futs.choisi, regle));
      }
      case 'accords':
        return poser('tablette-accords', lHarmonie(p, Math.max(this.pas, 0), joue));
      case 'notes': {
        const pose = this.pose?.tranche === piste ? this.pose : null;
        const neuve = pose !== null && n < pose.vu + POSE;
        const m = motifDe(p, piste, joue ? this.pas : null, neuve || !joue ? (pose?.pas ?? null) : null);
        if (m !== null) lireLeMotif(m);
        const ligne = m?.kit === true && neuve ? m.lignes.indexOf(nomDuFut(pose.fut)) : -1;
        const etat = {
          ligne,
          pose: neuve ? pose.pas - (m?.de ?? 0) : -1,
          age: neuve ? n - pose.vu : 99,
          joue: joue ? 1 : 0,
        };
        return poser('tablette-notes', etat);
      }
      case 'effets': {
        const page = pageDuLive('filtre');
        const { v, ...reste } = page.etat(p, d);
        const tenu =
          this.touche?.page.ecran === page.ecran && n < this.touche.vu + MAIN ? this.touche.page.molette : -1;
        const s = poser(page.ecran, { ...reste, v });
        return { ...s, etat: { ...s.etat, actif: tenu } };
      }
      case 'paysage':
        return { ...this.sujetDeLaVue(p), cle: `paysage ${this.vues[this.vue] ?? ''}` };
    }
  }
  /** Ce dessin a échoué : il ne passe plus ; le morceau, lui, continue. */
  refuser(ecran: string, raison: string): void {
    this.erreurs[ecran] = raison;
    console.error(`pupitre, ${ecran} :`, raison);
    this.touche = this.annonce = this.allumage = this.veille = null;
  }
  /** Où en est le morceau, pour qui dessine ailleurs. */
  get ici(): { readonly instant: Instant; readonly direct: Direct; readonly tempo: number } | null {
    const { instant, direct, tempo } = this;
    return instant === null || direct === null ? null : { instant, direct, tempo };
  }

  private avancer(dt: number): void {
    const p = atelier.entendu;
    const { position } = magasin;
    const tempo = position?.tempo ?? valeurDe(p, auMorceau('morceau.tempo'));
    const joue = position?.lecture === 1;
    this.tempo = tempo;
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
    const { tranches } = atelier.niveaux;
    const niveaux = Array.from({ length: TRANCHES.length }, (_, t) => {
      const db = Math.max(...(tranches[t] ?? [SILENCE]));
      // Un bras qui joue une machine se tait ici : son dessin suit les notes qui partent.
      return Math.max(db <= SILENCE ? 0 : enForce(db), atelier.claviers.force(t));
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

  /** De combien avance, en une seconde, un dessin qui suit le morceau. */
  private get allure(): number {
    return this.instant?.joue === true ? this.tempo / TEMPO : 0;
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
    if (this.touche !== null) return this.sujetDuGeste(this.touche, p, d);
    if (p.places.length === 0) return this.simple('annonce', 'cactus', n % 60, 1, {});
    if (magasin.exportAvance !== null) {
      const fait = Math.round(magasin.exportAvance * 100);
      return this.simple('annonce', 'bouteille', n % 60, 1, { fait, nom: court(atelier.titre), film: 0 });
    }
    if (atelier.essai !== null) {
      const t = atelier.piste;
      const etat = { nom: court(nomDuSon(atelier.essai, t)), piste: court(nomDeLaPiste(p, t)) };
      return this.simple('annonce', 'annonce-casque', secondes(d.pas), this.allure, etat, t);
    }
    if (this.instant?.joue === true) {
      this.veille = null;
      const compte = COMPTES[d.scene % COMPTES.length] ?? 'carton-compte';
      if (atelier.joueLeMorceau && d.reste <= 4 && d.suivante !== null && monte(p, d.scene, d.suivante))
        return this.simple('compte', compte, secondes(d.pas % 16), this.allure, { reste: d.reste });
      return this.sujetDeLaVue(p);
    }
    if (n < this.bougeA + ARRET) return this.sujetDeLaVue(p);
    if (this.veille === null || n >= this.veille.fin) this.occuper();
    const { veille } = this;
    if (veille === null) return this.sujetDeLaVue(p);
    const { ecran, debut, place, touche } = veille;
    // Les uns lisent « place », les autres « ou » : la même chose, où elle se met.
    const etat = { place, ou: place, touche, vise: this.vise, film: 0 };
    return { ...this.simple('veille', ecran, n - debut, 1, etat), cle: `${ecran} ${debut}` };
  }
  /** Un de la liste, qui n'est ni celui-là, ni l'un de ceux qui ont échoué. */
  private parmi(l: readonly string[], sauf?: string): string {
    const bons = l.filter((e) => e !== sauf && !(e in this.erreurs));
    return bons[hasard(bons.length)] ?? 'veille';
  }
  private simple(
    nature: Nature,
    ecran: string,
    t: number,
    v: number,
    etat: Readonly<Record<string, unknown>>,
    tranche = -1,
  ): Sujet {
    return { cle: ecran, ecran, nature, t, v, tranche, etat: { v: [0, 0, 0, 0], ...etat, actif: -1 } };
  }
  private sujetDuGeste({ page, vu }: { page: Page; vu: number }, p: Projet, d: Direct): Sujet {
    const { n } = this;
    const { v, ...reste } = page.etat(p, d);
    const noms = page.noms?.(p);
    const tA = (pas: number): number => secondes(page.pas?.(p, { ...d, pas }) ?? pas);
    return {
      cle: page.cle,
      ecran: page.ecran,
      nature: 'geste',
      t: tA(d.pas),
      // Un dessin peut compter autrement que le morceau : on regarde de combien il avance avec lui.
      v: ((tA(d.pas + 0.1) - tA(d.pas)) / secondes(0.1)) * this.allure,
      tranche: page.tranche,
      etat: { ...reste, v, actif: n < vu + MAIN ? page.molette : -1 },
      calme: n > vu + SORTIE,
      ...(noms === undefined ? {} : { noms }),
    };
  }
  private sujetDeLAnnonce(a: Annonce): Sujet {
    // Une annonce au temps du morceau s'arrête avec lui : à l'arrêt, elle va à la montre.
    const auTemps = a.auPas !== undefined && this.instant?.joue === true;
    const t = auTemps ? secondes(Math.max(this.pas - (a.auPas ?? 0), 0)) : this.n - a.debut;
    return { ...this.simple(a.nature, a.ecran, t, auTemps ? this.allure : 1, a.etat, atelier.piste), cle: a.cle };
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
    const bandes = enBandes(atelier.regards.spectre(7));
    const etat = {
      nb: Math.max(nombreDePistes(), 1),
      jouent,
      energie,
      scenes: [nomsDesScenes(p)[scene] ?? ''],
      ...(bandes === null ? {} : { bandes }),
    };
    return this.simple('vue', ecran, secondes(this.pas), this.allure, etat);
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
}
