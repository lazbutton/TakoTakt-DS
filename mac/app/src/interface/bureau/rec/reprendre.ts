// CAPTURE : ce qu'on vient de jouer pendant la lecture, sans avoir allumé REC, écrit là où on l'a joué : dans la section qu'on
// entendait (section.ts), ou dans la variation qui joue. Un mot à côté de REC, tant qu'il y a de quoi reprendre sur le bras
// choisi ; un seul « défaire ».
//
// Les notes sont gardées d'office (../../etat/prises.svelte.ts). Comme dans la capture de l'autre fenêtre
// (../../etat/capture.ts), on en reprend le dernier tour de la boucle, compté depuis la dernière note ; chacune s'écrit
// ensuite comme l'aurait fait REC (../../bras/rec/lois.ts) : au pas le plus proche, ou là où on l'a jouée si REC est FREE.
import { estUnKit, type Operation, type PlaceDeSuite, type Projet } from '../../../modele';
import { nouveauGeste } from '../../composants/gestes';
import { jouee } from '../../bras/pas/jouee';
import { DOUBLE, duree, ecartAuPas, ecrireLaNote, lePlusProche, partitionDe, rangDe } from '../../bras/rec/lois';
import { annoncer } from '../../etabli/annonces/annoncer';
import { atelier } from '../../etat/atelier.svelte';
import type { NotePrise } from '../../etat/capture';
import { magasin } from '../../etat/magasin.svelte';
import { metronome } from '../../etat/metronome.svelte';
import { ecriture } from '../compo/etat.svelte';
import { avis } from '../compose/editeur/avis.svelte';
import { change } from '../live/change.svelte';
import { dansLaSection, lesEtapes, type Ecrit } from '../compose/editeur/ecrire';
import { compose } from '../compose/etat.svelte';
import { bureau } from '../etat.svelte';
import { idee } from '../harmonie/idee.svelte';
import { lesAutresTranches } from './boucle';
import { prise } from './prise.svelte';
import { rendreALaSection, sectionOuEcrire } from './section';

export interface OuEtComment {
  /** La variation d'où part la boucle qu'on entend. */
  readonly variation: number;
  /** Où en est la lecture, pour une note qui tient encore. */
  readonly ici: number;
  /** REC est FREE, à ce tempo : chaque note garde son avance ou son retard ; null : au pas. */
  readonly libre: number | null;
}
/** Une note, et son pas depuis le début du morceau. */
interface Posee {
  readonly n: NotePrise;
  readonly k: number;
}
/** Celles du dernier tour de ce bras, compté depuis la dernière ; d'un kit, du tour de chaque fût. */
function leDernierTour(p: Projet, tranche: number, notes: readonly NotePrise[]): readonly Posee[] {
  const piste = p.pistes[tranche];
  const part = partitionDe(p, tranche);
  if (piste === undefined || part === null) return [];
  const kit = estUnKit(tranche, piste);
  const posees = notes
    .filter((n) => n.tranche === tranche && (!kit || piste.futs[n.note] !== undefined))
    .map((n) => ({ n, k: lePlusProche(p, tranche, n.debut) }));
  const dernier = Math.max(...posees.map((x) => x.k));
  return posees.filter((x) => x.k > dernier - (kit ? part.longueurDe(x.n.note) : part.longueur));
}
function ecrire(
  p: Projet,
  tranche: number,
  posees: readonly Posee[],
  { variation, ici, libre }: OuEtComment,
): Operation | null {
  const piste = p.pistes[tranche];
  const part = partitionDe(p, tranche);
  if (piste === undefined || part === null) return null;
  const kit = estUnKit(tranche, piste);
  /** La section où l'on a joué cette note, là où est son pas. */
  const la = (n: NotePrise, k: number): PlaceDeSuite | undefined => n.ou?.((k * part.d) / DOUBLE);
  // D'un pas, la plus haute reste ; la même rejouée, la dernière. D'un kit, chaque fût a le sien.
  const gardees = new Map<number, Posee>();
  for (const x of posees) {
    const rang = rangDe(p, tranche, x.k, variation, kit ? x.n.note : null, la(x.n, x.k));
    const autre = gardees.get(rang);
    if (autre === undefined || x.n.note >= autre.n.note) gardees.set(rang, x);
  }
  const operations = [...gardees].flatMap(([rang, { n, k }]): Operation[] => {
    const { note, velocite, debut } = n;
    const section = la(n, k);
    const o = ecrireLaNote(p, {
      ...(section === undefined ? {} : { ou: section }),
      ...{ tranche, note, velocite, k, rang },
      duree: duree(p, tranche, debut, Math.max(n.fin ?? ici, debut)),
      decalage: libre === null ? 0 : ecartAuPas(p, tranche, k, debut, libre, kit ? note : null),
    });
    return o === null ? [] : [...lesAutresTranches(p, tranche, rang, note), o];
  });
  return operations.length === 0 ? null : { op: 'ensemble', nom: 'enregistrer', operations };
}

