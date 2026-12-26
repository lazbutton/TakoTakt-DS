// Le sample d'un fût dans le morceau (S305) : la version 5, ce qui part au moteur, la borne de poids partagée avec les
// plugins, un kit gardé avec ses samples, et ce qui se refuse.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { garderUnFut, lireMesFuts } from '../../src/interface/ecrans/batterie/miens';
import { lireAiff, nomDuSample, SampleRefuse, tailler } from '../../src/interface/ecrans/batterie/sample';
import {
  appliquer,
  BATTERIE,
  chargerSon,
  compiler,
  compilerOperation,
  deBase64,
  dureeDuSample,
  ecrireFichierSon,
  ecrireProjet,
  ErreurProjet,
  ETATS_MAX,
  fichierDe,
  joueTelQuel,
  lireFichierSon,
  lireProjet,
  poidsDesSamples,
  prendreUnFut,
  projetNeuf,
  SamplesTropLourds,
  sonDeLaPiste,
  sampleCuit,
  sonALaPlace,
  sonDuFut,
  TAILLE_MAX,
  tramesDuSample,
  versBase64,
  type Echantillon,
  type Operation,
  type Projet,
} from '../../src/modele';

const V5 = fileURLToPath(new URL('../../../contrats/vecteurs/projets/v5_samples.atelier', import.meta.url));

/** Un bruit qui meurt, de tant de secondes : des octets qui ne se ressemblent pas. */
function sample(nom: string, secondes: number, canaux: 1 | 2 = 1, frequence = 48_000): Echantillon {
  const n = Math.round(secondes * frequence) * canaux;
  const octets = new Uint8Array(2 * n);
  let g = 7;
  for (let i = 0; i < n; i++) {
    g = (g * 16_807) % 2_147_483_647;
    const v = Math.round((g / 2_147_483_647 - 0.5) * 40_000 * Math.exp((-6 * i) / n));
    octets[2 * i] = v & 255;
    octets[2 * i + 1] = (v >> 8) & 255;
  }
  return { nom, frequence, canaux, octets: versBase64(octets) };
}
const poser = (p: Projet, f: number, echantillon: Echantillon): Operation =>
  prendreUnFut(p, BATTERIE, f, {
    nom: echantillon.nom,
    sorte: 'sample',
    de: '',
    reglages: { 'fut.couches': 1, 'fut_echantillon.actif': 1 },
    echantillon,
  });
const avec = (p: Projet, ...l: [number, Echantillon][]): Projet =>
  l.reduce((q, [f, e]) => appliquer(q, poser(q, f, e)).projet, p);

const CLAC = sample('clac', 0.01);
const NEUF = projetNeuf('Samples');

