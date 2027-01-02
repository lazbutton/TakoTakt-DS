// Ce qu'on vient de jouer, posé dans les pas : des fonctions pures, sans écran ni moteur. Le moteur a daté
// chaque note à la place du morceau qu'on entendait (note_jouee) ; ici elle trouve son pas.
//
// On garde la dernière phrase : le dernier tour de motif, compté depuis la dernière note. Chaque pas du motif n'y
// est donc joué qu'une fois. D'un accord, la note la plus haute reste : un pas n'en porte qu'une. Un pas joué
// remplace celui qui y était, sauf ses verrous ; les autres restent.
import { borner, reglage, type IdReglage } from '../../gen/registre';
import {
  estUnKit,
  PAS_VIDE,
  valeurParmi,
  type Operation,
  type Pas,
  type Piste,
  type PlaceDeSuite,
  type Projet,
} from '../../modele';
import { versCela } from '../ecrans/pas/motifs';
import { NOIRE, Partition } from '../ecrans/pas/partition';

/** Une note jouée à la main pendant la lecture. « debut », « fin » : en doubles croches depuis le début du morceau
 * (pas_morceau) ; fin nulle : elle tient encore. Pour un kit, « note » est le fût. */
export interface NotePrise {
  tranche: number;
  note: number;
  velocite: number;
  debut: number;
  fin: number | null;
  /** Dans la lecture où on l'a jouée, la section qui jouait à cette place ; sans lui, la suite du morceau. */
  ou?: (pas: number) => PlaceDeSuite;
  /** De même, son rang, maintenant : elle a pu changer de place. */
  scene?: (pas: number) => number;
  /** La lettre qu'une main faisait jouer là à ce bras, à la place de celle de sa section ; null : aucune. */
  lettre?: (pas: number) => number | null;
  /** Est-elle encore au morceau ? */
  existe?: (pas: number) => boolean;
}

const PAS = 64;
/** Le rang de « 1/8 T » dans motif.division : les triolets n'ont pas de swing. */
const TRIOLET = 2;
const DOUBLE_CROCHE = NOIRE / 4;

/** La paire de pas que le swing déforme autour de « t » (en impulsions) : son début, sa longueur, et la place du second une
 * fois retardé. null : pas de swing ici. */
function paireDuSwing(p: Projet, tranche: number, t: number, d: number): readonly [number, number, number] | null {
  const motif = p.pistes[tranche]?.motif ?? {};
  const propre = valeurParmi(motif, reglage('motif.swing'));
  const swing = propre > 50 ? propre : valeurParmi(p.morceau.reglages, reglage('morceau.swing'));
  if (swing <= 50 || valeurParmi(motif, reglage('motif.division')) === TRIOLET) return null;
  const paire = propre > 50 ? 2 * d : NOIRE / 2;
  return [Math.floor(t / paire) * paire, paire, (paire * swing) / 100];
}
/** Où tomberait cet instant sans le swing : l'inverse de Sequenceur::swinguer du moteur. */
export function sansSwing(p: Projet, tranche: number, t: number, d: number): number {
  const sw = paireDuSwing(p, tranche, t, d);
  if (sw === null) return t;
  const [base, paire, impair] = sw;
  const [x, moitie] = [t - base, paire / 2];
  return base + (x < impair ? (x * moitie) / impair : moitie + ((x - impair) * moitie) / (paire - impair));
}
/** Où sonne, avec le swing, ce qui est écrit à « t ». */
export function avecSwing(p: Projet, tranche: number, t: number, d: number): number {
  const sw = paireDuSwing(p, tranche, t, d);
  if (sw === null) return t;
  const [base, paire, impair] = sw;
  const [x, moitie] = [t - base, paire / 2];
  return base + (x < moitie ? (x * impair) / moitie : impair + ((x - moitie) * (paire - impair)) / moitie);
}

/** Les réglages d'un pas qui vient d'être joué : ceux d'avant ne valent plus, ses verrous si. */
const pasJoue = (avant: Pas, v: Readonly<Partial<Record<IdReglage, number>>>): Pas => ({ ...avant, reglages: v });

