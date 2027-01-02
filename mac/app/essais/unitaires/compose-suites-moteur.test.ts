// Ce que joue le vrai moteur d'un morceau à plusieurs suites d'accords est ce qu'on lit à l'écran (S823). Le témoin est le même
// morceau déroulé à la main, d'après la Partition : une seule scène, une seule suite, des motifs d'un trait, et les notes de la
// basse et de l'arpège écrites une à une. Les deux rendus ont les mêmes octets. Il faut un moteur qui sait les sections (S802) ;
// ATELIER_AUTRE_MOTEUR en désigne un autre que celui du dossier. Sans fenêtre et sans un son : des fichiers.
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';
import type { IdReglage } from '../../src/gen/registre';
import { MESURE, NOIRE, Partition, valeurDuPas } from '../../src/interface/ecrans/pas/partition';
import {
  appliquer,
  auMorceau,
  compiler,
  detacher,
  lesSections,
  lireProjet,
  ecrireProjet,
  pasDe,
  placeDeSuite,
  projetNeuf,
  rangDAccord,
  valeurDe,
  type Operation,
  type Pas,
  type Projet,
  type Reglages,
} from '../../src/modele';

const MAC = join(import.meta.dirname, '..', '..', '..');
const MOTEUR = process.env.ATELIER_AUTRE_MOTEUR ?? join(MAC, 'build', 'moteur', 'atelier-moteur');
const DOSSIER = join(MAC, 'build', 'essais-app', `suites-moteur-${process.pid}`);
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

let rendus = 0;
/** Le morceau déroulé, en flottants. */
async function rendre(p: Projet): Promise<Buffer> {
  mkdirSync(DOSSIER, { recursive: true });
  const ou = join(DOSSIER, `${++rendus}.wav`);
  await new Promise<void>((ok, non) => {
    const options = ['--rendre', '-', ou, '--messages', '--format', '32', '--deroule'];
    const e = execFile(MOTEUR, options, (erreur) => (erreur === null ? ok() : non(new Error(erreur.message))));
    e.stdin?.end(Buffer.concat(compiler(p).map((m) => coder(m))));
  });
  return readFileSync(ou);
}

const [ACCORDS, BASSE, ARPEGE, BATTERIE] = [0, 1, 2, 4];
const PAS = 128;
const faire = (p: Projet, ...l: readonly (Operation | null)[]): Projet =>
  l.reduce((q, o) => (o === null ? q : appliquer(q, o).projet), p);
const regler = (tranche: number, id: IdReglage, valeur: number, rang = 0): Operation => ({ op: 'regler', adresse: { tranche, rang, id }, valeur }); // prettier-ignore
const duMorceau = (id: IdReglage, valeur: number, rang = 0): Operation => ({ op: 'regler', adresse: auMorceau(id, rang), valeur }); // prettier-ignore

/** Huit mesures, quatre sections de longueurs différentes, quatre suites ; des motifs qui n'y tombent pas juste. */
function leMorceau(repart: number): Projet {
  let p = faire(
    projetNeuf('suites'),
    duMorceau('morceau.nb_accords', 3),
    ...[8, 4, 4].flatMap((d, k) => [duMorceau('accord.duree', d, k), duMorceau('accord.fondamentale', 2 * k, k)]),
    duMorceau('morceau.nb_scenes', 4),
    ...[2, 2, 1, 3].map((m, k) => duMorceau('scene.cycle', m, k)),
    regler(ACCORDS, 'motif.longueur', 16),
    regler(BASSE, 'motif.longueur', 12),
    regler(ARPEGE, 'motif.longueur', 24),
    ...[0, 6, 11].map((k) => ({ op: 'poser_pas', tranche: ACCORDS, rang: k, pas: [pasDe({ 'pas.actif': 1, 'pas.duree': 3 })] }) as const), // prettier-ignore
    ...[0, 2, 3, 5, 7, 10].map((k, i) => ({ op: 'poser_pas', tranche: BASSE, rang: k, pas: [pasDe({ 'pas.actif': 1, 'pas.degre': i })] }) as const), // prettier-ignore
    ...[0, 1, 3, 4, 7, 9, 14, 20].map((k) => ({ op: 'poser_pas', tranche: ARPEGE, rang: k, pas: [pasDe({ 'pas.actif': 1 })] }) as const), // prettier-ignore
    ...[0, 4, 10].map((k) => ({ op: 'poser_pas', tranche: BATTERIE, rang: k, pas: [pasDe({ 'frappe.actif': 1 })] }) as const), // prettier-ignore
  );
  for (const s of [1, 2, 3]) p = faire(p, detacher(p, s));
  return faire(
    p,
    duMorceau('morceau.repart', repart),
    duMorceau('accord.qualite', 1, rangDAccord(1, 0)),
    { op: 'inserer_accord', rang: rangDAccord(1, 1), accord: { 'accord.fondamentale': 7, 'accord.qualite': 4, 'accord.duree': 3 } }, // prettier-ignore
    duMorceau('accord.fondamentale', 9, rangDAccord(2, 0)),
    { op: 'deplacer_accord', de: rangDAccord(3, 0), vers: rangDAccord(3, 1) },
    duMorceau('accord.renversement', 2, rangDAccord(3, 0)),
  );
}

