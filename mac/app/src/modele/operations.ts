// Les opérations : tout changement du projet en est une, nommée, faite de données. appliquer rend le projet
// d'après et l'opération qui défait exactement celle-ci.
import {
  borner,
  NOMBRES,
  reglage,
  reglageNomme,
  SOURCES,
  TRANCHE_MORCEAU,
  TRANCHES,
  type IdReglage,
} from '../gen/registre';
import { boutonsPropres, estUnBouton, estUnIdDePlugin, fauteDuDessin, fauteDuSample } from './lire';
import {
  aUnePiste,
  aUnKit,
  estUneTeinte,
  nomDeLaPiste,
  nomLibre,
  peutEtreALaDs,
  reglageDeScene,
  sorteDe,
  sourceDeLaPiste,
  teinteDeLaPiste,
  teinteLibre,
  trancheEcoutee,
  tranchePour,
  type TeinteDePiste,
} from './pistes';
import {
  aSaPlace,
  avecPiste,
  BATTERIE,
  busDe,
  effetDe,
  etages,
  cheminPas,
  cheminReglages,
  cheminEffet,
  cheminTranche,
  ecrireCible,
  emplacementVise,
  ETAT_MAX,
  ETATS_MAX,
  idDeLaPlace,
  LFOS,
  lireCible,
  MODULES_DES_EFFETS,
  noeudDe,
  nombreDeLaSuite,
  NOMME_VIDE,
  PAS_VIDE,
  pisteNeuve,
  PLACES_DE_PLUGIN,
  PLUGIN,
  pluginDe,
  SYNTHE,
  octetsEnBase64,
  poidsDesEtats,
  poidsDesImpressions,
  poidsDesSamples,
  RANGS_DES_ACCORDS,
  reglagesDUnKit,
  reglageVise,
  repeter,
  SORTES,
  TRANCHES_DE_PISTE,
  valeurDe,
  VIDE,
  type Adresse,
  type BoutonTenu,
  type Chemin,
  type Echantillon,
  type Effet,
  sansCle,
  type Fil,
  type Impression,
  type Fut,
  type IdLfo,
  type Json,
  type Nomme,
  type Scene,
  type SonsDeScene,
  type Pas,
  type Piste,
  type PointDessin,
  type Projet,
  type Reglages,
  type Son,
  type SonDuFut,
  type Sorte,
} from './projet';
import type { FichierSon } from './sons';
import { DE_LA_CONSOLE, enSorte, ENVOIS, noterLesPerdus, sansCles, sansGardes, trancheEnSorte } from './sortes';
import { variationDeScene } from './variations';

/** Ce qui porte un nom. */
export type Nommable =
  | { readonly quoi: 'projet' }
  /** Vide : la piste porte le nom de sa sorte. */
  | { readonly quoi: 'piste'; readonly tranche: number }
  | { readonly quoi: 'son'; readonly tranche: number }
  | { readonly quoi: 'macro'; readonly tranche: number; readonly rang: number }
  | { readonly quoi: 'scene'; readonly rang: number };

/** Un son de la sonothèque, et son identifiant (« nappes/choeur »). */
export interface SonNomme {
  readonly id: string;
  readonly fichier: FichierSon;
}

/** Un nœud du projet et ce qu'il vaut (sans valeur : la clé s'en va). */
export interface Noeud {
  readonly chemin: Chemin;
  readonly valeur?: unknown;
}

