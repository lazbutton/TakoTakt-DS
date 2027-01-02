// Un réglage sur sa ligne : son mot, sa valeur en grand et son unité, sa jauge à la teinte du bras, les deux bouts de sa
// course et ce qu'il vaut en musique. C'est la case de l'iPhone (../../../bras/sound/case.ts), sous la souris : la tirer
// règle, la molette la tourne, cliquer son mot choisit (LE cadre), cliquer son nombre ouvre le champ où le taper,
// double-cliquer son mot remet.
//
// Ce que la ligne a de plus que la case (valeur.ts, course.ts) n'est là que pour un réglage qui se touche : ce qui ne se
// fait que dessiner (« dessinerUneLigne ») garde son mot, sa valeur et sa jauge.
import type { Toile } from '../../../bras/toile';
import type { Contexte, Geste } from '../../page';
import {
  BLANC,
  cadre,
  CLAIR,
  coupe,
  ETEINT,
  FAIBLE,
  grain,
  largeurMot,
  largeurNombre,
  lib,
  MOT,
  mot,
  nombre,
  trait,
  type Teinte,
} from '../../traits';
import { bureau } from '../../etat.svelte';
import { onTape, poserLeChamp, seTape, taperCela, taperLa } from '../../taper';
import { courseDe, type Course } from './course';
import { ouVa, type Case, type Groupe, type Montre } from './groupe';
import { cliquer, remettre, tirer } from './mener';
import { ceQueDitLeMoteur } from './regard.svelte';
import { valeurMontree, type EnMusique, type Valeur } from './valeur';

/** Une ligne : quatre font la largeur du panneau, une marge de chaque côté comprise. */
export const LARGEUR = 62;
/** Ce que prennent le mot, la valeur, la jauge et ce qu'il y a dessous. */
export const HAUTEUR = 40;
/** Dans cette hauteur : sa valeur, sa jauge, ses bornes. */
const [MOT_EN_HAUT, VALEUR, BORNES] = [1.9, 10.8, 33.2] as const;
export const JAUGE = 29.5;
/** La taille d'un nombre, au plus : il laisse au mot et à la jauge l'air qu'ils demandent. */
const ZOOM = 1.75;
/** D'un rang à l'autre. */
export const RANG = 48;
/** Au-delà, la jauge d'un choix est celle d'un nombre. */
const SEGMENTS = 8;

export interface OptionsDeLigne {
  readonly teinte: Teinte | null;
  readonly l?: number;
  readonly h?: number;
}

/** Pose ce réglage dans la case dont le coin est en (x, y). */
export function poserUneLigne(X: Contexte, x: number, y: number, m: Montre, g: Groupe, o: OptionsDeLigne): void {
  const { l = LARGEUR, h = RANG } = o;
  const haut = y + (h - HAUTEUR) / 2;
  poser(
    X,
    x,
    haut,
    l,
    m,
    m.vain ? null : o.teinte,
    valeurMontree(g, m),
    saCourse(X, m),
    Math.min((h - HAUTEUR) / 2, 2.5),
  );
  // Ce qui ne ferait rien ne se touche pas.
  if (m.vain) return;
  const { id } = m;
  const surLeNombre = (a: Geste): boolean => seTape(m) && a.y >= haut + VALEUR - 1 && a.y < haut + JAUGE - 2;
  const choisir = (): void => void (bureau.croix = id);
  X.cible(x, y, l, h, {
    nom: `réglage ${id}`,
    curseur: 'ew-resize',
    // Le filet du survol ferait un second cadre autour du sien.
    nue: bureau.croix === id,
    molette: true,
    faire: (a) => {
      if (!surLeNombre(a)) return cliquer(g, id, a.numero);
      choisir();
      taperLa(g, id);
    },
    // Un choix avance à chaque clic : deux clics vifs ne sont pas un double, ils avancent deux fois. Sur son nombre, le
    // second clic est dans le champ : il reste ouvert.
    ...(m.choix === null ? { double: (a) => (surLeNombre(a) ? void taperLa(g, id) : remettre(g, id, a.numero)) } : {}),
    glisser: (d, _, a) => tirer(g, id, d, a.numero),
    ...taperCela(g, m),
  });
}
/** Ce que disent les LFO ne se lit que pour ce qu'ils mènent : sinon tout le panneau se redessinerait chaque fois qu'ils le
 * disent. */