describe('le sample d’un fût', () => {
  it('un morceau qui en porte un s’écrit en version 5 ; les autres ne changent pas d’un octet', () => {
    const p = avec(NEUF, [1, CLAC], [5, sample('boum', 0.004, 2, 44_100)]);
    const texte = ecrireProjet(p);
    if (process.env['FUTS_V5'] === '1') writeFileSync(V5, texte);
    expect(fichierDe(p)).toMatchObject({ version: 5 });
    expect(fichierDe(NEUF)).toMatchObject({ version: 2 });
    expect(ecrireProjet(lireProjet(texte))).toBe(texte);
    expect(lireProjet(texte).pistes[BATTERIE]?.futs[1]?.echantillon).toEqual(CLAC);
    // Le fichier de référence, que les versions suivantes devront relire.
    const v5 = readFileSync(V5, 'utf8');
    expect(ecrireProjet(lireProjet(v5))).toBe(v5);
    expect(v5).toBe(texte);
  });

  it('part au moteur avant ce qui l’allume, et s’annule d’un coup', () => {
    const { projet, inverse, messages } = compilerOperation(NEUF, poser(NEUF, 2, CLAC));
    expect(messages[0]).toMatchObject({ type: 'fut_echantillon', tranche: BATTERIE, fut: 2, nom: 'clac', canaux: 1 });
    expect((messages[0] as { octets: Uint8Array }).octets).toHaveLength(960);
    expect(messages.length).toBeGreaterThan(1);
    expect(joueTelQuel(projet.pistes[BATTERIE]?.futs[2]?.reglages ?? {})).toBe(false);
    expect(sonDuFut(projet, BATTERIE, 2)).toMatchObject({ nom: 'clac', sorte: 'sample' });
    const retour = compilerOperation(projet, inverse);
    expect(ecrireProjet(retour.projet)).toBe(ecrireProjet(NEUF));
    expect(retour.messages[0]).toMatchObject({ type: 'fut_echantillon', fut: 2, octets: new Uint8Array() });
    expect(compiler(projet).filter((m) => m.type === 'fut_echantillon')).toHaveLength(1);
  });

  it('un autre son l’ôte ; un réglage le garde', () => {
    const p = avec(NEUF, [0, CLAC]);
    const autre = prendreUnFut(p, BATTERIE, 0, {
      nom: 'Round',
      sorte: 'modele',
      de: '',
      reglages: { 'fut.modele': 4 },
    });
    expect(appliquer(p, autre).projet.pistes[BATTERIE]?.futs[0]?.echantillon).toBeUndefined();
    const adresse = { tranche: BATTERIE, rang: 0, id: 'fut_echantillon.debut' } as const;
    const q = appliquer(p, { op: 'regler', adresse, valeur: 20 }).projet;
    expect(q.pistes[BATTERIE]?.futs[0]?.echantillon).toBe(p.pistes[BATTERIE]?.futs[0]?.echantillon);
  });

  it('un kit gardé emporte ses samples', () => {
    const p = avec(NEUF, [3, CLAC]);
    const fiche = {
      nom: 'Mien',
      famille: 'kits',
      caracteres: [],
      description: '',
      auteur: '',
      note: 60,
      ds: '',
      pousseDe: '',
    };
    const kit = lireFichierSon(ecrireFichierSon(sonDeLaPiste(p, BATTERIE, fiche)));
    const q = appliquer(NEUF, chargerSon(NEUF, BATTERIE, 'miens/mien', kit)).projet;
    expect(q.pistes[BATTERIE]?.futs[3]?.echantillon).toEqual(CLAC);
    expect(sonDeLaPiste(NEUF, BATTERIE, fiche)).not.toHaveProperty('echantillons');
  });

  it('ce qui ferait un fichier qui ne se rouvre pas est refusé avant d’entrer', () => {
    // Un quart de seconde de moins que le plus long, en stéréo : un mégaoctet chacun, en base 64.
    const lourd = sample('long', 4, 2);
    const cinq = avec(NEUF, [0, lourd], [1, lourd], [2, lourd], [3, lourd], [4, lourd]);
    expect(poidsDesSamples(cinq)).toBeLessThan(ETATS_MAX);
    expect(() => appliquer(cinq, poser(cinq, 5, sample('de trop', 4, 2)))).not.toThrow();
    const six = avec(cinq, [5, sample('six', 4, 2)]);
    expect(ecrireProjet(six).length).toBeLessThan(TAILLE_MAX);
    expect(() => appliquer(six, poser(six, 6, sample('de trop', 1, 2)))).toThrow(SamplesTropLourds);
    // Ce qui allège passe toujours.
    expect(() => appliquer(six, poser(six, 5, CLAC))).not.toThrow();
  });

  it('un fichier abîmé dit où et pourquoi', () => {
    const bon = JSON.parse(ecrireProjet(avec(NEUF, [1, CLAC]))) as { pistes: { futs?: { echantillon?: unknown }[] }[] };
    const abimer = (e: object): string => {
      const o = structuredClone(bon);
      const fut = o.pistes.find((x) => x.futs?.[1]?.echantillon !== undefined)?.futs?.[1];
      if (fut !== undefined) fut.echantillon = { ...CLAC, ...e };
      return JSON.stringify(o);
    };
    const trop = { octets: versBase64(new Uint8Array(2 * 4 * 48_000 + 2)) };
    for (const e of [{ octets: '???' }, { octets: '' }, { octets: 'AAAA' }, { canaux: 3 }, { frequence: 100 }, trop])
      expect(() => lireProjet(abimer(e)), JSON.stringify(e).slice(0, 40)).toThrow(ErreurProjet);
    expect(() => lireProjet(abimer({}))).not.toThrow();
  });
});

