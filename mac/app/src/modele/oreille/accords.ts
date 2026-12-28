// Les lois des accords, portées de la maquette : la tension d'un accord, celui qui irait mieux. Elle avait sept accords
// d'un ton mineur ; ici, n'importe quel accord du registre, dans n'importe laquelle des sept gammes, vu de sa tonique.
// En mineur, sur les siens, elles rendent ce qu'elle rend.
import { INTERVALLES, mod, type Gamme } from './gamme';

/** Un accord comme le projet l'écrit : les rangs de « accord.fondamentale » et de « accord.qualite ». */
export interface Accord {
  readonly fondamentale: number;
  readonly qualite: number;
}

/** Le même, vu de la tonique : ses notes comptées depuis elle, en demi-tons. */
interface Vu {
  /** Le degré de sa fondamentale, de 0 à 6 ; null : elle est hors de la gamme. */
  readonly r: number | null;
  readonly fond: number;
  readonly triade: readonly number[];
  readonly mineur: boolean;
  /** Une tierce majeure et une septième mineure : il veut rentrer. */
  readonly dominante: boolean;
}

/** Les rangs de « accord.qualite » dont ces lois se servent. */
const Q = { majeur: 0, mineur: 1, sept: 2, majeurSept: 3, mineurSept: 4, neuf: 14, mineurNeuf: 15 } as const;

function voir(g: Gamme, { fondamentale, qualite }: Accord): Vu {
  const iv = INTERVALLES[qualite] ?? [];
  const fond = mod(fondamentale - g.tonique, 12);
  const r = g.demiTons.indexOf(fond);
  return {
    r: r < 0 ? null : r,
    fond,
    // Une quinte à vide n'a que deux notes : sa fondamentale compte deux fois.
    triade: [0, 1, 2].map((i) => mod(fond + (iv[i] ?? 0), 12)),
    mineur: iv[1] === 3,
    dominante: iv.includes(4) && iv.includes(10),
  };
}

const notesDe = (a: Vu): readonly number[] => (a.dominante ? [...a.triade, mod(a.fond + 10, 12)] : a.triade);
const pareils = (a: Vu, b: Vu): boolean => a.dominante === b.dominante && a.triade.join() === b.triade.join();

function tensionDe(g: Gamme, a: Vu): number {
  const chez = [0, g.demiTons[2] ?? 4, g.demiTons[4] ?? 7];
  if (a.fond === 0 && !a.dominante && a.triade.every((x) => chez.includes(x))) return 0;
  const c = notesDe(a);
  const perdu = 3 - chez.filter((x) => c.includes(x)).length;
  // Deux accords à égalité se départagent : l'arc ne les tire pas pareil.
  const plus = a.r === 4 && a.mineur ? 0.08 : a.r === 2 ? 0.05 : 0;
  return Math.min(1, (perdu + (c.includes(11) ? 1 : 0) + (a.dominante ? 1 : 0)) / 4 + plus);
}

/** De 0, la maison, à 1 : ce qu'un accord a perdu de la tonique, plus la sensible et la septième, qui veulent rentrer. */
export const tension = (g: Gamme, a: Accord): number => tensionDe(g, voir(g, a));

/** L'ordre de la maquette : à valeur égale, le premier l'emporte. Les degrés 1 et 6 n'y étaient pas tous. */
const DEGRES = [0, 5, 2, 3, 4, 1, 6];

/**
 * Les accords de cette gamme : ceux de ses degrés qui ont une vraie quinte, puis la vraie dominante, avec sa sensible.
 * @param riches avec leur septième ou leur neuvième, quand elle est dans la gamme
 */
export function accordsDeLaGamme(g: Gamme, riches: boolean): readonly Accord[] {
  const monte = (r: number, de: number): number => mod((g.demiTons[(r + de) % 7] ?? 0) - (g.demiTons[r] ?? 0), 12);
  const accords = DEGRES.flatMap((r): Accord[] => {
    if (monte(r, 4) !== 7) return [];
    const mineur = monte(r, 2) === 3;
    const [septieme, neuvieme] = [monte(r, 6), monte(r, 1) === 2];
    const nu = mineur ? Q.mineur : Q.majeur;
    let riche: number = nu;
    if (mineur) riche = septieme === 10 ? Q.mineurSept : neuvieme ? Q.mineurNeuf : nu;
    // Une septième mineure en ferait une dominante : il n'y en a qu'une, la vraie.
    else if (septieme === 11 && r !== 2) riche = Q.majeurSept;
    else if (neuvieme) riche = Q.neuf;
    return [{ fondamentale: mod(g.tonique + (g.demiTons[r] ?? 0), 12), qualite: riches ? riche : nu }];
  });
  return [...accords, { fondamentale: mod(g.tonique + 7, 12), qualite: Q.sept }];
}

