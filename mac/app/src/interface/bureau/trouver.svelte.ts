// Les lieux, les feuilles, les panneaux et les bandes, trouvés seuls (page.ts dit comment en poser un).
import type { Piece } from './compose/piece';
import type { Lieu, Panneau, Rec } from './page';

const LIEUX = import.meta.glob<{ lieu: Lieu }>('./lieux/*/lieu.ts', { eager: true });
const FEUILLES = import.meta.glob<{ feuille: Lieu }>('./feuilles/*/feuille.ts', { eager: true });
const PANNEAUX = import.meta.glob<{ panneau: Panneau }>('./panneaux/*/panneau.ts', { eager: true });
const BANDES = import.meta.glob<{ bande: Panneau }>('./bandes/*/bande.ts', { eager: true });
const PIECES = import.meta.glob<{ piece: Piece }>('./compose/*/piece.ts', { eager: true });
const DESSUS = import.meta.glob<{ dessus: Panneau }>('./*/dessus.ts', { eager: true });
const REC = import.meta.glob<{ rec: Rec }>('./rec/rec.ts', { eager: true });

type Poses<T> = Readonly<Record<string, T>>;
/** Ceux qu'un essai a posés par-dessus. */
let lieux = $state.raw<Poses<Lieu>>({});
let feuilles = $state.raw<Poses<Lieu>>({});
let panneaux = $state.raw<Poses<Panneau>>({});
let bandes = $state.raw<Poses<Panneau>>({});
let pieces = $state.raw<Poses<Piece>>({});
let dessus = $state.raw<Poses<Panneau>>({});

// Lus au moment où on les demande, jamais au chargement : un lieu importe l'état, qui importe ce fichier.
export const lieuNomme = (nom: string): Lieu | null => lieux[nom] ?? LIEUX[`./lieux/${nom}/lieu.ts`]?.lieu ?? null;
export const feuilleNommee = (nom: string): Lieu | null =>
  feuilles[nom] ?? FEUILLES[`./feuilles/${nom}/feuille.ts`]?.feuille ?? null;
export const panneauNomme = (nom: string): Panneau | null =>
  panneaux[nom] ?? PANNEAUX[`./panneaux/${nom}/panneau.ts`]?.panneau ?? null;
export const bandeNommee = (nom: string): Panneau | null =>
  bandes[nom] ?? BANDES[`./bandes/${nom}/bande.ts`]?.bande ?? null;
/** Une pièce de COMPOSE ; null : elle n'est pas faite, sa place reste vide. */
export const pieceNommee = (nom: string): Piece | null =>
  pieces[nom] ?? PIECES[`./compose/${nom}/piece.ts`]?.piece ?? null;
/** Ce qui passe par-dessus tout, dans l'ordre de leurs dossiers : le dernier est devant. */
export const lesDessus = (): readonly Panneau[] => [
  ...Object.keys(DESSUS).sort().flatMap((k) => DESSUS[k]?.dessus ?? []), // prettier-ignore
  ...Object.values(dessus),
];
export const leRec = (): Rec | null => REC['./rec/rec.ts']?.rec ?? null;

/** Pour les essais, qui jugent le socle sans attendre ce qui manque. */
export const poserUnLieu = (nom: string, l: Lieu): void => void (lieux = { ...lieux, [nom]: l });
export const poserUneFeuille = (nom: string, f: Lieu): void => void (feuilles = { ...feuilles, [nom]: f });
export const poserUnPanneau = (nom: string, p: Panneau): void => void (panneaux = { ...panneaux, [nom]: p });
export const poserUneBande = (nom: string, b: Panneau): void => void (bandes = { ...bandes, [nom]: b });
export const poserUnePiece = (nom: string, p: Piece): void => void (pieces = { ...pieces, [nom]: p });
export const poserUnDessus = (nom: string, d: Panneau): void => void (dessus = { ...dessus, [nom]: d });
