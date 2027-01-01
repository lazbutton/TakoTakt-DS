// Les motifs prêts : le code redit le relevé (PLAN-POSTS-motifs.json), et chacun se pose tel quel dans une variation, au
// tempo du morceau.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { reglage } from '../gen/registre';
import { Partition } from '../interface/ecrans/pas/partition';
import {
  appliquer,
  auMorceau,
  BASSES,
  BATTERIE,
  BATTERIES,
  motifsPour,
  NOMS_DES_FUTS,
  PAS_VIDE,
  poserLeMotif,
  projetNeuf,
  rangDeFrappe,
  tenueDe,
  valeurDe,
  valeurParmi,
  type Pas,
  type Projet,
} from './index';

interface Note {
  readonly pas: number;
  readonly force: number;
  readonly ecart?: number;
  readonly quand?: string;
  readonly demi_tons?: number;
  readonly duree?: number;
  readonly glisse?: boolean;
}
const RELEVE = JSON.parse(
  readFileSync(join(import.meta.dirname, '..', '..', '..', '..', 'PLAN-POSTS-motifs.json'), 'utf8'),
) as {
  readonly futs: readonly string[];
  readonly batteries: readonly { nom: string; tempo: number; futs: Record<string, readonly Note[]> }[];
  readonly basses: readonly { nom: string; tempo: number; pas: readonly Note[] }[];
};

const CONDITIONS: readonly string[] = reglage('frappe.condition').choix;
const a = (p: Projet, tempo: number): Projet =>
  appliquer(p, { op: 'regler', adresse: auMorceau('morceau.tempo'), valeur: tempo }).projet;
const frappes = (p: Projet, fut: number, variation: number): readonly Pas[] =>
  Array.from({ length: 16 }, (_, j) => p.pistes[BATTERIE]?.futs[fut]?.frappes[16 * variation + j] ?? PAS_VIDE);
const lu = (x: Pas, id: 'frappe.actif' | 'frappe.velocite' | 'frappe.decalage' | 'frappe.condition'): number =>
  valeurParmi(x.reglages, reglage(id));

