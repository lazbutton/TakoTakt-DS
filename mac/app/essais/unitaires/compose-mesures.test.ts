// Ce que le moteur mesure en plus (S812), sans écran : ce qu'on lui demande et qu'on lui rend, ce qui ne vaut que pour la
// tranche regardée, et ce qu'un export laisse derrière lui.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { MsgEnveloppes, MsgExportMesure, MsgNiveauxEtages } from '../../src/gen/protocole';
import { niveauApres } from '../../src/interface/bureau/compose/son/niveau';
import type { Etape } from '../../src/interface/bureau/sound/etapes';
import { dIci } from '../../src/interface/bureau/sound/voir/loi';
import { Atelier, atelier as a } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin, magasin } from '../../src/interface/etat/magasin.svelte';
import { projetNeuf } from '../../src/modele';
import { cleDeTelemetrie } from '../../src/principal/telemetrie';
import { FausseHorloge } from './horloge';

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
  const demandes = (): unknown[] => {
    h.avancer(20);
    return pont.envoyes.filter((x) => x.type === 'ecoute_mesures').map((x) => [x.tranche, x.charge]);
  };
  return { h, pont, m, a, demandes };
}

const niveau = (db: number) => ({ crete_g: db, crete_d: db, rms_g: db - 3, rms_d: db - 3 });
const niveaux = (tranche: number): MsgNiveauxEtages => ({
  type: 'niveaux_etages',
  tranche,
  etapes: [-200, 0, -1, -6].map(niveau),
  effets: [-6, -12].map(niveau),
});
const enveloppes = (tranche: number): MsgEnveloppes => ({
  type: 'enveloppes',
  tranche,
  segments: [2, 5, 0],
  places: [0.25, 0, 0],
  niveaux: [0.5, 0.6, 0],
});

describe('ce que le moteur mesure en plus', () => {
  it('se demande à part, une fois pour tous, et se rend', async () => {
    const { pont, a, demandes } = await monter();
    pont.demarrer();
    const onde = a.regards.ajouter({ sondes: 1, effets: 1 });
    expect(demandes()).toEqual([]);
    const niveauxDuBras = a.regards.ajouter({ mesures: 1 });
    a.regards.ajouter({ mesures: 1 })();
    expect(demandes()).toEqual([[1, 0]]);
    const charge = a.regards.ajouter({ charge: true });
    expect(demandes().at(-1)).toEqual([1, 1]);
    niveauxDuBras();
    expect(demandes().at(-1)).toEqual([255, 1]);
    charge();
    onde();
    expect(demandes()).toEqual([
      [1, 0],
      [1, 1],
      [255, 1],
      [255, 0],
    ]);
  });

  it('se redit à un moteur neuf, et rien quand personne ne regarde', async () => {
    const { h, pont, a } = await monter();
    const fin = a.regards.ajouter({ mesures: 3, charge: true });
    pont.demarrer();
    h.avancer(20);
    const types = pont.envoyes.map((x) => x.type);
    expect(types.indexOf('ecoute_mesures')).toBeGreaterThan(types.indexOf('projet_fin'));
    fin();
    pont.changer({ etat: 'relance', raison: 'arrete', essai: 1 });
    pont.demarrer('arrete');
    h.avancer(20);
    expect(pont.lots.at(-1)?.lot.filter((x) => x.type === 'ecoute_mesures')).toEqual([]);
  });

  it('ne vaut que pour la tranche regardée, et s’oublie avec elle', async () => {
    const { pont, a } = await monter();
    pont.demarrer();
    const fin = a.regards.ajouter({ mesures: 1, charge: true });
    expect([a.regards.niveaux(1), a.regards.enveloppes(1), a.regards.chargeDesTranches]).toEqual([null, null, null]);
    pont.dire([niveaux(1), enveloppes(1), { type: 'charge_bras', parts: [0.1, 0.02] }]);
    expect(a.regards.niveaux(1)?.etapes[3]?.crete_g).toBe(-6);
    expect(a.regards.niveaux(1)?.effets.map((e) => e.crete_d)).toEqual([-6, -12]);
    expect([a.regards.niveaux(0), a.regards.enveloppes(0)]).toEqual([null, null]);
    const e = a.regards.enveloppes(1);
    expect(e === null ? null : [0, 1, 2].map((k) => dIci(e, k))).toEqual([
      { temps: 'attaque', part: 0.25, niveau: 0.5 },
      { temps: 'maintien', part: 0, niveau: 0.6 },
      null,
    ]);
    expect(a.regards.chargeDesTranches).toEqual([0.1, 0.02]);
    fin();
    expect([a.regards.niveaux(1), a.regards.enveloppes(1), a.regards.chargeDesTranches]).toEqual([null, null, null]);
  });

  it('en route, chacun remplace le précédent ; la mesure d’un fichier, jamais', () => {
    expect(cleDeTelemetrie(niveaux(1))).toBe(cleDeTelemetrie(niveaux(1)));
    expect(cleDeTelemetrie(niveaux(1))).not.toBe(cleDeTelemetrie(niveaux(2)));
    expect(cleDeTelemetrie(enveloppes(1))).not.toBe(cleDeTelemetrie(niveaux(1)));
    expect(cleDeTelemetrie({ type: 'charge_bras', parts: [] })).not.toBeNull();
    expect(cleDeTelemetrie({ type: 'export_mesure', chemin: 'x', intensite: -14, crete: -1 })).toBeNull();
  });
});

