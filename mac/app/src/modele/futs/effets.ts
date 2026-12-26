// Trois petites lois du panneau : un fût étouffé par un autre, la basse poussée par le kick, la colle du kit.
//
// Les deux dernières sont de vrais effets, qu'on retrouve en Expert : une Pompe au bout de la chaîne de la Basse, un
// Compresseur au bout de celle du kit. Ceux que ces réglettes ont posés portent une clé de plus dans le fichier
// (« pose_par »), que le moteur ne reçoit pas : un effet que l'utilisateur a posé lui-même ne l'a pas, et n'est jamais
// touché.
import { NOMBRES, reglage } from '../../gen/registre';
import type { Operation } from '../operations';
import { lesPistes, sorteDe } from '../pistes';
import { BATTERIE, valeurParmi, VIDE, type Effet, type Projet, type Reglages } from '../projet';
import { lire } from '../varier.commun';
import { sonsDuFut } from './carte';
import { niveauDuFut } from './niveau';
import { sonDuFut } from './prendre';

const CLE = 'pose_par';
const POUSSEE = 'ducks_bass';
const COLLE = 'glue';
const posePar = (e: Effet | null | undefined, qui: string): e is Effet => e?.autres?.[CLE] === qui;
export const estLaColle = (e: Effet | null | undefined): e is Effet => posePar(e, COLLE) && e.sorte === 'compresseur';
/** La pompe qu'a posée ce kit : deux kits ont chacun la leur, sur la même basse. */
const estLaPoussee =
  (tranche: number) =>
  (e: Effet | null | undefined): e is Effet =>
    posePar(e, POUSSEE) && e.sorte === 'pompe' && lire(e.reglages, 'pompe.source') === sourceDuKit(tranche);

/** Le premier emplacement libre après le dernier effet ; sinon le dernier trou de la chaîne ; null : elle est pleine. */
export function placeAuBout(effets: readonly (Effet | null)[]): number | null {
  const l = Array.from({ length: NOMBRES.emplacements }, (_, i) => effets[i] ?? null);
  const apres = l.findLastIndex((e) => e !== null) + 1;
  if (apres < l.length) return apres;
  const trou = l.lastIndexOf(null);
  return trou < 0 ? null : trou;
}

/** L'effet de cette sorte, à cette dose : posé s'il manque, retiré à 0. null : rien ne change, ou plus de place. */
function doser(
  p: Projet,
  tranche: number,
  est: (e: Effet | null | undefined) => e is Effet,
  neuf: Effet,
  dose: Reglages | null,
): Operation | null {
  const effets = p.pistes[tranche]?.effets ?? [];
  const la = effets.findIndex((e) => est(e));
  if (dose === null) return la < 0 ? null : { op: 'poser_effet', tranche, emplacement: la, effet: null };
  const emplacement = la < 0 ? placeAuBout(effets) : la;
  if (emplacement === null) return null;
  const avant = la < 0 ? neuf : (effets[la] ?? neuf);
  return { op: 'poser_effet', tranche, emplacement, effet: { ...avant, reglages: { ...avant.reglages, ...dose } } };
}

// --- Choked by ----------------------------------------------------------------------------------------------

const groupeDe = (p: Projet, tranche: number, f: number): number =>
  lire(p.pistes[tranche]?.futs[f]?.reglages ?? VIDE, 'fut.groupe');

/** Le fût qui étouffe celui-ci : le premier autre de son groupe ; null : aucun. */
export function etouffePar(p: Projet, tranche: number, f: number): number | null {
  const g = groupeDe(p, tranche, f);
  const autre = p.pistes[tranche]?.futs.findIndex((_, i) => g !== 0 && i !== f && groupeDe(p, tranche, i) === g) ?? -1;
  return autre < 0 ? null : autre;
}

/** Ces deux fûts s'étouffent l'un l'autre : ils partagent un groupe, celui de l'autre s'il en a un, sinon le premier
 * libre. « par » null : plus rien ne l'étouffe. null : rien à faire, ou plus aucun groupe libre. */
export function etoufferPar(p: Projet, tranche: number, f: number, par: number | null): Operation | null {
  if (par === f || etouffePar(p, tranche, f) === par) return null;
  const poser = (rang: number, valeur: number): Operation => ({
    op: 'regler',
    adresse: { tranche, rang, id: 'fut.groupe' },
    valeur,
  });
  if (par === null) return poser(f, 0);
  const g = groupeDe(p, tranche, par);
  if (g !== 0) return poser(f, g);
  // Le sien se libère s'il en part le dernier.
  const pris = new Set(p.pistes[tranche]?.futs.flatMap((_, i) => (i === f ? [] : [groupeDe(p, tranche, i)])) ?? []);
  const libre = Array.from({ length: reglage('fut.groupe').max }, (_, i) => i + 1).find((x) => !pris.has(x));
  return libre === undefined
    ? null
    : { op: 'ensemble', nom: 'groupe', operations: [poser(f, libre), poser(par, libre)] };
}