/** De combien de demi-tons les voix bougent, au plus court. */
function trajet(a: Vu, b: Vu): number {
  let r = 99;
  for (let s = 0; s < 3; s++) {
    const somme = a.triade.reduce((q, c, i) => {
      const d = mod((b.triade[(i + s) % 3] ?? 0) - c, 12);
      return q + Math.min(d, 12 - d);
    }, 0);
    r = Math.min(r, somme);
  }
  return r;
}

/** Ce que vaut un accord juste avant la tonique, par degré. Ceux du mineur sont de la maquette ; le deuxième degré, et
 * une dominante majeure sans septième, sont d'ici. */
function rentre(a: Vu): number {
  if (a.r === 4) return a.dominante ? 1 : a.mineur ? 0.6 : 0.85;
  return a.r === null ? 0 : ([0, 0.45, 0.1, 0.55, 0, 0.35, 0.72][a.r] ?? 0);
}
/** Une quinte plus bas : le pas le plus naturel d'un accord à l'autre. */
const descendDUneQuinte = (a: Vu, apres: Vu): boolean =>
  a.r === null || apres.r === null ? mod(a.fond - apres.fond, 12) === 7 : mod(a.r - apres.r, 7) === 4;

/** Une note de la mélodie sous l'accord : sa distance à la tonique (de 0 à 11), et combien elle dure. */
export interface Chantee {
  readonly c: number;
  readonly l: number;
}

/** Ce que vaut un accord à cette place : il bouge peu, il porte la mélodie, et il mène à celui qui suit. */
function valeur(a: Vu, avant: Vu, apres: Vu, place: number, notes: readonly Chantee[], relevee: boolean): number {
  if (pareils(a, avant) || pareils(a, apres)) return -1;
  const c = notesDe(a);
  const chantee = (q: Chantee): number => (relevee && a.dominante && q.c === 10 ? 11 : q.c);
  const porte =
    notes.length > 0
      ? notes.reduce((s, q) => s + (c.includes(chantee(q)) ? q.l : 0), 0) / notes.reduce((s, q) => s + q.l, 0)
      : 0.5;
  const mene = apres.fond === 0 ? rentre(a) : descendDUneQuinte(a, apres) ? 0.75 : 0.5;
  return (
    0.3 * (1 - (trajet(avant, a) + trajet(a, apres)) / 14) +
    0.2 * porte +
    0.4 * mene +
    (place === 0 && a.r === 0 ? 0.6 : 0)
  );
}

/**
 * L'accord à essayer à la place « k », s'il est nettement meilleur ; sinon rien.
 * @param relevee la septième de la mélodie monte à la sensible sous la dominante. C'est ce que joue la maquette ; le
 *   moteur, lui, joue les notes écrites : le projet n'en compte pas.
 */
export function mieux(
  g: Gamme,
  suite: readonly Accord[],
  k: number,
  notes: readonly Chantee[],
  { riches = false, relevee = false }: { readonly riches?: boolean; readonly relevee?: boolean } = {},
): Accord | null {
  const vus = suite.map((a) => voir(g, a));
  const [avant, la, apres] = [vus[mod(k - 1, vus.length)], vus[k], vus[(k + 1) % vus.length]];
  // Un accord seul n'a personne à qui mener.
  if (vus.length < 2 || avant === undefined || la === undefined || apres === undefined) return null;
  const vaut = (a: Vu): number => valeur(a, avant, apres, k, notes, relevee);
  const premier = accordsDeLaGamme(g, riches)
    .map((accord) => ({ accord, vu: voir(g, accord) }))
    .map((x) => ({ ...x, v: vaut(x.vu) }))
    .sort((x, y) => y.v - x.v)[0];
  if (premier === undefined || pareils(premier.vu, la)) return null;
  return premier.v > vaut(la) + 0.06 ? premier.accord : null;
}
