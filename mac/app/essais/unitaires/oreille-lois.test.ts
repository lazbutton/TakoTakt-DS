// Les lois de l'oreille contre la maquette, qui est le témoin : mêmes entrées, mêmes sorties, au même nombre près.
import { describe, expect, it } from 'vitest';

import { SORTES } from '../../src/modele';
import { accordsDeLaGamme, mieux, tension } from '../../src/modele/oreille/accords';
import { laGamme, nomDeLAccord } from '../../src/modele/oreille/gamme';
import * as lois from '../../src/modele/oreille/lois';
import * as parties from '../../src/modele/oreille/parties';
import {
  accordDuProjet,
  GAMME_MINEURE,
  ligneAuHasard,
  planches,
  T,
  Tirage,
  type NoteDuTemoin,
  type SuiteDuTemoin,
} from './oreille-morceau';

const m = planches();
const kick = m.pistes[4]?.coups ?? [];
/** Les lignes des planches, puis trois cents au hasard. */
const LIGNES: (readonly [NoteDuTemoin[], number])[] = m.pistes.flatMap((q) =>
  q.notes ? [[q.notes, q.n] as const] : [],
);
const t = new Tirage(433);
for (let i = 0; i < 300; i++) {
  const n = [16, 32, 48][i % 3] ?? 16;
  const l = ligneAuHasard(t, n);
  if (l.length > 0) LIGNES.push([l, n]);
}
const copie = <X>(x: X): X => structuredClone(x);
const suite = (s: SuiteDuTemoin | null): unknown =>
  s === null ? null : { ...s, ote: s.ote === undefined ? [] : [s.ote].flat() };

describe('une ligne, comme la maquette', () => {
  it('le même hasard : le même degré calme', () => {
    for (let d = -30; d <= 30; d++) expect(lois.MONDE.calme(d)).toBe(T.calme(d));
  });

  it('ce qu’elle propose : finir, répondre, laisser la place au kick', () => {
    for (const [l, n] of LIGNES) {
      expect(lois.finir(l, n)).toEqual(suite(T.finir(copie(l), n)));
      expect(lois.repondre(l, n)).toEqual(suite(T.repondre(copie(l), n)));
      const surLeKick = (p: number): boolean => kick[0]?.[p % 16] !== '.' && p % 4 === 0;
      expect(lois.degager(l, surLeKick)).toEqual(suite(T.degager(copie(l), kick)));
    }
  });

  it('sa forme : lire, former, étirer, peupler, aérer', () => {
    expect(lois.FORMES).toEqual(T.FORMES);
    for (const [l, n] of LIGNES) {
      const { forme, sauts, combien, espace } = lois.lireLigne(l, n);
      expect([forme, sauts, combien, espace]).toEqual(T.lireLigne(copie(l), n));
      for (const f of [0, 1, 2, 3]) expect(lois.former(l, n, f)).toEqual(T.former(copie(l), n, f));
      for (const x of [0, 35, 80, 100]) {
        expect(lois.etirer(l, x)).toEqual(T.etirer(copie(l), x));
        expect(lois.aerer(l, n, x)).toEqual(T.aerer(copie(l), n, x));
      }
      for (const c of [1, 3, 9, n]) expect(lois.peupler(l, n, c)).toEqual(T.peupler(copie(l), n, c));
    }
  });

  it('une idée, pour chaque rôle, mille graines', () => {
    const noms = ['CHORDS', 'BASS', 'ARP', 'MELODY', 'DRUMS'];
    for (let graine = 0; graine < 1000; graine++) {
      SORTES.forEach((s, i) => expect(lois.idee(s, graine * 977)).toEqual(T.idee(noms[i] ?? '', graine * 977)));
    }
  });

  it('une variation, dans le même ordre au hasard : les notes, puis les coups', () => {
    for (const [i, [l, n]] of LIGNES.entries()) {
      for (const de of [1, 2, 3, 6]) {
        const graine = i * 7919 + de + 0.25;
        expect(lois.varier(l, graine, de)).toEqual(T.varier(copie(l), n, graine, de));
      }
    }
    for (let graine = 0; graine < 1000; graine++) {
      const de = 1 + (graine % 6);
      expect(lois.varierLesCoups(kick, graine, de)).toEqual(T.varierRythme(kick, graine, de));
    }
  });
});

describe('les accords, comme la maquette', () => {
  const g = laGamme(m.ton, 1);
  const siens = T.ACCORDS.map((a) => accordDuProjet(a, m.ton));

  it('les siens, dans son ordre, avec leurs quatre notes ; leur tension', () => {
    expect(accordsDeLaGamme(g, true)).toEqual(siens);
    expect(accordsDeLaGamme(g, false).map((a) => nomDeLAccord(a.fondamentale, a.qualite))).toEqual(
      T.ACCORDS.map((a) => T.nomDe(a, m.ton)),
    );
    for (const riches of [true, false])
      expect(accordsDeLaGamme(g, riches).map((a) => tension(g, a))).toEqual(T.ACCORDS.map((a) => T.tension(a)));
  });

  it('celui qui irait mieux, sur les 2 401 progressions de quatre accords, à chaque place', () => {
    const melodies = [m.pistes[3]?.notes ?? [], ligneAuHasard(new Tirage(5), 16), []];
    let differents = 0;
    for (let i = 0; i < 7 ** 4; i++) {
      const rangs = [0, 1, 2, 3].map((k) => Math.floor(i / 7 ** k) % 7);
      const eux = rangs.flatMap((r) => T.ACCORDS[r] ?? []);
      const nous = rangs.flatMap((r) => siens[r] ?? []);
      const notes = melodies[i % 3] ?? [];
      const chantees = notes.map((q) => ({ c: GAMME_MINEURE[((q.d % 7) + 7) % 7] ?? 0, l: q.l }));
      for (const k of rangs.keys()) {
        const attendu = T.mieux(eux, k, notes);
        const rendu = mieux(g, nous, k, chantees, { riches: true, relevee: true });
        if (JSON.stringify(rendu) !== JSON.stringify(attendu && accordDuProjet(attendu, m.ton))) differents++;
      }
    }
    expect(differents).toBe(0);
  });
});

describe('la forme, comme la maquette', () => {
  it('la partie d’après, d’un bout à l’autre ; qui y joue, sa clarté, si elle monte', () => {
    const l = [{ nom: 'INTRO' as parties.NomDePartie, mesures: 8, energie: 25 }];
    for (;;) {
      const [eux, nous] = [T.partieSuivante(l), parties.partieSuivante(l)];
      expect(nous).toEqual(eux);
      if (nous === null) break;
      l.push(nous);
    }
    expect(l.map((x) => x.nom)).toEqual(parties.PARTIES);
    for (const nom of parties.PARTIES) {
      expect(parties.monte({ nom })).toBe(T.monte({ nom }));
      for (let energie = 0; energie <= 100; energie++) {
        const p = { nom, energie };
        expect(parties.quiJoue(p).map(Number)).toEqual(T.quiJoue(p));
        expect(parties.clarte(p)).toBe(T.clarte(p));
      }
    }
  });
});
