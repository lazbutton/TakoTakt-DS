// Un fichier de son qui devient le sample d'un fût (S322), sans fenêtre : ce que dit son en-tête, l'AIFF lu à la main, ce
// qu'on en garde, l'opération qui le pose, « My drums » qui le range. Le décodeur de Chromium, lui, se juge dans l'app
// (essais/app/futs-sample.test.ts).
import { describe, expect, it } from 'vitest';

import { reglage } from '../../src/gen/registre';
import { garderUnFut, lireMesFuts } from '../../src/interface/ecrans/batterie/miens';
import {
  decoder,
  dureeDuSample,
  frequenceDuFichier,
  lireAiff,
  nomDuSample,
  SampleRefuse,
  tailler,
  type Sons,
} from '../../src/interface/ecrans/batterie/sample';
import { prendreUnSample } from '../../src/interface/modes/zones/futs/samples.svelte';
import {
  appliquer,
  BATTERIE,
  deBase64,
  ecrireProjet,
  lireProjet,
  niveauDuFut,
  projetNeuf,
  sonDuFut,
  valeurParmi,
} from '../../src/modele';
import { aiff, FLAC, M4A, MP3, note, wav } from './futs-sons';

const F = 44_100;
const voie = (l: readonly number[]): Float32Array => Float32Array.from(l);
const entiers = (b: string): Int16Array => new Int16Array(Uint8Array.from(deBase64(b)).buffer);
const raison = (faire: () => unknown): string => {
  try {
    faire();
  } catch (e) {
    return e instanceof SampleRefuse ? e.raison : String(e);
  }
  return 'accepté';
};

describe('ce que dit un fichier', () => {
  it('sa fréquence, dans chaque format ; sans en-tête, 48 000', () => {
    expect([MP3, M4A, FLAC].map(frequenceDuFichier)).toEqual([F, F, F]);
    expect(frequenceDuFichier(wav([note(0.01)], 22_050))).toBe(22_050);
    expect(frequenceDuFichier(new TextEncoder().encode('rien de tout cela, et pas du son'))).toBe(48_000);
  });
  it('l’AIFF se lit à la main : 16 et 24 bits, celui de macOS, une ou deux voies', () => {
    const [g, d] = [note(0.05), note(0.05, { hz: 500, force: 0.3 })];
    for (const o of [aiff([g, d]), aiff([g, d], { bits: 24 }), aiff([g, d], { sowt: true, frequence: 96_000 })]) {
      const s = lireAiff(o);
      expect([s?.voies.length, s?.voies[0]?.length]).toEqual([2, g.length]);
      for (const [c, l] of [g, d].entries())
        for (const k of [0, 7, 500, 2000]) expect(s?.voies[c]?.[k]).toBeCloseTo(l[k] ?? NaN, 4);
    }
    expect(lireAiff(aiff([g], { sowt: true, frequence: 96_000 }))?.frequence).toBe(96_000);
    expect(lireAiff(wav([g]))).toBeNull();
    // Coupé en route, il rend ce qu'il a ; compressé, il se refuse.
    expect(lireAiff(aiff([g]).slice(0, 1000))?.voies[0]?.length).toBeLessThan(g.length);
    const compresse = aiff([g], { sowt: true });
    compresse.set(new TextEncoder().encode('ima4'), 38);
    expect(raison(() => lireAiff(compresse))).toBe('pas_du_son');
  });
  it('au-dessus de 48 000 Hz, il y est ramené, l’AIFF aussi', async () => {
    const vus: [string, number][] = [];
    const decodeur = (o: Uint8Array, frequence: number): Promise<Sons> => {
      vus.push([String.fromCharCode(...o.subarray(0, 4)), frequence]);
      return Promise.resolve({ frequence, voies: [voie(note(0.01))] });
    };
    for (const o of [wav([note(0.05)], 96_000), aiff([note(0.05)], { frequence: 96_000 }), wav([note(0.05)])])
      await decoder(o, decodeur);
    expect(vus).toEqual([
      ['RIFF', 48_000],
      ['RIFF', 48_000],
      ['RIFF', F],
    ]);
    expect((await decoder(aiff([note(0.05)]), decodeur)).frequence).toBe(F);
    expect(vus).toHaveLength(3);
  });
  it('un fichier vide, trop gros, abîmé, ou qui n’est pas du son se refuse', async () => {
    const jamais = (): Promise<Sons> => Promise.reject(new Error('illisible'));
    const refus = (o: Uint8Array<ArrayBuffer>): Promise<string> =>
      decoder(o, jamais).then(
        () => 'accepté',
        (e: unknown) => (e instanceof SampleRefuse ? e.raison : String(e)),
      );
    expect(await refus(new Uint8Array(0))).toBe('vide');
    expect(await refus(new Uint8Array(17 * 1024 * 1024))).toBe('trop_gros');
    expect(await refus(wav([note(0.1)]).slice(0, 30))).toBe('pas_du_son');
  });
});

