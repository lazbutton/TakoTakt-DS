// La grille d'une mélodie ou d'un kit, sans écran : ce qu'on voit d'une variation, ce qu'un doigt y peint. Des fonctions
// pures sur les seize pas écrits de la variation qu'on regarde : rien d'ici ne touche aux trois autres.
//
//   partir d'une case vide    pose, et tout le trait pose
//   partir d'une note         efface, et tout le trait efface : la note sous le doigt, puis toutes celles des colonnes qu'il
//                             traverse
//   un kit                    le trait reste sur le fût d'où il part
//
// Un son découpé (CHOP) : une ligne par tranche, la première en haut ; une note posée va jusqu'à la suivante.
//
// Une mélodie a une note par pas : en poser une là où il y en a une autre la mène à cette hauteur, avec ce qu'elle portait.
import { reglage, type IdReglage } from '../../../gen/registre';
import {
  aUnKit,
  PAS_PAR_VARIATION,
  PAS_VIDE,
  sampleDeLaPiste,
  valeurDe,
  valeurParmi,
  type Pas,
  type Piste,
  type Projet,
} from '../../../modele';
import { NOMBRES } from '../../../gen/registre';
import { FORCES } from '../../ecrans/morceau/force';
import { echelon, gammeDe, noteDeLEchelon, type Gamme } from '../../ecrans/morceau/gamme';
import { avec, type Motif } from '../../ecrans/pas/motifs';
import { lireDecoupe, PREMIERE, tenir, trancheDuPas, type Cadre, type Decoupe } from '../fichiers/decoupe';
import { traverser } from '../../modes/zones/grille/lois/gestes';
import { PAS_A_L_ECRAN, montres } from '../../etendue';

/** Les seize pas d'une variation. */
export const COLONNES = PAS_PAR_VARIATION;
/** Les lignes qu'on voit d'une mélodie. */
export const LIGNES = 10;

/** Où l'on peint : une piste, une de ses variations, et la première ligne d'une mélodie (l'échelon du haut). */
export interface Vue {
  readonly tranche: number;
  readonly kit: boolean;
  readonly variation: number;
  readonly lignes: number;
  /** L'échelon de la gamme de la ligne du haut ; rien pour un kit. */
  readonly haut: number;
  readonly gamme: Gamme;
  /** Ce qui s'ajoute à la note écrite pour faire celle qu'on entend. */
  readonly plus: number;
  /** Tous les pas de la piste à la suite ; pour un kit, soixante-quatre par fût. */
  readonly pas: Motif;
  /** Le son découpé que joue la piste. « haut » est alors le rang de la première tranche qu'on voit. */
  readonly decoupe: { readonly d: Decoupe; readonly cadre: Cadre } | null;
}
export interface Case {
  /** La ligne, du haut ; sur un kit, le fût. Une fraction sur une mélodie : la note est hors de la gamme. */
  readonly l: number;
  /** Le pas dans la variation, de 0 à 15. */
  readonly c: number;
}
/** Une note, un coup, à sa place. */
export interface Posee extends Case {
  readonly rang: number;
  /** En pas ; 1 pour un coup. */
  readonly duree: number;
  /** De 1 à 127. */
  readonly velocite: number;
  readonly chance: number;
  readonly roulement: number;
  readonly condition: number;
  readonly verrou: boolean;
  /** Celle qu'on entend ; −1 pour un coup. */
  readonly note: number;
}

const lire = (p: Pas, id: IdReglage): number => valeurParmi(p.reglages, reglage(id));
const IDS = {
  pas: ['pas.actif', 'pas.velocite', 'pas.chance', 'pas.roulement', 'pas.condition'],
  frappe: ['frappe.actif', 'frappe.velocite', 'frappe.chance', 'frappe.roulement', 'frappe.condition'],
} as const;
const idsDe = (v: Vue): (typeof IDS)['pas' | 'frappe'] => (v.kit ? IDS.frappe : IDS.pas);
const joue = (v: Vue, p: Pas | undefined): boolean => p !== undefined && lire(p, idsDe(v)[0]) !== 0;

const plusDe = (piste: Piste): number =>
  12 * valeurParmi(piste.motif, reglage('motif.octave')) + valeurParmi(piste.motif, reglage('motif.transposition'));

