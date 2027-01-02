// La phrase qu'on vient de jouer sur les touches, en pas du motif : ce que la grille propose une seconde après la dernière
// note. En lecture, le moteur a dit où il a joué chacune ; à l'arrêt, on garde le rythme joué, au tempo du morceau, à
// partir du premier pas. Où tombe chaque note : etat/capture.ts, la loi de ● sur le Mac.
import { appliquer, auMorceau, valeurDe, type Operation, type Projet } from '../../../../../modele';
import { capturer } from '../../../../etat/capture';
import { ouSuite } from '../../../../etat/suite.svelte';
import { versCela } from '../../../../ecrans/pas/motifs';
import { allonger } from '../../../../modes/zones/grille/gestes';
import { GrilleDePiste } from '../../../../modes/zones/grille/lois/grille';
import type { NoteDeLaBande } from '../../../bande/prise.svelte';
import { PAS_A_L_ECRAN } from '../../../../etendue';

/** Ce silence-là après la dernière note : la phrase est finie. En millisecondes. */
export const FINIE = 1100;
/** Deux notes au moins : une seule n'est pas une phrase. */
export const PHRASE = 2;

/** À l'arrêt, une phrase plus longue que le motif l'allonge, d'un doublement à l'autre : ce qu'il gagne redit ce qu'on y
 * entendait. null : elle y tient. */
function allongee(p: Projet, tranche: number, pas: number): Operation | null {
  const g = new GrilleDePiste(p, tranche, 0);
  let longueur = g.longueur;
  while (longueur < pas && 2 * longueur <= PAS_A_L_ECRAN) longueur *= 2;
  if (longueur === g.longueur) return null;
  const memes = versCela(tranche, g.pas, allonger(g, g.pas, longueur));
  const regle: Operation = {
    op: 'regler',
    adresse: { tranche, rang: 0, id: 'motif.longueur' },
    valeur: longueur,
  };
  return { op: 'ensemble', nom: 'pas', operations: memes === null ? [regle] : [memes, regle] };
}

/** « p » : la phrase telle qu'elle est écrite (laGrille.phraseEcrite), pas la vue sous les accords d'une section. Ce que ces notes changeraient à la piste ; null : ce n'est pas une phrase, ou rien n'y change. */
export function operationDeLaPhrase(p: Projet, notes: readonly NoteDeLaBande[]): Operation | null {
  const [premiere] = notes;
  if (premiere === undefined || notes.length < PHRASE) return null;
  const { tranche } = premiere;
  const parMs = valeurDe(p, auMorceau('morceau.tempo')) / 15000;
  const enLecture = notes.every((n) => n.pas !== null);
  // À l'arrêt, du premier pas de la section d'où l'on repartirait.
  const { suite } = ouSuite();
  const prises = notes.map((n) => {
    const debut = enLecture ? (n.pas ?? 0) : (n.debut - premiere.debut) * parMs;
    const ou = enLecture ? n.ou : () => ({ suite, depuis: 0, motifs: 0 });
    return {
      tranche,
      note: n.note,
      velocite: n.velocite,
      debut,
      ...(ou && { ou }),
      fin: debut + ((n.fin ?? n.debut) - n.debut) * parMs,
    };
  });
  const derniere = Math.max(...prises.map((n) => n.debut));
  const g = new GrilleDePiste(p, tranche, 0);
  const plus = enLecture ? null : allongee(p, tranche, Math.round((derniere * 6) / g.partition.d) + 1);
  const avec = plus === null ? p : appliquer(p, plus).projet;
  const jouee = capturer(avec, tranche, prises, derniere);
  if (jouee === null) return null;
  return plus === null ? jouee.operation : { op: 'ensemble', nom: 'pas', operations: [plus, jouee.operation] };
}
