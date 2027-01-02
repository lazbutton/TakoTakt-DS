// Les accords, le motif et le morceau du Mac, sans écran (S612) : ce que chaque réglage écrit et relit, ce que remettre fait
// de la tonalité, le tempo qu'on tape.
import { beforeAll, describe, expect, it } from 'vitest';

import type { Montre } from '../../src/interface/bras/sound/montre';
import { bureau } from '../../src/interface/bureau/etat.svelte';
import { enCase, enLettres } from '../../src/interface/bureau/harmonie/nom';
import { proposer } from '../../src/interface/bureau/harmonie/proposer';
import { lAccordChoisi } from '../../src/interface/bureau/panneaux/accord/accord';
import { leMorceau } from '../../src/interface/bureau/panneaux/morceau/morceau';
import { frapper, PAUSE, tempoDe, type Serie } from '../../src/interface/bureau/panneaux/morceau/taper';
import { leMotif } from '../../src/interface/bureau/panneaux/motif/motif';
import { remise, type Groupe } from '../../src/interface/bureau/panneaux/reglage/groupe';
import { appliquer, auMorceau, importerProjet, valeurDe, type Operation, type Projet } from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const DEPART = importerProjet(DEMO, DEMO_SDS);
const faire = (p: Projet, o: Operation | null): Projet => (o === null ? p : appliquer(p, o).projet);
const lui = (g: Groupe, p: Projet, id: string): Montre => {
  const m = g.lire(p).find((x) => x?.id === id);
  if (!m) throw new Error(`pas de « ${id} »`);
  return m;
};
const ids = (g: Groupe): string[] => g.lire(DEPART).map((m) => m?.nom.toUpperCase() ?? '');

describe('ce que montrent les panneaux', () => {
  // Ceux de l'ancienne page, où un accord s'écrit dans la suite qu'on entend ; dans COMPOSE : compose-accords.
  beforeAll(() => void bureau.aller('compo'));
  it('le motif, d’après le type du bras', () => {
    expect(ids(leMotif(0))).toEqual(['SPEED', 'SWING', 'HUMAN', 'OCTAVE', 'STRUM']);
    expect(ids(leMotif(1))).toEqual(['SPEED', 'SWING', 'HUMAN', 'OCTAVE']);
    expect(ids(leMotif(2))).toEqual(['SPEED', 'SWING', 'HUMAN', 'OCTAVE', 'ORDER', 'RANGE']);
    // ENERGY et FILL EVERY d'un kit sont sous sa grille (compo/energie.ts).
    expect(ids(leMotif(4))).toEqual(['SPEED', 'SWING', 'HUMAN']);
    expect(leMotif(9).lire(DEPART)).toEqual([]);
  });
  it('l’accord et le morceau', () => {
    expect(ids(lAccordChoisi).slice(0, 4)).toEqual(['BEATS', 'INVERT', 'SPREAD', 'OCTAVE']);
    expect(ids(leMorceau)).toEqual(['TEMPO', 'SWING', 'KEY', 'SCALE']);
  });
  it.each([
    ['l’accord', lAccordChoisi],
    ['le morceau', leMorceau],
    ...[0, 1, 2, 3, 4].map((t) => [`le motif ${t}`, leMotif(t)] as const),
  ] as const)('%s : ce qui s’écrit se relit, et revenir au départ rend tout', (_, g) => {
    for (const depart of g.lire(DEPART)) {
      if (depart === null) continue;
      const places = depart.choix === null ? [0, 0.3, 1] : Array.from({ length: depart.choix }, (_x, i) => i);
      let p = DEPART;
      for (const place of places) {
        p = faire(p, lui(g, p, depart.id).ecrire(place, depart));
        expect(Math.abs(lui(g, p, depart.id).place - place), `${depart.id} à ${place}`).toBeLessThan(0.02);
        expect(lui(g, p, depart.id).dit, depart.id).not.toBe('');
      }
      p = faire(p, lui(g, p, depart.id).ecrire(depart.place, depart));
      expect(p.morceau.accords.map((a) => ({ ...a }))).toEqual(DEPART.morceau.accords.map((a) => ({ ...a })));
      expect(valeurDe(p, depart.adresse), depart.id).toBe(valeurDe(DEPART, depart.adresse));
      expect(p.pistes.map((x) => x?.pas), depart.id).toEqual(DEPART.pistes.map((x) => x?.pas)); // prettier-ignore
    }
  });
});

