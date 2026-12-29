// Ce que MIX pose dans une chaîne d'effets, sans écran : LOW CUT et PUMP d'un bras ; l'égaliseur, GLUE et PUSH de ce qui
// sort. Ce sont de vrais effets, qu'on retrouve dans la chaîne ; ils y viennent quand on les touche, et s'en vont quand on
// les rend au repos. Regarder MIX n'écrit donc rien.
//
// Comme ceux d'un kit (../../../modele/futs/effets.ts), ils portent une clé de plus dans le fichier (« pose_par »), que le
// moteur ne reçoit pas. Un effet que l'utilisateur a posé lui-même ne l'a pas : MIX ne le touche jamais.
import { NOMBRES, reglage, type IdReglage } from '../../../gen/registre';
import {
  aUnKit,
  BATTERIE,
  lesPistes,
  valeurParmi,
  type Effet,
  type Operation,
  type Projet,
  type Reglages,
} from '../../../modele';
import { placeAuBout } from '../../../modele/futs/effets';
import { busDe } from '../../modes/tiroirs/mixage/pieces/chaine';

export const GENERAL = 7;
const CLE = 'pose_par';

export type Qui = 'coupe' | 'pompe' | 'egaliseur' | 'colle' | 'poussee';
const SORTES: Readonly<Record<Qui, string>> = {
  coupe: 'egaliseur',
  pompe: 'pompe',
  egaliseur: 'egaliseur',
  colle: 'compresseur',
  poussee: 'egaliseur',
};
/** Dans ce qui sort, l'ordre où ils se suivent : la poussée vient après la colle, qu'elle écraserait. */
const ORDRE: readonly Qui[] = ['egaliseur', 'colle', 'poussee'];

type Chaine = readonly (Effet | null)[];
export const chaineDe = (p: Projet, tranche: number): Chaine => {
  const effets = busDe(p, tranche)?.effets ?? [];
  return Array.from({ length: NOMBRES.emplacements }, (_, i) => effets[i] ?? null);
};

// --- Les reconnaître -----------------------------------------------------------------------------------------------

/** Ce que suit PUMP : le Kick de la batterie ; sans elle, le premier kit du morceau, entier. null : rien ne frappe. */
const [KICK, PREMIERE_DE_PLUS] = [5, 8] as const;
export function sourceDeLaPompe(p: Projet): number | null {
  const kits = lesPistes(p).flatMap(({ tranche }) => (aUnKit(p, tranche) ? [tranche] : []));
  if (kits.includes(BATTERIE)) return KICK;
  const [t] = kits;
  return t === undefined ? null : t < BATTERIE ? t : 13 + t - PREMIERE_DE_PLUS;
}
/** Ce bras est-il celui que PUMP écoute ? Il ne se baisse pas sous lui-même. */
export const estLaSource = (p: Projet, tranche: number): boolean =>
  aUnKit(p, tranche) && sourceDeLaPompe(p) === (tranche === BATTERIE ? KICK : tranche < BATTERIE ? tranche : 13 + tranche - PREMIERE_DE_PLUS); // prettier-ignore

/** Est-ce l'effet que MIX a posé pour cela ? Une basse que le kit pousse déjà (« Ducks bass ») a sa pompe : c'est elle que
 * PUMP montre et règle, plutôt qu'une seconde. */
export const estA = (e: Effet | null | undefined, qui: Qui): e is Effet => {
  if (e?.sorte !== SORTES[qui]) return false;
  const par = e.autres?.[CLE];
  return par === `mix_${qui}` || (qui === 'pompe' && par === 'ducks_bass');
};
export const estAMix = (e: Effet | null): boolean => (Object.keys(SORTES) as Qui[]).some((q) => estA(e, q));
export const rangDe = (p: Projet, tranche: number, qui: Qui): number | null => {
  const i = chaineDe(p, tranche).findIndex((e) => estA(e, qui));
  return i < 0 ? null : i;
};
export const lire = (p: Projet, tranche: number, qui: Qui, id: IdReglage, absent: number): number => {
  const e = chaineDe(p, tranche).find((x) => estA(x, qui));
  return e ? valeurParmi(e.reglages, reglage(id)) : absent;
};

