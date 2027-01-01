// Les motifs prêts : le code redit le relevé (PLAN-POSTS-motifs.json), et chacun se pose tel quel dans une variation, au
// tempo du morceau.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { reglage } from '../gen/registre';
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

  it('un instrument n’a pas de batterie', () => {
    const p = projetNeuf('');
    expect(motifsPour(p, 0)).toEqual([]);
    expect(poserLeMotif(p, 0, 0, 0)).toEqual({ op: 'ensemble', nom: 'pas', operations: [] });
  });
});