export type Operation =
  /** Un réglage prend une valeur (ramenée dans ses bornes) ; null : celle par défaut. */
  | { readonly op: 'regler'; readonly adresse: Adresse; readonly valeur: number | null }
  /** Un pas (ou une frappe : rangDeFrappe) verrouille une cible de sa piste ; null : il la relâche. */
  | {
      readonly op: 'verrouiller';
      readonly tranche: number;
      readonly pas: number;
      readonly cible: string;
      readonly valeur: number | null;
    }
  /** Remplace des pas qui se suivent : coller, effacer, tirer au hasard. */
  | { readonly op: 'poser_pas'; readonly tranche: number; readonly rang: number; readonly pas: readonly Pas[] }
  /** Pose un effet ; null : le retire. Les fils et les verrous qui visaient l'effet d'avant s'en vont avec lui. À la place
   * SYNTHE d'une piste d'instrument : le synthé en plugin qui la joue, ou null, ses voix reviennent. */
  | {
      readonly op: 'poser_effet';
      readonly tranche: number;
      readonly emplacement: number;
      readonly effet: Effet | null;
    }
  /** L'état que le plugin de cet emplacement dit avoir, en base 64 : ce qu'on a tourné dans sa fenêtre. Le moteur n'en
   * reçoit rien, c'est lui qui le dit ; la défaire le lui rend. « id » : le plugin dont il est. */
  | {
      readonly op: 'garder_etat';
      readonly tranche: number;
      readonly emplacement: number;
      readonly id: string;
      readonly etat: string;
    }
  /** Une place du plugin de cet emplacement tient ce bouton, à cette valeur de 0 à 1 (celle qu'il a) ; null : elle n'en tient
   * plus. Ce qui menait la place menait celui d'avant : ses fils et ses verrous s'en vont avec lui, et son réglage revient. */
  | {
      readonly op: 'tenir_bouton';
      readonly tranche: number;
      readonly emplacement: number;
      readonly place: number;
      readonly bouton: BoutonTenu | null;
      readonly valeur: number;
    }
  /** Ce que vaut un bouton tenu, qu'on vient de tourner chez le plugin. Le moteur n'en reçoit rien, sa place l'a déjà suivi ; la
   * défaire le lui redit. « id », « bouton » : ceux dont on parle, l'emplacement a pu changer entre-temps. */
  | {
      readonly op: 'garder_bouton';
      readonly tranche: number;
      readonly emplacement: number;
      readonly id: string;
      readonly place: number;
      readonly bouton: number;
      readonly valeur: number;
    }
  /** Déplace un effet ; ceux d'entre les deux places glissent d'un cran, les fils et les verrous suivent. */
  | { readonly op: 'deplacer_effet'; readonly tranche: number; readonly de: number; readonly vers: number }
  /** Pose un fil à cette place de la table ; null : le retire. */
  | { readonly op: 'poser_fil'; readonly tranche: number; readonly rang: number; readonly fil: Fil | null }
  /** Le dessin d'un LFO ; aucun point : il n'en a plus. */
  | {
      readonly op: 'dessiner';
      readonly tranche: number;
      readonly lfo: IdLfo;
      readonly points: readonly PointDessin[];
    }
  /** Remplace le son d'une piste ; pour un kit, les réglages de ses fûts avec. Ni les pas, ni les effets. */
  | {
      readonly op: 'poser_son';
      readonly tranche: number;
      readonly son: Son;
      readonly futs?: readonly Reglages[];
      /** D'où vient chacun de ces fûts ; null, ou rien : on le retrouve d'après ses réglages. */
      readonly sons?: readonly (SonDuFut | null)[];
      /** Le sample de chacun ; null, ou rien : comme pour poser_fut. */
      readonly echantillons?: readonly (Echantillon | null)[];
    }
  /** Un fût d'un kit prend ces réglages à la place des siens, et ce nom ; ses frappes restent. « prendreUnFut » dit ce qui
   * est au morceau et se garde. */
  | {
      readonly op: 'poser_fut';
      readonly tranche: number;
      readonly fut: number;
      readonly reglages: Reglages;
      readonly son: SonDuFut | null;
      /** Son sample. Rien : le fût garde le sien si ces réglages l'allument encore, et le perd sinon. */
      readonly echantillon?: Echantillon | null;
    }
  /** Un accord de plus, de moins, ou ailleurs dans sa suite. Le rang est l'adresse entière (suites.ts) : il dit de quelle suite,
   * et les autres ne bougent pas. */
  | { readonly op: 'inserer_accord'; readonly rang: number; readonly accord: Reglages }
  | { readonly op: 'retirer_accord'; readonly rang: number }
  | { readonly op: 'deplacer_accord'; readonly de: number; readonly vers: number }
  /** Une scène retient un réglage d'une piste (S730) ; null : elle n'en dit plus rien. La cible s'écrit comme celle d'un verrou. */
  | {
      readonly op: 'retenir';
      readonly scene: number;
      readonly tranche: number;
      readonly cible: string;
      readonly valeur: number | null;
    }
  | { readonly op: 'inserer_scene'; readonly rang: number; readonly scene: Scene }
  | { readonly op: 'retirer_scene'; readonly rang: number }
  | { readonly op: 'deplacer_scene'; readonly de: number; readonly vers: number }
  | { readonly op: 'nommer'; readonly cible: Nommable; readonly nom: string }
  /** Une piste de plus, à la première tranche libre de sa sorte (tranchePour la dit d'avance) ; une deuxième batterie est
   * un kit, à la tranche d'un instrument. À cette place, de 1 à 8,
   * elle repousse les suivantes ; à une place libre, quelle qu'elle soit, ou sans place dite, elle arrive après la
   * dernière. Sans nom ni teinte : ceux de sa sorte, ou les premiers libres. Elle joue dans toutes les scènes. */
  | {
      readonly op: 'ajouter_piste';
      readonly sorte: Sorte;
      readonly son?: SonNomme;
      readonly place?: number;
      readonly nom?: string;
      readonly teinte?: TeinteDePiste;
    }
  /** Sa tranche revient à ce qu'est le moteur sans elle, et les scènes l'oublient. Un suiveur ou une Pompe qui
   * l'écoutait revient à sa source par défaut, le Kick. */
  | { readonly op: 'retirer_piste'; readonly tranche: number }
  /** La même à une autre tranche : son son, son motif, ses effets, son mixage, les scènes où elle joue. Sa place comme
   * ajouter_piste ; un autre nom, une autre teinte. */
  | { readonly op: 'dupliquer_piste'; readonly tranche: number; readonly place?: number }
  /** L'amène à cette place, de 1 à 8 (une place libre : la dernière) ; celles d'entre les deux glissent d'un cran. Le
   * moteur n'en sait rien. */
  | { readonly op: 'deplacer_piste'; readonly tranche: number; readonly place: number }
  | { readonly op: 'teinter_piste'; readonly tranche: number; readonly teinte: TeinteDePiste }
  /** Elle change de type et garde ses pas : leur place, leur force, leur durée, leur chance. Sa place à l'écran, son nom,
   * sa teinte et son mixage aussi. Le son qu'elle avait dans ce type l'y attend ; sinon elle prend « son », ou à défaut le
   * sien (d'un instrument à l'autre) ou un son neuf. Sa tranche peut changer : trancheEnSorte la dit d'avance, et null
   * qu'elle ne peut pas (sortes.ts). */
  | { readonly op: 'changer_sorte'; readonly tranche: number; readonly sorte: Sorte; readonly son?: SonNomme }
  /** Le bras imprimé d'une piste d'instrument (S642), à la place de celui d'avant ; null : elle n'en a plus. */
  | { readonly op: 'imprimer'; readonly tranche: number; readonly imprime: Impression | null }
  /** Plus aucun pas, ni aucun verrou. La longueur du motif, son sens et le reste de ses réglages restent. */
  | { readonly op: 'vider_motif'; readonly tranche: number }
  /** Plusieurs opérations qui n'en font qu'une, sous un nom (« varier », « coller »). */
  | { readonly op: 'ensemble'; readonly nom: string; readonly operations: readonly Operation[] }
  /** Remet des nœuds tels qu'ils étaient : ce que rend l'inverse de la plupart des autres. */
  | { readonly op: 'remettre'; readonly noeuds: readonly Noeud[] };

/** Une opération qui ne va pas sur ce projet : une faute de l'appelant. Le projet n'a pas changé. */
export class ErreurOperation extends Error {
  override readonly name = 'ErreurOperation';
}

/** Les états des plugins et les samples pèseraient plus que ne porte un morceau (ETATS_MAX) : son fichier ne se rouvrirait
 * pas. */
export class EtatsTropLourds extends ErreurOperation {}
/** De même, quand ce sont les samples qui grossissent. */
export class SamplesTropLourds extends EtatsTropLourds {}
/** De même, un bras imprimé. */
export class ImpressionTropLourde extends EtatsTropLourds {}

function exiger(condition: boolean, quoi: string): asserts condition {
  if (!condition) throw new ErreurOperation(quoi);
}

const entre = (x: number, min: number, max: number): boolean => Number.isInteger(x) && x >= min && x <= max;

// --- Les nœuds ----------------------------------------------------------------------------------

type Objet = Record<string | number, unknown>;
const estObjet = (v: unknown): v is Objet => typeof v === 'object' && v !== null;

/** L'arbre où ce nœud vaut cela. Ce qui n'est pas sur le chemin est partagé. */
function mettre(racine: unknown, chemin: Chemin, valeur: unknown): unknown {
  const [cle, ...suite] = chemin;
  if (cle === undefined) return valeur;
  exiger(estObjet(racine), 'this path leads nowhere');
  if (Array.isArray(racine)) {
    const l = racine as readonly unknown[];
    exiger(typeof cle === 'number' && cle < l.length, 'this path leaves a list');
    const x = mettre(l[cle], suite, valeur);
    // Rien, dans une liste : une piste qui s'en va, et laisse un trou. slice garde les autres trous, with les comblerait.
    if (x === undefined) return avecPiste(l as readonly Piste[], cle, null);
    const copie = l.slice();
    copie[cle] = x;
    return copie;
  }
  const v = mettre(Object.hasOwn(racine, cle) ? racine[cle] : undefined, suite, valeur);
  if (v !== undefined) return { ...racine, [cle]: v };
  return Object.fromEntries(Object.entries(racine).filter(([c]) => c !== cle));
}

const changer = (p: Projet, chemin: Chemin, valeur: unknown): Projet => mettre(p, chemin, valeur) as Projet;

/** Les plus petits nœuds qui diffèrent entre deux projets, avec ce qu'ils valent dans le premier. Deux listes de
 * longueurs différentes diffèrent en entier. */
export function differences(a: unknown, b: unknown, chemin: Chemin = []): Noeud[] {
  if (a === b) return [];
  if (estObjet(a) && estObjet(b) && Array.isArray(a) === Array.isArray(b)) {
    if (!Array.isArray(a) || a.length === (b as unknown as unknown[]).length) {
      const cles = Array.isArray(a) ? a.keys() : new Set([...Object.keys(a), ...Object.keys(b)]);
      return [...cles].flatMap((c) => {
        const [la, ici] = [Object.hasOwn(a, c), Object.hasOwn(b, c)];
        if (la && ici) return differences(a[c], b[c], [...chemin, c]);
        // Dans aucun des deux : une tranche sans piste.
        if (!la && !ici) return [];
        return [la ? { chemin: [...chemin, c], valeur: a[c] } : { chemin: [...chemin, c] }];
      });
    }
  }
  return [{ chemin, valeur: a }];
}

