// Les lois de la forme, portées de la maquette : la partie d'après, et qui y joue. Une partie y avait un nom et une
// énergie de 0 à 100 ; une scène a un cycle et des pistes. L'énergie d'une scène est donc la part de ses pistes qui
// jouent, et son nom, quand il ne dit rien, se devine d'après la suite de ces parts.
import { SORTES, type Sorte } from '../projet';
import { borne } from './gamme';

export const PARTIES = ['INTRO', 'VERSE', 'BUILD', 'DROP', 'BREAK', 'RISE', 'PEAK', 'OUTRO'] as const;
export type NomDePartie = (typeof PARTIES)[number];

export interface Partie {
  readonly nom: NomDePartie;
  /** De 0 à 100. */
  readonly energie: number;
}
export interface PartieMesuree extends Partie {
  readonly mesures: number;
}

const APRES: Readonly<Record<NomDePartie, NomDePartie | null>> = {
  INTRO: 'VERSE',
  VERSE: 'BUILD',
  BUILD: 'DROP',
  DROP: 'BREAK',
  BREAK: 'RISE',
  RISE: 'PEAK',
  PEAK: 'OUTRO',
  OUTRO: null,
};
/** Ce que dure d'office chaque partie, et son énergie. */
export const MODELES: Readonly<Record<NomDePartie, readonly [mesures: number, energie: number]>> = {
  INTRO: [8, 25],
  VERSE: [16, 45],
  BUILD: [8, 70],
  DROP: [16, 100],
  BREAK: [8, 30],
  RISE: [8, 70],
  PEAK: [16, 100],
  OUTRO: [8, 25],
};

/** La partie d'après, d'après la dernière : ce qui a monté redescend, ce qui s'est vidé remonte. null : c'est fini. */
export function partieSuivante(parties: readonly Partie[]): PartieMesuree | null {
  const derniere = parties.at(-1);
  const nom = derniere === undefined ? 'INTRO' : APRES[derniere.nom];
  if (nom === null) return null;
  const [mesures, energie] = MODELES[nom];
  return { nom, mesures, energie };
}

const DOUCES: readonly NomDePartie[] = ['INTRO', 'BREAK', 'OUTRO'];
const estDouce = (nom: NomDePartie): boolean => DOUCES.includes(nom);

/** Dans quel ordre les rôles entrent, selon ce qu'est la partie. */
function roles(nom: NomDePartie): readonly Sorte[] {
  if (estDouce(nom)) return ['accords', 'melodie', 'arpege', 'batterie', 'basse'];
  if (monte({ nom })) return ['batterie', 'accords', 'arpege', 'basse', 'melodie'];
  return ['batterie', 'basse', 'accords', 'melodie', 'arpege'];
}

/** Dans quel ordre ces pistes entrent (leurs rangs) : une de chaque rôle, puis les secondes. */
export function ordreDesPistes(nom: NomDePartie, pistes: readonly Sorte[]): readonly number[] {
  const parRole = roles(nom).map((r) => pistes.flatMap((s, i) => (s === r ? [i] : [])));
  return pistes.flatMap((_, tour) => parRole.flatMap((l) => l[tour] ?? []));
}

/** Qui joue : de l'énergie qu'elle a, et de ce qu'est la partie. Sur les cinq pistes de la maquette, comme elle. */
export function quiJoue({ nom, energie }: Partie, pistes: readonly Sorte[] = SORTES): readonly boolean[] {
  const n = borne(Math.ceil((energie * pistes.length) / 100), 1, pistes.length);
  const jouent = new Set(ordreDesPistes(nom, pistes).slice(0, n));
  return pistes.map((_, i) => jouent.has(i));
}

/** Ce qu'elle laisse passer de lumière, de 0 à 1 : la maquette en ouvrait ses filtres. */
export const clarte = ({ nom, energie }: Partie): number =>
  estDouce(nom) ? 0.38 + 0.62 * (energie / 100) : 0.62 + 0.38 * (energie / 100);
/** Mène-t-elle à une partie pleine ? */
export const monte = ({ nom }: Pick<Partie, 'nom'>): boolean => nom === 'BUILD' || nom === 'RISE';

/** Ce qu'on sait d'une scène : comment on l'a nommée, et la part de ses pistes qui jouent, de 0 à 100. */
export interface SceneLue {
  readonly nom: string;
  readonly energie: number;
}
const PLEINE = 90;
const MOITIE = 50;

function deviner(energie: number, avant: Partie | undefined, videe: boolean): NomDePartie {
  if (energie >= PLEINE) return videe ? 'PEAK' : 'DROP';
  if (avant === undefined) return energie <= MOITIE ? 'INTRO' : 'VERSE';
  if (energie === avant.energie) return avant.nom;
  if (energie < avant.energie) return avant.nom === 'PEAK' ? 'OUTRO' : 'BREAK';
  return avant.nom === 'INTRO' ? 'VERSE' : avant.nom === 'BREAK' ? 'RISE' : 'BUILD';
}

/** Ce que sont ces scènes : le nom qu'on leur a donné s'il en est un (« Drop », « Verse 2 »), sinon ce que dit leur
 * énergie après celle d'avant. */
export function lesParties(scenes: readonly SceneLue[]): readonly Partie[] {
  const l: Partie[] = [];
  for (const { nom, energie } of scenes) {
    const ecrit = nom.trim().toUpperCase().replace(/\s*\d+$/, ''); // prettier-ignore
    const connu = PARTIES.find((x) => x === ecrit);
    const videe = l.some((x) => x.nom === 'BREAK');
    l.push({ nom: connu ?? deviner(energie, l.at(-1), videe), energie });
  }
  return l;
}