it('remettre la tonalité emmène les accords, et ne fait rien si elle y est', () => {
  const ailleurs = faire(DEPART, lui(leMorceau, DEPART, 'morceau.tonique').ecrire(5));
  const m = lui(leMorceau, ailleurs, 'morceau.tonique');
  const remis = faire(ailleurs, remise(leMorceau, ailleurs, m));
  expect(valeurDe(remis, auMorceau('morceau.tonique'))).toBe(0);
  const fond = (p: Projet): number => valeurDe(p, auMorceau('accord.fondamentale', 0));
  expect((fond(ailleurs) - fond(remis) + 12) % 12).toBe(5);
  expect(remise(leMorceau, remis, lui(leMorceau, remis, 'morceau.tonique'))).toBe(null);
});

describe('TAP', () => {
  const taper = (heures: readonly number[]): Serie => {
    let n = 0;
    const s = heures.reduce<Serie | null>((x, t) => frapper(x, t, () => ++n), null);
    if (s === null) throw new Error('rien de tapé');
    return s;
  };
  it('dit le tempo dès la troisième frappe, dans ses bornes, d’un seul geste', () => {
    expect(tempoDe(taper([0, 500]), 40, 240)).toBe(null);
    expect(tempoDe(taper([0, 500, 1000]), 40, 240)).toBe(120);
    // La moyenne de toute la série : une main tremble.
    expect(tempoDe(taper([0, 440, 1010, 1490, 2000]), 40, 240)).toBe(120);
    expect(tempoDe(taper([0, 100, 200]), 40, 240)).toBe(240);
    expect(taper([0, 500, 1000]).numero).toBe(1);
  });
  it('une pause en recommence une', () => {
    const s = taper([0, 500, 1000, 1000 + PAUSE + 1]);
    expect([s.frappes.length, s.numero]).toEqual([1, 2]);
  });
});

it('IDEA propose toujours quelque chose, dans sa mesure seule', () => {
  let g = 0;
  for (const t of [0, 1, 2, 3, 4])
    for (const v of [0, 1, 2, 3]) {
      const o = proposer(DEPART, t, v, null, () => ++g);
      expect(o, `${t} ${v}`).not.toBe(null);
      const p = faire(DEPART, o);
      const pas = (q: Projet): unknown[] =>
        [q.pistes[t]?.pas ?? [], ...(q.pistes[t]?.futs.map((f) => f.frappes) ?? [])].map((l) =>
          l.filter((_, i) => Math.floor(i / 16) !== v),
        );
      expect(JSON.stringify(p.pistes[t]), `${t} ${v}`).not.toBe(JSON.stringify(DEPART.pistes[t]));
      expect(pas(p), `${t} ${v}`).toEqual(pas(DEPART));
      expect(p.pistes[t]?.motif).toEqual(DEPART.pistes[t]?.motif);
    }
});

it('un nom d’accord garde le « m » du mineur, et lui seul', () => {
  const vus = ['F#m7b5', 'CmMaj7', 'Dmadd9', 'Bdim7', 'Amaj9', 'E7sus4', 'Gm', 'Caug'].map(enLettres);
  expect(vus).toEqual(['F#m7B5', 'CmMAJ7', 'DmADD9', 'BDIM7', 'AMAJ9', 'E7SUS4', 'Gm', 'CAUG']);
  // Le plus long se serre comme sur la DS ; les autres ne bougent pas.
  expect(['maj7#11', 'Cmaj7#11', 'm7b5', 'maj7'].map(enCase)).toEqual(['MA#11', 'CMA#11', 'm7B5', 'MAJ7']);
});