// --- Ce que les opérations partagent --------------------------------------------------------------

/** Le tempo se règle au dixième ; les autres réglages continus, sans pas. */
function valeurReglee(id: IdReglage, v: number): number {
  return id === 'morceau.tempo' ? Math.round(v * 10) / 10 : v;
}

/** Des réglages venus de l'appelant : des nombres finis, sans ceux par défaut. */
function propres(v: Reglages): Reglages {
  const paires = Object.entries(v).filter(([id, x]) => {
    const r = reglageNomme(id);
    exiger(r === undefined || (typeof x === 'number' && Number.isFinite(x)), `${id}: a finite number is expected`);
    return r === undefined || r.retire || x !== r.defaut;
  });
  return paires.length === 0 ? VIDE : Object.fromEntries(paires);
}

function pasPropre(p: Pas): Pas {
  for (const [cle, x] of Object.entries(p.verrous)) {
    exiger(
      reglageNomme(lireCible(cle).id) === undefined || (typeof x === 'number' && Number.isFinite(x)),
      `${cle}: a finite number is expected`,
    );
  }
  return { ...p, reglages: propres(p.reglages) };
}

const nommePropre = (n: Nomme): Nomme => ({ ...n, nom: nomPropre(n.nom), reglages: propres(n.reglages) });
const filPropre = (f: Fil): Fil => ({ ...f, reglages: propres(f.reglages) });

/** Un nom d'une ligne, sans caractère de contrôle, de 80 caractères au plus. */
export function nomPropre(nom: string): string {
  const net = nom.replace(/\p{Cc}+/gu, ' ');
  return [...net.trim()].slice(0, 80).join('').trim();
}

const nbPas = (kit: boolean): number => (kit ? NOMBRES.futs * NOMBRES.pas : NOMBRES.pas);

/** Change la cible de chaque fil et de chaque verrou d'une tranche : f rend la nouvelle, ou null pour l'ôter. */
function changerCibles(p: Projet, tranche: number, f: (cible: string) => string | null): Projet {
  const piste = p.pistes[tranche];
  if (piste === undefined) return p; // un retour, le général : ni fil, ni pas
  const surPas = (pas: Pas): Pas => {
    const cles = Object.keys(pas.verrous);
    if (cles.every((c) => f(c) === c)) return pas;
    const paires = Object.entries(pas.verrous).flatMap(([c, v]) => {
      const vers = f(c);
      return vers === null ? [] : [[vers, v] as const];
    });
    return { ...pas, verrous: Object.fromEntries(paires) };
  };
  const surFil = (fil: Fil | null): Fil | null => {
    if (fil === null) return null;
    const cible = f(fil.cible);
    if (cible === fil.cible) return fil;
    return cible === null ? null : { ...fil, cible };
  };
  const apres = {
    ...piste,
    son: { ...piste.son, fils: piste.son.fils.map(surFil) },
    pas: piste.pas.map(surPas),
    futs: piste.futs.map((fut) => ({ ...fut, frappes: fut.frappes.map(surPas) })),
  };
  return changerSons({ ...p, pistes: avecPiste(p.pistes, tranche, apres) }, tranche, (sons) => {
    if (sons === undefined || Object.keys(sons).every((c) => f(c) === c)) return sons;
    return Object.fromEntries(
      Object.entries(sons).flatMap(([c, v]) => {
        const vers = f(c);
        return vers === null ? [] : [[vers, v] as const];
      }),
    );
  });
}

/** Change ce que chaque scène retient d'une tranche ; rien : elle n'en retient plus rien. */
function changerSons(
  p: Projet,
  tranche: number,
  f: (sons: Reglages | undefined, scene: Scene, rang: number) => Reglages | undefined,
): Projet {
  const scenes = p.morceau.scenes.map((s, rang): Scene => {
    const avant = s.sons?.[tranche];
    const apres = f(avant, s, rang);
    if (apres === avant) return s;
    const { sons = {}, ...reste } = s;
    const autres = sansCles(sons, [String(tranche)]) as SonsDeScene;
    const siens = apres === undefined || Object.keys(apres).length === 0 ? {} : { [tranche]: apres };
    const tous = { ...autres, ...siens };
    return Object.keys(tous).length === 0 ? reste : { ...reste, sons: tous };
  });
  return scenes.every((s, i) => s === p.morceau.scenes[i]) ? p : { ...p, morceau: { ...p.morceau, scenes } };
}

/** Une liste dont l'élément « de » est passé en « vers ». */
export function deplacer<T>(l: readonly T[], de: number, vers: number): readonly T[] {
  return l.toSpliced(de, 1).toSpliced(vers, 0, ...l.slice(de, de + 1));
}

/** Où va le rang i quand « de » passe en « vers ». */
function rangApres(i: number, de: number, vers: number): number {
  if (i === de) return vers;
  if (de < vers) return i > de && i <= vers ? i - 1 : i;
  return i >= vers && i < de ? i + 1 : i;
}

// --- Les listes du morceau : les accords et les scènes --------------------------------------------

/** Une liste du morceau : ses places de « debut » à « debut + max », dont « nombre » dit combien servent. Un rang y est toujours
 * l'adresse entière : il dit donc la suite d'un accord (suite × 16 + place). */
interface Liste {
  readonly cle: 'accords' | 'scenes';
  readonly nombre: IdReglage;
  readonly vide: Reglages | Nomme;
  readonly debut: number;
  readonly max: number;
}
const SCENES: Liste = {
  cle: 'scenes',
  nombre: 'morceau.nb_scenes',
  vide: NOMME_VIDE,
  debut: 0,
  max: NOMBRES.scenes,
};
/** La suite où est cet accord. Ce qu'on y fait ne bouge rien des autres. */
function lesAccords(rang: number): Liste {
  const suite = Math.floor(rang / NOMBRES.accords);
  exiger(entre(rang, 0, RANGS_DES_ACCORDS - 1), `accords: no slot ${rang}`);
  return {
    cle: 'accords',
    nombre: nombreDeLaSuite(suite),
    vide: VIDE,
    debut: suite * NOMBRES.accords,
    max: NOMBRES.accords,
  };
}

const nombreDe = (p: Projet, l: Liste): number => {
  const r = reglageNomme(l.nombre);
  const v = p.morceau.reglages[l.nombre];
  return r === undefined ? 0 : typeof v === 'number' ? borner(r, v) : r.defaut;
};

/** Ces places-là prennent ces éléments ; les autres suites restent où elles sont. */
function changerListe(p: Projet, l: Liste, siens: readonly unknown[], n: number): Projet {
  const toutes: readonly unknown[] = p.morceau[l.cle];
  const avec = changer(p, ['morceau', l.cle], toutes.toSpliced(l.debut, l.max, ...siens));
  return regler(avec, { tranche: 255, rang: 0, id: l.nombre }, n);
}
const siensDe = (p: Projet, l: Liste): readonly unknown[] => p.morceau[l.cle].slice(l.debut, l.debut + l.max);