function saCourse(X: Contexte, m: Montre): Course | null {
  if (m.vain || m.choix !== null) return null;
  const la = courseDe(m.projet, m.adresse, null);
  return la === null || !X.joue ? la : courseDe(m.projet, m.adresse, ceQueDitLeMoteur(m.adresse.tranche));
}
/** Des réglages par rangs de quatre (de cinq : Groupe.cinq), « rang » unités l'un sous l'autre. */
export function poserLesLignes(
  X: Contexte,
  x: number,
  y: number,
  cases: readonly Case[],
  g: Groupe,
  o: OptionsDeLigne,
): void {
  const { l = LARGEUR, h = RANG } = o;
  for (const [i, m] of cases.entries()) {
    const { rang, colonne, part } = ouVa(i, g.cinq);
    if (m !== null) poserUneLigne(X, x + colonne * l * part, y + rang * h, m, g, { ...o, l: l * part });
  }
}

/** Ce qu'il en faut pour le dessiner : un réglage qui n'est pas du morceau (VARY, dans la banque) a sa ligne aussi. */
export type Ligne = Pick<Montre, 'id' | 'nom' | 'choix' | 'place' | 'centre' | 'dit' | 'vain'>;
/** Son mot, sa valeur, sa jauge, son cadre s'il est choisi ; sans rien qui se touche. « y » : son haut, il en prend HAUTEUR. */
export function dessinerUneLigne(X: Contexte, x: number, y: number, l: number, m: Ligne, teinte: Teinte | null): void {
  poser(X, x, y, l, m, teinte, null, null, 2.5);
}
function poser(
  { E }: Contexte,
  x: number,
  y: number,
  l: number,
  m: Ligne,
  teinte: Teinte | null,
  plus: Valeur | null,
  course: Course | null,
  air: number,
): void {
  const cx = x + l / 2;
  const la = bureau.croix === m.id;
  const encre = m.vain ? FAIBLE : BLANC;
  // LE cadre prend l'air qui le sépare du rang d'après, sans le toucher.
  if (la) cadre(E, x + 1, y - air, l - 2, HAUTEUR + 2 * air);
  const large = l - 8;
  const zn = largeurMot(m.nom, 1.5) <= large ? 1.5 : 1.25;
  lib(E, cx, y + MOT_EN_HAUT, coupe(m.nom, large, zn), { n: la ? BLANC : m.vain ? ETEINT : MOT, a: 'c', z: zn });
  if (onTape(m.id)) return poserLeChamp(E, x, y, l);
  const dit = plus?.nombre ?? m.dit;
  const unite = plus?.unite ?? '';
  if (unite !== '' || largeurNombre(dit) <= large) nombreEtUnite(E, cx, y + VALEUR, dit, unite, l, encre);
  else {
    const z = [2, 1.5].find((k) => largeurMot(dit, k) <= large) ?? 1.25;
    mot(E, cx, y + VALEUR + 4.5 * ZOOM - 2.5 * z, coupe(dit, large, z), { n: encre, a: 'c', z });
  }
  const [a, b, yj] = [x + 9, x + l - 9, y + JAUGE];
  const jauge = (de: number, vers: number, n: number, gras: number, sienne: Teinte | null): void =>
    trait(E, [[de, yj], [vers, yj]], n, { gras, teinte: sienne }); // prettier-ignore
  if (m.choix !== null && m.choix <= SEGMENTS) {
    const pas = (b - a) / m.choix;
    for (let i = 0; i < m.choix; i++) {
      const ici = i === m.place;
      jauge(a + i * pas + 1, a + (i + 1) * pas - 1, ici ? encre : ETEINT, ici ? 0.9 : 0.6, ici ? teinte : null);
    }
    return;
  }
  const surLaJauge = (place: number): number => a + (b - a) * place;
  const t = m.choix === null ? m.place : m.place / (m.choix - 1);
  const [de, v] = [surLaJauge(m.centre), surLaJauge(t)];
  // D'où à où il va quand quelque chose le mène : un trait plus large, sous le sien.
  if (course !== null) jauge(surLaJauge(course.de), surLaJauge(course.a), COURSE, 2.6, teinte);
  jauge(a, b, ETEINT, 0.6, null);
  if (Math.abs(v - de) > 1) jauge(de, v, encre, 0.9, teinte);
  trait(E, [[v, yj - 2], [v, yj + 1]], encre, { gras: 0.9 }); // prettier-ignore
  if (course !== null && course.ici !== null) grain(E, surLaJauge(course.ici), yj, BLANC, 1.7, teinte);
  if (plus === null) return;
  // Un cran là où il se repose.
  const repos = surLaJauge(plus.repos);
  trait(E, [[repos, yj + 1.2], [repos, yj + 2.7]], CLAIR, { gras: 0.7 }); // prettier-ignore
  sousLaJauge(E, x, y + BORNES, l, plus);
}

