// Ce que le moteur dit de plus aux écrans, sans écran : ce qu'on lui demande de calculer (et qu'on lui rend), ce qui
// se remplace en route, ce qui s'oublie, et où en sont les sources d'un réglage.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { MsgModulations } from '../../src/gen/protocole';
import { partDuRail } from '../../src/interface/modes/tiroirs/son/sculpter/pages/effets/baisse';
import { forceDuVia, placeMenee, teteDuLfo, valeurDeSource } from '../../src/interface/ecrans/modulation/sources';
import { balayage } from '../../src/interface/ecrans/son/modulations';
import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { reglage } from '../../src/gen/registre';
import { importerProjet, projetNeuf, type Fil } from '../../src/modele';
import { cleDeTelemetrie } from '../../src/principal/telemetrie';
import { DEMO, DEMO_SDS } from './demo';
import { FausseHorloge } from './horloge';

// Les niveaux redescendent à la cadence des images : ici, aucune ne vient.
beforeEach(() => void vi.stubGlobal('requestAnimationFrame', () => 0));
afterEach(() => void vi.unstubAllGlobals());

async function monter() {
  const h = new FausseHorloge();
  const pont = new FauxPont();
  const m = new Magasin(h);
  const a = new Atelier(m);
  a.brancher(pont);
  m.brancher(pont);
  await Promise.resolve();
  const ecoutes = (): unknown[] => {
    h.avancer(20);
    return pont.envoyes.filter((x) => x.type === 'ecoute').map((x) => [x.sondes, x.spectres]);
  };
  return { h, pont, m, a, ecoutes };
}

const modulations = (tranche: number, plus: Partial<MsgModulations> = {}): MsgModulations => ({
  type: 'modulations',
  tranche,
  phases: [0.25, -1, -1, 0.5],
  valeurs: [1, 0, 0, -0.5],
  suiveur: 0.4,
  ...plus,
});

describe('ce qu’on regarde du moteur', () => {
  it('se demande en arrivant, se rend en partant, et une seule demande vaut pour tous', async () => {
    const { pont, a, ecoutes } = await monter();
    pont.demarrer();
    expect(ecoutes()).toEqual([]);
    const son = a.regards.ajouter({ sondes: 2 });
    expect(ecoutes()).toEqual([[2, 0]]);
    const mixage = a.regards.ajouter({ spectres: true });
    expect(ecoutes().at(-1)).toEqual([2, 1]);
    // La même chose encore : rien à redire.
    a.regards.ajouter({ spectres: true })();
    expect(ecoutes()).toHaveLength(2);
    son();
    expect(ecoutes().at(-1)).toEqual([255, 1]);
    mixage();
    expect(ecoutes().at(-1)).toEqual([255, 0]);
  });

  it('d’un écran à l’autre dans la même tâche, seule la dernière demande part', async () => {
    const { pont, a, ecoutes } = await monter();
    pont.demarrer();
    const avant = a.regards.ajouter({ sondes: 0 });
    ecoutes();
    avant();
    a.regards.ajouter({ sondes: 3 });
    expect(ecoutes()).toEqual([
      [0, 0],
      [3, 0],
    ]);
  });

  it('se redit à un moteur neuf, après le projet', async () => {
    const { h, pont, a } = await monter();
    a.regards.ajouter({ sondes: 1, spectres: true });
    pont.demarrer();
    h.avancer(20);
    const types = pont.envoyes.map((m) => m.type);
    expect(types[0]).toBe('projet_debut');
    expect(types.indexOf('ecoute')).toBeGreaterThan(types.indexOf('projet_fin'));
    pont.changer({ etat: 'relance', raison: 'arrete', essai: 1 });
    pont.demarrer('arrete');
    h.avancer(20);
    expect(pont.lots.at(-1)?.lot.filter((m) => m.type === 'ecoute')).toEqual([
      { type: 'ecoute', sondes: 1, spectres: 1 },
    ]);
  });

  it('ne garde que la piste regardée, et oublie ce qu’on ne regarde plus', async () => {
    const { pont, m, a } = await monter();
    pont.demarrer();
    const fin = a.regards.ajouter({ sondes: 0, spectres: true });
    const etages = [[], [0, 1], [0, 0.5], [0, 0.2], [0, 0.2], []].map((points) => ({ points }));
    pont.dire([
      { type: 'sondes', tranche: 0, etages },
      modulations(0),
      { type: 'spectres', tranches: [{ points: [-20, -30] }, { points: [] }] },
    ]);
    expect(a.regards.onde(0, 1)).toEqual([0, 1]);
    // Les oscillateurs n'ont pas de sonde ; une autre piste n'est pas celle qu'on regarde.
    expect(a.regards.onde(0, 0)).toBeNull();
    expect(a.regards.onde(1, 1)).toBeNull();
    expect(a.regards.modulations(0)).toEqual({
      phases: [0.25, null, null, 0.5],
      valeurs: [1, 0, 0, -0.5],
      suiveur: 0.4,
    });
    expect(a.regards.modulations(1)).toBeNull();
    expect(a.regards.spectre(0)).toEqual([-20, -30]);
    expect(a.regards.spectre(1)).toBeNull();
    fin();
    expect([m.sondes, m.modulations, m.spectres]).toEqual([null, null, null]);
  });
});