function inserer(p: Projet, l: Liste, rang: number, x: Reglages | Nomme): Projet {
  const n = nombreDe(p, l);
  exiger(n < l.max, `${l.max} ${l.cle} at most`);
  exiger(entre(rang - l.debut, 0, n), `${l.cle}: no slot ${rang}`);
  return changerListe(p, l, siensDe(p, l).toSpliced(rang - l.debut, 0, x).slice(0, l.max), n + 1); // prettier-ignore
}

function retirer(p: Projet, l: Liste, rang: number): Projet {
  const n = nombreDe(p, l);
  exiger(n > 1, `${l.cle}: one always stays`);
  exiger(entre(rang - l.debut, 0, n - 1), `${l.cle}: no slot ${rang}`);
  return changerListe(p, l, [...siensDe(p, l).toSpliced(rang - l.debut, 1), l.vide], n - 1);
}

function deplacerDans(p: Projet, l: Liste, de: number, vers: number): Projet {
  const n = nombreDe(p, l);
  exiger(entre(de - l.debut, 0, n - 1) && entre(vers - l.debut, 0, n - 1), `${l.cle}: from ${de} to ${vers}?`);
  return changer(p, ['morceau', l.cle], deplacer<unknown>(p.morceau[l.cle], de, vers));
}

// --- Une par une ----------------------------------------------------------------------------------

function regler(p: Projet, a: Adresse, valeur: number | null): Projet {
  const r = reglageNomme(a.id);
  exiger(r !== undefined && !r.retire, `${a.id}: unknown or removed parameter`);
  exiger(
    aSaPlace(r, a.tranche, a.rang, aUnKit(p, a.tranche)) &&
      (a.tranche === TRANCHE_MORCEAU || busDe(p, a.tranche) !== undefined),
    `${a.id}: nothing on channel ${a.tranche}, slot ${a.rang}`,
  );
  // Son son et ses pas n'iraient plus : changer_sorte les change avec elle.
  exiger(a.id !== 'piste.sorte', 'a track’s type is changed as a whole (changer_sorte)');
  if (r.portee === 'fil')
    exiger((p.pistes[a.tranche]?.son.fils[a.rang] ?? null) !== null, `no route in slot ${a.rang}`);
  if (r.portee === 'effet') {
    const sorte = effetDe(p, a.tranche, a.rang)?.sorte;
    exiger(sorte !== undefined, `no effect in slot ${a.rang}`);
    exiger(r.module === 'emplacement' || r.module === sorte, `${a.id}: the effect in this slot is “${sorte}”`);
  }
  exiger(valeur === null || !Number.isNaN(valeur), `${a.id}: a number is expected`);
  let v = valeur === null ? r.defaut : borner(r, valeurReglee(a.id, valeur));
  if (v === 0) v = 0; // jamais −0
  // Une piste que la DS n'a pas ne quitte pas l'Atelier.
  if (a.id === 'piste.cote' && !peutEtreALaDs(p, a.tranche)) v = r.defaut;
  return changer(p, [...cheminReglages(r, a.tranche, a.rang), a.id], v === r.defaut ? undefined : v);
}

function verrouiller(p: Projet, tranche: number, pas: number, cible: string, valeur: number | null): Projet {
  const kit = aUnKit(p, tranche);
  exiger(aUnePiste(p, tranche) && entre(pas, 0, nbPas(kit) - 1), `no step ${pas} on channel ${tranche}`);
  const c = lireCible(cible);
  const chemin = [...cheminPas(tranche, pas, kit), 'verrous', ecrireCible(c.id, c.rang)];
  if (valeur === null) return noeudDe(p, chemin) === undefined ? p : changer(p, chemin, undefined);
  const v = reglageVise(cible, tranche, 'verrou', kit);
  exiger(v !== null, `${cible}: can’t be locked here`);
  exiger(!Number.isNaN(valeur), `${cible}: a number is expected`);
  const x = borner(v.r, valeur);
  return changer(p, chemin, x === 0 ? 0 : x);
}

function retenir(p: Projet, o: Extract<Operation, { op: 'retenir' }>): Projet {
  const { scene, tranche, cible, valeur } = o;
  exiger(entre(scene, 0, NOMBRES.scenes - 1), `no scene ${scene}`);
  exiger(aUnePiste(p, tranche), `no track on channel ${tranche}`);
  const c = lireCible(cible);
  const cle = ecrireCible(c.id, c.rang);
  const v = valeur === null ? null : reglageVise(cible, tranche, 'verrou', aUnKit(p, tranche));
  exiger(valeur === null || v !== null, `${cible}: a scene can’t hold it`);
  exiger(valeur === null || !Number.isNaN(valeur), `${cible}: a number is expected`);
  const x = v === null || valeur === null ? undefined : borner(v.r, valeur) || 0; // jamais −0
  return changerSons(p, tranche, (sons, _, rang) => {
    if (rang !== scene || sons?.[cle] === x) return sons;
    return x === undefined ? sansCles(sons ?? VIDE, [cle]) : { ...sons, [cle]: x };
  });
}

function poserPas(p: Projet, tranche: number, rang: number, pas: readonly Pas[]): Projet {
  const kit = aUnKit(p, tranche);
  exiger(
    aUnePiste(p, tranche) && entre(rang, 0, nbPas(kit)) && rang + pas.length <= nbPas(kit),
    `${pas.length} steps don’t fit at position ${rang} of channel ${tranche}`,
  );
  return pas.reduce((q, x, i) => changer(q, cheminPas(tranche, rang + i, kit), pasPropre(x)), p);
}

function poserEffet(p: Projet, tranche: number, emplacement: number, effet: Effet | null): Projet {
  const bus = busDe(p, tranche);
  const synthe = emplacement === SYNTHE;
  exiger(
    bus !== undefined && entre(emplacement, 0, SYNTHE) && (!synthe || (aUnePiste(p, tranche) && !aUnKit(p, tranche))),
    `no slot ${emplacement} on channel ${tranche}`,
  );
  if (effet !== null) {
    exiger(!synthe || effet.sorte === PLUGIN, 'only a plugin plays a track');
    exiger(
      MODULES_DES_EFFETS.some((m) => m.module === effet.sorte),
      `unknown effect: ${effet.sorte}`,
    );
    exiger(
      (effet.sorte === PLUGIN) === (effet.plugin !== undefined),
      'a plugin effect says which plugin, no other does',
    );
    exiger(effet.plugin === undefined || estUnIdDePlugin(effet.plugin.id), 'a plugin needs its identity');
  }
  const net = effet === null ? null : { ...effet, reglages: propres(effet.reglages) };
  const avant = etages(bus);
  const pose = changer(p, cheminEffet(tranche, emplacement), synthe ? (net ?? undefined) : net);
  // La console de la DS ne joue pas de plugin : la piste passe du côté Atelier.
  const q = synthe && net !== null ? regler(pose, { tranche, rang: 0, id: 'piste.cote' }, null) : pose;
  if (avant[emplacement]?.sorte === effet?.sorte) return q;
  return changerCibles(q, tranche, (c) => (emplacementVise(c, avant) === emplacement ? null : c));
}

