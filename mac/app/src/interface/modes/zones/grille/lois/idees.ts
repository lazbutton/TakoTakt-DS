// « Idées » : un motif pour la piste, semé. La même idée (son rang) sur le même morceau rend toujours les mêmes pas ;
// le rang suivant en rend une autre. Des fonctions pures.
//
// Chaque piste a sa manière. La batterie part d'un style et finit par une relance. La basse tient la fondamentale sur
// le premier temps et se promène dans l'accord ; les accords sont un rythme de plaqués ; l'arpège, un sens, des
// octaves, des silences et des accents. La mélodie reprend une petite phrase : ses notes longues ou sur le temps sont
// dans l'accord qui joue, les autres sont dans la gamme et vont de proche en proche.
//
// Les rythmes sont écrits, pas tirés : le hasard choisit, varie et accentue, il n'invente pas une place.
import { NOMBRES, reglage, type IdReglage } from '../../../../../gen/registre';
import { PAS_VIDE, valeurParmi, type Operation, type Pas } from '../../../../../modele';
import { NOIRE, SENS } from '../../../../ecrans/pas/partition';
import { FORCES } from '../../../../ecrans/morceau/force';
import { noteDeLEchelon } from '../../../../ecrans/morceau/gamme';
import { HUIT, type GrilleDePiste } from './grille';
import { PAS_A_L_ECRAN } from '../../../../etendue';

const MESURE = 16;
/** Le rang de « 1/16 » dans motif.division : les idées s'écrivent en doubles croches. */
const DOUBLE_CROCHE = 3;
const { doux: DOUX, moyen: MOYEN, fort: FORT } = FORCES;

