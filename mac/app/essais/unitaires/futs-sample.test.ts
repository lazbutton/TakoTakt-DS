// Le sample d'un fût dans le morceau (S305) : la version 5, ce qui part au moteur, la borne de poids partagée avec les
// plugins, un kit gardé avec ses samples, et ce qui se refuse.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import {
  appliquer,
  BATTERIE,
  chargerSon,
  compiler,
  compilerOperation,
  deBase64,
  ecrireFichierSon,
  ecrireProjet,
  ErreurProjet,
  ETATS_MAX,
  fichierDe,
  futAGarder,
  joueTelQuel,
  lireFichierSon,
  lireProjet,
  poidsDesSamples,
  prendreUnFut,
  projetNeuf,
  SamplesTropLourds,
  sonDeLaPiste,
  sonDuFut,
  TAILLE_MAX,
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

describe('« Keep » garde ce qu’on entend', () => {
  const tete = (e: Echantillon | undefined, n: number): number[] => {
    const o = deBase64(e?.octets ?? '');
    return [...new Int16Array(o.buffer, o.byteOffset, o.length >> 1)].slice(0, n);
  };
  const r = { 'fut.couches': 1, 'fut_echantillon.actif': 1 };

  it('un fût sans sample, ou aux molettes au repos, ne change pas', () => {
    expect(futAGarder({ 'fut.modele': 5 })).toEqual({ reglages: { 'fut.modele': 5 } });
    expect(futAGarder(r, CLAC).echantillon).toBe(CLAC);
  });

  it('Tune entre dans sa fréquence, Decay dans ses octets, depuis la trame où il part', () => {
    const haut = futAGarder({ ...r, 'fut_huit.accord': 12 }, CLAC);
    expect(haut.echantillon).toEqual({ ...CLAC, frequence: 96_000 });
    expect(Object.keys(haut.reglages).some((id) => id.startsWith('fut_huit.'))).toBe(false);
    // 480 trames, de 25 à 100 % : 60 dB par (0,5^−1,4 − 1) sur 360 trames.
    const court = futAGarder({ ...r, 'fut_huit.declin': 0.5, 'fut_echantillon.debut': 25 }, CLAC);
    const [avant, apres] = [tete(CLAC, 480), tete(court.echantillon, 480)];
    const gain = (i: number): number => Math.exp((-6.907755278982137 * (0.5 ** -1.4 - 1) * Math.max(i - 120, 0)) / 360);
    apres.forEach((x, i) => expect(Math.abs(x - (avant[i] ?? 0) * gain(i))).toBeLessThanOrEqual(0.5001));
  });

  it('descendu au-delà de quatre secondes, il est coupé là, et ses bords suivent', () => {
    const { reglages, echantillon } = futAGarder(
      { ...r, 'fut_huit.accord': -12, 'fut_echantillon.fin': 40 },
      sample('long', 4),
    );
    expect([echantillon?.frequence, tete(echantillon, Infinity).length]).toEqual([24_000, 96_000]);
    expect(reglages['fut_echantillon.fin']).toBeCloseTo(80, 9);
  });
});
