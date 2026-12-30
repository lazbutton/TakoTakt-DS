// Les pistes d'un projet : leur place, leur sorte, leur nom, leur teinte. Des lectures ; ce qui les change est dans
// operations.ts.
//
// Une place, une tranche. La place d'une piste va de 1 à 8 : c'est ce que comptent l'écran et les contrôleurs, et elle
// change quand on déplace la piste. Sa tranche est son adresse dans le moteur (0 à 3 puis 8, 9 et 10 pour un
// instrument ou un kit de plus, 4 pour la batterie) : elle ne change pas tant que la piste vit.
import { FUTS, NOMBRES, reglage, reglageNomme, TRANCHES, type IdReglage } from '../gen/registre';
import {
  BATTERIE,
  DE_LA_SORTE,
  estUnKit,
  reglageVise,
  TRANCHES_DE_PISTE,
  valeurParmi,
  type Pas,
  type Piste,
  type Projet,
  type Sorte,
  PAS_PAR_MOITIE,
} from './projet';

/** Les teintes qu'une piste peut prendre : des noms de teintes.css, dans l'ordre où l'écran les propose. */
export const TEINTES_DE_PISTE = ['rose', 'bleu', 'vert', 'violet', 'cyan', 'ambre', 'menthe', 'lilas'] as const;
export type TeinteDePiste = (typeof TEINTES_DE_PISTE)[number];

export const estUneTeinte = (teinte: string): teinte is TeinteDePiste => TEINTES_DE_PISTE.some((t) => t === teinte);

/** Une piste, et où elle est. */
export interface PistePlacee {
  /** De 1 à 8. */
  readonly place: number;
  readonly tranche: number;
  readonly piste: Piste;
}

/** Les pistes dans l'ordre de leurs places. */
export const lesPistes = (p: Projet): readonly PistePlacee[] =>
  p.places.flatMap((tranche, i) => {
    const piste = p.pistes[tranche];
    return piste === undefined ? [] : [{ place: i + 1, tranche, piste }];
  });

/** Y a-t-il une piste à cette tranche ? */
export const aUnePiste = (p: Projet, tranche: number): boolean => p.pistes[tranche] !== undefined;

/** La place d'une tranche, de 1 à 8 ; null : aucune piste n'y est. */
export function placeDeLaTranche(p: Projet, tranche: number): number | null {
  const i = p.places.indexOf(tranche);
  return i < 0 ? null : i + 1;
}

/** La tranche de la piste à cette place, de 1 à 8 ; null : la place est libre. */
export const trancheALaPlace = (p: Projet, place: number): number | null => p.places[place - 1] ?? null;

/** Y a-t-il un kit à cette tranche : la batterie, ou une autre piste qui en est un ? */
export const aUnKit = (p: Projet, tranche: number): boolean =>
  aUnePiste(p, tranche) && estUnKit(tranche, p.pistes[tranche]);

/** La tranche que prend une piste de plus de cette sorte (ajouter_piste, dupliquer_piste) ; null : il n'y a plus de
 * place pour elle. Un kit prend celle de la batterie tant qu'elle est libre, puis celles des instruments : autant de kits
 * que de pistes. */
export function tranchePour(p: Projet, sorte: Sorte): number | null {
  const instruments = TRANCHES_DE_PISTE.filter((t) => t !== BATTERIE);
  const siennes = sorte === 'batterie' ? [BATTERIE, ...instruments] : instruments;
  return siennes.find((t) => !aUnePiste(p, t)) ?? null;
}

/** Le réglage que vise un fil ou un verrou de cette piste, d'après ce qu'elle est dans ce projet : un kit a des fûts, un
 * instrument son son. null : il ne peut pas l'être. */
export const viseSurLaPiste = (
  p: Projet,
  tranche: number,
  cible: string,
  par: 'fil' | 'verrou',
): ReturnType<typeof reglageVise> => reglageVise(cible, tranche, par, estUnKit(tranche, p.pistes[tranche]));

/** Les choix de motif.sens. */
const ACCORD = 4;
const JOUE = 5;

/** La sorte d'une piste : un kit, ou ce que dit son motif ; null : il n'y a pas de piste à cette tranche. */
export function sorteDe(p: Projet, tranche: number): Sorte | null {
  const piste = p.pistes[tranche];
  if (piste === undefined) return null;
  if (estUnKit(tranche, piste)) return 'batterie';
  // Sans les accords, elle joue la note de ses pas, quel que soit son sens.
  if (valeurParmi(piste.motif, reglage('motif.suit')) === 0) return 'melodie';
  const sens = valeurParmi(piste.motif, reglage('motif.sens'));
  return sens === JOUE ? 'basse' : sens === ACCORD ? 'accords' : 'arpege';
}

/** Le nom à montrer d'une piste : le sien, sinon celui de sa sorte ; vide : il n'y a pas de piste. */
export function nomDeLaPiste(p: Projet, tranche: number): string {
  const sorte = sorteDe(p, tranche);
  return sorte === null ? '' : p.pistes[tranche]?.nom || DE_LA_SORTE[sorte].nom;
}

