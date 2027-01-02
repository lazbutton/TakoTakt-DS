// REC, sans écran ni moteur : où tombe une note qu'on joue, ce qu'elle écrit, et ce qu'écrit un réglage qu'on tourne. Des
// lectures du morceau, qui rendent des opérations.
//
// Un pas se repère par « k », son numéro depuis le début du morceau, comme dans Partition ; la variation qui jouait alors
// dit lequel des 64 pas de la piste c'était.
import { borner, reglage, type IdReglage } from '../../../gen/registre';
import {
  rangDeFrappe,
  estUnKit,
  futDuRang,
  PAS_VIDE,
  pasDeLaPiste,
  pasEcrit,
  tourDe,
  valeurParmi,
  type Operation,
  type Pas,
  type PlaceDeSuite,
  type Projet,
} from '../../../modele';
import { NOIRE, Partition } from '../../ecrans/pas/partition';
import { avecSwing, sansSwing } from '../../etat/capture';

/** Une double croche, en impulsions : le pas que compte le morceau. */
export const DOUBLE = NOIRE / 4;
/** Les verrous que REC pose dans un pas, au plus ; et dans tout le morceau : le moteur en tient 8 192. */
export const [VERROUS_PAR_PAS, VERROUS_EN_TOUT] = [16, 8000];

/** « ou » : la suite qui joue là, et d'où tout s'y compte ; sans lui, celle du morceau. */
export const partitionDe = (p: Projet, tranche: number, ou?: PlaceDeSuite): Partition | null => {
  const piste = p.pistes[tranche];
  return piste === undefined ? null : new Partition(p.morceau, piste, tranche, ou);
};
/** Le pas de cette piste le plus proche de cet instant (en doubles croches), sans son swing. */
export function lePlusProche(p: Projet, tranche: number, pas: number): number {
  const part = partitionDe(p, tranche);
  return part === null ? 0 : Math.max(Math.round(sansSwing(p, tranche, pas * DOUBLE, part.d) / part.d), 0);
}
/** De combien de millisecondes cet instant (en doubles croches) tombe avant (−) ou après (+) le pas k, swing compris : ce
 * que REC libre garde d'une note, dans le décalage de son pas. D'une frappe, moins le retard de son fût : il s'y ajoute. */
export function ecartAuPas(
  p: Projet,
  tranche: number,
  k: number,
  debut: number,
  tempo: number,
  fut: number | null = null,
): number {
  const part = partitionDe(p, tranche);
  if (part === null) return 0;
  const doubles = debut - avecSwing(p, tranche, k * part.d, part.d) / DOUBLE;
  const retard = fut === null ? 0 : retardDuFut(p, tranche, fut);
  return borner(reglage('pas.decalage'), Math.round((doubles * 15_000) / tempo - retard) || 0);
}
/** De combien toutes les frappes de ce fût sont en retard, en millisecondes (LATE). */
const retardDuFut = (p: Projet, tranche: number, fut: number): number =>
  valeurParmi(p.pistes[tranche]?.futs[fut]?.reglages ?? {}, reglage('fut_jeu.decalage'));
/** Combien de pas de cette piste entre deux instants : un au moins. */
export function duree(p: Projet, tranche: number, debut: number, fin: number): number {
  const part = partitionDe(p, tranche);
  if (part === null) return 1;
  const en = (x: number): number => sansSwing(p, tranche, x * DOUBLE, part.d) / part.d;
  return borner(reglage('pas.duree'), Math.max(Math.round(en(fin) - en(debut)), 1));
}
/** À quel instant du morceau, en doubles croches, un pas de cette piste est sûrement parti : son swing et son avance ont pu
 * le retenir. */
export function sansRetour(p: Projet, tranche: number, k: number, rang: number, parMs: number, ecart = 0): number {
  const part = partitionDe(p, tranche);
  const piste = p.pistes[tranche];
  if (part === null || piste === undefined) return 0;
  const swing = Math.max(
    valeurParmi(piste.motif, reglage('motif.swing')),
    valeurParmi(p.morceau.reglages, reglage('morceau.swing')),
  );
  const kit = estUnKit(tranche, piste);
  const id = kit ? 'frappe.decalage' : 'pas.decalage';
  const duFut = kit ? retardDuFut(p, tranche, futDuRang(rang)) : 0;
  // Le retard qu'a ce pas, ou celui que la note va lui donner : écrite avant, elle sonnerait une seconde fois.
  const sien = valeurParmi(pasDeLaPiste(tranche, piste)[rang]?.reglages ?? {}, reglage(id));
  const pousse = Math.max(sien + duFut, ecart + duFut, 0);
  // Une double croche de swing au plus fort, l'humain (vingt millisecondes au plus), et de quoi laisser le moteur décider.
  return (k * part.d) / DOUBLE + ((swing - 50) / 50) * 2 + (pousse + 20 + SURETE) * parMs;
}
/** En millisecondes. */
const SURETE = 25;