function garderEtat(p: Projet, o: Extract<Operation, { op: 'garder_etat' }>): Projet {
  const { tranche, emplacement, id, etat } = o;
  exiger(pluginDe(p, tranche, emplacement)?.id === id, `another plugin in slot ${emplacement} on channel ${tranche}`);
  // Un plugin qui ne dit rien garde ce qu'on sait de lui.
  if (etat === '') return p;
  exiger(etat.length <= 4 * Math.ceil(ETAT_MAX / 3), 'this plugin state is too big');
  return changer(p, [...cheminEffet(tranche, emplacement), 'plugin', 'etat'], etat);
}

function tenirBouton(p: Projet, o: Extract<Operation, { op: 'tenir_bouton' }>): Projet {
  const { tranche, emplacement, place, bouton, valeur } = o;
  const plugin = pluginDe(p, tranche, emplacement);
  exiger(plugin !== undefined, `no plug-in in slot ${emplacement} on channel ${tranche}`);
  exiger(entre(place, 0, PLACES_DE_PLUGIN - 1), `no control ${place}`);
  const avant = plugin.boutons ?? [];
  if ((avant[place] ?? null)?.bouton === bouton?.bouton) return p;
  exiger(
    bouton === null || (estUnBouton(bouton.bouton) && !avant.some((b) => b?.bouton === bouton.bouton)),
    'this plug-in control is already held',
  );
  const apres = Array.from({ length: PLACES_DE_PLUGIN }, (_, k) => (k === place ? bouton : (avant[k] ?? null)));
  const id = idDeLaPlace(place);
  const tenu = changer(p, [...cheminEffet(tranche, emplacement), 'plugin', 'boutons'], boutonsPropres(apres).boutons);
  const regle = regler(tenu, { tranche, rang: emplacement, id }, bouton === null ? null : valeur);
  const cible = ecrireCible(id, emplacement);
  return changerCibles(regle, tranche, (c) => (c === cible ? null : c));
}

function garderBouton(p: Projet, o: Extract<Operation, { op: 'garder_bouton' }>): Projet {
  const { tranche, emplacement, place, valeur } = o;
  const plugin = pluginDe(p, tranche, emplacement);
  exiger(
    plugin?.id === o.id && plugin.boutons?.[place]?.bouton === o.bouton,
    `another control in place ${place} of slot ${emplacement} on channel ${tranche}`,
  );
  return regler(p, { tranche, rang: emplacement, id: idDeLaPlace(place) }, valeur);
}

function deplacerEffet(p: Projet, tranche: number, de: number, vers: number): Projet {
  const bus = busDe(p, tranche);
  exiger(bus !== undefined && entre(de, 0, 7) && entre(vers, 0, 7), `effect: from ${de} to ${vers}?`);
  const q = changer(p, [...cheminTranche(tranche), 'effets'], deplacer(bus.effets, de, vers));
  return changerCibles(q, tranche, (c) => {
    const e = emplacementVise(c, bus.effets);
    return e === null ? c : ecrireCible(lireCible(c).id, rangApres(e, de, vers));
  });
}

function poserFil(p: Projet, tranche: number, rang: number, fil: Fil | null): Projet {
  exiger(aUnePiste(p, tranche) && entre(rang, 0, NOMBRES.fils - 1), `no route ${rang} on channel ${tranche}`);
  if (fil !== null) {
    exiger(
      SOURCES.some((s) => s.id === fil.source),
      `unknown source: ${fil.source}`,
    );
    exiger(
      reglageVise(fil.cible, tranche, 'fil', aUnKit(p, tranche)) !== null,
      `${fil.cible}: can’t be modulated here`,
    );
  }
  return changer(p, ['pistes', tranche, 'son', 'fils', rang], fil && filPropre(fil));
}

function dessiner(p: Projet, tranche: number, lfo: IdLfo, points: readonly PointDessin[]): Projet {
  exiger(aUnePiste(p, tranche) && !aUnKit(p, tranche) && LFOS.includes(lfo), `no ${lfo} on channel ${tranche}`);
  const faute = fauteDuDessin(points as unknown as Json);
  exiger(faute === null, faute ?? '');
  return changer(p, ['pistes', tranche, 'son', 'dessins', lfo], points.length === 0 ? undefined : points);
}

/** « echantillon » : son sample ; rien : le sien, si ces réglages l'allument. */
function futAvec(f: Fut, reglages: Reglages, son: SonDuFut | null, echantillon?: Echantillon | null): Fut {
  const { frappes, autres } = f;
  const sample = echantillon ?? (reglages['fut_echantillon.actif'] === 1 ? f.echantillon : undefined);
  if (sample !== undefined) {
    const faute = fauteDuSample(sample, octetsEnBase64(sample.octets));
    exiger(faute === null, `this sample can’t be played: ${faute ?? ''}`);
  }
  return {
    reglages,
    frappes,
    ...(sample === undefined ? {} : { echantillon: sample }),
    ...(autres === undefined ? {} : { autres }),
    ...(son === null ? {} : { son: { ...son, nom: nomPropre(son.nom) } }),
  };
}

function poserFut(p: Projet, o: Extract<Operation, { readonly op: 'poser_fut' }>): Projet {
  const { tranche, fut: f, reglages, son, echantillon } = o;
  const fut = p.pistes[tranche]?.futs[f];
  exiger(fut !== undefined, `no drum ${f} on channel ${tranche}`);
  return changer(p, ['pistes', tranche, 'futs', f], futAvec(fut, propres(reglages), son, echantillon));
}

function poserSon(p: Projet, o: Extract<Operation, { readonly op: 'poser_son' }>): Projet {
  const { tranche, son, futs, sons, echantillons } = o;
  const piste = p.pistes[tranche];
  exiger(piste !== undefined, `no sound on channel ${tranche}`);
  exiger(son.fils.length === NOMBRES.fils && son.macros.length === NOMBRES.macros, 'a whole sound is expected');
  exiger(futs === undefined || aUnKit(p, tranche), 'only a kit has drums');
  const net: Son = {
    ...son,
    nom: nomPropre(son.nom),
    reglages: propres(son.reglages),
    fils: son.fils.map((f) => f && filPropre(f)),
    macros: son.macros.map(nommePropre),
  };
  // Un fût coupé, ou écouté seul, le reste : c'est le jeu du morceau, pas le son.
  const duJeu = (r: Reglages, oui: boolean): Reglages =>
    Object.fromEntries(Object.entries(r).filter(([id]) => id.startsWith('fut_jeu.') === oui));
  const nouveaux = piste.futs.map((f, i) => {
    const v = futs?.[i];
    if (v === undefined) return f;
    const reglages = { ...duJeu(propres(v), false), ...duJeu(f.reglages, true) };
    // Un fût dont rien ne change garde son nom.
    const leMeme = sons === undefined && !echantillons?.[i] && differences(f.reglages, reglages).length === 0;
    return futAvec(f, reglages, leMeme ? (f.son ?? null) : (sons?.[i] ?? null), echantillons?.[i] ?? undefined);
  });
  return { ...p, pistes: avecPiste(p.pistes, tranche, { ...piste, son: net, futs: nouveaux }) };
}

const NOTE_DU_FUT: IdReglage = 'fut.note';

