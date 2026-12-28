// LIVE (S441), sans fenêtre : la dose d'un effet tenu, les pistes qui entrent l'une après l'autre, l'écoute seule, la
// scène d'après, les vues ; et rien de ce qu'on tient ou qu'on dose n'est au morceau.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  bras,
  brasTendus,
  doser,
  doseTenue,
  ecouterSeule,
  RUBANS,
  Suivante,
} from '../../src/interface/etabli/sections/live/gestes.svelte';
import { vueAu, VUES } from '../../src/interface/etabli/sections/live/vues';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { live } from '../../src/interface/etat/live.svelte';
import { ECRANS } from '../../src/interface/pupitre/ecrans/tous.js';
import { cartonDe, genreDe } from '../../src/interface/pupitre/regie.svelte';
import { estCoupee } from '../../src/interface/modes/zones/pistes/gestes';
import { huitPistes } from './compo-raccords-morceau';

const coupees = (): boolean[] => atelier.places.map(estCoupee);

beforeEach(async () => {
  await atelier.ouvrirImporte(huitPistes());
});
afterEach(() => {
  live.remettre();
  vi.restoreAllMocks();
});

describe('ce qu’on dose, ce qu’on tient', () => {
  it('un effet tenu ne se rend jamais à zéro en glissant, et ne passe pas un', () => {
    expect(doseTenue(0)).toBe(0.5);
    expect(doseTenue(80)).toBe(1);
    expect(doseTenue(4000)).toBe(1);
    expect(doseTenue(-4000)).toBeGreaterThan(0);
  });

  it('douze gestes en tout, et le morceau n’en sait rien', () => {
    const avant = atelier.projet;
    doser('echo').tourner(38, 1);
    expect(live.doses.echo).toBeCloseTo(0.38);
    doser('echo').toucher?.(false, 1);
    expect(live.doses.echo).toBeCloseTo(0.38);
    doser('echo').toucher?.(true, 1);
    expect(live.doses.echo).toBe(0);
    for (const e of [...RUBANS.ruban, ...RUBANS.ruban2]) live.tenir(e, doseTenue(20));
    expect(live.tenus).toHaveLength(8);
    for (const e of [...RUBANS.ruban, ...RUBANS.ruban2]) live.lacher(e);
    expect(Object.values(live.doses).every((x) => x === 0)).toBe(true);
    expect(atelier.projet).toBe(avant);
  });

  it('le fill qui vient est celui que prendra le doigt', () => {
    expect(live.fillVenu).toBe(0);
    live.relancer(true);
    expect([live.fill, live.fillVenu]).toEqual([0, 0]);
    live.relancer(false);
    expect([live.fill, live.fillVenu]).toEqual([null, 1]);
  });
});

describe('un bras par piste', () => {
  it('ARMS les fait sortir et entrer dans l’ordre, sans toucher à ce qu’on a coupé plus bas', () => {
    const [, deuxieme = 0] = atelier.places;
    atelier.regler({ tranche: deuxieme, rang: 0, id: 'tranche.muet' }, 1);
    expect(brasTendus()).toBe(8);
    bras.tourner(-3, 77);
    expect(brasTendus()).toBe(5);
    expect(coupees()).toEqual([false, true, false, false, false, true, true, true]);
    bras.tourner(2, 77);
    expect(coupees()).toEqual([false, true, false, false, false, false, false, true]);
    // Il en reste toujours une ; un geste, une annulation.
    bras.tourner(-99, 77);
    expect(coupees()).toEqual([false, true, true, true, true, true, true, true]);
    atelier.annuler();
    expect(coupees()).toEqual([false, true, false, false, false, false, false, false]);
  });

  it('SOLO écoute la piste choisie seule, ou y renonce', () => {
    const solo = (): number => atelier.valeur({ tranche: atelier.piste, rang: 0, id: 'tranche.solo' });
    ecouterSeule.toucher?.(false, 1);
    expect(solo()).toBe(1);
    ecouterSeule.tourner(1, 2);
    expect(solo()).toBe(1);
    ecouterSeule.tourner(-1, 3);
    expect(solo()).toBe(0);
  });
});

describe('les scènes', () => {
  it('à l’arrêt, NEXT choisit sans rien lancer ; la toucher lance celle qu’on montre', () => {
    const lancer = vi.spyOn(atelier, 'lancerScene').mockImplementation(() => undefined);
    const s = new Suivante();
    const depart = s.visee;
    s.tourner(1);
    s.tourner(1);
    expect(s.visee).toBe(depart + 2);
    expect(lancer).not.toHaveBeenCalled();
    s.toucher();
    expect(lancer).toHaveBeenCalledExactlyOnceWith(depart + 2);
    s.tourner(-99);
    expect(s.visee).toBe(0);
  });

  it('chaque genre de scène a son carton, et tous se dessinent', () => {
    const n = atelier.valeur({ tranche: 255, rang: 0, id: 'morceau.nb_scenes' });
    for (let k = 0; k < n; k++)
      for (const tour of [0, 1]) {
        const carton = cartonDe(atelier.projet, k, tour);
        expect(ECRANS[carton ?? '']?.FICHE.repos['nom'], carton ?? 'aucun').toBe(genreDe(atelier.projet, k));
      }
  });
});

describe('les vues', () => {
  it('sont vingt-quatre, toutes différentes, celles de la maquette d’abord', () => {
    expect(VUES).toHaveLength(24);
    expect(VUES.slice(0, 8)).toEqual([
      'vue-danse',
      'vue-platines',
      'vue-chef',
      'vue-fanfare',
      'vue-surf',
      'vue-nage',
      'aurore',
      'ville',
    ]);
    for (const v of VUES) expect(ECRANS[v]).toBeDefined();
    expect(vueAu(24)).toBe('vue-danse');
  });
});
