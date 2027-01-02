// Le dé (S827) : une surprise qui reste musicale, pour une seule section. Un rythme, une suite d'accords, une chaîne d'effets,
// ou la section entière. Rien ne s'écrit ici ; la même graine, sur le même morceau, redonne la même chose.
//
// Deux promesses, qu'un essai tient mille fois par sorte : rien n'en sort de la gamme, et aucun bras qu'on entendait ne se
// tait. Un rythme garde les hauteurs du motif ; une suite, sa longueur et ses durées ; une chaîne, les plugins, ce qui tient
// le mixage et ce qu'un fil mène.
import { NOMBRES, reglage, type IdReglage } from '../../gen/registre';
import { estUneBoucle } from '../boucle';
import { appliquer, type Operation } from '../operations';
import { lesPistes } from '../pistes';
import {
  auMorceau,
  busDe,
  emplacementVise,
  PLUGIN,
  SYNTHE,
  valeurDe,
  valeurParmi,
  VIDE,
  type Effet,
  type Projet,
  type Reglages,
} from '../projet';
import { caseDuBras, lesSections } from '../sections';
import { accordsDeLaGamme, tension, type Accord } from './accords';
import { dansLaSection, sEntend, uneDesGraines, varierDans } from './forme';
import { estDansLaGamme, gammeDuMorceau, INTERVALLES, mod } from './gamme';
import { hasard, type Note } from './lois';
import { ecrireLaLigne, ecrireLesCoups, lireLaPiste, lireLeKit, MESURE, type Ligne, type Rythme } from './passage';
import type { Proposition } from './propositions';
import { detacher, rangDAccord, nombreDAccords, scenesDeLaSuite, suiteDeLaScene } from './suites-en-attendant';

export const DES = ['rythme', 'accords', 'effets', 'section'] as const;
export type SorteDeDe = (typeof DES)[number];

export interface CoupDeDe extends Proposition {
  readonly sorte: SorteDeDe;
  /** La prendre pour de bon : ces opérations, dans l'ordre, sous un même numéro de geste. « operation » les fait en une fois,
   * pour l'essayer. */
  readonly etapes: readonly Operation[];
  /** Les autres sections que cela change aussi : une chaîne d'effets est au bras, partout ; une lettre, une suite partagées
   * quand il n'y a plus de place. */
  readonly avec: readonly number[];
}

/** Où tombe le dé. */
export interface OuDuDe {
  readonly section: number;
  readonly tranche: number;
  readonly graine: number;
}

const MOTS: Readonly<Record<SorteDeDe, string>> = {
  rythme: 'RHYTHM',
  accords: 'CHORDS',
  effets: 'EFFECTS',
  section: 'SECTION',
};

interface Tirage {
  readonly etapes: readonly Operation[];
  readonly avec: readonly number[];
}
type H = () => number;
const un = <T>(h: H, l: readonly T[]): T => l[Math.floor(h() * l.length)] as T;
const entre = (h: H, a: number, b: number): number => a + h() * (b - a);
const entier = (h: H, a: number, b: number): number => Math.floor(entre(h, a, b + 1));

/** Ce que rend le dé ; null : rien à tirer là (le bras s'y tait, une boucle n'a pas de rythme à elle). */
export function jeter(p: Projet, sorte: SorteDeDe, { section, tranche, graine }: OuDuDe): CoupDeDe | null {
  const tirages: Readonly<Record<SorteDeDe, (h: H, graine: number) => Tirage | null>> = {
    rythme: (h) => unRythme(p, section, tranche, h),
    accords: (h) => uneSuite(p, section, h),
    effets: (h) => uneChaine(p, section, tranche, h),
    section: (h, g) => uneSection(p, section, h, g),
  };
  return uneDesGraines(graine, (g) => {
    const x = tirages[sorte](hasard(g), g);
    if (x === null) return null;
    const operation: Operation = { op: 'ensemble', nom: 'de', operations: x.etapes };
    return appliquer(p, operation).projet === p ? null : { mot: MOTS[sorte], sorte, operation, ...x };
  });
}

// --- Un rythme -----------------------------------------------------------------------------------------------------