describe('les motifs prêts', () => {
  it('redisent le relevé, sans rien y changer', () => {
    expect(NOMS_DES_FUTS).toEqual(RELEVE.futs);
    expect(
      BATTERIES.map((m) => ({
        nom: m.nom,
        tempo: m.tempo,
        futs: Object.fromEntries(
          Object.entries(m.futs).map(([nom, coups]) => [
            nom,
            coups.map(([pas, force, ecart = 0, quand]) => [pas, force, ecart, quand ?? '']),
          ]),
        ),
      })),
    ).toEqual(
      RELEVE.batteries.map((m) => ({
        nom: m.nom,
        tempo: m.tempo,
        futs: Object.fromEntries(
          Object.entries(m.futs).map(([nom, coups]) => [
            nom,
            coups.map((c) => [c.pas, c.force, c.ecart ?? 0, c.quand ?? '']),
          ]),
        ),
      })),
    );
    expect(
      BASSES.map((m) => [
        m.nom,
        m.tempo,
        m.notes.map(([pas, d, force, duree, g = false]) => [pas, d, force, duree, g]),
      ]),
    ).toEqual(
      RELEVE.basses.map((m) => [
        m.nom,
        m.tempo,
        m.pas.map((x) => [x.pas, x.demi_tons, x.force, x.duree, x.glisse ?? false]),
      ]),
    );
  });

  it.each([94, 174])('chaque batterie se pose et se relit telle quelle, à %i BPM', (tempo) => {
    // Une mesure de B déjà écrite partout : tout doit partir.
    const plein = Array.from({ length: 16 }, (): Pas => ({ reglages: { 'frappe.actif': 1 }, verrous: {} }));
    let depart = a(projetNeuf(''), tempo);
    for (const f of NOMS_DES_FUTS.keys()) {
      for (const variation of [0, 1]) {
        depart = appliquer(depart, {
          op: 'poser_pas',
          tranche: BATTERIE,
          rang: rangDeFrappe(f, 16 * variation),
          pas: plein,
        }).projet;
      }
    }
    expect(motifsPour(depart, BATTERIE).map((m) => m.nom)).toEqual(RELEVE.batteries.map((m) => m.nom));
    const ms = 60_000 / tempo / 4;
    for (const [rang, releve] of RELEVE.batteries.entries()) {
      const p = appliquer(depart, poserLeMotif(depart, BATTERIE, 1, rang)).projet;
      for (const [f, nom] of RELEVE.futs.entries()) {
        const vu = frappes(p, f, 1).flatMap((x, j) =>
          lu(x, 'frappe.actif') === 0
            ? []
            : [[j + 1, lu(x, 'frappe.velocite'), lu(x, 'frappe.decalage'), CONDITIONS[lu(x, 'frappe.condition')]]],
        );
        const attendu = (releve.futs[nom] ?? [])
          .map((c) => [c.pas, c.force, Math.round((c.ecart ?? 0) * ms * 10) / 10, c.quand ?? 'Always'])
          .sort(([x], [y]) => Number(x) - Number(y));
        expect(vu, `${releve.nom}, ${nom}`).toEqual(attendu);
        // A n'est pas touchée.
        expect(frappes(p, f, 0)).toEqual(plein);
      }
      // Son tempo se montre, il ne s'écrit pas.
      expect(valeurDe(p, auMorceau('morceau.tempo'))).toBe(tempo);
    }
  });

  it('un retard s’arrête à 125 ms, et suit le pas de la piste', () => {
    const lent = a(projetNeuf(''), 40);
    const rang = BATTERIES.findIndex((m) => m.nom === 'R&B 94');
    // Un pas de croche : deux fois plus long qu'une double croche.
    const croches = appliquer(lent, {
      op: 'regler',
      adresse: { tranche: BATTERIE, rang: 0, id: 'motif.division' },
      valeur: 1,
    }).projet;
    const p = appliquer(croches, poserLeMotif(croches, BATTERIE, 0, rang)).projet;
    // Percussion, pas 4, 0,4 pas de 750 ms.
    expect(lu(frappes(p, 6, 0)[3] ?? PAS_VIDE, 'frappe.decalage')).toBe(125);
  });

  it('les basses ne vont qu’à un bras qui joue ses propres notes', () => {
    let p = projetNeuf('');
    const noms = (q: Projet, t: number): readonly string[] => motifsPour(q, t).map((m) => m.nom);
    const basses = RELEVE.basses.map((m) => m.nom);
    // Accords, basse sur les degrés, arpège : ils suivent les accords. La mélodie écrit ses notes.
    expect([0, 1, 2, 3].map((t) => noms(p, t))).toEqual([[], [], [], basses]);
    expect(poserLeMotif(p, 1, 0, 0)).toEqual({ op: 'ensemble', nom: 'pas', operations: [] });
    p = appliquer(p, { op: 'regler', adresse: { tranche: 1, rang: 0, id: 'motif.suit' }, valeur: 0 }).projet;
    expect(noms(p, 1)).toEqual(basses);
    for (const t of [0, 1, 2, 3]) {
      const piste = p.pistes[t];
      if (piste === undefined) throw new Error('pas de piste');
      expect(motifsPour(p, t).length > 0).toBe(new Partition(p.morceau, piste, t).hauteur === 'note');
    }
  });

  const MELODIE = 3;
  const pasDe = (p: Projet, variation: number): readonly Pas[] =>
    Array.from({ length: 16 }, (_, j) => p.pistes[MELODIE]?.pas[16 * variation + j] ?? PAS_VIDE);
  type IdDeNote = 'pas.actif' | 'pas.note' | 'pas.velocite' | 'pas.glisse';
  const note = (x: Pas, id: IdDeNote): number => valeurParmi(x.reglages, reglage(id));
  /** Les notes posées : pas, note écrite, force, tenue, glissé. */
  const notes = (p: Projet, variation: number): readonly (readonly (number | boolean)[])[] =>
    pasDe(p, variation).flatMap((x, j) =>
      note(x, 'pas.actif') === 0
        ? []
        : [[j + 1, note(x, 'pas.note'), note(x, 'pas.velocite'), tenueDe(x.reglages), note(x, 'pas.glisse') !== 0]],
    );
  const regler = (p: Projet, id: 'morceau.tonique' | 'motif.octave' | 'motif.transposition', valeur: number): Projet =>
    appliquer(p, {
      op: 'regler',
      adresse: id === 'morceau.tonique' ? auMorceau(id) : { tranche: MELODIE, rang: 0, id },
      valeur,
    }).projet;
  const ecrire = (p: Projet, rang: number, n: number): Projet =>
    appliquer(p, {
      op: 'poser_pas',
      tranche: MELODIE,
      rang,
      pas: [{ reglages: { 'pas.actif': 1, 'pas.note': n }, verrous: {} }],
    }).projet;

  it.each([94, 174])('chaque basse se pose et se relit telle quelle, grave sur une piste vide, à %i BPM', (tempo) => {
    const vide = regler(a(projetNeuf(''), tempo), 'morceau.tonique', 9);
    for (const [rang, releve] of RELEVE.basses.entries()) {
      const p = appliquer(vide, poserLeMotif(vide, MELODIE, 2, rang)).projet;
      const a = (pas: number): (typeof releve.pas)[number] | undefined => releve.pas.find((x) => x.pas === pas);
      expect(notes(p, 2), releve.nom).toEqual(
        releve.pas.map((x) => [
          x.pas,
          36 + 9 + (x.demi_tons ?? 0),
          x.force,
          x.glisse && !a(x.pas + 1) ? 1 : x.duree,
          a(x.pas - 1)?.glisse ?? false,
        ]),
      );
      expect([notes(p, 0), notes(p, 1), notes(p, 3)]).toEqual([[], [], []]);
      expect(valeurDe(p, auMorceau('morceau.tempo'))).toBe(tempo);
    }
  });

  it('ACID glisse comme une TB-303 : de la note marquée vers la suivante', () => {
    const rang = BASSES.findIndex((m) => m.nom === 'ACID');
    expect(BASSES[rang]?.notes.flatMap(([pas, , , , g]) => (g ? [pas] : []))).toEqual([3, 5, 12, 15]);
    const vide = projetNeuf('');
    const posees = notes(appliquer(vide, poserLeMotif(vide, MELODIE, 0, rang)).projet, 0);
    // Le 5 est devant un silence : il tient son pas entier, et rien ne glisse.
    expect(posees.flatMap(([pas, , , , g]) => (g ? [pas] : []))).toEqual([4, 13, 16]);
    expect(posees.flatMap(([pas, , , tenue]) => (tenue === 0.4 ? [] : [[pas, tenue]]))).toEqual([[5, 1]]);
  });

  it('se pose à l’octave de la phrase, et sous l’octave et la transposition du motif', () => {
    const rang = BASSES.findIndex((m) => m.nom === 'ROLLING');
    // En la : la phrase tourne autour d’un mi, son la le plus proche est au-dessus.
    let p = regler(projetNeuf(''), 'morceau.tonique', 9);
    p = ecrire(ecrire(ecrire(p, 0, 52), 4, 52), 8, 64);
    const entendues = (q: Projet, plus: number): readonly number[] =>
      [...new Set(notes(q, 0).map(([, n]) => Number(n) + plus))].sort((x, y) => x - y);
    expect(entendues(appliquer(p, poserLeMotif(p, MELODIE, 0, rang)).projet, 0)).toEqual([55, 57, 60]);
    // La piste entend deux demi-tons et une octave de moins que ce qu’elle écrit : la phrase sonne 14 plus bas, la basse
    // la suit, et ce qu’elle écrit le compense.
    p = regler(regler(p, 'motif.octave', -1), 'motif.transposition', -2);
    expect(entendues(appliquer(p, poserLeMotif(p, MELODIE, 0, rang)).projet, -14)).toEqual([31, 33, 36]);
  });

  it('un instrument n’a pas de batterie', () => {
    const p = projetNeuf('');
    expect(motifsPour(p, 0)).toEqual([]);
    expect(poserLeMotif(p, 0, 0, 0)).toEqual({ op: 'ensemble', nom: 'pas', operations: [] });
  });
});