describe('ce qu’on en garde', () => {
  it('le silence du début s’ôte ; le reste ne change pas d’un bit', () => {
    const { son, coupe } = tailler({ frequence: F, voies: [voie(note(0.3, { silence: 0.5 }))] });
    expect([coupe, son.canaux, son.frequence]).toEqual([false, 1, F]);
    expect(dureeDuSample({ nom: '', ...son })).toBeCloseTo(301, 0);
    const brut = Int16Array.from({ length: 4000 }, (_, i) => Math.round(20_000 * Math.sin(i / 9 + 1)));
    const { son: tel } = tailler({ frequence: F, voies: [Float32Array.from(brut, (x) => x / 32_768)] });
    expect(entiers(tel.octets)).toEqual(brut);
  });
  it('quatre secondes au plus, éteintes en douceur, et on le sait', () => {
    const { son, coupe } = tailler({ frequence: F, voies: [voie(note(5))] });
    const l = entiers(son.octets);
    expect([coupe, l.length, l.at(-1)]).toEqual([true, 4 * F, 0]);
    expect(tailler({ frequence: F, voies: [voie(note(4))] }).coupe).toBe(false);
  });
  it('deux voies pareilles n’en font qu’une ; au-delà de la pleine échelle, il redescend', () => {
    const l = voie(note(0.1));
    expect(tailler({ frequence: F, voies: [l, l.slice()] }).son.canaux).toBe(1);
    expect(tailler({ frequence: F, voies: [l, voie(note(0.1, { hz: 90 }))] }).son.canaux).toBe(2);
    const fort = entiers(tailler({ frequence: F, voies: [voie(note(0.1, { force: 2 }))] }).son.octets);
    expect(Math.max(...fort)).toBeGreaterThan(32_000);
    // Écrasé, il en aurait près de quinze cents.
    expect(fort.filter((x) => x === 32_767).length).toBeLessThan(50);
  });
  it('rien, ou presque rien, se refuse', () => {
    expect(raison(() => tailler({ frequence: F, voies: [] }))).toBe('vide');
    expect(raison(() => tailler({ frequence: F, voies: [voie(note(0.1, { force: 0.0001 }))] }))).toBe('vide');
  });
  it('son nom, sans extension', () => {
    expect([nomDuSample('hey_take_07.wav'), nomDuSample('kick.v2.AIFF'), nomDuSample('.wav')]).toEqual([
      'hey_take_07',
      'kick.v2',
      '',
    ]);
  });
});

describe('le fût qui le prend', () => {
  const p = projetNeuf('');
  const { son } = tailler({ frequence: F, voies: [voie(note(0.2))] });
  const sample = { nom: 'hey', ...son };
  const pris = appliquer(p, prendreUnSample(p, BATTERIE, 6, sample));

  it('joue lui seul, à son niveau d’avant ; tout s’annule, et le morceau le garde', () => {
    const fut = pris.projet.pistes[BATTERIE]?.futs[6];
    const avant = p.pistes[BATTERIE]?.futs[6];
    if (fut === undefined || avant === undefined) throw new Error('pas de Perc');
    expect(fut.echantillon).toEqual(sample);
    expect(valeurParmi(fut.reglages, reglage('fut_echantillon.actif'))).toBe(1);
    expect(niveauDuFut(fut.reglages)).toBeCloseTo(niveauDuFut(avant.reglages), 3);
    expect(sonDuFut(pris.projet, BATTERIE, 6)).toMatchObject({ nom: 'hey', sorte: 'sample' });
    expect(appliquer(pris.projet, pris.inverse).projet).toEqual(p);
    const relu = lireProjet(ecrireProjet(pris.projet));
    expect(relu.pistes[BATTERIE]?.futs[6]?.echantillon).toEqual(sample);
  });
  it('« Keep » le range avec ses octets', () => {
    const l = new Map<string, string>();
    const r = { getItem: (k: string) => l.get(k) ?? null, setItem: (k: string, v: string) => void l.set(k, v) };
    const reglages = pris.projet.pistes[BATTERIE]?.futs[6]?.reglages ?? {};
    garderUnFut(r, { fut: 6, nom: 'hey', sorte: 'sample', de: '', x: 0.5, y: 0.5, energie: 1, reglages, echantillon: sample }); // prettier-ignore
    expect(lireMesFuts(r)).toMatchObject([{ nom: 'hey', sorte: 'mien', echantillon: sample }]);
  });
});
