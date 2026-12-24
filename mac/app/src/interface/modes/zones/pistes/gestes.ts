// Ce qu'on fait d'une piste entière : la créer à une place, la dupliquer, la déplacer, la nommer, la teinter, vider son
// motif, le doubler, la retirer, et tout rendre à l'écoute. Sans écran : la bande, son menu et la feuille « Nouvelle
// piste » s'en servent, les contrôleurs aussi (S111). Chacun fait une seule annulation ; « geste », le numéro que
// donne un contrôleur, la partage avec ce qui porte le même.
//
// Couper et écouter seule sont ceux de la fenêtre d'aujourd'hui : modes/zones/scenes/matrice/gestes.ts pour les pistes qu'elle a (il
// sait qu'un kit est seul aussi par un de ses fûts), par modes/tiroirs/mixage/pieces/gestes.ts, qui y ajoute les tranches qu'elle n'a pas.
import {
  aUnePiste,
  aUnKit,
  lesPistes,
  nomDeLaPiste,
  placeDeLaTranche,
  sorteDe,
  tranchePour,
  type Adresse,
  type Operation,
  type Projet,
  type Sorte,
  type TeinteDePiste,
} from '../../../../modele';
import { versCela } from '../../../ecrans/pas/motifs';
import { sonotheque } from '../../../ecrans/sonotheque/sonotheque.svelte';
import { atelier } from '../../../etat/atelier.svelte';
import { lieux } from '../../../etat/lieux.svelte';
import { futsSeuls } from '../../../etat/vues';
import { doublage, doubler as doubles } from '../../../lieux/composer/gestes';
import { GrilleDePiste } from '../../../lieux/composer/grille';
import { estCoupee, estSeule } from '../../tiroirs/mixage/pieces/gestes';
import { ecriture } from '../grille/ecriture.svelte';

export { couper, estCoupee, estSeule, isoler } from '../../tiroirs/mixage/pieces/gestes';

/** Le dossier de la feuille « Nouvelle piste ». */
export const FEUILLE = 'piste';
/** Le son avec lequel arrive une piste de chaque sorte : un de sa famille, qui tient sa place dans un morceau. */
export const PREMIERS_SONS = {
  batterie: 'kits/neon',
  basse: 'basses/basse_ronde_pousse',
  accords: 'claviers/piano_elec_pousse',
  arpege: 'claviers/pluck_pousse',
  melodie: 'solos/lead_carre_pousse',
} as const satisfies Record<Sorte, string>;

// --- Ajouter, retirer --------------------------------------------------------------------------------

/** Une création attend son son : la suivante attend son tour. */
let enRoute = false;

/** Crée une piste de cette sorte, avec son premier son, la choisit, et referme la feuille qui la demandait. « place » :
 * celle qu'on a demandée ; libre, la piste va à la première place libre. Rend sa tranche ; null : elle ne peut pas être
 * (plus de place, ou la dernière est celle d'un kit), et rien n'a changé. */
export async function creer(place: number, sorte: Sorte, geste?: number): Promise<number | null> {
  if (enRoute || tranchePour(atelier.projet, sorte) === null) return null;
  enRoute = true;
  try {
    const id = PREMIERS_SONS[sorte];
    const fichier = await sonotheque.fichier(id);
    // Le projet a pu changer pendant la lecture du son.
    const tranche = tranchePour(atelier.projet, sorte);
    if (tranche === null) return null;
    const son = fichier === null ? {} : { son: { id, fichier } };
    atelier.faire({ op: 'ajouter_piste', sorte, place, ...son }, geste);
    lieux.choisirPiste(tranche);
    if (lieux.feuille?.nom === FEUILLE) lieux.fermer();
    return tranche;
  } finally {
    enRoute = false;
  }
}

/** La tranche où irait sa copie : un kit donne un kit, un instrument un instrument ; null : plus de place pour elle. */
const pourSaCopie = (p: Projet, tranche: number): number | null =>
  aUnePiste(p, tranche) ? tranchePour(p, aUnKit(p, tranche) ? 'batterie' : 'melodie') : null;
export const seDuplique = (p: Projet, tranche: number): boolean => pourSaCopie(p, tranche) !== null;

/** Sa copie, à la première place libre ; on la choisit. Rend sa tranche ; null : elle ne peut pas être. */
export function dupliquer(tranche: number, geste?: number): number | null {
  const copie = pourSaCopie(atelier.projet, tranche);
  if (copie === null) return null;
  atelier.faire({ op: 'dupliquer_piste', tranche }, geste);
  lieux.choisirPiste(copie);
  return copie;
}

/** Fait cette opération sur une piste qui existe ; un pas qu'on y tenait se lâche si elle le perd. */
function faireSur(tranche: number, o: Operation, geste: number | undefined, lacher = false): void {
  if (!aUnePiste(atelier.projet, tranche)) return;
  if (lacher && tranche === atelier.piste) lieux.tenir(null);
  atelier.faire(o, geste);
}
export const retirer = (tranche: number, geste?: number): void =>
  faireSur(tranche, { op: 'retirer_piste', tranche }, geste, true);

