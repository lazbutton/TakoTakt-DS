// Les opérations : tout changement du projet en est une, nommée, faite de données. appliquer rend le projet
// d'après et l'opération qui défait exactement celle-ci.
import { adresseValide, borner, MODULES, NOMBRES, reglageNomme, SOURCES, type IdReglage } from '../gen/registre';
import { fauteDuDessin } from './lire';
import {
  BATTERIE,
  busDe,
  cheminPas,
  cheminReglages,
  cheminTranche,
  ecrireCible,
  LFOS,
  lireCible,
  noeudDe,
  NOMME_VIDE,
  PAS_VIDE,
  reglageVise,
  VIDE,
  type Adresse,
  type Chemin,
  type Effet,
  type Fil,
  type IdLfo,
  type Json,
  type Nomme,
  type Pas,
  type PointDessin,
  type Projet,
  type Reglages,
  type Son,
} from './projet';

/** Ce qui porte un nom. */
export type Nommable =
  | { readonly quoi: 'projet' }
  | { readonly quoi: 'son'; readonly tranche: number }
  | { readonly quoi: 'macro'; readonly tranche: number; readonly rang: number }
  | { readonly quoi: 'scene'; readonly rang: number };

/** Un nœud du projet et ce qu'il vaut (sans valeur : la clé s'en va). */
export interface Noeud {
  readonly chemin: Chemin;
  readonly valeur?: unknown;
}

export type Operation =
  /** Un réglage prend une valeur (ramenée dans ses bornes) ; null : celle par défaut. */
  | { readonly op: 'regler'; readonly adresse: Adresse; readonly valeur: number | null }
  /** Un pas (ou une frappe : fût × 64 + pas) verrouille une cible de sa piste ; null : il la relâche. */
  | {
      readonly op: 'verrouiller';
      readonly tranche: number;
      readonly pas: number;
      readonly cible: string;
      readonly valeur: number | null;
    }
  /** Remplace des pas qui se suivent : coller, effacer, tirer au hasard. */
  | { readonly op: 'poser_pas'; readonly tranche: number; readonly rang: number; readonly pas: readonly Pas[] }
  /** Pose un effet ; null : le retire. Les fils et les verrous qui visaient l'effet d'avant s'en vont avec lui. */
  | {
      readonly op: 'poser_effet';
      readonly tranche: number;
      readonly emplacement: number;
      readonly effet: Effet | null;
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
  /** Remplace le son d'une piste ; pour la batterie, les réglages de ses fûts avec. Ni les pas, ni les effets. */
  | { readonly op: 'poser_son'; readonly tranche: number; readonly son: Son; readonly futs?: readonly Reglages[] }
  | { readonly op: 'inserer_accord'; readonly rang: number; readonly accord: Reglages }
  | { readonly op: 'retirer_accord'; readonly rang: number }
  | { readonly op: 'deplacer_accord'; readonly de: number; readonly vers: number }
  | { readonly op: 'inserer_scene'; readonly rang: number; readonly scene: Nomme }
  | { readonly op: 'retirer_scene'; readonly rang: number }
  | { readonly op: 'deplacer_scene'; readonly de: number; readonly vers: number }
  | { readonly op: 'nommer'; readonly cible: Nommable; readonly nom: string }
  /** Plusieurs opérations qui n'en font qu'une, sous un nom (« varier », « coller »). */
  | { readonly op: 'ensemble'; readonly nom: string; readonly operations: readonly Operation[] }
  /** Remet des nœuds tels qu'ils étaient : ce que rend l'inverse de la plupart des autres. */
  | { readonly op: 'remettre'; readonly noeuds: readonly Noeud[] };

/** Une opération qui ne va pas sur ce projet : une faute de l'appelant. Le projet n'a pas changé. */
export class ErreurOperation extends Error {
  override readonly name = 'ErreurOperation';
}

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
  exiger(estObjet(racine), 'ce chemin ne mène nulle part');
  if (Array.isArray(racine)) {
    exiger(typeof cle === 'number' && cle < racine.length, 'ce chemin sort d’une liste');
    return racine.with(cle, mettre(racine[cle], suite, valeur));
  }
  const v = mettre(Object.hasOwn(racine, cle) ? racine[cle] : undefined, suite, valeur);
  if (v !== undefined) return { ...racine, [cle]: v };
  return Object.fromEntries(Object.entries(racine).filter(([c]) => c !== cle));
}

