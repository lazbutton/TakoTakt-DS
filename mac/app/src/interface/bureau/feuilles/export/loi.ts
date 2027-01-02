// Ce que la feuille EXPORT dit avant de partir (S811), sans écran : le poids des fichiers, le temps qu'il faudra, et leur
// mise en mots.
//
// Le moteur ne s'arrête pas à la fin du morceau : il laisse s'éteindre les relâchements, l'écho et la réverbe, jusqu'à la
// dernière trame au-dessus du dernier chiffre d'un fichier en 24 bits (rendre_projet.cpp), 30 s au plus. Cette « queue »
// s'estime d'après les réglages ; les deux nombres de PLANCHER viennent de ses rendus (essais/unitaires/compose-morceaux).
import {
  aUnKit,
  BATTERIE,
  lesPistes,
  valeurDe,
  auMorceau,
  type Effet,
  type Projet,
  type Reglages,
} from '../../../../modele';
import { reglage, type IdReglage } from '../../../../gen/registre';
import { COMPOSE_EXPORT as T } from '../../../textes/compose-export';
import type { Choix } from '../../../feuilles/exporter/plan';

/** De combien de dB une queue descend avant que le moteur s'arrête, pour un envoi à moitié : l'écho, la réverbe. */
const [PLANCHER_ECHO, PLANCHER_REVERBE] = [119, 114] as const;
/** La queue la plus longue que le moteur écrit (QUEUE_MAX_S). */
const QUEUE_MAX = 30;
/** Les retours : leur tranche, ce qu'une piste et un fût leur envoient. */
const RETOURS = [
  { tranche: 5, envoi: 'tranche.envoi_echo', duFut: 'fut_couleur.echo' },
  { tranche: 6, envoi: 'tranche.envoi_reverbe', duFut: 'fut_couleur.reverbe' },
] as const;

const lu = (r: Reglages, id: IdReglage): number => {
  const v = r[id];
  return typeof v === 'number' ? v : reglage(id).defaut;
};

/** Combien de temps un effet résonne après la dernière note, en secondes. « part » : ce qu'il reçoit, de 0 à 1. */
export function queueDUnEffet(e: Effet, tempo: number, part: number): number {
  const force =
    (part * (e.sorte === 'echo' ? lu(e.reglages, 'echo.melange') : lu(e.reglages, 'reverbe.melange'))) / 100;
  if (force <= 0) return 0;
  // Un envoi dix fois plus faible commence 20 dB plus bas.
  const moins = 20 * Math.log10(force / 0.5);
  if (e.sorte === 'reverbe') {
    const duree = lu(e.reglages, 'reverbe.duree') / 1000;
    return Math.max((duree * (PLANCHER_REVERBE + moins)) / 60, 0) + lu(e.reglages, 'reverbe.avance') / 1000;
  }
  const t = lu(e.reglages, 'echo.synchro') >= 0.5 ? (lu(e.reglages, 'echo.temps_pas') * 15) / tempo : lu(e.reglages, 'echo.temps') / 1000; // prettier-ignore
  const retour = lu(e.reglages, 'echo.retour') / 100;
  if (retour >= 1) return QUEUE_MAX;
  const parTour = retour <= 0 ? Infinity : -20 * Math.log10(retour);
  return t * Math.max((PLANCHER_ECHO + moins) / parTour, 1);
}

const deQueue = (effets: readonly (Effet | null)[], tempo: number, part: number): number =>
  effets.reduce((m, e) => (e !== null && (e.sorte === 'echo' || e.sorte === 'reverbe') ? Math.max(m, queueDUnEffet(e, tempo, part)) : m), 0); // prettier-ignore

/** La queue d'une piste seule : ses relâchements, ses propres effets. */
function queueDeLaPiste(p: Projet, tranche: number, tempo: number): number {
  const piste = p.pistes[tranche];
  if (piste === undefined) return 0;
  const v = (id: IdReglage): number => valeurDe(p, { tranche, rang: 0, id });
  const relache = aUnKit(p, tranche) ? 0 : (v('env_ampli.relache') * v('ampli.longueur')) / 1000;
  return Math.max(relache, deQueue(piste.effets, tempo, 1));
}

/** Ce que reçoit un retour, de 0 à 1 : le plus fort des envois, des pistes et des fûts. */
function envoiAu(p: Projet, retour: (typeof RETOURS)[number], pistes: readonly number[]): number {
  let max = 0;
  for (const t of pistes) {
    max = Math.max(max, valeurDe(p, { tranche: t, rang: 0, id: retour.envoi }) / 100);
    if (t !== BATTERIE && !aUnKit(p, t)) continue;
    for (let rang = 0; rang < 8; rang++) max = Math.max(max, valeurDe(p, { tranche: t, rang, id: retour.duFut }) / 100);
  }
  return max;
}

/** La queue de chaque fichier : une par piste qui en a un et par retour, ou la plus longue pour le morceau entier. */
export function queues(p: Projet, choix: Choix, pistes: readonly number[], retours: readonly number[]): number[] {
  const tempo = valeurDe(p, auMorceau('morceau.tempo'));
  const toutes = lesPistes(p).map((x) => x.tranche);
  const desPistes = pistes.map((t) => queueDeLaPiste(p, t, tempo));
  const desRetours = retours.map((tranche) => {
    const r = RETOURS.find((x) => x.tranche === tranche);
    const bus = p.retours[r === RETOURS[1] ? 1 : 0];
    return r === undefined || bus === undefined ? 0 : deQueue(bus.effets, tempo, envoiAu(p, r, toutes));
  });
  const borne = (x: number): number => Math.min(x, QUEUE_MAX);
  if (choix === 'pistes') return [...desPistes, ...desRetours].map(borne);
  const general = deQueue(p.general.effets, tempo, 1);
  return [borne(Math.max(0, general, ...desPistes, ...desRetours))];
}

/** Les octets d'un WAV stéréo : « format » 0 en 24 bits, 1 en 32, 2 en 16. */
export function octets(secondes: number, frequence: number, format: number): number {
  const parEchantillon = format === 1 ? 4 : format === 2 ? 2 : 3;
  return 44 + Math.ceil(secondes * frequence) * 2 * parEchantillon;
}

/** « 34 MB », « 840 KB » : en mégaoctets décimaux, comme le Finder. */
export function poidsDit(o: number): string {
  if (o < 1e6) return T.ko(String(Math.max(Math.round(o / 1e3), 1)));
  return T.mo(o < 10e6 ? (o / 1e6).toFixed(1) : String(Math.round(o / 1e6)));
}
/** « 40 S », « 3 MIN ». */
export const tempsDit = (s: number): string => (s < 90 ? T.s(Math.max(Math.round(s), 1)) : T.min(Math.round(s / 60)));
export const forceDite = (lufs: number): string => T.lufs((Math.round(lufs * 10) / 10 || 0).toFixed(1));