/** Ce que ces notes écriraient dans ce bras, d'une seule variation ; null : rien. Sans écran. */
export const reprise = (p: Projet, tranche: number, notes: readonly NotePrise[], ou: OuEtComment): Operation | null =>
  ecrire(p, tranche, leDernierTour(p, tranche, notes), ou);

/** Y a-t-il de quoi reprendre ? REC allumé, c'est lui qui écrit. */
export const aReprendre = (): boolean => atelier.aCapturer && !prise.allume && bureau.place > 0;

export function reprendre(): void {
  if (aReprendre()) reprendreLe(atelier.piste);
}
interface Ecrite {
  readonly section: number;
  readonly e: Pick<Ecrit, 'mise' | 'allume' | 'avec' | 'recouvre' | 'attendaient'>;
}
const RIEN = { mise: [], allume: [], avec: [], recouvre: [], attendaient: [] } as const;
/** La page montre une section où l'on vient d'écrire : celle qu'on regardait, sauf si, faute de place, une autre en a changé avec
 * elle. La ligne les nomme toutes. */
function dire(ecrites: readonly Ecrite[], tranche: number, numero: number): void {
  const pleine = ecrites.find((x) => x.e.avec.length > 0);
  const la = pleine ?? ecrites.find((x) => x.section === compose.section) ?? ecrites.at(-1);
  if (la === undefined) return;
  compose.montrer(la.section);
  const avec = ecrites.flatMap((x) => x.e.avec).filter((s) => s !== la.section);
  avis.ecrit(la.section, tranche, numero, { ...la.e, avec: [...new Set(avec)].sort((a, b) => a - b) });
}
/** Écrit dans ce bras ce qu'on vient d'y jouer ; rend combien de notes on y a reprises. */
export function reprendreLe(tranche: number): number {
  // Comme REC : une idée qu'on n'a pas gardée s'en va.
  idee.revenir();
  const comment = {
    ici: magasin.position?.pas_morceau ?? 0,
    libre: metronome.libre ? (magasin.position?.tempo ?? 120) : null,
  };
  const posees = leDernierTour(atelier.projet, tranche, atelier.prises.retirer(tranche));
  const d = partitionDe(atelier.projet, tranche)?.d ?? DOUBLE;
  const numero = nouveauGeste();
  // Le dernier tour peut passer d'une section à l'autre : chacune garde ce qu'on y a joué.
  // Dans LIVE, une case lancée à la main a sa lettre, quelle que soit la section.
  const places = new Map<string, { section: number | null; variation: number; siennes: Posee[] }>();
  for (const x of posees) {
    const pas = (x.k * d) / DOUBLE;
    const lettre = x.n.lettre?.(pas) ?? null;
    const section = lettre === null ? sectionOuEcrire(x.n.scene?.(pas) ?? compose.section) : null;
    const variation = lettre ?? jouee(tranche);
    const cle = section === null ? `variation ${variation}` : `section ${section}`;
    places.set(cle, { section, variation, siennes: [...(places.get(cle)?.siennes ?? []), x] });
  }
  const ecrites: Ecrite[] = [];
  let combien = 0;
  const compter = (o: Operation | null): Operation | null => {
    if (o?.op === 'ensemble') combien += o.operations.filter((x) => x.op === 'poser_pas').length;
    return o;
  };
  for (const { section, variation: lettre, siennes } of places.values()) {
    if (section === null) {
      const o = compter(ecrire(atelier.projet, tranche, siennes, { ...comment, variation: lettre }));
      if (o === null) continue;
      const avant = atelier.projet;
      atelier.faire(o, numero);
      // Le motif d'une case de LIVE est à des sections : elles changent toutes, et se nomment.
      const [premiere, ...autres] = atelier.meneLeMorceau ? change.ecrit(numero, tranche, avant) : [];
      if (premiere !== undefined) ecrites.push({ section: premiere, e: { ...RIEN, avec: autres } });
      continue;
    }
    const e = dansLaSection(atelier.projet, section, tranche, (p, variation) =>
      compter(ecrire(p, tranche, siennes, { ...comment, variation })),
    );
    if (e === null) continue;
    rendreALaSection(section, tranche);
    for (const o of lesEtapes(e)) atelier.faire(o, numero);
    ecrites.push({ section, e });
  }
  if (combien === 0) return 0;
  dire(ecrites, tranche, numero);
  if (tranche === atelier.piste && !atelier.estUnKit(tranche)) ecriture.recadrer();
  void annoncer('pieuvre-enregistre', { piste: Math.max((atelier.placeDe(tranche) ?? 0) - 1, 0), mesures: 0 }, 1.2);
  return combien;
}