// --- Sa place, son nom, sa teinte -----------------------------------------------------------------------

/** L'amène à cette place, de 1 à 8 ; hors de là, rien ne bouge. */
export function deplacer(tranche: number, place: number, geste?: number): void {
  const { places } = atelier.projet;
  if (place < 1 || place > places.length || placeDeLaTranche(atelier.projet, tranche) === place) return;
  faireSur(tranche, { op: 'deplacer_piste', tranche, place }, geste);
}
/** Vide : elle reprend le nom de sa sorte. */
export function nommer(tranche: number, nom: string, geste?: number): void {
  if (nom.trim() === nomDeLaPiste(atelier.projet, tranche)) return;
  faireSur(tranche, { op: 'nommer', cible: { quoi: 'piste', tranche }, nom }, geste);
}
export function teinter(tranche: number, teinte: TeinteDePiste, geste?: number): void {
  if (atelier.teinteDe(tranche) !== teinte) faireSur(tranche, { op: 'teinter_piste', tranche, teinte }, geste);
}

// --- Son motif --------------------------------------------------------------------------------------------

/** Plus un pas, plus un verrou ; la longueur et le sens restent. */
export const vider = (tranche: number, geste?: number): void =>
  faireSur(tranche, { op: 'vider_motif', tranche }, geste, true);

/** Son motif recopié à sa suite, s'il tient en 64 pas ; rend faux sinon. Sur la piste choisie, la grille montre la
 * copie. */
export function doubler(tranche: number, geste?: number): boolean {
  if (!aUnePiste(atelier.projet, tranche)) return false;
  const g = new GrilleDePiste(atelier.projet, tranche);
  const d = doublage(g, 0);
  if (d?.quoi !== 'motif') return false;
  const pas = versCela(tranche, g.pas, doubles(g, g.pas, 0));
  const longueur: Operation = {
    op: 'regler',
    adresse: { tranche, rang: 0, id: 'motif.longueur' },
    valeur: d.longueur,
  };
  const operations = pas === null ? [longueur] : [longueur, pas];
  faireSur(tranche, { op: 'ensemble', nom: 'doubler', operations }, geste, true);
  // La copie commence là où finissait le motif : au milieu d'une mesure s'il n'en faisait pas une entière.
  if (tranche === atelier.piste) ecriture.regarder(Math.floor(g.longueur / g.colonnes));
  return true;
}

// --- S'entendre ---------------------------------------------------------------------------------------------

/** L'Écho et la Réverbe : écouté seul, un retour fait taire le son direct de toutes les pistes. */
const RETOURS = [5, 6];

/** Ce qui est coupé ou écouté seul, par tranche, dans l'ordre des places ; les retours à la suite. */
export function lesTues(p: Projet): { readonly seules: readonly number[]; readonly coupees: readonly number[] } {
  const pistes = lesPistes(p).map((x) => x.tranche);
  return { seules: [...pistes, ...RETOURS].filter(estSeule), coupees: pistes.filter(estCoupee) };
}

/** Plus aucune piste coupée, plus rien d'écouté seul : une annulation. Un fût coupé le reste : il se lit et se rend
 * dans sa rangée. */
export function toutRendre(geste?: number): void {
  const p = atelier.projet;
  const adresses: Adresse[] = [
    ...lesPistes(p).flatMap(({ tranche }): Adresse[] => [
      { tranche, rang: 0, id: 'tranche.muet' },
      { tranche, rang: 0, id: 'tranche.solo' },
      ...futsSeuls(p, tranche).map((rang): Adresse => ({ tranche, rang, id: 'fut_jeu.solo' })),
    ]),
    ...RETOURS.map((tranche): Adresse => ({ tranche, rang: 0, id: 'tranche.solo' })),
  ];
  const operations = adresses
    .filter((a) => atelier.valeur(a) !== 0)
    .map((adresse): Operation => ({ op: 'regler', adresse, valeur: 0 }));
  if (operations.length > 0) atelier.faire({ op: 'ensemble', nom: 'tout rendre', operations }, geste);
}

/** La sorte que propose d'abord « Nouvelle piste » : la première que le morceau n'a pas, sinon une mélodie ; ou un
 * kit, s'il ne reste que la tranche de la batterie. null : il n'y a plus de place. */
export function sorteProposee(p: Projet, ordre: readonly Sorte[]): Sorte | null {
  const permises = ordre.filter((s) => tranchePour(p, s) !== null);
  const deja = new Set(lesPistes(p).map((x) => sorteDe(p, x.tranche)));
  return permises.find((s) => !deja.has(s)) ?? permises.find((s) => s === 'melodie') ?? permises[0] ?? null;
}