/** Une mesure de doubles croches, et la force de chaque place ; 0 : rien. */
const PLACES = 16;
const DOUBLE = MESURE / PLACES;
/** « k » coups aussi égaux que possible dans la mesure, à partir de « de ». */
const egaux = (k: number, de = 0): readonly boolean[] =>
  Array.from({ length: PLACES }, (_, i) => (mod(i - de, PLACES) * k) % PLACES < k);
/** Les doubles croches qui commencent dans ce pas : un pas plus long en contient plusieurs, et rien ne s'y perd ; un pas plus
 * court, parfois aucune. */
function doublesDuPas(t: number, parPas: number): readonly [de: number, a: number] {
  const la = t % MESURE;
  return [Math.ceil(la / DOUBLE), Math.ceil((la + parPas) / DOUBLE)];
}
const forceA = (i: number): number => (i % 4 === 0 ? 0.95 : i % 2 === 0 ? 0.8 : 0.65);

/** Combien de coups par mesure, du plus calme au plus serré. */
const COMBIEN = { accords: [2, 5], basse: [4, 9], arpege: [6, 14], melodie: [4, 8] } as const;

function unRythme(p: Projet, section: number, tranche: number, h: H): Tirage | null {
  const ici = dansLaSection(p, section, tranche);
  if (ici === null || estUneBoucle(p, tranche)) return null;
  const { vu, avant, avec } = ici;
  const kit = lireLeKit(vu, tranche);
  const ligne = kit === null ? lireLaPiste(vu, tranche) : null;
  const ecrit =
    kit !== null
      ? ecrireLesCoups(kit, desCoups(kit, futsEntendus(p, section, tranche), h), true)
      : ligne !== null
        ? ecrireLaLigne(ligne, desNotes(ligne, h), { neuve: true })
        : null;
  return ecrit === null || ecrit.operations.length === 0
    ? null
    : { etapes: [...avant, { op: 'ensemble', nom: 'pas', operations: ecrit.operations }], avec };
}

/** Les hauteurs du motif, dans leur ordre, sur un autre rythme ; un motif vide en reçoit qui sonnent partout. */
function desNotes(l: Ligne, h: H): readonly Note[] {
  const [bas, haut] = COMBIEN[l.role === 'batterie' ? 'melodie' : l.role];
  const combien = entier(h, bas, haut);
  // Trois fois sur quatre, le premier temps est tenu.
  const mesure = egaux(combien, h() < 0.75 ? 0 : un(h, [2, 3, 6]));
  // La dernière mesure change un peu : un coup de plus ou de moins.
  const fin = mesure.map((x, i) => (i >= PLACES - 4 && h() < 0.35 ? !x : x));
  const mesures = Math.max(Math.ceil((l.n * l.parPas) / MESURE), 1);
  const places: number[] = [];
  for (let p = 0; p < l.n; p++) {
    const t = p * l.parPas;
    const celle = mesures > 1 && Math.floor(t / MESURE) === mesures - 1 ? fin : mesure;
    const [de, a] = doublesDuPas(t, l.parPas);
    if (celle.slice(de, a).includes(true)) places.push(p);
  }
  if (places.length === 0) places.push(0);
  const siennes = l.notes.filter((q) => q.dehors !== true).map((q) => q.d);
  let ici = l.monde.depart;
  const hauteur = (i: number): number => {
    const sienne = siennes[i % Math.max(siennes.length, 1)];
    if (sienne !== undefined) return sienne;
    ici = l.monde.calme(ici + un(h, [-2, -1, 1, 2, 3]));
    return Math.abs(ici - l.monde.depart) > 7 ? (ici = l.monde.calme(l.monde.depart)) : ici;
  };
  // Des notes courtes, ou qui se touchent : tout le motif pareil.
  const tenue = un(h, [0.5, 0.75, 1]);
  return places.map((p, i) => ({
    p,
    d: hauteur(i),
    l: Math.max(1, Math.round(((places[i + 1] ?? l.n) - p) * tenue)),
    f: forceA(Math.floor(((p * l.parPas) % MESURE) / DOUBLE)),
  }));
}