/**
 * Charger un son sur une piste : ses effets, son son (et les fûts d'un kit), ses envois. La piste passe du côté
 * Atelier. Ni ses pas, ni son volume, ni son pano ne bougent ; un verrou sur un effet de l'ancienne chaîne s'en va avec
 * lui. Une seule opération, donc une seule annulation.
 * @param id son identifiant dans la sonothèque (le projet le garde dans « origine »)
 */
export function chargerSon(
  p: Projet,
  tranche: number,
  id: string,
  s: FichierSon,
): Extract<Operation, { op: 'ensemble' }> {
  const kit = tranche === BATTERIE || aUnKit(p, tranche);
  if (kit !== (s.futs !== null)) {
    throw new ErreurOperation(kit ? 'a kit takes a kit sound' : 'a track takes an instrument');
  }
  const mener = (r: IdReglage, valeur: number): Operation => ({
    op: 'regler',
    adresse: { tranche, rang: 0, id: r },
    valeur,
  });
  const envoi = (r: IdReglage): number => {
    const v = s.tranche[r];
    return typeof v === 'number' ? v : reglage(r).defaut;
  };
  // La note MIDI d'un fût appartient au projet : un kit n'en porte pas.
  const futs = s.futs?.map((f, i) => {
    const note = p.pistes[tranche]?.futs[i]?.reglages[NOTE_DU_FUT];
    return note === undefined ? f : { ...f, [NOTE_DU_FUT]: note };
  });
  return {
    op: 'ensemble',
    nom: 'charger',
    operations: [
      // Les effets d'abord : en poser un retire les fils qui visaient celui d'avant. Un synthé en plugin laisse sa place.
      ...(p.pistes[tranche]?.synthe === undefined
        ? []
        : [{ op: 'poser_effet', tranche, emplacement: SYNTHE, effet: null } as const]),
      ...s.effets.map((effet, emplacement): Operation => ({ op: 'poser_effet', tranche, emplacement, effet })),
      {
        op: 'poser_son',
        tranche,
        son: { ...s.son, nom: s.nom, origine: id },
        ...(futs === undefined ? {} : { futs }),
        ...(s.echantillons === undefined ? {} : { echantillons: s.echantillons }),
      },
      ...ENVOIS.map((r) => mener(r, envoi(r))),
      mener('piste.cote', 1),
    ],
  };
}

// --- Les pistes elles-mêmes -----------------------------------------------------------------------

/** Ce que disent les scènes d'une piste : si elle joue, et quelle variation ; pour la batterie, de ses fûts aussi. (D'un
 * autre kit, rien de ses fûts : ils ne suivent que fut_jeu, contrats/PROJET.md.) */
function reglagesDesScenes(tranche: number): readonly IdReglage[] {
  const sien = reglageDeScene(tranche);
  const futs =
    tranche === BATTERIE
      ? Array.from({ length: NOMBRES.futs }, (_, f) => reglageNomme(`scene.fut${f + 1}`)?.id ?? null)
      : [];
  return [sien, variationDeScene(tranche), ...futs].filter((id) => id !== null);
}

/** Les scènes disent de cette tranche ce qu'elles disent de l'autre, ce qu'elles en retiennent compris ; null : elles
 * l'oublient, et elle y joue sa variation à elle. */
function dansLesScenes(p: Projet, tranche: number, comme: number | null): Projet {
  const sources = comme === null ? [] : reglagesDesScenes(comme);
  const avecLesSons = changerSons(p, tranche, (_, s) => (comme === null ? undefined : s.sons?.[comme]));
  return reglagesDesScenes(tranche).reduce(
    (q, id, i) =>
      q.morceau.scenes.reduce((s, scene, rang) => {
        const source = sources[i];
        const v = source === undefined ? undefined : scene.reglages[source];
        return scene.reglages[id] === v ? s : changer(s, ['morceau', 'scenes', rang, 'reglages', id], v);
      }, q),
    avecLesSons,
  );
}

/** Une place de 1 à 8. */
function exigerUnePlace(place: number): void {
  exiger(entre(place, 1, TRANCHES_DE_PISTE.length), `there is no slot ${place}`);
}

/** Pose une piste neuve à une tranche libre, à cette place ou à la fin. Les places libres sont toutes à la fin. */
function installer(p: Projet, tranche: number, piste: Piste, place = TRANCHES_DE_PISTE.length): Projet {
  exigerUnePlace(place);
  const places = p.places.toSpliced(place - 1, 0, tranche);
  return { ...p, pistes: avecPiste(p.pistes, tranche, piste), places };
}

/** La piste de cette tranche ; l'appelant se trompe s'il n'y en a pas. */
function pisteDe(p: Projet, tranche: number): Piste {
  const piste = p.pistes[tranche];
  exiger(piste !== undefined, `no track on channel ${tranche}`);
  return piste;
}

function prendreTranche(p: Projet, sorte: Sorte): number {
  const tranche = tranchePour(p, sorte);
  exiger(tranche !== null, 'there is no free track left');
  return tranche;
}

function ajouterPiste(p: Projet, o: Extract<Operation, { op: 'ajouter_piste' }>): Projet {
  const tranche = prendreTranche(p, o.sorte);
  const neuve = pisteNeuve(o.sorte, tranche);
  exiger(o.teinte === undefined || estUneTeinte(o.teinte), `unknown color: ${o.teinte}`);
  const piste: Piste = {
    ...neuve,
    nom: o.nom === undefined ? nomLibre(p, neuve.nom) : nomPropre(o.nom),
    teinte: o.teinte ?? (estUneTeinte(neuve.teinte) ? teinteLibre(p, neuve.teinte) : neuve.teinte),
  };
  const q = dansLesScenes(installer(p, tranche, piste, o.place), tranche, null);
  return o.son === undefined ? q : transformer(q, chargerSon(q, tranche, o.son.id, o.son.fichier));
}

/** Où une source écoute cette piste : le suiveur de chaque piste, la Pompe de chaque chaîne, retours et général compris. */
function quiEcoutent(p: Projet, tranche: number): Adresse[] {
  const chaines = TRANCHES.filter((t) => busDe(p, t.n) !== undefined);
  const suiveurs = p.places.map((t): Adresse => ({ tranche: t, rang: 0, id: 'suiveur.source' }));
  const pompes = chaines.flatMap(({ n }) =>
    (busDe(p, n)?.effets ?? []).flatMap((e, rang): Adresse[] =>
      e?.sorte === 'pompe' ? [{ tranche: n, rang, id: 'pompe.source' }] : [],
    ),
  );
  return [...suiveurs, ...pompes].filter((a) => trancheEcoutee(valeurDe(p, a)) === tranche);
}

function retirerPiste(p: Projet, tranche: number): Projet {
  pisteDe(p, tranche);
  const q = dansLesScenes(p, tranche, null);
  const sans = { ...q, pistes: avecPiste(p.pistes, tranche, null), places: p.places.filter((t) => t !== tranche) };
  // Ce qui l'écoutait n'entendrait plus rien, puis la piste qui prendra sa tranche : il revient au départ, le Kick.
  return quiEcoutent(sans, tranche).reduce<Projet>((r, a) => regler(r, a, null), sans);
}