const velociteDe = (id: IdReglage, n: NotePrise): number => borner(reglage(id), Math.round(n.velocite));

/** Un pas joué : « k », son numéro depuis le début du morceau. */
interface Posee {
  k: number;
  duree: number;
  note: NotePrise;
}

/** Ce que ces notes changent à la piste, en une opération ; null : rien. « ici » : où en est la lecture, pour une
 * note qui tient encore. Chacune se pose dans la section où
 * on l'a jouée. */
export function capturer(
  p: Projet,
  tranche: number,
  notes: readonly NotePrise[],
  ici: number,
): { operation: Operation; pas: number } | null {
  const piste = p.pistes[tranche];
  if (piste === undefined) return null;
  const q = new Partition(p.morceau, piste, tranche);
  const la = ({ k, note }: Posee): Partition => laSection(p, piste, q, note, k);
  const placer = (n: NotePrise): Posee => {
    const debut = sansSwing(p, tranche, n.debut * DOUBLE_CROCHE, q.d) / q.d;
    const fin = sansSwing(p, tranche, Math.max(n.fin ?? ici, n.debut) * DOUBLE_CROCHE, q.d) / q.d;
    return { k: Math.max(Math.round(debut), 0), duree: Math.max(Math.round(fin - debut), 1), note: n };
  };
  const posees = notes.filter((n) => n.tranche === tranche).map(placer);
  if (posees.length === 0) return null;
  const dernier = Math.max(...posees.map((x) => x.k));
  // Un fût garde le dernier tour de sa boucle à lui.
  if (estUnKit(tranche, piste))
    return capturerLesFuts(
      p,
      q,
      la,
      posees.filter((x) => x.k > dernier - q.longueurDe(x.note.note)),
    );
  const phrase = posees.filter((x) => x.k > dernier - q.longueur);

  // La plus haute de chaque pas ; la même note rejouée dans le pas : la dernière.
  const gardees: Posee[] = [];
  for (const x of phrase) {
    const autre = gardees.findIndex((y) => y.k === x.k);
    if (autre < 0) gardees.push(x);
    else if (x.note.note >= (gardees[autre]?.note.note ?? 0)) gardees[autre] = x;
  }
  const apres = [...piste.pas];
  for (const x of gardees) {
    const { k, duree, note } = x;
    const section = la(x);
    const rang = section.rang(k);
    apres[rang] = pasJoue(apres[rang] ?? PAS_VIDE, {
      'pas.actif': 1,
      'pas.velocite': velociteDe('pas.velocite', note),
      'pas.duree': borner(reglage('pas.duree'), duree),
      ...section.pourJouer(k, note.note),
    });
  }
  const operation = versCela(tranche, piste.pas, apres);
  return operation === null ? null : { operation, pas: gardees.length };
}

/** Le bras, dans la section où est ce pas quand on a joué cette note. */
function laSection(p: Projet, piste: Piste, q: Partition, { ou }: NotePrise, k: number): Partition {
  return ou === undefined ? q : new Partition(p.morceau, piste, q.tranche, ou((k * q.d) / DOUBLE_CROCHE));
}

function capturerLesFuts(
  p: Projet,
  q: Partition,
  la: (x: Posee) => Partition,
  phrase: readonly Posee[],
): ReturnType<typeof capturer> {
  const futs = p.pistes[q.tranche]?.futs ?? [];
  const parPas = new Map<number, Pas>();
  for (const x of phrase) {
    const { k, note } = x;
    const rang = la(x).rangDuFut(k, note.note);
    const avant = futs[note.note]?.frappes[rang];
    if (futs[note.note] === undefined) continue;
    parPas.set(
      note.note * PAS + rang,
      pasJoue(avant ?? PAS_VIDE, { 'frappe.actif': 1, 'frappe.velocite': velociteDe('frappe.velocite', note) }),
    );
  }
  const operations = [...parPas].map(
    ([rang, pas]) => ({ op: 'poser_pas', tranche: q.tranche, rang, pas: [pas] }) as const,
  );
  return operations.length === 0
    ? null
    : { operation: { op: 'ensemble', nom: 'pas', operations }, pas: operations.length };
}