const futsEntendus = (p: Projet, section: number, tranche: number): readonly boolean[] =>
  Array.from({ length: NOMBRES.futs }, (_, f) => sEntend(p, section, tranche, f));
const signes = (oui: readonly boolean[], force: (i: number) => number): string =>
  oui.map((x, i) => (x ? String(Math.min(Math.max(Math.round(force(i) * 9), 1), 9)) : '.')).join('');
const RIEN = '.'.repeat(PLACES);

/** Trois fois sur cinq, un coup de plus, plus doux, à une place libre. */
function unDePlus(h: H, ligne: string, places: readonly number[], force: number): string {
  const libres = places.filter((i) => ligne[i] === '.');
  if (h() >= 0.6 || libres.length === 0) return ligne;
  const la = un(h, libres);
  return ligne.slice(0, la) + String(force) + ligne.slice(la + 1);
}

/** Une mesure pour chaque fût, dans son rôle ; ceux du bas n'entrent que s'ils jouaient. */
function uneMesure(h: H): readonly string[] {
  const kicks = [
    '9...9...9...9...',
    '9..7..9...9..7..',
    '9.....7.9.7.....',
    '9...9...9...9.7.',
    signes(egaux(entier(h, 3, 7)), forceA),
  ];
  const caisses = ['....9.......9...', '....9.......9..4', '........9.......', '....9..5.5..9...'];
  const charleys = [
    '..7...7...7...7.',
    signes(egaux(entier(h, 4, 12), un(h, [0, 2])), (i) => forceA(i) * 0.8),
    '7.5.7.5.7.5.7.5.',
  ];
  const appoint = (bas: number, haut: number, f: number): string =>
    signes(egaux(entier(h, bas, haut), entier(h, 1, 7)), (i) => forceA(i) * f);
  return [
    unDePlus(h, un(h, kicks), [3, 6, 7, 10, 11, 13, 14], 6),
    un(h, caisses),
    unDePlus(h, un(h, charleys), [1, 3, 5, 7, 9, 11, 13, 15], 4),
    un(h, ['..........7.....', '..............6.', '......6.......6.']),
    un(h, ['............8...', '....7.......7...']),
    appoint(1, 3, 0.8),
    appoint(3, 5, 0.6),
    un(h, ['5...5...5...5...', '6.6.6.6.6.6.6.6.']),
  ];
}

/** Le kit entier : chaque fût à sa longueur, les mesures qui se redisent, une relance à la fin. */
function desCoups(kit: Rythme, entendus: readonly boolean[], h: H): readonly string[] {
  const mesure = uneMesure(h);
  const relance = signes(
    Array.from({ length: PLACES }, (_, i) => i >= 12 && h() < 0.5),
    (i) => 0.45 + (i - 12) * 0.12,
  );
  const jouaient = kit.coups.map((l) => /[1-9]/.test(l));
  // Le kick, la caisse et le charley, d'office ; les autres s'ils jouaient. Et au moins un qu'on entend.
  const jouent = jouaient.map((x, f) => x || f < 3);
  if (!jouent.some((x, f) => x && entendus[f] === true)) jouent[Math.max(entendus.indexOf(true), 0)] = true;
  return kit.coups.map((ligne, f) => {
    if (jouent[f] !== true) return ligne;
    const mienne = mesure[f] ?? RIEN;
    const mesures = (ligne.length * kit.parPas) / MESURE;
    const neuve = Array.from({ length: ligne.length }, (_, k): string => {
      const t = k * kit.parPas;
      const [de, a] = doublesDuPas(t, kit.parPas);
      const derniere = f === 1 && mesures > 1 && Math.floor(t / MESURE) === Math.ceil(mesures) - 1;
      const lus = (x: string): string => [...x.slice(de, a)].find((s) => s !== '.') ?? '.';
      const la = lus(mienne);
      return la === '.' && derniere ? lus(relance) : la;
    }).join('');
    // Une boucle trop courte pour sa mesure, ou un fût qui n'a rien reçu : son premier pas.
    return /[1-9]/.test(neuve) ? neuve : `7${neuve.slice(1)}`;
  });
}

// --- Une suite d'accords ---------------------------------------------------------------------------------------------