/** Le rang, parmi les pas de la piste (ou les frappes de son kit), du pas k quand elle jouait cette variation, dans cette
 * section. */
export function rangDe(
  p: Projet,
  tranche: number,
  k: number,
  variation: number,
  fut: number | null,
  ou?: PlaceDeSuite,
): number {
  const part = partitionDe(p, tranche, ou);
  const piste = p.pistes[tranche];
  if (part === null || piste === undefined) return 0;
  // Passé quatre mesures, la boucle tourne dans les huit lettres (tourDe).
  if (fut === null) return pasEcrit(variation, part.rang(k), tourDe(piste));
  return rangDeFrappe(fut, pasEcrit(variation, part.rangDuFut(k, fut), tourDe(piste, fut)));
}

export interface NoteAEcrire {
  readonly tranche: number;
  /** Sa hauteur, ou le fût d'un kit. */
  readonly note: number;
  readonly velocite: number;
  readonly k: number;
  readonly rang: number;
  readonly duree: number;
  /** REC libre : son avance ou son retard sur le pas, en millisecondes ; rien : sur le pas. */
  readonly decalage?: number;
  /** La section où on l'a jouée : une basse écrit le degré de l'accord qu'on y entend. */
  readonly ou?: PlaceDeSuite;
}
/** Ce qu'écrit une note jouée : le pas prend la sienne, et garde ses réglages à lui (ses verrous). */
export function ecrireLaNote(p: Projet, n: NoteAEcrire): Operation | null {
  const part = partitionDe(p, n.tranche, n.ou);
  const piste = p.pistes[n.tranche];
  if (part === null || piste === undefined) return null;
  const kit = estUnKit(n.tranche, piste);
  const avant = pasDeLaPiste(n.tranche, piste)[n.rang] ?? PAS_VIDE;
  const force = (id: IdReglage): number => borner(reglage(id), Math.round(n.velocite));
  const ecart = (id: IdReglage): Pas['reglages'] => (n.decalage ? { [id]: n.decalage } : {});
  const reglages: Pas['reglages'] = kit
    ? { 'frappe.actif': 1, 'frappe.velocite': force('frappe.velocite'), ...ecart('frappe.decalage') }
    : {
        'pas.actif': 1,
        'pas.velocite': force('pas.velocite'),
        'pas.duree': n.duree,
        ...ecart('pas.decalage'),
        ...part.pourJouer(n.k, n.note),
      };
  return { op: 'poser_pas', tranche: n.tranche, rang: n.rang, pas: [{ ...avant, reglages }] };
}

// --- Les réglages ---------------------------------------------------------------------------------------

/** Combien le morceau porte de verrous. */
export const combienDeVerrous = (p: Projet): number =>
  p.pistes.reduce(
    (n, piste, t) => n + pasDeLaPiste(t, piste).reduce((m, x) => m + Object.keys(x.verrous).length, 0),
    0,
  );
export const verrouDe = (p: Projet, tranche: number, rang: number, cible: string): number | null => {
  const piste = p.pistes[tranche];
  const v = piste === undefined ? undefined : pasDeLaPiste(tranche, piste)[rang]?.verrous[cible];
  return typeof v === 'number' ? v : null;
};
/** Ce pas peut-il en porter un de plus, pour cette cible ? */
export function tientUnVerrou(p: Projet, tranche: number, rang: number, cible: string): boolean {
  if (verrouDe(p, tranche, rang, cible) !== null) return true;
  const piste = p.pistes[tranche];
  if (piste === undefined) return false;
  const siens = Object.keys(pasDeLaPiste(tranche, piste)[rang]?.verrous ?? {}).length;
  return siens < VERROUS_PAR_PAS && combienDeVerrous(p) < VERROUS_EN_TOUT;
}
