// Les lois de la batterie dans la fenêtre du Mac (S805), sans écran ni moteur : la place des têtes, les temps numérotés,
// la forme d'une frappe, ce qu'on entend d'un kit, le témoin qui s'allume. Essayées par essais/unitaires/compose-batterie.

/** Devant une ligne : le nom du fût et son son, sa petite onde, M, S, son témoin. En unités. « NOM » tient le plus long
 * nom d'usine (« SHORT CRASH », 64 à la taille 1,25) ; sans le son, il ne reste que le nom du fût. */
export const [NOM, NOM_SEUL, ONDE, MS, TEMOIN] = [66, 34, 28, 20, 10] as const;
/** Ce qu'il faut garder à la grille, en unités, pour montrer l'onde, puis le son : l'onde part la première. */
const [GRILLE_AVEC_ONDE, GRILLE_AVEC_SON] = [256, 224] as const;

export interface Tetes {
  readonly son: boolean;
  readonly onde: boolean;
  /** Ce que prennent nom, son et onde : « M » commence là. */
  readonly nom: number;
  readonly ms: number;
  /** Le témoin, puis le bout : la grille commence à « l ». */
  readonly temoin: number;
  readonly l: number;
}

const tetesDe = (son: boolean, onde: boolean): Tetes => {
  const nom = (son ? NOM : NOM_SEUL) + (onde ? ONDE : 0);
  const temoin = nom + 2 * MS;
  return { son, onde, nom, ms: nom, temoin, l: temoin + TEMOIN };
};
/** Les têtes d'après la largeur de leur zone, témoins exceptés : ce que « tetes » avait choisi. */
export function tetesDans(zone: number): Tetes {
  const toute = tetesDe(true, true);
  if (zone >= toute.temoin) return toute;
  const sansOnde = tetesDe(true, false);
  return zone >= sansOnde.temoin ? sansOnde : tetesDe(false, false);
}
/** Les têtes d'une boîte de cette largeur : ce qu'elle a de place. M et S restent toujours. */
export function tetes(large: number): Tetes {
  const toute = tetesDe(true, true);
  if (large - toute.l >= GRILLE_AVEC_ONDE) return toute;
  const sansOnde = tetesDe(true, false);
  return large - sansOnde.l >= GRILLE_AVEC_SON ? sansOnde : tetesDe(false, false);
}

// --- Les temps -------------------------------------------------------------------------------------------------------

/** Combien de pas fait un temps, selon « motif.division » : 1/4, 1/8, 1/8 T, 1/16, 1/32. */
const PAS_PAR_TEMPS = [1, 2, 3, 4, 8] as const;
export const pasParTemps = (division: number): number => PAS_PAR_TEMPS[division] ?? 4;
const TEMPS_PAR_MESURE = 4;

export interface Repere {
  /** Le pas montré où il commence. */
  readonly k: number;
  /** De 1 à 4 dans sa mesure. */
  readonly temps: number;
  /** La mesure du motif, à partir de 1. */
  readonly mesure: number;
}
/** Les temps qui commencent dans ce qu'on montre : « n » pas, à partir du pas « de » du motif (la variation qu'on voit). */
export function reperes(n: number, de: number, parTemps: number): readonly Repere[] {
  const l: Repere[] = [];
  for (let k = 0; k < n; k++) {
    if ((de + k) % parTemps !== 0) continue;
    const temps = (de + k) / parTemps;
    l.push({ k, temps: (temps % TEMPS_PAR_MESURE) + 1, mesure: Math.floor(temps / TEMPS_PAR_MESURE) + 1 });
  }
  return l;
}

// --- Une frappe ------------------------------------------------------------------------------------------------------

/** Ce qui se dessine d'un coup : ce qu'en dit le moteur, et ce que l'app propose sans l'écrire. */
export interface Coup {
  /** De 1 à 127. */
  readonly force: number;
  /** Les frappes d'un roulement ; 1 : il ne roule pas. */
  readonly coups: number;
  /** Il ne joue pas toujours : une chance sous 100 %, ou une condition. */
  readonly hasard: boolean;
  /** Proposé, pas écrit : l'énergie, un fill, une idée. */
  readonly propose: boolean;
}
export interface FormeDeCoup {
  /** Le rayon d'un rond, et où est chacun, de part et d'autre du milieu de sa case. */
  readonly r: number;
  readonly places: readonly number[];
  /** Plein : ce qui est écrit. Proposé, il reste creux. */
  readonly plein: boolean;
  /** En tirets : proposé, ou pas à chaque fois. */
  readonly tirets: boolean;
}
/** Le plus gros rond d'une case large de « w » dans une ligne haute de « h ». */
export const rayonMax = (w: number, h: number): number => Math.min(7.8, h / 2 - 1.6, w / 2 - 0.6);
/** La force va du plus petit au plus grand rond : à 20 et au-dessous le plus petit, à 120 et au-dessus le plus grand. */
const [DOUCE, FORTE, PART_DU_PETIT] = [20, 120, 0.34] as const;
export function rayonDe(force: number, w: number, h: number): number {
  const max = Math.max(rayonMax(w, h), 1.6);
  const part = Math.min(Math.max((force - DOUCE) / (FORTE - DOUCE), 0), 1);
  return Math.max(1.2, max * (PART_DU_PETIT + (1 - PART_DU_PETIT) * part));
}
/** Un roulement : un rond par frappe, côte à côte, aussi large qu'une case le permet. */
export function formeDe(x: Coup, w: number, h: number): FormeDeCoup {
  const R = rayonDe(x.force, w, h);
  const n = Math.max(Math.round(x.coups), 1);
  const plein = !x.propose;
  const tirets = x.propose || x.hasard;
  if (n === 1) return { r: R, places: [0], plein, tirets };
  const large = Math.min(2.4 * R, w - 0.8);
  const ecart = large / n;
  const r = Math.max(0.8, Math.min(R * 0.6, ecart * 0.46));
  return { r, places: Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * ecart), plein, tirets };
}

// --- Ce qu'on entend -------------------------------------------------------------------------------------------------

/** Quels fûts d'un kit s'entendent : un fût écouté seul l'emporte sur un fût coupé. */
export function seEntendent(muets: readonly boolean[], seuls: readonly boolean[]): readonly boolean[] {
  const un = seuls.includes(true);
  return muets.map((muet, f) => (un ? seuls[f] === true : !muet));
}

// --- Le témoin -------------------------------------------------------------------------------------------------------

/** Ce qu'on retient d'un fût pour voir venir sa frappe. */
export interface Temoin {
  vu: number;
  sommet: number;
}
/** Sous cela, rien ne sonne (la rangée de diodes commence à −48 dB). */
const BAS = -48;
/** Une montée de plus d'un dB : une frappe. Elle s'éteint après huit dB de descente, soit 0,2 s. */
const [MONTEE, DESCENTE] = [1, 8] as const;
/** De 0 (éteint) à 1 : le niveau que dit le moteur, « db », ne redescend qu'entre deux frappes. */
export function eclat(t: Temoin, db: number): number {
  if (!(db > BAS)) {
    t.vu = t.sommet = BAS;
    return 0;
  }
  if (db > t.vu + MONTEE) t.sommet = db;
  t.vu = db;
  return Math.min(Math.max(1 - (t.sommet - db) / DESCENTE, 0), 1);
}