const [FONDAMENTALE, QUALITE, DUREE] = ['accord.fondamentale', 'accord.qualite', 'accord.duree'] as const;
/** Une suite d'un seul accord en devient une de quatre, d'une mesure chacun. */
const [AU_MOINS, UNE_MESURE] = [4, 4] as const;
/** Parmi combien de suites tirées on garde la mieux menée. */
const ESSAYEES = 12;

const notesDe = (a: Accord): readonly number[] =>
  (INTERVALLES[a.qualite] ?? []).map((x) => mod(a.fondamentale + x, 12));
const communes = (a: Accord, b: Accord): number => notesDe(a).filter((x) => notesDe(b).includes(x)).length;

/** D'autres accords pour cette section, aux mêmes durées. Elle a alors sa suite à elle : les autres gardent la leur. */
function uneSuite(p: Projet, section: number, h: H): Tirage | null {
  if (section >= lesSections(p).length) return null;
  const avant = [detacher(p, section)].filter((o) => o !== null);
  const q = avant.reduce((x, o) => appliquer(x, o).projet, p);
  const suite = suiteDeLaScene(q, section);
  const combien = nombreDAccords(q, suite);
  const lus = Array.from({ length: combien }, (_, k) => q.morceau.accords[rangDAccord(suite, k)] ?? VIDE);
  const g = gammeDuMorceau(p);
  // Riches si les siens l'étaient. La vraie dominante du mineur a une note hors de la gamme : pas ici.
  const riches =
    valeurDe(p, auMorceau('morceau.septiemes')) !== 0 ||
    lus.filter((a) => (INTERVALLES[valeurParmi(a, reglage(QUALITE))]?.length ?? 0) > 3).length > combien / 2;
  const permis = accordsDeLaGamme(g, riches).filter((a) => notesDe(a).every((x) => estDansLaGamme(g, x)));
  const n = Math.max(combien, AU_MOINS);
  const tirer = (): readonly Accord[] => {
    const l: Accord[] = [];
    // Deux fois sur trois, elle part de la maison.
    for (let k = 0; k < (combien < 2 ? n : combien); k++) {
      const choix = permis.filter((a) => a !== l.at(-1));
      l.push(k === 0 && h() < 0.66 ? (permis[0] ?? un(h, choix)) : un(h, choix));
    }
    return l;
  };
  const vaut = (l: readonly Accord[]): number =>
    l.reduce((s, a, k) => s + communes(a, l[(k + 1) % l.length] ?? a) * 0.3, 0) / l.length +
    new Set(l).size * 0.15 +
    tension(g, l.at(-1) ?? l[0] ?? { fondamentale: 0, qualite: 0 }) -
    (l[0] === l.at(-1) ? 0.6 : 0);
  const tirees = Array.from({ length: ESSAYEES }, tirer);
  const [neuve] = tirees.toSorted((a, b) => vaut(b) - vaut(a));
  if (neuve === undefined || permis.length < 2) return null;

  const regler = (id: IdReglage, k: number, valeur: number): Operation => ({
    op: 'regler',
    adresse: auMorceau(id, rangDAccord(suite, k)),
    valeur,
  });
  const plus = neuve.slice(Math.max(combien, 1)).map((_, i): Operation => ({
    op: 'inserer_accord',
    rang: rangDAccord(suite, Math.max(combien, 1) + i),
    accord: { ...lus[0], [DUREE]: UNE_MESURE },
  }));
  const operations = [
    ...plus,
    ...(plus.length > 0 ? [regler(DUREE, 0, UNE_MESURE)] : []),
    ...neuve.flatMap((a, k) => [regler(FONDAMENTALE, k, a.fondamentale), regler(QUALITE, k, a.qualite)]),
  ];
  return {
    etapes: [...avant, { op: 'ensemble', nom: 'accords', operations }],
    avec: scenesDeLaSuite(q, suite).filter((s) => s !== section),
  };
}

// --- Une chaîne d'effets -----------------------------------------------------------------------------------------------