/** Le même, d'un trait, d'après ce que lit l'écran. */
function aPlat(p: Projet): Projet {
  const accords: Reglages[] = [];
  const pas = new Map<number, Pas[]>([ACCORDS, BASSE, ARPEGE].map((t) => [t, []]));
  const frappes: Pas[] = [];
  for (const { rang, debut, mesures } of lesSections(p)) {
    const ou = placeDeSuite(p, rang, debut);
    const [de, a] = [debut * MESURE, (debut + mesures) * MESURE];
    for (const [t, l] of pas) {
      const piste = p.pistes[t];
      if (piste === undefined) throw new Error('pas de piste');
      const part = new Partition(p.morceau, piste, t, ou);
      for (let k = de / part.d; k < a / part.d; k++) {
        const x = part.pas(k);
        // (Une note écrite vaut son octave : celle du motif reste à zéro.)
        l.push(t === ACCORDS ? x : { ...x, reglages: { ...x.reglages, 'pas.note': part.notes(k).notes[0] ?? 0 } });
      }
      if (t !== ACCORDS) continue;
      for (const x of part.accordsEntre(de, a)) {
        const duree = (Math.min(x.fin, a) - Math.max(x.debut, de)) / NOIRE;
        accords.push({ ...p.morceau.accords[x.rang], 'accord.duree': duree });
      }
    }
    const kit = p.pistes[BATTERIE];
    if (kit === undefined) throw new Error('pas de kit');
    const part = new Partition(p.morceau, kit, BATTERIE, ou);
    for (let k = de / part.d; k < a / part.d; k++)
      frappes.push(kit.futs[0]?.frappes[part.rangDuFut(k, 0)] ?? pasDe({}));
  }
  expect(accords.length).toBeLessThanOrEqual(16);
  return faire(
    projetNeuf('à plat'),
    duMorceau('morceau.nb_accords', accords.length),
    ...accords.flatMap((x, k) => Object.entries(x).map(([id, v]) => duMorceau(id as IdReglage, v as number, k))),
    duMorceau('scene.cycle', 8),
    ...[BASSE, ARPEGE].flatMap((t) => [regler(t, 'motif.suit', 0), regler(t, 'motif.sens', 5)]),
    ...[...pas].flatMap(([t, l]): Operation[] => [regler(t, 'motif.longueur', PAS), { op: 'poser_pas', tranche: t, rang: 0, pas: l }]), // prettier-ignore
    regler(BATTERIE, 'motif.longueur', PAS),
    { op: 'poser_pas', tranche: BATTERIE, rang: 0, pas: frappes.slice(0, 64) },
    { op: 'poser_pas', tranche: BATTERIE, rang: 512, pas: frappes.slice(64) },
  );
}

it('les quatre suites sonnent comme on les lit, que les sections repartent ou non', { timeout: 120_000 }, async () => {
  const [non, oui] = [leMorceau(0), leMorceau(1)];
  const sons = await Promise.all([non, oui].map(rendre));
  for (const [i, p] of [non, oui].entries()) {
    const temoin = aPlat(p);
    expect(temoin.pistes[BASSE]?.pas.filter((x) => valeurDuPas(x, 'pas.actif') !== 0).length).toBeGreaterThan(40);
    expect(sons[i]?.equals(await rendre(temoin)), `repart ${i}`).toBe(true);
  }
  // Et ce n'est pas du silence, ni deux fois le même morceau.
  expect(sons[0]?.equals(sons[1] ?? Buffer.alloc(0))).toBe(false);
  const faux = faire(oui, duMorceau('accord.fondamentale', 11, rangDAccord(2, 0)));
  expect(sons[1]?.equals(await rendre(faux))).toBe(false);
  expect(valeurDe(faux, auMorceau('accord.fondamentale'))).toBe(0);
  // Enregistré, rouvert, il sonne pareil.
  expect(sons[1]?.equals(await rendre(lireProjet(ecrireProjet(oui))))).toBe(true);
});
