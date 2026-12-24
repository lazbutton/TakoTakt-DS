// « Idées » : un motif proposé pour la piste, dans la gamme du morceau et sur ses accords. Une fonction pure et semée :
// la même graine, sur le même projet, rend toujours le même motif. Une mesure en donne quatre, comme on écrit une
// boucle : elle, elle à peu près, elle, puis une réponse. Le motif garde sa longueur, son pas et son sens.
import { NOMBRES, reglage, type IdReglage } from '../../../gen/registre';
import { estUnKit, PAS_VIDE, type Operation, type Pas, type Projet } from '../../../modele';
import { avec } from '../../ecrans/pas/motifs';
import { estActif, MESURE, NOIRE, Partition, SENS, valeurDuPas } from '../../ecrans/pas/partition';
import { FORCES } from '../../fenetre/force';
import { echelon, gammeDe, noteDeLEchelon } from '../../fenetre/gamme';

type Tirage = () => number;
/** Un hasard semé (mulberry32), de 0 à 1. */
function semer(graine: number): Tirage {
  let a = Math.imul(graine + 1, 0x9e3779b1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const parmi = <T>(t: Tirage, l: readonly [T, ...T[]]): T => l[Math.floor(t() * l.length)] ?? l[0];

/** Ce que vaut un moment de la mesure : 2 sur un temps, 1 entre deux, 0 ailleurs. */
const poids = (instant: number): 0 | 1 | 2 => (instant % NOIRE === 0 ? 2 : instant % (NOIRE / 2) === 0 ? 1 : 0);

/** Les pas d'une mesure où tombe une note : le premier presque toujours, les temps plus que le reste. */
function rythme(t: Tirage, n: number, d: number, chances: readonly [number, number, number]): boolean[] {
  return Array.from({ length: n }, (_, i) => t() < (i === 0 ? 0.92 : chances[poids(i * d)]));
}
/** La mesure m d'une boucle : la première, elle à peu près, elle, une réponse. */
function mesures<T>(nombre: number, une: () => T, presque: (x: T) => T): T[] {
  const a = une();
  return Array.from({ length: nombre }, (_, m) => (m % 4 === 3 ? une() : m % 4 === 1 ? presque(a) : a));
}

type Ecrit = Partial<Record<IdReglage, number>>;

export function idee(p: Projet, tranche: number, graine: number): Operation | null {
  const piste = p.pistes[tranche];
  if (piste === undefined) return null;
  const t = semer(graine * 8 + tranche);
  const q = new Partition(p.morceau, piste, tranche);
  const n = Math.max(1, Math.round(MESURE / q.d));
  const nombre = Math.ceil(q.longueur / n);
  if (estUnKit(tranche, piste)) return batterie(t, q, n, nombre);

  const arpege = q.sens < SENS.accord;
  const chances: readonly [number, number, number] = arpege ? [0.8, 0.9, 1] : [0.12, 0.42, 0.72];
  const temps = mesures(
    nombre,
    () => rythme(t, n, q.d, chances),
    (x) => x.map((joue, i) => (i > n / 2 && t() < 0.18 ? !joue : joue)),
  ).flat();

  // La hauteur part de là où la piste chante déjà.
  const gamme = gammeDe(p);
  const la = piste.pas.filter(estActif).map((x) => valeurDuPas(x, 'pas.note') + q.plus);
  const milieu = la.length === 0 ? 72 : la.reduce((s, x) => s + x, 0) / la.length;
  const centre = Math.round(echelon(gamme, Math.round(milieu)));
  let ici = centre;
  /** Où chantait chaque pas de la première mesure : celles qui la reprennent reprennent aussi sa mélodie. */
  const chantait = new Map<number, number>();
  const debuts = temps.flatMap((joue, k) => (joue && k < q.longueur ? [k] : []));
  const pas: Pas[] = Array.from({ length: q.longueur }, () => PAS_VIDE);
  debuts.forEach((k, i) => {
    const instant = k * q.d;
    const fort = poids(instant) === 2;
    const ecrit: Ecrit = {
      'pas.actif': 1,
      'pas.velocite': fort ? FORCES.fort : t() < 0.3 ? FORCES.doux : FORCES.moyen,
    };
    if (!arpege) ecrit['pas.duree'] = Math.min((debuts[i + 1] ?? q.longueur) - k, parmi(t, [1, 2, 2, 3, 4]));
    if (q.hauteur === 'note') {
      const [mesure, place] = [Math.floor(k / n) % 4, k % n];
      const ecart = parmi(t, [-2, -1, -1, 0, 1, 1, 2]);
      ici = (mesure === 3 || k < n ? undefined : chantait.get(place)) ?? ici + ecart;
      if (Math.abs(ici - centre) > 5) ici = centre + Math.sign(ici - centre) * 3;
      // Sur un temps, une note de l'accord : la plus proche, si la gamme l'a.
      const accord = new Set(q.accordA(instant).notes.map((x) => x % 12));
      if (fort) ici = [0, 1, -1, 2, -2].map((e) => ici + e).find((x) => accord.has(classe(x))) ?? ici;
      if (k < n) chantait.set(place, ici);
      Object.assign(ecrit, q.pourJouer(k, noteDeLEchelon(gamme, ici)));
    } else if (q.hauteur === 'degre') {
      ecrit['pas.degre'] = degre(i === 0 || (fort && t() < 0.6) ? 'R' : parmi(t, ['R', '5', '8', '8', '7', '3']));
    }
    pas[k] = avec(PAS_VIDE, ecrit);
  });
  return { op: 'poser_pas', tranche, rang: 0, pas };

  function classe(rang: number): number {
    return ((noteDeLEchelon(gamme, rang) % 12) + 12) % 12;
  }
}
const degre = (nom: string): number => Math.max(reglage('pas.degre').choix.indexOf(nom), 0);

/** Kick, caisse et charley sur une assise de danse ; les autres fûts, un ou deux de temps en temps. */
function batterie(t: Tirage, q: Partition, n: number, nombre: number): Operation {
  const place = (k: number): { temps: number; poids: 0 | 1 | 2 } => ({
    temps: Math.floor((k * q.d) / NOIRE) % 4,
    poids: poids(k * q.d),
  });
  const droit = t() < 0.6;
  const serre = t() < 0.5;
  const ornement = parmi(t, [5, 6, 6, 7]);
  const joue: ((k: number) => number)[] = [
    (k) => {
      const { temps, poids: w } = place(k);
      if (w === 2) return droit || temps === 0 || (temps === 2 && t() < 0.7) ? FORCES.fort : 0;
      return t() < (droit ? 0.05 : 0.16) ? FORCES.moyen : 0;
    },
    (k) => {
      const { temps, poids: w } = place(k);
      if (w === 2) return temps % 2 === 1 ? FORCES.fort : 0;
      return t() < 0.06 ? FORCES.doux : 0;
    },
    (k) => {
      const { poids: w } = place(k);
      if (w === 1) return FORCES.fort;
      return serre && (w === 2 || t() < 0.5) ? FORCES.doux : 0;
    },
    (k) => (place(k).temps === 3 && place(k).poids === 1 && t() < 0.6 ? FORCES.moyen : 0),
    (k) => (place(k).temps % 2 === 1 && place(k).poids === 2 && t() < 0.5 ? FORCES.moyen : 0),
  ];
  const operations: Operation[] = Array.from({ length: NOMBRES.futs }, (_, f) => {
    const un = joue[f] ?? ((k: number) => (f === ornement && place(k).poids === 0 && t() < 0.22 ? FORCES.moyen : 0));
    const forces = mesures(
      nombre,
      () => Array.from({ length: n }, (_, k) => un(k)),
      (x) => x,
    ).flat();
    const pas = Array.from({ length: q.longueur }, (_, k) => {
      const force = forces[k] ?? 0;
      return force === 0 ? PAS_VIDE : avec(PAS_VIDE, { 'frappe.actif': 1, 'frappe.velocite': force });
    });
    return { op: 'poser_pas', tranche: q.tranche, rang: f * NOMBRES.pas, pas };
  });
  return { op: 'ensemble', nom: 'idée', operations };
}

/** Combien d'idées chaque piste a déjà reçues : le premier clic rend toujours la première. */
const rendues = new Map<number, number>();
export function prochaineIdee(p: Projet, tranche: number): Operation | null {
  const n = rendues.get(tranche) ?? 0;
  rendues.set(tranche, n + 1);
  return idee(p, tranche, n);
}