const changer = (p: Projet, chemin: Chemin, valeur: unknown): Projet => mettre(p, chemin, valeur) as Projet;

/** Les plus petits nœuds qui diffèrent entre deux projets, avec ce qu'ils valent dans le premier. */
export function differences(a: unknown, b: unknown, chemin: Chemin = []): Noeud[] {
  if (a === b) return [];
  if (estObjet(a) && estObjet(b) && Array.isArray(a) === Array.isArray(b)) {
    if (!Array.isArray(a) || a.length === (b as unknown as unknown[]).length) {
      const cles = Array.isArray(a) ? a.keys() : new Set([...Object.keys(a), ...Object.keys(b)]);
      return [...cles].flatMap((c) =>
        Object.hasOwn(a, c)
          ? Object.hasOwn(b, c)
            ? differences(a[c], b[c], [...chemin, c])
            : [{ chemin: [...chemin, c], valeur: a[c] }]
          : [{ chemin: [...chemin, c] }],
      );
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
    exiger(r === undefined || (typeof x === 'number' && Number.isFinite(x)), `${id} : un nombre fini est attendu`);
    return r === undefined || r.retire || x !== r.defaut;
  });
  return paires.length === 0 ? VIDE : Object.fromEntries(paires);
}

function pasPropre(p: Pas): Pas {
  for (const [cle, x] of Object.entries(p.verrous)) {
    exiger(
      reglageNomme(lireCible(cle).id) === undefined || (typeof x === 'number' && Number.isFinite(x)),
      `${cle} : un nombre fini est attendu`,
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

const estPiste = (t: number): boolean => entre(t, 0, NOMBRES.pistes_ds - 1);
const nbPas = (t: number): number => (t === BATTERIE ? NOMBRES.futs * NOMBRES.pas : NOMBRES.pas);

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
  return { ...p, pistes: p.pistes.with(tranche, apres) };
}

/** L'emplacement que vise cette cible, si c'est un effet. Un effet inconnu se reconnaît au nom de sa sorte. */
function emplacementVise(cible: string, effets: readonly (Effet | null)[]): number | null {
  const { id, rang } = lireCible(cible);
  const r = reglageNomme(id);
  if (rang >= NOMBRES.emplacements) return null;
  if (r !== undefined) return r.portee === 'effet' ? rang : null;
  return effets[rang]?.sorte === id.slice(0, id.indexOf('.')) ? rang : null;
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

interface Suite {
  readonly cle: 'accords' | 'scenes';
  readonly nombre: IdReglage;
  readonly vide: Reglages | Nomme;
  readonly max: number;
}
const ACCORDS: Suite = { cle: 'accords', nombre: 'morceau.nb_accords', vide: VIDE, max: NOMBRES.accords };
const SCENES: Suite = { cle: 'scenes', nombre: 'morceau.nb_scenes', vide: NOMME_VIDE, max: NOMBRES.scenes };

const nombreDe = (p: Projet, s: Suite): number => {
  const r = reglageNomme(s.nombre);
  const v = p.morceau.reglages[s.nombre];
  return r === undefined ? 0 : typeof v === 'number' ? borner(r, v) : r.defaut;
};

function changerSuite(p: Projet, s: Suite, liste: readonly unknown[], n: number): Projet {
  const avec = changer(p, ['morceau', s.cle], liste);
  return regler(avec, { tranche: 255, rang: 0, id: s.nombre }, n);
}

function inserer(p: Projet, s: Suite, rang: number, x: Reglages | Nomme): Projet {
  const n = nombreDe(p, s);
  exiger(n < s.max, `${s.max} ${s.cle} au plus`);
  exiger(entre(rang, 0, n), `${s.cle} : pas de place ${rang}`);
  return changerSuite(p, s, p.morceau[s.cle].toSpliced(rang, 0, x as never).slice(0, s.max), n + 1);
}

function retirer(p: Projet, s: Suite, rang: number): Projet {
  const n = nombreDe(p, s);
  exiger(n > 1, `${s.cle} : il en reste toujours un`);
  exiger(entre(rang, 0, n - 1), `${s.cle} : pas de place ${rang}`);
  return changerSuite(p, s, [...p.morceau[s.cle].toSpliced(rang, 1), s.vide], n - 1);
}

function deplacerDans(p: Projet, s: Suite, de: number, vers: number): Projet {
  const n = nombreDe(p, s);
  exiger(entre(de, 0, n - 1) && entre(vers, 0, n - 1), `${s.cle} : de ${de} à ${vers} ?`);
  return changer(p, ['morceau', s.cle], deplacer<unknown>(p.morceau[s.cle], de, vers));
}

// --- Une par une ----------------------------------------------------------------------------------

function regler(p: Projet, a: Adresse, valeur: number | null): Projet {
  const r = reglageNomme(a.id);
  exiger(r !== undefined && !r.retire, `${a.id} : réglage inconnu ou retiré`);
  exiger(adresseValide(r, a.tranche, a.rang), `${a.id} : rien à la tranche ${a.tranche}, rang ${a.rang}`);
  if (r.portee === 'fil')
    exiger((p.pistes[a.tranche]?.son.fils[a.rang] ?? null) !== null, `pas de fil à la place ${a.rang}`);
  if (r.portee === 'effet') {
    const sorte = busDe(p, a.tranche)?.effets[a.rang]?.sorte;
    exiger(sorte !== undefined, `pas d’effet à l’emplacement ${a.rang}`);
    exiger(r.module === 'emplacement' || r.module === sorte, `${a.id} : l’effet de cet emplacement est « ${sorte} »`);
  }
  exiger(valeur === null || !Number.isNaN(valeur), `${a.id} : un nombre est attendu`);
  let v = valeur === null ? r.defaut : borner(r, valeurReglee(a.id, valeur));
  if (v === 0) v = 0; // jamais −0
  return changer(p, [...cheminReglages(r, a.tranche, a.rang), a.id], v === r.defaut ? undefined : v);
}

function verrouiller(p: Projet, tranche: number, pas: number, cible: string, valeur: number | null): Projet {
  exiger(estPiste(tranche) && entre(pas, 0, nbPas(tranche) - 1), `pas de pas ${pas} à la tranche ${tranche}`);
  const c = lireCible(cible);
  const chemin = [...cheminPas(tranche, pas), 'verrous', ecrireCible(c.id, c.rang)];
  if (valeur === null) return noeudDe(p, chemin) === undefined ? p : changer(p, chemin, undefined);
  const v = reglageVise(cible, tranche, 'verrou');
  exiger(v !== null, `${cible} : ne se verrouille pas ici`);
  exiger(!Number.isNaN(valeur), `${cible} : un nombre est attendu`);
  const x = borner(v.r, valeur);
  return changer(p, chemin, x === 0 ? 0 : x);
}

function poserPas(p: Projet, tranche: number, rang: number, pas: readonly Pas[]): Projet {
  exiger(
    estPiste(tranche) && entre(rang, 0, nbPas(tranche)) && rang + pas.length <= nbPas(tranche),
    `${pas.length} pas ne tiennent pas au rang ${rang} de la tranche ${tranche}`,
  );
  return pas.reduce((q, x, i) => changer(q, cheminPas(tranche, rang + i), pasPropre(x)), p);
}

function poserEffet(p: Projet, tranche: number, emplacement: number, effet: Effet | null): Projet {
  const bus = entre(tranche, 0, 7) ? busDe(p, tranche) : undefined;
  exiger(bus !== undefined && entre(emplacement, 0, 7), `pas d’emplacement ${emplacement} à la tranche ${tranche}`);
  if (effet !== null) {
    exiger(
      MODULES.some((m) => m.famille !== null && m.module === effet.sorte),
      `effet inconnu : ${effet.sorte}`,
    );
  }
  const net = effet === null ? null : { ...effet, reglages: propres(effet.reglages) };
  const q = changer(p, [...cheminTranche(tranche), 'effets', emplacement], net);
  if (bus.effets[emplacement]?.sorte === effet?.sorte) return q;
  return changerCibles(q, tranche, (c) => (emplacementVise(c, bus.effets) === emplacement ? null : c));
}

function deplacerEffet(p: Projet, tranche: number, de: number, vers: number): Projet {
  const bus = entre(tranche, 0, 7) ? busDe(p, tranche) : undefined;
  exiger(bus !== undefined && entre(de, 0, 7) && entre(vers, 0, 7), `effet : de ${de} à ${vers} ?`);
  const q = changer(p, [...cheminTranche(tranche), 'effets'], deplacer(bus.effets, de, vers));
  return changerCibles(q, tranche, (c) => {
    const e = emplacementVise(c, bus.effets);
    return e === null ? c : ecrireCible(lireCible(c).id, rangApres(e, de, vers));
  });
}

function poserFil(p: Projet, tranche: number, rang: number, fil: Fil | null): Projet {
  exiger(estPiste(tranche) && entre(rang, 0, NOMBRES.fils - 1), `pas de fil ${rang} à la tranche ${tranche}`);
  if (fil !== null) {
    exiger(
      SOURCES.some((s) => s.id === fil.source),
      `source inconnue : ${fil.source}`,
    );
    exiger(reglageVise(fil.cible, tranche, 'fil') !== null, `${fil.cible} : ne se module pas ici`);
  }
  return changer(p, ['pistes', tranche, 'son', 'fils', rang], fil && filPropre(fil));
}

function dessiner(p: Projet, tranche: number, lfo: IdLfo, points: readonly PointDessin[]): Projet {
  exiger(entre(tranche, 0, BATTERIE - 1) && LFOS.includes(lfo), `pas de ${lfo} à la tranche ${tranche}`);
  const faute = fauteDuDessin(points as unknown as Json);
  exiger(faute === null, faute ?? '');
  return changer(p, ['pistes', tranche, 'son', 'dessins', lfo], points.length === 0 ? undefined : points);
}

function poserSon(p: Projet, tranche: number, son: Son, futs: readonly Reglages[] | undefined): Projet {
  const piste = p.pistes[tranche];
  exiger(piste !== undefined, `pas de son à la tranche ${tranche}`);
  exiger(son.fils.length === NOMBRES.fils && son.macros.length === NOMBRES.macros, 'un son entier est attendu');
  exiger(futs === undefined || tranche === BATTERIE, 'seule la batterie a des fûts');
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
    return { ...f, reglages: { ...duJeu(propres(v), false), ...duJeu(f.reglages, true) } };
  });
  return { ...p, pistes: p.pistes.with(tranche, { ...piste, son: net, futs: nouveaux }) };
}

function nommer(p: Projet, c: Nommable, brut: string): Projet {
  const nom = nomPropre(brut);
  if (c.quoi === 'projet') return changer(p, ['nom'], nom);
  if (c.quoi === 'scene') {
    exiger(entre(c.rang, 0, NOMBRES.scenes - 1), `pas de scène ${c.rang}`);
    return changer(p, ['morceau', 'scenes', c.rang, 'nom'], nom);
  }
  exiger(estPiste(c.tranche), `pas de son à la tranche ${c.tranche}`);
  if (c.quoi === 'son') return changer(p, ['pistes', c.tranche, 'son', 'nom'], nom);
  exiger(entre(c.rang, 0, NOMBRES.macros - 1), `pas de macro ${c.rang}`);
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
    case 'deplacer_effet':
      return deplacerEffet(p, o.tranche, o.de, o.vers);
    case 'poser_fil':
      return poserFil(p, o.tranche, o.rang, o.fil);
    case 'dessiner':
      return dessiner(p, o.tranche, o.lfo, o.points);
    case 'poser_son':
      return poserSon(p, o.tranche, o.son, o.futs);
    case 'inserer_accord':
      return inserer(p, ACCORDS, o.rang, propres(o.accord));
    case 'retirer_accord':
      return retirer(p, ACCORDS, o.rang);
    case 'deplacer_accord':
      return deplacerDans(p, ACCORDS, o.de, o.vers);
    case 'inserer_scene':
      return inserer(p, SCENES, o.rang, nommePropre(o.scene));
    case 'retirer_scene':
      return retirer(p, SCENES, o.rang);
    case 'deplacer_scene':
      return deplacerDans(p, SCENES, o.de, o.vers);
    case 'nommer':
      return nommer(p, o.cible, o.nom);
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

/** Le projet d'après, et l'opération qui le défait. Une opération qui ne change rien rend le même projet (===). */
export function appliquer(p: Projet, o: Operation): { readonly projet: Projet; readonly inverse: Operation } {
  const projet = transformer(p, o);
  const noeuds = differences(p, projet);
  const inverse: Operation = { op: 'remettre', noeuds };
  if (noeuds.length === 0) return { projet: p, inverse };
  if (o.op === 'deplacer_effet') {
    // Le moteur garde ce qu'un effet déplacé fait sonner : le défaire est aussi un déplacement, s'il est exact.
    const retour: Operation = { ...o, de: o.vers, vers: o.de };
    if (differences(p, transformer(projet, retour)).length === 0) return { projet, inverse: retour };
  }
  const retour = retourDeScene(p, o);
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