describe('le niveau entre deux étapes', () => {
  it('suit la chaîne : la voix, ce qui entre dans les effets, chacun d’eux ; un retour commence à ses effets', async () => {
    // Cette vue lit l'état de l'app : un faux pont derrière lui.
    const pont = new FauxPont();
    a.brancher(pont);
    const fini = magasin.brancher(pont);
    await Promise.resolve();
    pont.demarrer();
    const p = projetNeuf('');
    const fin = a.regards.ajouter({ mesures: 1 });
    expect(niveauApres(p, 1, ['osc', 'fx0'], 0)).toBeNull();
    pont.dire([niveaux(1)]);
    const lus = (etapes: Etape[], tranche = 1): (string | undefined)[] =>
      etapes.map((_, k) => niveauApres(p, tranche, etapes, k)?.toFixed(3));
    expect(lus(['osc', 'filtre', 'env', 'lfo', 'fx0', 'fx1'])).toEqual([
      '1.000',
      '0.891',
      '0.501',
      '0.501',
      '0.501',
      '0.251',
    ]);
    // Un autre bras n'a pas les niveaux de celui-ci ; au silence, la crête est nulle.
    expect(lus(['osc'], 0)).toEqual([undefined]);
    fin();
    const retour = a.regards.ajouter({ mesures: 5 });
    pont.dire([{ ...niveaux(5), effets: [-200, -200].map(niveau) }]);
    expect(lus(['bus', 'fx0'], 5)).toEqual(['0.501', '0.000']);
    retour();
    fini();
  });
});

describe('ce qu’on a mesuré d’un export', () => {
  const fichier = (chemin: string, intensite: number): MsgExportMesure => ({ type: 'export_mesure', chemin, intensite, crete: -1 }); // prettier-ignore

  it('un par fichier, qui reste après la fin et s’en va quand un autre part', async () => {
    const { pont, m } = await monter();
    pont.demarrer();
    pont.dire([
      { type: 'export_avance', part: 0.5 },
      { type: 'export_avance', part: 1 },
      fichier('/a/1 Chords.wav', -18),
      fichier('/a/2 Bass.wav', -20),
      { type: 'export_fini', ok: 1, chemin: '/a', texte: '' },
    ]);
    expect(m.exportMesures.map((x) => x.intensite)).toEqual([-18, -20]);
    pont.dire([{ type: 'export_avance', part: 0 }]);
    expect(m.exportMesures).toEqual([]);
    pont.dire([fichier('/b.wav', -14), { type: 'export_fini', ok: 1, chemin: '/b.wav', texte: '' }]);
    expect(m.exportMesures.map((x) => x.chemin)).toEqual(['/b.wav']);
  });
});