// --- Ducks bass ---------------------------------------------------------------------------------------------

/** La piste Basse : la première qui joue une basse ; null : le morceau n'en a pas. */
export const laBasse = (p: Projet): number | null =>
  lesPistes(p).find(({ tranche }) => sorteDe(p, tranche) === 'basse')?.tranche ?? null;

/** Ce que la Pompe peut suivre : le Kick de la batterie de la tranche 4 ; d'un autre kit, la piste entière. */
const KICK = 5;
const PREMIERE_DE_PLUS = 8;
const sourceDuKit = (tranche: number): number =>
  tranche === BATTERIE ? KICK : tranche < BATTERIE ? tranche : 13 + tranche - PREMIERE_DE_PLUS;

/** De combien la basse se baisse sous le kick de ce kit, de 0 à 100 %. */
export function pousseeDeLaBasse(p: Projet, tranche: number): number {
  const basse = laBasse(p);
  const e = basse === null ? undefined : p.pistes[basse]?.effets.find(estLaPoussee(tranche));
  return e === undefined ? 0 : lire(e.reglages, 'pompe.quantite');
}
/** Cette quantité en dB : 50 % font −6 dB. */
export const baisseDe = (quantite: number): number => 20 * Math.log10(Math.max(1 - quantite / 100, 0));

/** Un kick saturé reste deux cents millisecondes au-dessus du seuil : sans tenue et en remontant vite, la basse est
 * revenue avant le suivant, même à 170 (essais/unitaires/futs-effets.test.ts). */
const REMONTEE: Reglages = { 'pompe.tient': 0, 'pompe.relache': 110 };

export function pousserLaBasse(p: Projet, tranche: number, quantite: number): Operation | null {
  const basse = laBasse(p);
  if (basse === null) return null;
  const neuf: Effet = {
    sorte: 'pompe',
    reglages: { 'pompe.source': sourceDuKit(tranche), ...REMONTEE },
    autres: { [CLE]: POUSSEE },
  };
  return doser(
    p,
    basse,
    estLaPoussee(tranche),
    neuf,
    quantite <= 0 ? null : { 'pompe.quantite': Math.min(quantite, 100) },
  );
}

// --- Glue ---------------------------------------------------------------------------------------------------

/** De combien de dB ce kit joue plus fort que ses sons d'usine, d'après les niveaux de ses fûts, le plus fort d'abord. Les
 * huit kits d'usine sont à la même intensité ; un fût qu'on ne reconnaît pas ne dit rien. */
function monteeDuKit(p: Projet, tranche: number): number {
  let [usine, ici] = [0, 0];
  p.pistes[tranche]?.futs.forEach((fut, f) => {
    const { nom, de } = sonDuFut(p, tranche, f);
    const son = sonsDuFut(f).find((s) => s.nom === nom && (de === '' || s.de === de));
    if (son === undefined) return;
    usine += son.energie;
    ici += son.energie * 10 ** ((niveauDuFut(fut.reglages) - niveauDuFut(son.reglages)) / 10);
  });
  return usine > 0 && ici > 0 ? 10 * Math.log10(ici / usine) : 0;
}

/** Une seule quantité, de 0 à 100 : à 0 le rapport vaut 1, rien ne se serre ; à 100, 4 pour 1. L'attaque est brève, sinon les
 * coups passeraient devant et les crêtes monteraient ; l'écoute laisse le grave, sinon chaque kick effacerait le reste. Le
 * gain rend ce que la colle prend, mesuré sur les huit kits et sur un kit poussé à fond : l'intensité reste à 1 LU près
 * jusqu'à la moitié, à 2 LU à fond (essais/unitaires/futs-effets.test.ts). */
const TAUX_DE_PLUS = 3;
const reglagesDeLaColle = (q: number, montee: number): Reglages => ({
  'compresseur.seuil': -8 - 0.12 * q,
  'compresseur.taux': 1 + (TAUX_DE_PLUS * q) / 100,
  'compresseur.attaque': 0.1,
  'compresseur.relache': 40,
  'compresseur.ecoute': 250,
  'compresseur.gain': Math.max(1.2 * (q / 50) ** 1.4 + 0.136 * montee * (q / 50) ** 0.75, 0),
});

export function colleDuKit(p: Projet, tranche: number): number {
  const e = p.pistes[tranche]?.effets.find(estLaColle);
  if (e === undefined) return 0;
  const q = ((valeurParmi(e.reglages, reglage('compresseur.taux')) - 1) / TAUX_DE_PLUS) * 100;
  return Math.round(Math.min(Math.max(q, 0), 100) * 1000) / 1000;
}

export const coller = (p: Projet, tranche: number, quantite: number): Operation | null =>
  doser(
    p,
    tranche,
    estLaColle,
    { sorte: 'compresseur', reglages: VIDE, autres: { [CLE]: COLLE } },
    quantite <= 0 ? null : reglagesDeLaColle(Math.min(quantite, 100), monteeDuKit(p, tranche)),
  );