export function voir(p: Projet, tranche: number, variation: number, haut: number): Vue | null {
  const piste = p.pistes[tranche];
  if (piste === undefined) return null;
  const kit = aUnKit(p, tranche);
  const d = lireDecoupe(sampleDeLaPiste(p, tranche));
  const cadre = {
    tempo: valeurDe(p, { tranche: 255, rang: 0, id: 'morceau.tempo' }),
    n: valeurParmi(piste.motif, reglage('motif.longueur')),
  };
  return {
    tranche,
    kit,
    variation,
    lignes: kit ? NOMBRES.futs : Math.min(d?.coupes.length ?? LIGNES, LIGNES),
    haut,
    gamme: gammeDe(p),
    plus: plusDe(piste),
    pas: kit ? piste.futs.flatMap((f) => montres(f.frappes)) : montres(piste.pas),
    decoupe: d === null ? null : { d, cadre },
  };
}
/** Le rang de ce pas dans la piste : celui d'une adresse. */
export const rangDe = (v: Vue, { l, c }: Case): number =>
  (v.kit ? l * PAS_A_L_ECRAN : 0) + v.variation * PAS_PAR_VARIATION + c;

/** La note d'une ligne ; −1 sur un kit. */
export const noteDeLaLigne = (v: Vue, l: number): number =>
  v.kit
    ? -1
    : v.decoupe !== null
      ? PREMIERE + Math.min(v.haut + l, v.decoupe.d.coupes.length - 1)
      : Math.min(Math.max(noteDeLEchelon(v.gamme, v.haut - l), 0), 127);
/** Le rang de la première tranche qu'on voit : celle d'avant, si l'on y voit tout ce qui joue ; sinon la première. */
export const cadrerLesTranches = (combien: number, notes: readonly number[], haut: number | null): number => {
  const [bas, cime] = [Math.min(...notes, Infinity) - PREMIERE, Math.max(...notes, -Infinity) - PREMIERE];
  const h = haut !== null && haut >= 0 && haut <= bas && haut + LIGNES > cime ? haut : 0;
  return bornerLesTranches(combien, h);
};
export const bornerLesTranches = (combien: number, haut: number): number =>
  Math.min(Math.max(Math.round(haut), 0), Math.max(combien - LIGNES, 0));
export const estLaTonique = (v: Vue, l: number): boolean =>
  !v.kit && v.decoupe === null && (((v.haut - l) % 7) + 7) % 7 === 0;

/** Ce qui joue dans la variation ; les lignes d'une mélodie peuvent être hors de la vue. */
export function posees(v: Vue): readonly Posee[] {
  const [, velocite, chance, roulement, condition] = idsDe(v);
  const l: Posee[] = [];
  for (let f = 0; f < (v.kit ? v.lignes : 1); f++)
    for (let c = 0; c < COLONNES; c++) {
      const rang = rangDe(v, { l: f, c });
      const p = v.pas[rang];
      if (p === undefined || !joue(v, p)) continue;
      const note = v.kit ? -1 : Math.min(Math.max(lire(p, 'pas.note') + v.plus, 0), 127);
      l.push({
        l: v.kit
          ? f
          : v.decoupe !== null
            ? trancheDuPas(p, v.decoupe.d.coupes.length) - v.haut
            : v.haut - echelon(v.gamme, note),
        c,
        rang,
        duree: v.kit ? 1 : Math.max(lire(p, 'pas.duree'), 1),
        velocite: lire(p, velocite),
        chance: lire(p, chance),
        roulement: lire(p, roulement),
        condition: lire(p, condition),
        verrou: Object.keys(p.verrous).length > 0,
        note,
      });
    }
  return l;
}
/** Celle qui est sous ce point, « l » et « c » en fractions de case (0,5 : le milieu de la première) ; la queue d'une note
 * longue compte. Entre deux lignes, une note hors de la gamme se prend aussi. */
export function sous(v: Vue, l: number, c: number): Posee | null {
  const col = Math.floor(c);
  const surLaLigne = (x: Posee): boolean => (v.kit ? x.l === Math.floor(l) : Math.abs(x.l + 0.5 - l) <= 0.5);
  // Une tranche tient jusqu'à la suivante : sur sa queue, on la rejoue.
  const queue = (x: Posee): number => (v.decoupe === null ? x.duree : 1);
  return posees(v).findLast((x) => surLaLigne(x) && col >= x.c && col < x.c + queue(x)) ?? null;
}

// --- Quelles lignes d'une mélodie on voit ---------------------------------------------------------------

/** La ligne du haut la plus proche de « haut » d'où l'on voit toutes ces notes ; trop étendues : le plus possible, par le
 * haut. null : rien à montrer, la tonique du milieu du clavier est au tiers du bas. */