/** Un réglage tiré entre deux bornes, parmi des rangs, ou toujours le même. */
type Course = number | readonly [bas: number, haut: number] | { readonly parmi: readonly number[] };
type Recette = Readonly<Record<string, Course>>;
/** Ce qui ne se coupe pas : sa part reste sous celle du son direct, ou sa profondeur ne descend pas jusqu'au silence. Ce qui
 * déplacerait une note n'y est pas (l'anneau, un vibrato large, un résonateur qui ne suit pas le clavier). Le niveau de chaque
 * recette a été mesuré au moteur : LISEZMOI.md, « Le dé ». */
const EFFETS: Readonly<Record<'couleur' | 'mouvement' | 'espace', readonly (readonly [string, Recette])[]>> = {
  couleur: [
    ['saturation', { genre: { parmi: [0, 1] }, gain: [3, 9], sortie: [-4, -2], melange: [40, 80] }],
    ['pli', { gain: [3, 8], etages: { parmi: [1, 2] }, sortie: [-4, -2], melange: [20, 45] }],
    ['bits', { bits: [7, 12], frequence: [9000, 24000], lissage: [20, 60], melange: [30, 70] }],
    ['distorsion', { genre: { parmi: [0] }, gain: [4, 12], ton: [-30, 10], sortie: [-7, -4], melange: [25, 50] }],
    ['exciteur', { quantite: [20, 55], melange: [50, 100] }],
    ['fx_filtre', { type: 0, coupure: [1800, 7000], reso: [10, 40], profondeur: [4, 14], synchro: 1, division: { parmi: [1, 2, 3, 5] }, melange: [70, 100] }], // prettier-ignore
  ],
  mouvement: [
    ['chorus', { voix: { parmi: [2, 3, 4] }, vitesse: [0.2, 1.2], profondeur: [1, 3], melange: [25, 50] }],
    ['phaser', { etages: { parmi: [1, 2, 3] }, synchro: 1, division: { parmi: [1, 2, 3] }, retour: [10, 45], melange: [30, 50] }], // prettier-ignore
    ['flanger', { synchro: 1, division: { parmi: [1, 2] }, retour: [20, 50], melange: [20, 45] }],
    ['tremolo', { synchro: 1, division: { parmi: [5, 6, 7] }, profondeur: [25, 60], stereo: { parmi: [0, 90, 180] } }],
    ['hachoir', { synchro: 1, division: { parmi: [6, 7] }, profondeur: [30, 60], largeur: [50, 70], lissage: [4, 15] }],
    ['rotatif', { allure: { parmi: [0, 1] }, melange: [35, 70] }],
    ['vibrato', { vitesse: [3, 6], profondeur: [5, 20] }],
  ],
  espace: [
    ['echo', { synchro: 1, temps_pas: { parmi: [2, 3, 4, 6] }, retour: [20, 55], coupe_haut: [3000, 9000], coupe_bas: [120, 400], melange: [15, 35] }], // prettier-ignore
    ['reverbe', { lieu: { parmi: [0, 1, 2, 3, 5] }, duree: [600, 4500], coupe_bas: [150, 400], melange: [12, 32] }],
    [
      'grains',
      { taille: [40, 200], densite: [12, 50], ecart: [10, 50], hauteur: { parmi: [0, 12] }, melange: [12, 28] },
    ],
    ['largeur', { largeur: [115, 150], graves: 1 }],
  ],
};
/** Sur un kit ou une basse, rien qui brouille le bas : un effet de moins, pas de ligne à retard dans la couleur. */
const SANS_GRAVES = ['grains', 'rotatif', 'vibrato', 'chorus', 'flanger'];
/** Ce qui tient le mixage reste : on l'a réglé pour ce bras, ce n'est pas une couleur. */
const DU_MIXAGE = ['compresseur', 'porte', 'pompe', 'limiteur', 'multibande', 'egaliseur'];

const tirerUn = (h: H, sorte: string, r: Recette): Effet => ({
  sorte,
  reglages: Object.fromEntries(
    Object.entries(r).map(([court, c]) => {
      const x = reglage(`${sorte}.${court}` as IdReglage);
      const v = typeof c === 'number' ? c : 'parmi' in c ? un(h, c.parmi) : entre(h, c[0], c[1]);
      // Un continu large se tire au dixième près : rien ne sert d'écrire seize décimales.
      return [x.id, x.genre === 'continu' ? Math.round(v * 10) / 10 : Math.round(v)];
    }),
  ) as Reglages,
});