function dupliquerPiste(p: Projet, de: number, place: number | undefined): Projet {
  const modele = pisteDe(p, de);
  const kit = aUnKit(p, de);
  const tranche = prendreTranche(p, kit ? 'batterie' : 'melodie');
  // Du son de la DS, la copie ne garde que d'où il vient. Et rien de ce que l'original a laissé dans d'autres types.
  const piste: Piste = {
    ...sansGardes(modele),
    nom: nomPropre(nomLibre(p, nomDeLaPiste(p, de))),
    teinte: teinteLibre(p, teinteDeLaPiste(p, de) ?? 'rose'),
    reglages: { ...sansCles(modele.reglages, ['piste.cote', 'piste.sorte']), ...(kit ? reglagesDUnKit(tranche) : {}) },
    ds: sansCles(modele.ds, DE_LA_CONSOLE),
  };
  const entiere = installer(p, tranche, piste, place);
  // Son impression se copie aussi, si le morceau peut en porter une de plus : sinon la copie s'en passe, et joue ses voix.
  const tient = piste.imprime === undefined || poidsDesEtats(entiere) + poidsDesSamples(entiere) + poidsDesImpressions(entiere) <= ETATS_MAX; // prettier-ignore
  const q = dansLesScenes(tient ? entiere : installer(p, tranche, sansCle(piste, 'imprime'), place), tranche, de);
  // Celle qui s'écoutait elle-même : sa copie aussi, et non l'original. (Une copie de la batterie qui en écoutait un fût
  // l'écoute encore : aucune source ne nomme les siens, et ils jouent d'abord la même chose.)
  return quiEcoutent(q, de)
    .filter((a) => a.tranche === tranche && valeurDe(q, a) === sourceDeLaPiste(de))
    .reduce((r, a) => regler(r, a, sourceDeLaPiste(tranche)), q);
}

/** Cette piste passe d'une tranche à une autre, libre, sans changer de place : les scènes en disent ce qu'elles en
 * disaient, et qui l'écoutait l'écoute encore. */
function demenager(p: Projet, de: number, vers: number, piste: Piste): Projet {
  const siens = [reglageDeScene, variationDeScene].map((f) => [f(de), f(vers)] as const);
  // Une autre batterie que celle dont les scènes parlaient : ses fûts jouent tous. Celle qui revient retrouve les siens.
  const neuve = vers === BATTERIE && p.pistes[de]?.gardes?.batterie?.adresse !== BATTERIE;
  const futs = neuve ? reglagesDesScenes(BATTERIE).filter((id) => id.startsWith('scene.fut')) : [];
  const oublies = [...siens.flat().filter((id) => id !== null), ...futs];
  const scenes = p.morceau.scenes.map((s) => {
    if (!oublies.some((id) => s.reglages[id] !== undefined)) return s;
    const suivent = siens.flatMap(([a, b]) => {
      const v = a === null ? undefined : s.reglages[a];
      return b === null || v === undefined ? [] : [[b, v] as const];
    });
    return { ...s, reglages: { ...sansCles(s.reglages, oublies), ...Object.fromEntries(suivent) } };
  });
  const parti = changerSons({ ...p, morceau: { ...p.morceau, scenes } }, vers, (_, s) => s.sons?.[de]);
  const q: Projet = {
    ...p,
    morceau: changerSons(parti, de, () => undefined).morceau,
    pistes: avecPiste(avecPiste(p.pistes, de, null), vers, piste),
    places: p.places.map((t) => (t === de ? vers : t)),
  };
  // Qui écoutait un de ses fûts l'écoute toujours : il n'entend plus rien, jusqu'à ce qu'une batterie revienne.
  // Qui visait la tranche libre où elle va n'entendait rien : il vise maintenant celle qu'elle quitte, et n'entend rien
  // non plus. Au retour, chacun retrouve la sienne. La piste qui déménage, elle, a les réglages de son nouveau type.
  const [ici, la] = [sourceDeLaPiste(de), sourceDeLaPiste(vers)];
  const suivent = quiEcoutent(q, de).filter((a) => valeurDe(q, a) === ici);
  const vides = quiEcoutent(q, vers).filter((a) => a.tranche !== vers && valeurDe(q, a) === la);
  return suivent.reduce(
    (r, a) => regler(r, a, la),
    vides.reduce((r, a) => regler(r, a, ici), q),
  );
}

/** La piste dans cet autre type ; null : elle ne peut pas le devenir. */
function versLaSorte(p: Projet, tranche: number, sorte: Sorte, garder: boolean): Projet | null {
  const vers = trancheEnSorte(p, tranche, sorte);
  if (vers === null) return null;
  const piste = enSorte(p, tranche, vers, sorte, garder);
  return vers === tranche ? { ...p, pistes: avecPiste(p.pistes, tranche, piste) } : demenager(p, tranche, vers, piste);
}

function changerSorte(p: Projet, o: Extract<Operation, { op: 'changer_sorte' }>): Projet {
  const { tranche, sorte, son } = o;
  const piste = pisteDe(p, tranche);
  exiger(SORTES.includes(sorte), `unknown track type: ${sorte}`);
  const de = sorteDe(p, tranche);
  if (de === null || de === sorte) return p;
  const vers = trancheEnSorte(p, tranche, sorte);
  const q = versLaSorte(p, tranche, sorte, true);
  exiger(
    vers !== null && q !== null,
    'all eight tracks are in use: this one is the drum track, and can’t become an instrument until another is removed',
  );
  if (piste.gardes?.[sorte] !== undefined) {
    // Elle y revient. Si repartir referait tout ce qu'elle quitte, elle n'a fait que passer : rien n'en reste.
    const sansTrace = versLaSorte(p, tranche, sorte, false);
    const refait = sansTrace && versLaSorte(sansTrace, vers, de, true);
    return sansTrace !== null && refait !== null && differences(p, refait).length === 0 ? sansTrace : q;
  }
  if (son === undefined) return q;
  const charge = transformer(q, chargerSon(q, vers, son.id, son.fichier));
  return { ...charge, pistes: avecPiste(charge.pistes, vers, noterLesPerdus(piste, de, pisteDe(charge, vers))) };
}

function deplacerPiste(p: Projet, tranche: number, place: number): Projet {
  pisteDe(p, tranche);
  exigerUnePlace(place);
  const [de, vers] = [p.places.indexOf(tranche), Math.min(place, p.places.length) - 1];
  return de === vers ? p : { ...p, places: deplacer(p.places, de, vers) };
}

function teinterPiste(p: Projet, tranche: number, teinte: string): Projet {
  pisteDe(p, tranche);
  exiger(estUneTeinte(teinte), `unknown color: ${teinte}`);
  return changer(p, ['pistes', tranche, 'teinte'], teinte);
}

const SANS_PAS = repeter(NOMBRES.pas, PAS_VIDE);

function viderMotif(p: Projet, tranche: number): Projet {
  const piste = pisteDe(p, tranche);
  const vide = aUnKit(p, tranche) ? { futs: piste.futs.map((f) => ({ ...f, frappes: SANS_PAS })) } : { pas: SANS_PAS };
  return { ...p, pistes: avecPiste(p.pistes, tranche, { ...piste, ...vide }) };
}