// --- Les poser, les ôter --------------------------------------------------------------------------------------------

/** La chaîne avec cet effet ainsi réglé. « repos » : ces réglages-là ne font rien, et un effet qui n'a qu'eux s'en va.
 * null : plus aucune place. */
export function avec(
  l: Chaine,
  qui: Qui,
  neuf: Reglages,
  dose: Reglages,
  repos: boolean,
): readonly (Effet | null)[] | null {
  const la = l.findIndex((e) => estA(e, qui));
  if (la < 0 && repos) return l;
  const ou = la < 0 ? placeAuBout(l) : la;
  if (ou === null) return null;
  const avant = l[ou] ?? { sorte: SORTES[qui], reglages: neuf, autres: { [CLE]: `mix_${qui}` } };
  const reglages = { ...avant.reglages, ...dose };
  // Ce qu'on y a changé de plus, dans la chaîne, ne se perd pas.
  const nu = Object.entries(reglages).every(([id, v]) => id in dose || neuf[id] === v);
  const effets = l.with(ou, repos && nu ? null : { ...avant, reglages });
  return ORDRE.includes(qui) ? ranger(effets) : effets;
}
/** Ceux de MIX dans leur ordre, aux places qu'ils ont à eux tous : les autres ne bougent pas. */
function ranger(l: Chaine): Chaine {
  const miens = ORDRE.flatMap((q) => l.filter((e) => estA(e, q)));
  const places = l.flatMap((e, i) => (e !== null && miens.includes(e) ? [i] : []));
  return l.map((e, i) => (places.includes(i) ? (miens[places.indexOf(i)] ?? null) : e));
}
/** Mène la chaîne de cette tranche à celle-là ; null : elle y est. */
export function versCetteChaine(p: Projet, tranche: number, l: Chaine): Operation | null {
  const ici = chaineDe(p, tranche);
  const operations = l.flatMap((effet, emplacement): readonly Operation[] =>
    memes(effet, ici[emplacement] ?? null) ? [] : [{ op: 'poser_effet', tranche, emplacement, effet }],
  );
  return operations.length <= 1 ? (operations[0] ?? null) : { op: 'ensemble', nom: 'poser_effet', operations };
}
const memes = (a: Effet | null, b: Effet | null): boolean => a === b || JSON.stringify(a) === JSON.stringify(b);

// --- Ce que vaut chaque dose ------------------------------------------------------------------------------------

/** Sans tenue et en remontant vite, le bras est revenu avant le coup suivant : la loi de « Ducks bass ». */
export const pompeNeuve = (p: Projet): Reglages => ({
  'pompe.source': sourceDeLaPompe(p) ?? KICK,
  'pompe.tient': 0,
  'pompe.relache': 110,
});
/** GLUE, de 0 à 100 : à 0 le rapport vaut 1, à 100 deux et demi pour un. L'attaque laisse passer le début des coups, l'écoute laisse le grave (sinon
 * chaque kick baisserait tout), et le gain rend ce que la colle prend (essais/unitaires/bureau-mix.test.ts). */
const TAUX_DE_PLUS = 1.5;
export const laColle = (q: number): Readonly<Record<string, number>> => ({
  'compresseur.seuil': -6 - 0.06 * q,
  'compresseur.taux': 1 + (TAUX_DE_PLUS * q) / 100,
  'compresseur.attaque': 12,
  'compresseur.relache': 140,
  'compresseur.ecoute': 120,
  'compresseur.gain': GAIN_DE_LA_COLLE * (q / 100) ** 1.15,
});
const GAIN_DE_LA_COLLE = 2.2;
export const quantiteDeColle = (taux: number): number =>
  Math.round(Math.min(Math.max(((taux - 1) / TAUX_DE_PLUS) * 100, 0), 100));