/** La teinte à montrer d'une piste : la sienne si cette version la connaît, sinon celle de sa sorte ; null : il n'y a
 * pas de piste. */
export function teinteDeLaPiste(p: Projet, tranche: number): TeinteDePiste | null {
  const sorte = sorteDe(p, tranche);
  if (sorte === null) return null;
  const sienne = p.pistes[tranche]?.teinte ?? '';
  if (estUneTeinte(sienne)) return sienne;
  const { teinte } = DE_LA_SORTE[sorte];
  return estUneTeinte(teinte) ? teinte : TEINTES_DE_PISTE[0];
}

/** « Basse », ou « Basse 2 » s'il y a déjà une Basse. « Basse 2 » recopiée donne « Basse 3 », pas « Basse 2 2 ». */
export function nomLibre(p: Projet, nom: string): string {
  const pris = new Set(lesPistes(p).map((x) => nomDeLaPiste(p, x.tranche)));
  if (!pris.has(nom)) return nom;
  const base = nom.replace(/ [2-9]$/, '');
  let n = 2;
  while (pris.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

/** Cette teinte si aucune piste ne la porte, sinon la première libre ; celles qui ne sont à aucune sorte d'abord. */
export function teinteLibre(p: Projet, voulue: TeinteDePiste): TeinteDePiste {
  const prises = new Set(lesPistes(p).map((x) => teinteDeLaPiste(p, x.tranche)));
  const desSortes = new Set(Object.values(DE_LA_SORTE).map((s) => s.teinte));
  const ordre = [
    voulue,
    ...TEINTES_DE_PISTE.filter((t) => !desSortes.has(t)),
    ...TEINTES_DE_PISTE.filter((t) => desSortes.has(t)),
  ];
  return ordre.find((t) => !prises.has(t)) ?? voulue;
}

/** Le réglage par lequel une scène dit si cette piste y joue ; null : le registre n'en a pas (encore). */
export function reglageDeScene(tranche: number): IdReglage | null {
  const id = TRANCHES.find((t) => t.n === tranche && t.sorte === 'piste')?.id;
  return id === undefined ? null : (reglageNomme(`scene.${id}`)?.id ?? null);
}

/** Ce que nomme chaque choix de « suiveur.source » et de « pompe.source » : les cinq pistes de la DS, les huit fûts,
 * puis les pistes de plus. */
const ECOUTEES: readonly number[] = [
  ...TRANCHES_DE_PISTE.slice(0, NOMBRES.pistes_ds),
  ...FUTS.map(() => BATTERIE),
  ...TRANCHES_DE_PISTE.slice(NOMBRES.pistes_ds),
];
/** La tranche qu'écoute un suiveur ou une Pompe de cette source. Un fût est à la batterie, jamais à un autre kit. */
export const trancheEcoutee = (source: number): number => ECOUTEES[source] ?? BATTERIE;
/** La source qui écoute cette piste ; pour la batterie, tous ses fûts. */
export const sourceDeLaPiste = (tranche: number): number => ECOUTEES.indexOf(tranche);

/** Les pas d'une piste à la suite, au rang de leur adresse ; pour un kit, ses frappes (rangDeFrappe). */
export const pasDeLaPiste = (tranche: number, piste: Piste): readonly Pas[] =>
  estUnKit(tranche, piste)
    ? [0, PAS_PAR_MOITIE].flatMap((de) => piste.futs.flatMap((f) => f.frappes.slice(de, de + PAS_PAR_MOITIE)))
    : piste.pas;

/** Le motif est-il vide : aucun de ses pas ne joue ? */
export function motifVide(p: Projet, tranche: number): boolean {
  const piste = p.pistes[tranche];
  if (piste === undefined) return true;
  const actif = reglage(estUnKit(tranche, piste) ? 'frappe.actif' : 'pas.actif');
  return pasDeLaPiste(tranche, piste).every((x) => valeurParmi(x.reglages, actif) === 0);
}

/** La console DS du moteur ne connaît que les cinq pistes de la DS : les autres sont toujours à l'Atelier. */
export const connueDeLaDs = (tranche: number): boolean => tranche < NOMBRES.pistes_ds;

/** Cette piste peut-elle être du côté DS ? Pas un kit de plus, même à une de ces cinq tranches : la console n'a que sa
 * batterie. */
export const peutEtreALaDs = (p: Projet, tranche: number): boolean =>
  connueDeLaDs(tranche) && (tranche === BATTERIE || !aUnKit(p, tranche));

/** La console a-t-elle de quoi jouer cette piste ? Celle qu'elle jouerait est la piste du .sds : une piste ajoutée ou
 * dupliquée dans un projet de la DS n'en est pas une. */
export function aUnSonDs(p: Projet, tranche: number): boolean {
  const ds = p.pistes[tranche]?.ds ?? {};
  return p.origine !== null && peutEtreALaDs(p, tranche) && (Object.hasOwn(ds, 'patch') || Object.hasOwn(ds, 'son'));
}