describe('ce que joue la scène, et ce que baissent les effets', () => {
  it('les pistes entendues suivent le moteur ; il tombe : le projet seul', async () => {
    const { pont, m, a } = await monter();
    pont.demarrer();
    await a.ouvrirImporte(importerProjet(DEMO, DEMO_SDS));
    expect(a.entendues).toEqual([true, true, true, true, true]);
    pont.dire([
      { type: 'jouent', pistes: [1, 0, 1, 1, 1], futs: [1, 1, 0, 1, 1, 1, 1, 1] },
      { type: 'baisses', tranches: [{ points: [0, 6] }], limiteur: 1.5 },
    ]);
    expect(a.entendues).toEqual([true, false, true, true, true]);
    expect(a.futsEntendus.indexOf(false)).toBe(2);
    expect(a.parLaScene(1)).toBe('coupe');
    expect(m.baisses?.limiteur).toBe(1.5);
    // Le muet du projet n'a pas bougé : c'est la scène.
    expect(a.valeur({ tranche: 1, rang: 0, id: 'tranche.muet' })).toBe(0);
    pont.changer({ etat: 'relance', raison: 'arrete', essai: 1 });
    expect(a.entendues[1]).toBe(true);
    expect(m.baisses).toBeNull();
  });

  it('le rail d’une baisse : vide à 0, plein à 24 dB et au-delà, sans jamais redescendre', () => {
    expect([0, 24, 90].map(partDuRail)).toEqual([0, 1, 1]);
    expect(partDuRail(6)).toBeCloseTo(0.5, 12);
    for (let db = 0; db < 24; db++) expect(partDuRail(db + 1)).toBeGreaterThan(partDuRail(db));
  });

  it('en route, chacun remplace le précédent, sauf d’une autre piste', () => {
    const cles = [
      cleDeTelemetrie({ type: 'jouent', pistes: [], futs: [] }),
      cleDeTelemetrie({ type: 'baisses', tranches: [], limiteur: 0 }),
      cleDeTelemetrie({ type: 'largeur', commun: 0.4 }),
      cleDeTelemetrie(modulations(0)),
      cleDeTelemetrie(modulations(1)),
    ];
    expect(cles).not.toContain(null);
    expect(new Set(cles).size).toBe(5);
    expect(cleDeTelemetrie(modulations(0, { suiveur: 1 }))).toBe(cles[3]);
    // Une note jouée à la main, elle, ne se perd jamais.
    const note = {
      type: 'note_jouee',
      tranche: 0,
      note: 60,
      velocite: 1,
      midi: 0,
      lecture: 0,
      pas_morceau: 0,
    } as const;
    expect(cleDeTelemetrie(note)).toBeNull();
  });
});

describe('où en sont les sources', () => {
  const son = projetNeuf('').pistes[0]?.son;
  const m = { phases: [0.25, null, null, 0.5], valeurs: [1, 0, 0, -0.5], suiveur: 0.4 };
  const calee = { synchro: true, division: 3, vitesse: 1, rapide: false, depart: 0, phase: 0, tempo: 120 };

  it('le moteur dit les LFO et le suiveur, le projet les macros ; le reste ne se sait pas', () => {
    const ou = { modulations: m, son };
    expect(['lfo1', 'lfo2', 'lfo4', 'suiveur', 'macro1'].map((s) => valeurDeSource(s, ou))).toEqual([
      1,
      null,
      -0.5,
      0.4,
      0,
    ]);
    expect(['env_ampli', 'velocite', 'note', 'hasard'].map((s) => valeurDeSource(s, ou))).toEqual(
      new Array(4).fill(undefined),
    );
    expect([0, 1, 9].map((v) => forceDuVia(v, son))).toEqual([1, 0, undefined]);
  });

  it('la tête d’un LFO est celle du moteur ; calé et au repos, celle du morceau', () => {
    expect(teteDuLfo(m, 1, calee, 8)).toEqual({ place: 0.25, valeur: 1 });
    // La division 3 fait une mesure : à la huitième double croche, la moitié.
    expect(teteDuLfo(m, 2, calee, 8)).toEqual({ place: 0.5, valeur: null });
    expect(teteDuLfo(m, 2, { ...calee, depart: 1 }, 8)).toBeNull();
    expect(teteDuLfo(null, 2, calee, null)).toBeNull();
  });

  it('le point d’une jauge suit tous ses fils à la fois', () => {
    const fil = (source: string, quantite: number): Fil => ({
      source,
      cible: 'filtre1.reso',
      reglages: { 'fil.quantite': quantite, 'fil.sens': 1 },
    });
    const r = reglage('filtre1.reso');
    expect(placeMenee(r, 50, [fil('lfo1', 20)], { modulations: m, son })).toBeCloseTo(0.7, 9);
    expect(placeMenee(r, 50, [fil('lfo1', 20), fil('lfo4', 20)], { modulations: m, son })).toBeCloseTo(0.6, 9);
    expect(placeMenee(r, 50, [fil('lfo1', 20), fil('note', 20)], { modulations: m, son })).toBeUndefined();
    expect(balayage([fil('lfo1', 20)], 'filtre1.reso', 50, { modulations: m, son })).toEqual({
      de: expect.closeTo(0.3, 9),
      a: expect.closeTo(0.7, 9),
      ici: expect.closeTo(0.7, 9),
    });
  });
});

it('un spectre encore en route quand on part ne reste pas', async () => {
  const { m, a } = await monter();
  const arrive = (): void => void (m.spectres = { type: 'spectres', tranches: [{ points: [-20, -30] }] });
  const partir = a.regards.ajouter({ spectres: true });
  arrive();
  expect(a.regards.spectre(0)).toEqual([-20, -30]);
  partir();
  expect(a.regards.spectre(0)).toBeNull();
  // Le moteur l'avait envoyé avant de lire qu'on ne regardait plus.
  arrive();
  expect(a.regards.spectre(0)).toBeNull();
});