/** Le gris de la course. */
const COURSE = 4;
/** Entre un nombre et son unité ; entre deux mots sous la jauge ; d'eux au bord de la case. */
const [ECART, AIR, BORD, AU_MOINS] = [3, 5, 6.5, 5] as const;
const PETIT = 1;
/** Le gris des bornes : si petites, celui d'un mot éteint ne se lirait plus. */
const BOUTS = 6;

/** Un nombre, et son unité plus petite sur la même ligne de pied : les deux ensemble au milieu de la case. */
function nombreEtUnite(E: Toile, cx: number, y: number, s: string, unite: string, l: number, n: number): void {
  const zu = [1.5, 1.25].find((k) => largeurMot(unite, k) <= l / 4) ?? PETIT;
  const lu = unite === '' ? 0 : largeurMot(unite, zu) + ECART;
  const z = Math.min(ZOOM, (2 * (l - (unite === '' ? 12 : 8) - lu)) / largeurNombre(s));
  const ln = largeurNombre(s, 2, z);
  const g = cx - (ln + lu) / 2;
  const pied = y + 4.5 * (ZOOM + z);
  nombre(E, g, pied - 9 * z, s, { n, z });
  if (unite !== '') lib(E, g + ln + ECART, pied - 5 * zu, unite, { n: n === BLANC ? MOT : n, z: zu });
}

/** Le plus bas et le plus haut aux deux bouts ; entre eux, ce qu'il vaut en musique, de la façon la plus claire qui tienne. */
function sousLaJauge(E: Toile, x: number, y: number, l: number, { bornes, musique }: Valeur): void {
  const [bas, haut] = bornes.map((s) => largeurMot(s, PETIT)) as [number, number];
  const bord = bas + haut + AIR <= l - 2 * BORD ? BORD : AU_MOINS;
  const [g, d] = [x + bord, x + l - bord];
  const bouts = bas + haut + AIR <= d - g;
  if (bouts) {
    lib(E, g, y, bornes[0], { n: BOUTS, z: PETIT });
    lib(E, d, y, bornes[1], { n: BOUTS, a: 'd', z: PETIT });
  }
  if (musique === null) return;
  const [de, a] = bouts ? [g + bas + AIR, d - haut - AIR] : [g, d];
  poserEnMusique(E, x + l / 2, de, a, y, musique);
}
/** « À peu près » : deux vagues, que les lettres n'ont pas. */
const VAGUE = 6;
const CRETES = [0.5, -0.5, 0, 0.5, -0.5] as const;
function poserEnMusique(E: Toile, cx: number, de: number, a: number, y: number, { dits, presque }: EnMusique): void {
  const avant = presque ? VAGUE + 2 : 0;
  const s = dits.find((m) => largeurMot(m, PETIT) + avant <= a - de);
  if (s === undefined) return;
  const w = largeurMot(s, PETIT) + avant;
  // Au milieu de la case ; poussé par une borne plus longue que l'autre.
  const g = Math.min(Math.max(cx - w / 2, de), a - w);
  if (presque)
    for (const k of [1.4, 3.6])
      trait(E, CRETES.map((c, i) => [g + (i * VAGUE) / 4, y + k + c]), CLAIR, { gras: 0.6 }); // prettier-ignore
  lib(E, g + avant, y, s, { n: CLAIR, z: PETIT });
}
