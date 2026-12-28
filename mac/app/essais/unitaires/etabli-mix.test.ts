// MIX (S440), sans fenêtre : tous les volumes ensemble, une piste touchée ou tenue sur la bande, les retours, et ce que
// lisent les dessins.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PistesTenues, TENIR } from '../../src/interface/etabli/bande/pistes';
import { Ensemble } from '../../src/interface/etabli/sections/mix/ensemble.svelte';
import { molettesDuRetour, poserLeRetour, rangDuRetour, sePose } from '../../src/interface/etabli/sections/mix/retours';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { pageDesBougies, pageDuMixage, type Direct } from '../../src/interface/pupitre/pages';
import { projetNeuf } from '../../src/modele';
import { huitPistes } from './compo-raccords-morceau';

const volume = (tranche: number): number => atelier.valeur({ tranche, rang: 0, id: 'tranche.volume' });
const solo = (tranche: number): number => atelier.valeur({ tranche, rang: 0, id: 'tranche.solo' });
const muet = (tranche: number): number => atelier.valeur({ tranche, rang: 0, id: 'tranche.muet' });
const direct = { niveaux: [], entendues: [] } as unknown as Direct;

beforeEach(async () => {
  vi.useFakeTimers();
  await atelier.ouvrirImporte(huitPistes());
});
afterEach(() => vi.useRealTimers());

describe('tous les volumes ensemble', () => {
  it('gardent leurs écarts, même après une butée, et font une seule annulation', () => {
    const [a = 0, b = 0, muette = 0] = atelier.places;
    atelier.regler({ tranche: a, rang: 0, id: 'tranche.volume' }, 2);
    atelier.regler({ tranche: b, rang: 0, id: 'tranche.volume' }, -10);
    atelier.regler({ tranche: muette, rang: 0, id: 'tranche.volume' }, -90);
    const e = new Ensemble();
    e.tourner(24, 9001);
    expect([volume(a), volume(b), volume(muette)]).toEqual([6, -4, -90]);
    expect(e.decalage).toBe(6);
    // Le dessin rajoute le décalage aux volumes qu'on lui donne : il retombe sur ceux du morceau.
    const v = pageDuMixage(a, -1, e.decalage).etat(atelier.projet, direct);
    expect((v['volumes'] as number[])[1]).toBe(-10);
    e.tourner(-24, 9001);
    expect([volume(a), volume(b)]).toEqual([2, -10]);
    e.tourner(-8, 9001);
    expect([volume(a), volume(b), volume(muette)]).toEqual([0, -12, -90]);
    vi.advanceTimersByTime(1000);
    expect(e.decalage).toBe(0);
    atelier.annuler();
    expect([volume(a), volume(b)]).toEqual([2, -10]);
  });
});

describe('une piste sous un doigt', () => {
  it('touchée, elle se coupe au lever ; reprise par le système, non', () => {
    const p = new PistesTenues();
    const [t = 0] = atelier.places;
    const lever = p.prendre(t);
    expect(muet(t)).toBe(0);
    lever();
    expect(muet(t)).toBe(1);
    p.abandonner(p.prendre(t));
    expect(muet(t)).toBe(1);
    p.prendre(t)();
    expect(muet(t)).toBe(0);
  });

  it('tenue, elle est seule tant que le doigt reste, et n’en laisse rien au morceau', () => {
    const p = new PistesTenues();
    const [a = 0, b = 0] = atelier.places;
    const avant = atelier.aAnnuler;
    const [leverA, leverB] = [p.prendre(a), p.prendre(b)];
    vi.advanceTimersByTime(TENIR);
    expect([solo(a), solo(b)]).toEqual([1, 1]);
    leverA();
    expect([solo(a), solo(b)]).toEqual([0, 1]);
    // Même quand on le lui prend.
    p.abandonner(leverB);
    expect([solo(a), solo(b), muet(a), muet(b)]).toEqual([0, 0, 0, 0]);
    expect(atelier.aAnnuler).toBe(avant);
  });

  it('écoutée seule d’avance, la lâcher y met fin', () => {
    const p = new PistesTenues();
    const [a = 0] = atelier.places;
    atelier.regler({ tranche: a, rang: 0, id: 'tranche.solo' }, 1);
    const lever = p.prendre(a);
    vi.advanceTimersByTime(TENIR);
    expect(solo(a)).toBe(1);
    lever();
    expect(solo(a)).toBe(0);
  });
});

describe('les retours et les bougies', () => {
  it('un retour sans son effet se pose, tout mouillé ; un écho calé se règle en doubles croches', async () => {
    await atelier.ouvrirImporte(projetNeuf('Vide'));
    expect(rangDuRetour(atelier.projet, 'echo')).toBeNull();
    expect(molettesDuRetour(atelier.projet, 'echo')).toEqual([]);
    expect(sePose(atelier.projet, 'echo')).toBe(true);
    poserLeRetour('echo');
    poserLeRetour('reverbe');
    expect(sePose(atelier.projet, 'echo')).toBe(false);
    expect(atelier.valeur({ tranche: 5, rang: 0, id: 'echo.melange' })).toBe(100);
    expect(atelier.valeur({ tranche: 6, rang: 0, id: 'reverbe.melange' })).toBe(100);
    for (const [cale, id] of [
      [1, 'echo.temps_pas'],
      [0, 'echo.temps'],
    ] as const) {
      atelier.regler({ tranche: 5, rang: 0, id: 'echo.synchro' }, cale);
      expect(molettesDuRetour(atelier.projet, 'echo')[0]).toEqual({ tranche: 5, rang: 0, id });
    }
  });

  it('huit pistes tiennent sur deux pages de quatre', () => {
    const noms = (premiere: 0 | 4): unknown => {
      const e = pageDesBougies(premiere, -1).etat(atelier.projet, direct);
      return [e['premiere'], (e['pistes'] as string[]).length, e.v.length];
    };
    expect([noms(0), noms(4)]).toEqual([
      [0, 8, 4],
      [4, 8, 4],
    ]);
  });
});