/** Les emplacements que le dé laisse : un plugin, le mixage, et ce que mène un fil, une macro ou le verrou d'un pas. */
export function emplacementsTenus(p: Projet, tranche: number): ReadonlySet<number> {
  const piste = p.pistes[tranche];
  const effets = busDe(p, tranche)?.effets ?? [];
  const tenus = new Set(effets.flatMap((e, i) => (e !== null && (e.sorte === PLUGIN || DU_MIXAGE.includes(e.sorte)) ? [i] : []))); // prettier-ignore
  const pas = piste === undefined ? [] : [...piste.pas, ...piste.futs.flatMap((f) => f.frappes)];
  const cibles = [
    ...(piste?.son.fils ?? []).flatMap((f) => (f === null ? [] : [f.cible])),
    ...pas.flatMap((x) => Object.keys(x.verrous)),
  ];
  for (const c of cibles) {
    const e = emplacementVise(c, effets);
    if (e !== null && e !== SYNTHE) tenus.add(e);
  }
  return tenus;
}

/** Une autre chaîne pour ce bras, dans toutes ses sections : une couleur, un mouvement, un espace, ou deux des trois. */
function uneChaine(p: Projet, section: number, tranche: number, h: H): Tirage | null {
  const effets = busDe(p, tranche)?.effets;
  if (effets === undefined || p.pistes[tranche] === undefined) return null;
  const role = lireLaPiste(p, tranche)?.role ?? 'batterie';
  const bas = role === 'batterie' || role === 'basse';
  const permis = (l: (typeof EFFETS)['couleur']): (typeof EFFETS)['couleur'] =>
    bas ? l.filter(([sorte]) => !SANS_GRAVES.includes(sorte)) : l;
  const familles = [EFFETS.couleur, EFFETS.mouvement, EFFETS.espace].map(permis);
  const sans = h() < 0.4 ? entier(h, 0, 2) : -1;
  const tires = familles.flatMap((l, i) => (i === sans ? [] : [un(h, l)])).map(([s, r]) => tirerUn(h, s, r));
  const tenus = emplacementsTenus(p, tranche);
  const libres = effets.flatMap((_, i) => (tenus.has(i) ? [] : [i]));
  if (libres.length === 0) return null;
  const operations = libres.flatMap((emplacement, i): Operation[] => {
    const effet = tires[i] ?? null;
    return effet === null && (effets[emplacement] ?? null) === null
      ? []
      : [{ op: 'poser_effet', tranche, emplacement, effet }];
  });
  return {
    etapes: [{ op: 'ensemble', nom: 'effets', operations }],
    avec: lesSections(p).flatMap(({ rang }) =>
      rang !== section && caseDuBras(p, rang, tranche)?.joue === true ? [rang] : [],
    ),
  };
}

// --- La section entière ------------------------------------------------------------------------------------------------

/** Chaque bras qui y joue change, ou reste ; sa suite d'accords aussi. Aucun ne se tait, aucun n'entre. */
function uneSection(p: Projet, section: number, h: H, graine: number): Tirage | null {
  const etapes: Operation[] = [];
  const avec = new Set<number>();
  let q = p;
  const prendre = (x: Tirage | null): void => {
    if (x === null) return;
    etapes.push(...x.etapes);
    for (const s of x.avec) avec.add(s);
    q = x.etapes.reduce((y, o) => appliquer(y, o).projet, q);
  };
  if (h() < 0.6) prendre(uneSuite(q, section, h));
  for (const { tranche } of lesPistes(p)) {
    const de = h();
    if (de < 0.4) prendre(unRythme(q, section, tranche, h));
    else if (de < 0.8) prendre(varierDans(q, section, tranche, graine + tranche));
  }
  return etapes.length === 0 ? null : { etapes, avec: [...avec].sort((a, b) => a - b) };
}

/** Le dé qu'on dessine : de un à six points. */
export const faceDuDe = (graine: number): number => 1 + Math.floor(hasard(graine)() * 6);