export function cadrer(gamme: Gamme, notes: readonly number[], haut: number | null): number {
  const maison = echelon(gamme, 60 + gamme.tonique) + LIGNES - 3;
  if (notes.length === 0) return borner(gamme, haut ?? maison);
  const e = notes.map((n) => echelon(gamme, n));
  const [bas, cime] = [Math.floor(Math.min(...e)), Math.ceil(Math.max(...e))];
  // Une ligne d'air de chaque côté, quand elle y tient.
  const air = cime - bas + 3 <= LIGNES ? 1 : 0;
  const [mini, maxi] = [cime + air, bas - air + LIGNES - 1];
  const milieu = Math.ceil((mini + Math.max(maxi, mini)) / 2);
  if (haut === null) return borner(gamme, milieu);
  return borner(gamme, maxi < mini ? mini : Math.min(Math.max(haut, mini), maxi));
}
/** Dans le clavier. */
export function borner(gamme: Gamme, haut: number): number {
  const [creux, sommet] = [Math.ceil(echelon(gamme, 0)), Math.floor(echelon(gamme, 127))];
  return Math.min(Math.max(Math.round(haut), creux + LIGNES - 1), sommet);
}

// --- Le trait -------------------------------------------------------------------------------------------

export interface Trait {
  readonly efface: boolean;
  /** La dernière case où est passé le doigt. */
  readonly ici: Case;
  /** Les pas de la piste, tels que le trait les laisse. */
  readonly pas: Motif;
}
const dansLaVue = (v: Vue, l: number, c: number): Case => ({
  l: Math.min(Math.max(Math.floor(l), 0), v.lignes - 1),
  c: Math.min(Math.max(Math.floor(c), 0), COLONNES - 1),
});
const change = (pas: Motif, rang: number, f: (p: Pas) => Pas): Motif => {
  const p = pas[rang];
  if (p === undefined) return pas;
  const q = f(p);
  return q === p ? pas : pas.map((x, i) => (i === rang ? q : x));
};
const vider = (v: Vue, pas: Motif, rang: number): Motif =>
  // Un pas sans note qui porte des verrous les garde ; une note s'en va avec tout ce qu'elle portait.
  change(pas, rang, (p) => (joue(v, p) ? PAS_VIDE : p));

function poser(v: Vue, pas: Motif, ou: Case): Motif {
  const hauteur = v.kit ? {} : { 'pas.note': noteDeLaLigne(v, ou.l) - v.plus };
  const [actif, velocite] = idsDe(v);
  return change(pas, rangDe(v, ou), (p) => {
    if (!joue(v, p)) return { ...p, reglages: { [actif]: 1, [velocite]: FORCES.fort, ...hauteur } };
    return v.kit || lire(p, 'pas.note') === hauteur['pas.note'] ? p : avec(p, hauteur);
  });
}

/** Chaque tranche posée, déplacée ou ôtée change jusqu'où tient sa voisine. */
const tenues = (v: Vue, pas: Motif): Motif =>
  v.decoupe === null || pas === v.pas ? pas : tenir(v.decoupe.d, pas, v.decoupe.cadre, { d: v.decoupe.d, pas: v.pas });

/** Le doigt tombe en ce point, en fractions de case. */
export function commencer(v: Vue, l: number, c: number): Trait {
  const ici = dansLaVue(v, l, c);
  const la = sous(v, l, c);
  if (la === null) return { efface: false, ici, pas: tenues(v, poser(v, v.pas, ici)) };
  return { efface: true, ici, pas: tenues(v, vider(v, v.pas, la.rang)) };
}
/** Il est maintenant là : tout ce qu'il a traversé depuis fait la même chose, aucune case n'est sautée. */
export function suivre(v: Vue, t: Trait, l: number, c: number): Trait {
  const la = dansLaVue(v, v.kit ? t.ici.l : l, c);
  let { pas } = t;
  for (const { r, c: col } of traverser({ r: t.ici.l, c: t.ici.c }, { r: la.l, c: la.c })) {
    const x = { l: r, c: col };
    if (!t.efface) pas = poser(v, pas, x);
    else {
      // La note qu'il traverse, sa queue comprise, et celle qui commence dans la colonne.
      const la = sous({ ...v, pas }, r + 0.5, col + 0.5);
      if (la !== null) pas = vider(v, pas, la.rang);
      pas = vider(v, pas, rangDe(v, x));
    }
  }
  return { ...t, ici: la, pas: pas === t.pas ? pas : tenues(v, pas) };
}