describe('d’un fichier à un fût', () => {
  const sinus = (n: number, f = 0.05, a = 0.5): Float32Array =>
    Float32Array.from({ length: n }, (_, i) => a * Math.sin(f * i));
  /** Un AIFF de 24 bits : ses morceaux dans l'ordre où l'écrit le Finder, un de trop au milieu. */
  function aiff(cotes: readonly Float32Array[], frequence: number): ArrayBuffer {
    const n = cotes[0]?.length ?? 0;
    const son = new Uint8Array(n * cotes.length * 3);
    cotes.forEach((c, k) =>
      c.forEach((x, i) => {
        const v = Math.round(x * 2 ** 23);
        [v >> 16, v >> 8, v].forEach((o, j) => (son[3 * (i * cotes.length + k) + j] = o & 255));
      }),
    );
    const o = new Uint8Array(12 + 26 + 10 + 16 + son.length);
    const v = new DataView(o.buffer);
    const mot = (ou: number, m: string): void => [...m].forEach((x, i) => v.setUint8(ou + i, x.charCodeAt(0)));
    mot(0, 'FORM');
    v.setUint32(4, o.length - 8);
    mot(8, 'AIFFCOMM');
    v.setUint32(16, 18);
    v.setUint16(20, cotes.length);
    v.setUint32(22, n);
    v.setUint16(26, 24);
    const e = Math.floor(Math.log2(frequence));
    v.setUint16(28, 16_383 + e);
    v.setUint32(30, frequence * 2 ** (31 - e));
    mot(38, 'ANNO');
    v.setUint32(42, 1); // un octet, donc un de plus pour finir pair
    mot(48, 'SSND');
    v.setUint32(52, son.length + 8);
    o.set(son, 64);
    return o.buffer;
  }

  it('un AIFF se lit à la main, à sa fréquence', () => {
    const [g, d] = [sinus(1000), sinus(1000, 0.08)];
    const lu = lireAiff(aiff([g, d], 44_100));
    expect(lu?.frequence).toBe(44_100);
    expect(lu?.cotes).toHaveLength(2);
    lu?.cotes.forEach((c, k) => c.forEach((x, i) => expect(x).toBeCloseTo([g, d][k]?.[i] ?? 9, 6)));
    expect(lireAiff(new ArrayBuffer(40))).toBeNull();
    expect(lireAiff(aiff([g], 44_100).slice(0, 60))).toBeNull();
  });

  it('le silence du début s’ôte, quatre secondes au plus, un seul canal si les deux sont pareils', () => {
    const f = 48_000;
    const avant = new Float32Array(4800 + 2400);
    avant.set(sinus(2400, 0.05), 4800);
    const { echantillon, coupe } = tailler({ frequence: f, cotes: [avant, avant] }, 'clac');
    expect(coupe).toBe(false);
    expect(echantillon.canaux).toBe(1);
    // Une milliseconde gardée avant l'attaque, et rien d'autre du dixième de seconde de silence.
    expect(tramesDuSample(echantillon)).toBeGreaterThanOrEqual(2400);
    expect(tramesDuSample(echantillon)).toBeLessThan(2400 + 60);
    const long = tailler({ frequence: f, cotes: [sinus(5 * f), sinus(5 * f, 0.02)] }, 'long');
    expect([long.coupe, dureeDuSample(long.echantillon), long.echantillon.canaux]).toEqual([true, 4000, 2]);
    expect(() => tailler({ frequence: f, cotes: [new Float32Array(500)] }, 'rien')).toThrow(SampleRefuse);
    expect(nomDuSample('snare_metal_12.wav')).toBe('snare_metal_12');
  });

  it('« Keep » garde ce qu’on entend : Tune dans sa fréquence, Decay dans ses octets', () => {
    const { echantillon } = tailler({ frequence: 24_000, cotes: [sinus(12_000)] }, 'clac');
    const r = { 'fut_echantillon.actif': 1 };
    expect(sampleCuit(echantillon, r)).toBe(echantillon);
    const haut = sampleCuit(echantillon, { ...r, 'fut_huit.accord': 12 });
    expect([haut.frequence, haut.octets === echantillon.octets]).toEqual([48_000, true]);
    const court = deBase64(sampleCuit(echantillon, { ...r, 'fut_huit.declin': 0.5 }).octets);
    const fin = new Int16Array(court.buffer, 0, court.length >> 1).slice(-3000);
    expect(Math.max(...fin.map(Math.abs))).toBeLessThan(20);
  });

  it('gardé dans « My drums », il a sa place sur la carte et ne se mêle à rien', () => {
    const l = new Map<string, string>();
    const rangement = { getItem: (k: string) => l.get(k) ?? null, setItem: (k: string, v: string) => void l.set(k, v) };
    const son = { fut: 1, nom: 'clac', sorte: 'sample', de: '', x: 0.5, y: 0.5, energie: 0.01, reglages: { 'fut.couches': 1, 'fut_echantillon.actif': 1 }, echantillon: CLAC } as const; // prettier-ignore
    garderUnFut(rangement as Storage, son);
    const miens = lireMesFuts(rangement as Storage);
    expect(miens[0]?.echantillon).toEqual(CLAC);
    expect(sonALaPlace(1, 0.51, 0.5, miens)?.son.nom).toBe('clac');
    for (const [x, y] of [
      [0.6, 0.5],
      [0.4, 0.3],
      [0.5, 0.75],
    ] as const)
      // prettier-ignore
      expect(sonALaPlace(1, x, y, miens)?.parts.some((p) => p.son.echantillon !== undefined)).toBe(false);
  });
});