/** Un tirage semé : toujours la même suite pour la même graine (mulberry32). */
export class Des {
  private etat: number;
  constructor(graine: number) {
    this.etat = Math.imul(graine + 1, 0x9e3779b1) >>> 0;
  }
  /** De 0 à 1, 1 exclu. */
  tirer(): number {
    this.etat = (this.etat + 0x6d2b79f5) >>> 0;
    let t = this.etat;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  entier(n: number): number {
    return Math.floor(this.tirer() * n);
  }
  parmi<T>(l: readonly [T, ...T[]]): T {
    return l[this.entier(l.length)] ?? l[0];
  }
  chance(p: number): boolean {
    return this.tirer() < p;
  }
}

/** Ce que joue un pas d'une idée. */
type Valeurs = Readonly<Partial<Record<IdReglage, number>>>;
type Liste<T> = readonly [T, ...T[]];

/** Deux idées qui se suivent ne partent jamais du même modèle : la liste se parcourt, elle ne se tire pas. */
const modele = <T>(l: Liste<T>, n: number): T => l[(n * 3 + Math.floor(n / l.length)) % l.length] ?? l[0];

// --- La batterie -------------------------------------------------------------------------------------------

/** Une mesure d'un fût : « # » fort, « o » moyen, « + » doux, « 2 » et « 3 » doux et répétés, le reste se tait. */
type Ligne = string;
const [KICK, CAISSE, CHARLEY, OUVERT, CLAP, TOM, PERC, RIDE] = [0, 1, 2, 3, 4, 5, 6, 7] as const;
type Style = Readonly<Partial<Record<number, Liste<Ligne>>>>;

const STYLES: Liste<Style> = [
  // House : le kick à la noire, le charley ouvert à contretemps
  {
    [KICK]: ['#---#---#---#---'],
    [CLAP]: ['----#-------#---'],
    [CHARLEY]: ['+-o-+-o-+-o-+-o-', '+++-+++-+++-+++-'],
    [OUVERT]: ['--#---#---#---#-', '------#-------#-'],
    [PERC]: ['---o------o--o--', '-------o--o-----', '---+--o----+--o-'],
  },
  // Boom bap : un kick qui traîne, la caisse sur 2 et 4
  {
    [KICK]: ['#------o--#-----', '#--o------#--o--', '#-----o-#-------'],
    [CAISSE]: ['----#-------#---', '----#--+-+--#---'],
    [CHARLEY]: ['#-o-#-o-#-o-#-o-', '#-o-#-oo#-o-#-o-'],
    [OUVERT]: ['--------------o-', '----------------'],
  },
  // Techno : tout droit, la ride au milieu du temps
  {
    [KICK]: ['#---#---#---#---'],
    [CHARLEY]: ['--#---#---#---#-', '++#+++#+++#+++#+'],
    [CLAP]: ['----o-------o---', '------------#---'],
    [PERC]: ['--o--o--o--o--o-', '---o--o----o--o-'],
    [RIDE]: ['----------------', '--+---+---+---+-'],
  },
  // Breakbeat
  {
    [KICK]: ['#-#-------#-----', '#-#-------##----', '#-------o-#-----'],
    [CAISSE]: ['----#--+-+--#--+', '----#--+-+--#---'],
    [CHARLEY]: ['#-o-#-o-#-o-#-o-', '#-#-#-#-#-#-#-#-'],
    [OUVERT]: ['--------------o-', '----------------'],
  },
  // À deux temps : le garage
  {
    [KICK]: ['#---------#-----', '#-----#---#-----', '#--------o#-----'],
    [CAISSE]: ['----#-------#---', '----#--+----#--+'],
    [CHARLEY]: ['--#+--#---#+--#-', '--#---#+--#--+#-'],
    [PERC]: ['---o---------o--', '-------o-----+--'],
  },
  // Lent et lourd, le charley qui roule
  {
    [KICK]: ['#------#--#-----', '#--#------#-----', '#-----#---#--o--'],
    [CLAP]: ['--------#-------'],
    [CHARLEY]: ['o-o-o-o2o-o-o-o3', 'o-o-o2o-o-o3o-o-', 'o-o-o-o-o2o-o-oo'],
    [OUVERT]: ['--------------#-', '------#---------'],
  },
  // Tekno : le kick à la noire, tout le reste entre
  {
    [KICK]: ['#---#---#---#---', '#---#---#---#-#-'],
    [CHARLEY]: ['--#---#---#---#-', '--#+--#+--#+--#+'],
    [CAISSE]: ['----#-------#---', '------+-----#--+'],
    [TOM]: ['---o------o-----', '-------o-----o--'],
    [RIDE]: ['----------------', '#---#---#---#---'],
  },
  // Dembow
  {
    [KICK]: ['#---#---#---#---', '#-------#-------'],
    [CAISSE]: ['---#--#----#--#-'],
    [CHARLEY]: ['o-o-o-o-o-o-o-o-', 'o-+-o-+-o-+-o-+-'],
    [PERC]: ['----------o--o--', '--+-------+-----'],
  },
];
/** La fin de la dernière mesure, à la place de ce qui y jouait. */
const RELANCES: Liste<Readonly<Partial<Record<number, Ligne>>>> = [
  { [TOM]: '------------o+o#' },
  { [CAISSE]: '------------+o-#' },
  { [CAISSE]: '-------------+o#', [KICK]: '#---#---#-------' },
  { [PERC]: '----------o-o-oo' },
  { [CLAP]: '------------#-##' },
];
const SIGNES: Readonly<Record<string, Valeurs>> = {
  '#': { 'frappe.velocite': FORT },
  o: { 'frappe.velocite': MOYEN },
  '+': { 'frappe.velocite': DOUX },
  2: { 'frappe.velocite': DOUX, 'frappe.roulement': 2 },
  3: { 'frappe.velocite': DOUX, 'frappe.roulement': 3 },
};

function batterie(n: number, des: Des, longueur: number): (Valeurs | null)[] {
  const pas = new Array<Valeurs | null>(NOMBRES.futs * PAS_A_L_ECRAN).fill(null);
  const style = modele(STYLES, n);
  // Une mesure et sa réponse, qui alternent ; la dernière finit par une relance.
  const paire = [0, 1].map(() => new Map(Object.entries(style).map(([fut, l]) => [Number(fut), des.parmi(l ?? [''])])));
  const relance = longueur >= 2 * MESURE ? des.parmi(RELANCES) : {};
  for (let m = 0; m * MESURE < longueur; m++) {
    const lignes = new Map(paire[m % 2]);
    if ((m + 1) * MESURE >= longueur) for (const [f, l] of Object.entries(relance)) if (l) lignes.set(Number(f), l);
    for (const [fut, ligne] of lignes) {
      for (let i = 0; i < MESURE && m * MESURE + i < longueur; i++) {
        // Un charley ouvert remplace le fermé, comme sous le pied.
        if (fut === CHARLEY && '#o+'.includes(lignes.get(OUVERT)?.[i] ?? '-')) continue;
        const v = SIGNES[ligne[i] ?? '-'];
        if (v !== undefined) pas[fut * PAS_A_L_ECRAN + m * MESURE + i] = v;
      }
    }
  }
  return pas;
}

// --- La basse ----------------------------------------------------------------------------------------------

/** Les rangs de « pas.degre » ; G : la quinte sous la fondamentale. */
const DEGRE = { R: 0, 3: 1, 5: 2, 7: 3, 8: 4, G: 5 } as const;
type Degre = keyof typeof DEGRE;
/** (le pas, le degré, la durée, la force) */
type NoteDeBasse = readonly [number, Degre, number, number];
const BASSES: Liste<readonly NoteDeBasse[]> = [
  [[0, 'R', 3, FORT], [3, 'R', 1, MOYEN], [6, 8, 1, FORT], [8, 'R', 2, FORT], [11, 5, 1, MOYEN], [14, 7, 2, MOYEN]], // prettier-ignore
  [[0, 'R', 1, MOYEN], [2, 'R', 2, FORT], [6, 'R', 2, FORT], [10, 'R', 2, FORT], [14, 8, 2, FORT]], // prettier-ignore
  [
    [0, 'R', 10, FORT],
    [10, 5, 2, MOYEN],
    [12, 8, 4, MOYEN],
  ],
  [[0, 'R', 2, FORT], [2, 'R', 1, DOUX], [4, 8, 2, FORT], [6, 'R', 1, DOUX], [8, 'R', 2, FORT], [10, 'R', 1, DOUX], [12, 8, 2, FORT], [14, 5, 1, MOYEN]], // prettier-ignore
  [[0, 'R', 3, FORT], [3, 'R', 3, MOYEN], [6, 'R', 2, FORT], [10, 5, 2, MOYEN], [12, 7, 2, MOYEN], [14, 8, 2, MOYEN]], // prettier-ignore
  [
    [0, 'R', 4, FORT],
    [6, 'G', 2, MOYEN],
    [8, 'R', 4, FORT],
    [14, 'G', 2, MOYEN],
  ],
  [[0, 'R', 1, FORT], [2, 'R', 1, MOYEN], [3, 'R', 1, DOUX], [6, 'R', 1, MOYEN], [7, 'R', 1, DOUX], [8, 'R', 1, FORT], [10, 'R', 1, MOYEN], [11, 'R', 1, DOUX], [14, 8, 1, FORT], [15, 5, 1, DOUX]], // prettier-ignore
  [
    [0, 'R', 6, FORT],
    [6, 3, 2, MOYEN],
    [8, 5, 4, FORT],
    [12, 3, 2, MOYEN],
    [14, 'R', 2, MOYEN],
  ],
];
/** Ce qu'un degré devient sans changer de rôle. */
const VOISINS: Readonly<Record<Degre, Liste<Degre>>> = {
  R: ['R'],
  3: [3, 5],
  5: [5, 8, 'G'],
  7: [7, 5, 8],
  8: [8, 5],
  G: ['G', 5],
};

function basse(n: number, des: Des, longueur: number): (Valeurs | null)[] {
  const pas = new Array<Valeurs | null>(PAS_A_L_ECRAN).fill(null);
  const phrase = modele(BASSES, n);
  const varier = (): NoteDeBasse[] =>
    phrase.map(([p, d, l, f]) => [p, des.chance(0.35) ? des.parmi(VOISINS[d]) : d, l, f]);
  const paire = [varier(), varier()];
  for (let m = 0; m * MESURE < longueur; m++) {
    for (const [p, d, l, f] of paire[m % 2] ?? []) {
      const i = m * MESURE + p;
      if (i < longueur) pas[i] = { 'pas.degre': DEGRE[d], 'pas.duree': Math.min(l, longueur - i), 'pas.velocite': f };
    }
  }
  return pas;
}

// --- Les accords -------------------------------------------------------------------------------------------

const PLAQUES: Liste<readonly (readonly [number, number, number])[]> = [
  [[0, 3, FORT], [6, 2, MOYEN], [10, 4, FORT]], // prettier-ignore
  [[0, 16, FORT]],
  [[2, 1, FORT], [6, 1, MOYEN], [10, 1, FORT], [14, 1, MOYEN]], // prettier-ignore
  [[0, 6, FORT], [6, 10, MOYEN]], // prettier-ignore
  [[0, 2, FORT], [3, 2, MOYEN], [6, 2, FORT], [8, 2, FORT], [11, 2, MOYEN], [14, 2, FORT]], // prettier-ignore
  [[0, 8, FORT], [8, 4, MOYEN], [12, 4, MOYEN]], // prettier-ignore
  [[0, 1, FORT], [3, 1, MOYEN], [6, 1, FORT], [10, 1, MOYEN], [12, 2, FORT]], // prettier-ignore
  [[4, 2, FORT], [7, 1, DOUX], [12, 2, FORT], [15, 1, DOUX]], // prettier-ignore
];

function plaques(n: number, des: Des, longueur: number): (Valeurs | null)[] {
  const pas = new Array<Valeurs | null>(PAS_A_L_ECRAN).fill(null);
  const rythme = modele(PLAQUES, n);
  const reponse = des.chance(0.5) ? des.parmi(PLAQUES) : rythme;
  for (let m = 0; m * MESURE < longueur; m++) {
    for (const [p, l, f] of m % 4 === 3 ? reponse : rythme) {
      const i = m * MESURE + p;
      if (i < longueur) pas[i] = { 'pas.duree': Math.min(l, longueur - i), 'pas.velocite': f };
    }
  }
  return pas;
}

// --- L'arpège ----------------------------------------------------------------------------------------------

const MARCHES: Liste<{ joue: Ligne; sens: number; octaves: number }> = [
  { joue: '#ooo#ooo#ooo#ooo', sens: SENS.monte, octaves: 2 },
  { joue: '#-o-#-oo#-o-#-oo', sens: SENS.allerRetour, octaves: 2 },
  { joue: '#oo#oo#oo#oo#-o-', sens: SENS.monte, octaves: 1 },
  { joue: '#o-o#-oo#o-o#-o-', sens: SENS.descend, octaves: 2 },
  { joue: '#--o--#--o--#-o-', sens: SENS.monte, octaves: 3 },
  { joue: '#+o+#+o+#+o+#+o+', sens: SENS.allerRetour, octaves: 1 },
  { joue: '--oo--oo--oo--oo', sens: SENS.monte, octaves: 2 },
  { joue: '#oo-#oo-#oo-#o#o', sens: SENS.descend, octaves: 3 },
];
const FORCE_DU_SIGNE: Readonly<Record<string, number>> = { '#': FORT, o: MOYEN, '+': DOUX };

function arpege(n: number, des: Des, longueur: number): { pas: (Valeurs | null)[]; motif: Valeurs } {
  const pas = new Array<Valeurs | null>(PAS_A_L_ECRAN).fill(null);
  const m = modele(MARCHES, n);
  // Un silence ou un accent de plus, le même à chaque mesure : cela reste un motif.
  const trou = des.chance(0.5) ? 1 + des.entier(MESURE - 1) : -1;
  for (let i = 0; i < longueur; i++) {
    const v = FORCE_DU_SIGNE[m.joue[i % MESURE] ?? '-'];
    if (v !== undefined && i % MESURE !== trou) pas[i] = { 'pas.velocite': v };
  }
  return { pas, motif: { 'motif.sens': m.sens, 'motif.octaves': m.octaves } };
}

// --- La mélodie --------------------------------------------------------------------------------------------

/** Des rythmes d'une mesure : (le pas, la durée). */
type Rythme = readonly (readonly [number, number])[];
const PHRASES: Liste<Rythme> = [
  [[0, 2], [3, 1], [6, 2], [8, 3], [12, 2], [14, 2]], // prettier-ignore
  [[0, 3], [3, 3], [6, 2], [8, 6]], // prettier-ignore
  [[0, 1], [2, 1], [4, 2], [7, 1], [8, 2], [11, 1], [12, 4]], // prettier-ignore
  [[2, 2], [4, 2], [6, 2], [8, 6]], // prettier-ignore
  [[0, 4], [4, 2], [6, 2], [8, 8]], // prettier-ignore
  [[0, 2], [2, 1], [3, 3], [6, 2], [10, 2], [12, 4]], // prettier-ignore
  [[4, 2], [6, 1], [7, 3], [10, 2], [12, 3]], // prettier-ignore
  [[0, 6], [6, 2], [8, 4], [12, 2], [14, 2]], // prettier-ignore
];
/** Ce qui répond à la phrase, mesure après mesure : elle-même (A), ou une autre (B). */
const FORMES: Liste<string> = ['AABA', 'ABAB', 'AAAB', 'ABAA'];

/** Ce que vaut une note de la gamme sous les accords que ce pas rencontrera. */
interface Couleur {
  /** La part des accords qui l'ont. */
  readonly dedans: number;
  /** La part des accords qu'elle heurte : ils ont, à un demi-ton, une note qui n'est pas de la gamme. */
  readonly heurte: number;
}

function melodie(g: GrilleDePiste, n: number, des: Des, longueur: number): (Valeurs | null)[] {
  const pas = new Array<Valeurs | null>(PAS_A_L_ECRAN).fill(null);
  const { partition: q, gamme, bas } = g;
  const deLaGamme = new Set(gamme.demiTons.map((d) => (d + gamme.tonique) % 12));
  // Un motif plus court que la progression passe sous plusieurs accords : la note leur va à tous, autant que possible.
  const tours = Math.max(Math.ceil((tempsDesAccords(g) * 4) / longueur), 1);
  const couleur = (i: number, e: number): Couleur => {
    const pc = noteDeLEchelon(gamme, e) % 12;
    let [dedans, heurte] = [0, 0];
    for (let t = 0; t < tours; t++) {
      const notes = q.accordA(((i + t * longueur) * NOIRE) / 4).notes.map((x) => x % 12);
      if (notes.includes(pc)) dedans++;
      else if (notes.some((x) => !deLaGamme.has(x) && [1, 11].includes((x - pc + 12) % 12))) heurte++;
    }
    return { dedans: dedans / tours, heurte: heurte / tours };
  };
  const echelons = Array.from({ length: HUIT }, (_, i) => bas + i);
  /** La note la plus proche de celle qu'on vise, qui sonne là. */
  const caler = (i: number, vise: number, forte: boolean, avant: number | null): number => {
    const note = (e: number): number => {
      const c = couleur(i, e);
      const saut = avant === null ? 0 : Math.max(Math.abs(e - avant) - 3, 0);
      const redite = e === avant ? 0.6 : 0;
      return (forte ? 12 : 1) * c.dedans - 14 * c.heurte - Math.abs(e - vise) - 1.5 * saut - redite;
    };
    return echelons.reduce((m, e) => (note(e) > note(m) ? e : m));
  };

  const a = modele(PHRASES, n);
  const b = des.parmi(PHRASES);
  const forme = des.parmi(FORMES);
  // Le dessin de chaque phrase : d'où elle part, et ses pas de l'une à l'autre.
  const dessiner = (r: Rythme): number[] => {
    let e = 1 + des.entier(5);
    const sens = des.chance(0.5) ? 1 : -1;
    return r.map((_, i) => {
      if (i > 0) e += (i < r.length / 2 ? sens : -sens) * des.entier(3) + (des.chance(0.2) ? sens : 0);
      e = Math.min(Math.max(e, 0), HUIT - 1);
      return e;
    });
  };
  const dessins = { A: dessiner(a), B: dessiner(b) };
  let avant: number | null = null;
  const mesures = Math.ceil(longueur / MESURE);
  for (let m = 0; m < mesures; m++) {
    const laquelle = forme[m % 4] === 'B' ? 'B' : 'A';
    const rythme = laquelle === 'A' ? a : b;
    for (const [j, [p, l]] of rythme.entries()) {
      const i = m * MESURE + p;
      if (i >= longueur) break;
      const forte = p % 4 === 0 || l >= 3 || j === 0 || j === rythme.length - 1;
      const e = caler(i, bas + (dessins[laquelle][j] ?? 0), forte, avant);
      avant = e;
      const force = p % 8 === 0 ? FORT : p % 4 === 0 || l >= 3 ? (des.chance(0.6) ? FORT : MOYEN) : MOYEN;
      const note = Math.min(Math.max(noteDeLEchelon(gamme, e) - q.plus, 0), 127);
      pas[i] = { 'pas.note': note, 'pas.duree': Math.min(l, longueur - i), 'pas.velocite': force };
    }
  }
  return pas;
}

// --- L'idée ------------------------------------------------------------------------------------------------

/** Ce que dure la progression, en temps. */
function tempsDesAccords(g: GrilleDePiste): number {
  const { reglages, accords } = g.projet.morceau;
  const n = valeurParmi(reglages, reglage('morceau.nb_accords'));
  return accords.slice(0, n).reduce((s, a) => s + valeurParmi(a, reglage('accord.duree')), 0);
}

/** La longueur que prend une idée : celle du motif, en mesures entières ; une mélodie couvre toute la progression. */
function longueurDe(g: GrilleDePiste): number {
  const mesures = [16, 32, 64];
  const visee = Math.max(g.longueur, g.genre === 'melodie' ? tempsDesAccords(g) * 4 : 0);
  return mesures.find((l) => l >= visee) ?? PAS_A_L_ECRAN;
}

/** L'idée de ce rang pour cette piste, à la place de son motif. Une opération, une annulation. */
export function idee(g: GrilleDePiste, n: number): Operation {
  const des = new Des(n * 16 + g.tranche);
  const longueur = longueurDe(g);
  const regler = (id: IdReglage, valeur: number): Operation => ({
    op: 'regler',
    adresse: { tranche: g.tranche, rang: 0, id },
    valeur,
  });
  let valeurs: (Valeurs | null)[];
  let motif: Valeurs = {};
  switch (g.genre) {
    case 'batterie':
      valeurs = batterie(n, des, longueur);
      break;
    case 'basse':
      valeurs = basse(n, des, longueur);
      break;
    case 'accords':
      valeurs = plaques(n, des, longueur);
      break;
    case 'arpege':
      ({ pas: valeurs, motif } = arpege(n, des, longueur));
      break;
    case 'melodie':
      valeurs = melodie(g, n, des, longueur);
  }
  // Au-delà du motif, rien ne joue : ce qui y dort y reste.
  const { actif } = g.ids;
  const pas = valeurs.map((v, i): Pas | null =>
    i % PAS_A_L_ECRAN >= longueur ? null : v === null ? PAS_VIDE : { reglages: { [actif]: 1, ...v }, verrous: {} },
  );
  const operations: Operation[] = [
    regler('motif.longueur', longueur),
    // L'arpège garde sa vitesse ; les autres idées s'écrivent en doubles croches.
    ...(g.genre === 'arpege' ? [] : [regler('motif.division', DOUBLE_CROCHE)]),
    ...(Object.entries(motif) as [IdReglage, number][]).map(([id, v]) => regler(id, v)),
  ];
  // Une ligne neuve se lit d'un bout à l'autre du motif : un fût qui avait sa longueur à lui reprend la sienne.
  for (let rang = 0; g.genre === 'batterie' && rang < NOMBRES.futs; rang++)
    if (!g.suitLeMotif(rang * PAS_A_L_ECRAN))
      operations.push({ op: 'regler', adresse: { tranche: g.tranche, rang, id: 'fut_jeu.longueur' }, valeur: 0 });
  for (let debut = 0; debut < pas.length; debut += PAS_A_L_ECRAN) {
    const suite = pas.slice(debut, debut + longueur).map((p) => p ?? PAS_VIDE);
    operations.push({ op: 'poser_pas', tranche: g.tranche, rang: debut, pas: suite });
  }
  return { op: 'ensemble', nom: 'pas', operations };
}

// --- Un fût seul -------------------------------------------------------------------------------------------

/** Ce que les styles donnent peu : de quoi changer aussi un tom, un clap, une ride. */
const DE_PLUS: Style = {
  [CLAP]: ['----#------+#---', '-------+----#---'],
  [TOM]: ['---o--o---o-----', '----------o-o-oo', '#-----o-----o---'],
  [RIDE]: ['#-+-#-+-#-+-#-+-', '--#---#---#---#-'],
  [OUVERT]: ['--o---o---o---oo'],
};

/** Une autre ligne pour ce fût, et lui seul, d'après les styles : sa longueur, son son et les autres fûts restent. Au bout
 * de ses lignes, les mêmes, décalées de deux doubles croches. null : il la joue déjà. */
export function ideeDuFut(g: GrilleDePiste, fut: number, n: number): Operation | null {
  if (g.genre !== 'batterie') return null;
  const lignes = [...new Set([...STYLES, DE_PLUS].flatMap((s) => s[fut] ?? []))].filter((l) => /[^-]/.test(l));
  const premiere = lignes[n % lignes.length];
  if (premiere === undefined) return null;
  const decale = 2 * Math.floor(n / lignes.length);
  const des = new Des(n * 16 + fut);
  // Une réponse à la mesure : la même, une frappe douce ou moyenne en moins ou plus douce.
  const reponse = [...premiere].map((s) => ('o+'.includes(s) && des.chance(0.3) ? (s === 'o' ? '+' : '-') : s));
  const longueur = g.longueurDe(fut);
  const pas = Array.from({ length: longueur }, (_, i): Pas => {
    // Les lignes sont en doubles croches ; un pas plus court, entre deux, se tait.
    const place = (i * MESURE) / g.colonnes;
    const ligne = Math.floor(place / MESURE) % 2 === 1 ? reponse : premiere;
    const v = Number.isInteger(place) ? SIGNES[ligne[(place + decale) % MESURE] ?? '-'] : undefined;
    return v === undefined ? PAS_VIDE : { reglages: { 'frappe.actif': 1, ...v }, verrous: {} };
  });
  const rang = fut * PAS_A_L_ECRAN;
  const memes = pas.every((p, i) => JSON.stringify(p) === JSON.stringify(g.pas[rang + i] ?? PAS_VIDE));
  return memes ? null : { op: 'poser_pas', tranche: g.tranche, rang, pas };
}