function nommer(p: Projet, c: Nommable, brut: string): Projet {
  const nom = nomPropre(brut);
  if (c.quoi === 'projet') return changer(p, ['nom'], nom);
  if (c.quoi === 'scene') {
    exiger(entre(c.rang, 0, NOMBRES.scenes - 1), `no scene ${c.rang}`);
    return changer(p, ['morceau', 'scenes', c.rang, 'nom'], nom);
  }
  exiger(aUnePiste(p, c.tranche), `no track on channel ${c.tranche}`);
  if (c.quoi === 'piste') return changer(p, ['pistes', c.tranche, 'nom'], nom);
  if (c.quoi === 'son') return changer(p, ['pistes', c.tranche, 'son', 'nom'], nom);
  exiger(entre(c.rang, 0, NOMBRES.macros - 1), `no macro ${c.rang}`);
  return changer(p, ['pistes', c.tranche, 'son', 'macros', c.rang, 'nom'], nom);
}

function transformer(p: Projet, o: Operation): Projet {
  switch (o.op) {
    case 'regler':
      return regler(p, o.adresse, o.valeur);
    case 'verrouiller':
      return verrouiller(p, o.tranche, o.pas, o.cible, o.valeur);
    case 'poser_pas':
      return poserPas(p, o.tranche, o.rang, o.pas);
    case 'poser_effet':
      return poserEffet(p, o.tranche, o.emplacement, o.effet);
    case 'garder_etat':
      return garderEtat(p, o);
    case 'tenir_bouton':
      return tenirBouton(p, o);
    case 'garder_bouton':
      return garderBouton(p, o);
    case 'deplacer_effet':
      return deplacerEffet(p, o.tranche, o.de, o.vers);
    case 'poser_fil':
      return poserFil(p, o.tranche, o.rang, o.fil);
    case 'dessiner':
      return dessiner(p, o.tranche, o.lfo, o.points);
    case 'poser_son':
      return poserSon(p, o);
    case 'poser_fut':
      return poserFut(p, o);
    case 'inserer_accord':
      return inserer(p, lesAccords(o.rang), o.rang, propres(o.accord));
    case 'retirer_accord':
      return retirer(p, lesAccords(o.rang), o.rang);
    case 'deplacer_accord':
      return deplacerDans(p, lesAccords(o.de), o.de, o.vers);
    case 'retenir':
      return retenir(p, o);
    case 'inserer_scene':
      return inserer(p, SCENES, o.rang, nommePropre(o.scene));
    case 'retirer_scene':
      return retirer(p, SCENES, o.rang);
    case 'deplacer_scene':
      return deplacerDans(p, SCENES, o.de, o.vers);
    case 'nommer':
      return nommer(p, o.cible, o.nom);
    case 'ajouter_piste':
      return ajouterPiste(p, o);
    case 'retirer_piste':
      return retirerPiste(p, o.tranche);
    case 'dupliquer_piste':
      return dupliquerPiste(p, o.tranche, o.place);
    case 'deplacer_piste':
      return deplacerPiste(p, o.tranche, o.place);
    case 'teinter_piste':
      return teinterPiste(p, o.tranche, o.teinte);
    case 'changer_sorte':
      return changerSorte(p, o);
    case 'vider_motif':
      return viderMotif(p, o.tranche);
    case 'imprimer': {
      const piste = sansCle(pisteDe(p, o.tranche), 'imprime');
      exiger(o.imprime === null || !aUnKit(p, o.tranche), 'a kit is not printed');
      return changer(p, ['pistes', o.tranche], o.imprime === null ? piste : { ...piste, imprime: o.imprime });
    }
    case 'ensemble':
      return o.operations.reduce(transformer, p);
    case 'remettre':
      return o.noeuds.reduce((q, n) => changer(q, n.chemin, n.valeur), p);
  }
}

/** L'opération de scène qui rend la scène, ou la place, que celle-ci a changée ; null : ce n'en est pas une. */
function retourDeScene(p: Projet, o: Operation): Operation | null {
  switch (o.op) {
    case 'deplacer_scene':
      return { ...o, de: o.vers, vers: o.de };
    case 'inserer_scene':
      return { op: 'retirer_scene', rang: o.rang };
    case 'retirer_scene': {
      const scene = p.morceau.scenes[o.rang];
      return scene === undefined ? null : { op: 'inserer_scene', rang: o.rang, scene };
    }
    default:
      return null;
  }
}

const DE_SCENE: readonly Operation['op'][] = ['inserer_scene', 'retirer_scene', 'deplacer_scene'];
const bouge = (o: Operation): boolean => DE_SCENE.includes(o.op) || (o.op === 'ensemble' && o.operations.some(bouge));
/** Un ensemble où des scènes changent de place : le défaire, c'est défaire chacune, à rebours. Remettre ses nœuds ne dirait
 * pas au moteur où est passée celle qui joue (ARRANGE, S801). null : ce n'en est pas un. */
function retourDEnsemble(p: Projet, o: Operation): Operation | null {
  if (o.op !== 'ensemble' || !bouge(o)) return null;
  const operations: Operation[] = [];
  let q = p;
  for (const une of o.operations) {
    const r = appliquer(q, une);
    if (r.projet !== q) operations.unshift(r.inverse);
    q = r.projet;
  }
  return { ...o, operations };
}

/** Le projet d'après, et l'opération qui le défait. Une opération qui ne change rien rend le même projet (===). */
export function appliquer(p: Projet, o: Operation): { readonly projet: Projet; readonly inverse: Operation } {
  const projet = transformer(p, o);
  // Un morceau déjà trop lourd (un fichier fait ailleurs) se change encore, tant qu'il ne grossit pas ; et rien n'empêche
  // jamais de revenir en arrière.
  if (o.op !== 'remettre') {
    const [etats, samples, bras] = [poidsDesEtats(projet), poidsDesSamples(projet), poidsDesImpressions(projet)];
    if (etats + samples + bras > ETATS_MAX) {
      const [avant, brasAvant] = [poidsDesSamples(p), poidsDesImpressions(p)];
      if (etats + samples + bras > poidsDesEtats(p) + avant + brasAvant) {
        if (bras > brasAvant) throw new ImpressionTropLourde('the printed track would be too big');
        if (samples > avant) throw new SamplesTropLourds('the samples would be too big');
        throw new EtatsTropLourds('the plugin states would be too big');
      }
    }
  }
  const noeuds = differences(p, projet);
  const inverse: Operation = { op: 'remettre', noeuds };
  if (noeuds.length === 0) return { projet: p, inverse };
  if (o.op === 'deplacer_effet') {
    // Le moteur garde ce qu'un effet déplacé fait sonner : le défaire est aussi un déplacement, s'il est exact.
    const retour: Operation = { ...o, de: o.vers, vers: o.de };
    if (differences(p, transformer(projet, retour)).length === 0) return { projet, inverse: retour };
  }
  const retour = retourDeScene(p, o) ?? retourDEnsemble(p, o);
  // Le moteur suit la scène qui joue : défaire sa place la lui rend aussi.
  if (retour !== null && differences(p, transformer(projet, retour)).length === 0) return { projet, inverse: retour };
  return { projet, inverse };
}

/** La première place libre de la table des fils d'une piste, ou null. */
export function placeDeFil(p: Projet, tranche: number): number | null {
  const i = p.pistes[tranche]?.son.fils.indexOf(null) ?? -1;
  return i < 0 ? null : i;
}

/** Un pas de ces réglages. */
export const pasDe = (reglages: Reglages, verrous: Reglages = VIDE): Pas => ({ ...PAS_VIDE, reglages, verrous });
