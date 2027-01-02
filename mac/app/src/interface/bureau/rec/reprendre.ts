// CAPTURE : ce qu'on vient de jouer pendant la lecture, sans avoir allumé REC, écrit dans la variation qui joue. Un mot à
// côté de REC, tant qu'il y a de quoi reprendre sur le bras choisi ; un seul « défaire ».
//
// Les notes sont gardées d'office (../../etat/prises.svelte.ts). Comme dans la capture de l'autre fenêtre
// (../../etat/capture.ts), on en reprend le dernier tour de la boucle, compté depuis la dernière note ; chacune s'écrit
// ensuite comme l'aurait fait REC (../../bras/rec/lois.ts) : au pas le plus proche, ou là où on l'a jouée si REC est FREE.
import { estUnKit, type Operation, type PlaceDeSuite, type Projet } from '../../../modele';
import { jouee } from '../../bras/pas/jouee';
import { DOUBLE, duree, ecartAuPas, ecrireLaNote, lePlusProche, partitionDe, rangDe } from '../../bras/rec/lois';
import { annoncer } from '../../etabli/annonces/annoncer';
import { atelier } from '../../etat/atelier.svelte';
import type { NotePrise } from '../../etat/capture';
import { magasin } from '../../etat/magasin.svelte';
import { metronome } from '../../etat/metronome.svelte';
import { ouSuiteA } from '../../etat/suite.svelte';
import { ecriture } from '../compo/etat.svelte';
import { bureau } from '../etat.svelte';
import { idee } from '../harmonie/idee.svelte';
import { lesAutresTranches } from './boucle';
import { prise } from './prise.svelte';

export interface OuEtComment {
  /** La variation d'où part la boucle qu'on entend. */
  readonly variation: number;
  /** Où en est la lecture, pour une note qui tient encore. */
  readonly ici: number;
  /** REC est FREE, à ce tempo : chaque note garde son avance ou son retard ; null : au pas. */
  readonly libre: number | null;
  /** La section qui jouait à cette place (en doubles croches) ; sans lui, tout se compte du début du morceau. */
  readonly ou?: (pas: number) => PlaceDeSuite;
}
/** Ce que ces notes écriraient dans ce bras ; null : rien. Sans écran. */
export function reprise(
  p: Projet,
  tranche: number,
  notes: readonly NotePrise[],
  { variation, ici, libre, ou }: OuEtComment,
): Operation | null {
  const piste = p.pistes[tranche];
  const part = partitionDe(p, tranche);
  if (piste === undefined || part === null) return null;
  const kit = estUnKit(tranche, piste);
  const la = (k: number): PlaceDeSuite | undefined => ou?.((k * part.d) / DOUBLE);
  const posees = notes
    .filter((n) => n.tranche === tranche && (!kit || piste.futs[n.note] !== undefined))
    .map((n) => ({ n, k: lePlusProche(p, tranche, n.debut) }));
  const dernier = Math.max(...posees.map((x) => x.k));
  // D'un pas, la plus haute reste ; la même rejouée, la dernière. D'un kit, chaque fût a le sien.
  const gardees = new Map<number, (typeof posees)[number]>();
  for (const x of posees) {
    const fut = kit ? x.n.note : undefined;
    const tour = fut === undefined ? part.longueur : part.longueurDe(fut);
    if (x.k <= dernier - tour) continue;
    const rang = rangDe(p, tranche, x.k, variation, fut ?? null, la(x.k));
    const autre = gardees.get(rang);
    if (autre === undefined || x.n.note >= autre.n.note) gardees.set(rang, x);
  }
  const operations = [...gardees].flatMap(([rang, { n, k }]): Operation[] => {
    const { note, velocite, debut } = n;
    const section = la(k);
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

/** Y a-t-il de quoi reprendre ? REC allumé, c'est lui qui écrit. */
export const aReprendre = (): boolean => atelier.aCapturer && !prise.allume && bureau.place > 0;

export function reprendre(): void {
  if (!aReprendre()) return;
  // Comme REC : une idée qu'on n'a pas gardée s'en va.
  idee.revenir();
  const { piste: tranche } = atelier;
  const ici = magasin.position?.pas_morceau ?? 0;
  const tempo = magasin.position?.tempo ?? 120;
  const o = reprise(atelier.projet, tranche, atelier.prises.retirer(tranche), {
    variation: jouee(tranche),
    ici,
    libre: metronome.libre ? tempo : null,
    ou: ouSuiteA,
  });
  if (o === null) return;
  atelier.faire(o);
  if (!atelier.estUnKit(tranche)) ecriture.recadrer();
  void annoncer('pieuvre-enregistre', { piste: Math.max(bureau.place - 1, 0), mesures: 0 }, 1.2);
}
