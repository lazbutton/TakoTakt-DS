// L'invite d'un motif sans note (S215), sans écran : les trois idées de chaque sorte de piste, ce qui compte comme une
// note, et l'audition qui fait entendre sans écrire puis rend tout comme avant. À l'écran :
// essais/app/simple-grille.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as gestes from '../../src/interface/modes/zones/grille/gestes';
import { GrilleDeCompo } from '../../src/interface/modes/zones/grille/grille';
import {
  AVANT_LA_BOUCLE,
  Audition,
  proposees,
  type Oreille,
  type Proposee,
} from '../../src/interface/modes/zones/grille/invite';
import { appliquer, type Operation, type Projet } from '../../src/modele';
import { morceauCompo } from './compo-morceau';

const MORCEAU = morceauCompo();
const SORTES = [0, 1, 2, 3, 4];
const grille = (p: Projet, tranche: number): GrilleDeCompo =>
  new GrilleDeCompo(p, tranche, { bas: null, octaves: 1, toutes: false });
const vide = (p: Projet, tranche: number): Projet => {
  const pas = Array.from({ length: tranche === 4 ? 512 : 64 }, () => ({ reglages: {}, verrous: {} }));
  return appliquer(p, { op: 'poser_pas', tranche, rang: 0, pas }).projet;
};

describe('les idées de l’invite', () => {
  it.each(SORTES)('piste %i : trois différentes, chacune avec ses notes, à tous les rangs', (tranche) => {
    const p = vide(MORCEAU, tranche);
    const g = grille(p, tranche);
    expect(gestes.sansNote(g)).toBe(true);
    for (const rang of [0, 3, 17]) {
      const l = proposees(g, rang);
      expect(l).toHaveLength(3);
      expect(new Set(l.map((x) => JSON.stringify(x.operation))).size).toBe(3);
      for (const x of l) {
        expect(x.mini.notes.length).toBeGreaterThan(0);
        const ecrit = appliquer(p, x.operation).projet;
        expect(gestes.sansNote(grille(ecrit, tranche))).toBe(false);
      }
    }
  });

  it('seule une note active dans la longueur du motif compte : ni un verrou, ni ce qui dort après la fin', () => {
    const longueur = { tranche: 1, rang: 0, id: 'motif.longueur' } as const;
    const p = appliquer(vide(MORCEAU, 1), { op: 'regler', adresse: longueur, valeur: 16 }).projet;
    const g = grille(p, 1);
    expect(g.longueur).toBe(16);
    const actif = { reglages: { [g.ids.actif]: 1 }, verrous: {} };
    const poser = (rang: number, pas: typeof actif): Projet =>
      appliquer(p, { op: 'poser_pas', tranche: 1, rang, pas: [pas] }).projet;
    expect(gestes.sansNote(grille(poser(0, { reglages: {}, verrous: { 'filtre1.coupure': 500 } } as never), 1))).toBe(
      true,
    );
    expect(gestes.sansNote(grille(poser(g.longueur, actif), 1))).toBe(true);
    expect(gestes.sansNote(grille(poser(g.longueur - 1, actif), 1))).toBe(false);
  });
});

describe('l’audition', () => {
  const IDEE = { operation: { op: 'ensemble', nom: 'pas', operations: [] } as Operation } as Proposee;
  let joue: boolean;
  let essai: Projet | null;
  let dits: string[];
  let muette: boolean;
  const oreille: Oreille = {
    essayer: () => {
      dits.push('essayer');
      if (!muette) essai = MORCEAU;
    },
    finirEssai: () => {
      dits.push('finir');
      essai = null;
    },
    lire: () => {
      dits.push('lire');
      joue = true;
    },
    arreter: () => {
      dits.push('arreter');
      joue = false;
    },
    get essai() {
      return essai;
    },
    get joue() {
      return joue;
    },
  };
  beforeEach(() => {
    vi.useFakeTimers();
    [joue, essai, dits, muette] = [false, null, [], false];
  });
  afterEach(() => vi.useRealTimers());

  it('à l’arrêt, la boucle part après un temps et s’arrête quand on s’en va', () => {
    const a = new Audition(oreille);
    a.entendre(IDEE);
    vi.advanceTimersByTime(AVANT_LA_BOUCLE - 1);
    expect(dits).toEqual(['essayer']);
    vi.advanceTimersByTime(1);
    a.entendre(IDEE);
    vi.advanceTimersByTime(AVANT_LA_BOUCLE);
    a.rendre();
    a.rendre();
    expect(dits).toEqual(['essayer', 'lire', 'essayer', 'finir', 'arreter']);
  });

  it('en lecture, on ne touche pas au transport ; une souris qui passe ne lance rien', () => {
    joue = true;
    const a = new Audition(oreille);
    a.entendre(IDEE);
    vi.advanceTimersByTime(AVANT_LA_BOUCLE);
    a.rendre();
    joue = false;
    a.entendre(IDEE);
    a.rendre();
    vi.advanceTimersByTime(AVANT_LA_BOUCLE);
    expect(dits).toEqual(['essayer', 'finir', 'essayer', 'finir']);
  });

  it('garder laisse jouer ; une autre action qui a fini l’essai ne laisse pas partir la boucle', () => {
    const a = new Audition(oreille);
    a.entendre(IDEE);
    a.garder();
    a.rendre();
    vi.advanceTimersByTime(AVANT_LA_BOUCLE);
    expect(dits).toEqual(['essayer']);
    a.entendre(IDEE);
    essai = null;
    vi.advanceTimersByTime(AVANT_LA_BOUCLE);
    expect(dits).toEqual(['essayer', 'essayer']);
  });

  it('un morceau de la DS qu’on écoute ne s’essaie pas : rien ne part', () => {
    muette = true;
    const a = new Audition(oreille);
    a.entendre(IDEE);
    vi.advanceTimersByTime(AVANT_LA_BOUCLE);
    a.rendre();
    expect(dits).toEqual(['essayer']);
  });
});
