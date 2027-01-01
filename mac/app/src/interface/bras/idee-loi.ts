// Une idée pour la variation qu'on regarde, sans écran. L'oreille (modele/oreille/) propose pour un motif entier : une
// réponse double le motif, une idée neuve remet la piste à seize pas. Ici, une variation est une mesure parmi quatre, et une
// idée n'en touche qu'une : on montre à l'oreille la piste comme si elle n'avait que ces seize pas, et on ne garde de ce
// qu'elle propose que les pas qu'elle y écrit.
import { appliquer, aUnKit, oreille, PAS_PAR_VARIATION, type Operation, type Projet, pasDuRang } from '../../modele';
import { aDesNotes } from './pas/ecrite';

export interface Idee {
  readonly tranche: number;
  readonly variation: number;
  /** L'entendre : enAttente.entendre ; la prendre : enAttente.garder. */
  readonly operation: Operation;
}
const dedans = (rang: number, variation: number, kit: boolean): boolean =>
  Math.floor((kit ? pasDuRang(rang) : rang) / PAS_PAR_VARIATION) === variation;

/** La piste, qui n'aurait que cette variation. */
function seule(p: Projet, tranche: number, variation: number): Projet {
  const regler = (id: 'motif.depart' | 'motif.longueur', valeur: number): Operation => ({
    op: 'regler',
    adresse: { tranche, rang: 0, id },
    valeur,
  });
  const futs = aUnKit(p, tranche) ? (p.pistes[tranche]?.futs ?? []) : [];
  return appliquer(p, {
    op: 'ensemble',
    nom: 'pas',
    operations: [
      regler('motif.depart', variation),
      regler('motif.longueur', PAS_PAR_VARIATION),
      // Un fût qui a sa longueur à lui n'en montrerait qu'un bout.
      ...futs.map((_, rang): Operation => ({
        op: 'regler',
        adresse: { tranche, rang, id: 'fut_jeu.longueur' },
        valeur: 0,
      })),
    ],
  }).projet;
}
/** Ne garde que les pas de cette variation. */
function garder(o: Operation, variation: number, kit: boolean): readonly Operation[] {
  if (o.op === 'ensemble') return o.operations.flatMap((x) => garder(x, variation, kit));
  if (o.op !== 'poser_pas') return [];
  // Une suite de pas peut dépasser : on n'en prend que ce qui est à elle.
  const siens = o.pas.flatMap((pas, i) => (dedans(o.rang + i, variation, kit) ? [{ rang: o.rang + i, pas }] : []));
  const [premier] = siens;
  return premier === undefined ? [] : [{ ...o, rang: premier.rang, pas: siens.map((x) => x.pas) }];
}

/** Y a-t-il des notes dans cette variation ? Un verrou sur un pas muet n'en est pas une : il n'y a rien à varier. */
export function estEcrite(p: Projet, tranche: number, variation: number): boolean {
  const piste = p.pistes[tranche];
  return piste !== undefined && aDesNotes(piste, variation);
}

/** Celle de cette graine : écrite, la variation change de quelques notes ; vide, une mesure neuve dans le rôle de la piste.
 * null : rien à proposer, ou rien qui change. */
export function uneIdee(p: Projet, tranche: number, variation: number, graine: number): Idee | null {
  if (p.pistes[tranche] === undefined) return null;
  const vue = seule(p, tranche, variation);
  const x = estEcrite(p, tranche, variation)
    ? oreille.varier(vue, tranche, graine)
    : oreille.idee(vue, tranche, graine);
  if (x === null) return null;
  const operations = garder(x.operation, variation, aUnKit(p, tranche));
  return operations.length === 0 ? null : { tranche, variation, operation: { op: 'ensemble', nom: 'pas', operations } };
}

/** Ce que joue cette piste, clés rangées : deux idées écrites autrement peuvent dire la même chose. */
function ceQuElleJoue(p: Projet, tranche: number): string {
  const piste = p.pistes[tranche];
  const rangees = piste === undefined ? [] : [piste.pas, ...piste.futs.map((f) => f.frappes)];
  return JSON.stringify(rangees, (_, v: unknown) =>
    v !== null && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  );
}
/** Bien des graines se redisent : on en essaie autant avant de renoncer. */
const ESSAIS = 40;
/**
 * Une autre idée que celle qu'on entend (« deja », null : aucune), et que ce qui est écrit. « graine » en donne une neuve à
 * chaque appel. null : tout ce qu'on a essayé redisait l'une ou l'autre.
 */
export function uneAutreIdee(
  p: Projet,
  tranche: number,
  variation: number,
  deja: Operation | null,
  graine: () => number,
): Idee | null {
  const connues = [p, ...(deja === null ? [] : [appliquer(p, deja).projet])].map((q) => ceQuElleJoue(q, tranche));
  for (let i = 0; i < ESSAIS; i++) {
    const x = uneIdee(p, tranche, variation, graine());
    if (x !== null && !connues.includes(ceQuElleJoue(appliquer(p, x.operation).projet, tranche))) return x;
  }
  return null;
}

/** La barre d'une idée, sur un kit ou un bras qui joue ses notes, tourne en rond : -1, l'idée tirée au sort, puis les
 * motifs prêts de la piste, à leur rang (motifsPour). « sens » : 1 le suivant, -1 le précédent. */
export const autourDe = (rang: number, sens: 1 | -1, motifs: number): number =>
  ((rang + 1 + sens + motifs + 1) % (motifs + 1)) - 1;
