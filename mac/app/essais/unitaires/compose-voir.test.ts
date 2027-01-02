// Voir le son (S808), sans écran : la courbe du filtre contre la réponse du moteur ; les temps d'une enveloppe et leur courbe ;
// l'onde d'un LFO qui avance ; qui bouge quoi ; tirer un filtre.
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { TYPE } from '../../src/interface/ecrans/son/filtre';
import { AIGU, filtresDe, gainDesFiltres, GRAVE } from '../../src/interface/bureau/sound/courbe';
import { ouSeRegle, quiBouge } from '../../src/interface/bureau/sound/liens';
import {
  chemins,
  courbeDeLEnveloppe,
  dIci,
  ondeDuLfo,
  segmentsDe,
  surLEnveloppe,
  valeurAu,
  type OndeDuLfo,
} from '../../src/interface/bureau/sound/voir/loi';
import { dit as ditDuTemps } from '../../src/interface/bureau/sound/voir/enveloppe';
import { FORME } from '../../src/interface/ecrans/modulation/lois';
import type { Enveloppe } from '../../src/interface/ecrans/son/loiEnveloppe';
import type { Projet } from '../../src/modele';
import { MOTEUR } from '../app/lancer';
import { enTrames, laDemoReprise, projetFait, projetNu, regle } from '../app/parcours';
import { BUILD, dossierDEssai } from './dossier';

const DOSSIER = dossierDEssai('compose-voir');
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));
const BRAS = 1;
type Reglages = Readonly<Partial<Record<IdReglage, number>>>;

// --- La réponse du moteur : le même bruit, sans filtre puis avec ----------------------------------------------------------

const BRUIT: Reglages = {
  'melange.osc1': 0,
  // Sous la courbe qui écrête dans les filtres : elle ne doit rien faire ici.
  'melange.bruit': 2,
  'melange.bruit_sorte': 0,
  'filtre1.actif': 0,
  'filtre2.actif': 0,
  'env_ampli.attaque': 0,
  'env_ampli.maintien': 100,
  'motif.longueur': 16,
  'pas.actif': 1,
  'pas.duree': 16,
};
const avec = (p: Projet, r: Reglages): Projet =>
  projetFait(
    p,
    Object.entries(r).map(([id, v]) => regle(BRAS, id as IdReglage, v)),
  );
const SANS = avec(projetNu(), BRUIT);

function rendre(p: Projet): Float32Array {
  const wav = join(DOSSIER, 'x.wav');
  execFileSync(MOTEUR, ['--rendre', '-', wav, '--messages', '--format', '32', '--mesures', '1'], { input: enTrames(p), stdio: ['pipe', 'ignore', 'pipe'] }); // prettier-ignore
  const b = readFileSync(wav);
  let o = 12;
  while (b.toString('latin1', o, o + 4) !== 'data') o += 8 + b.readUInt32LE(o + 4);
  return new Float32Array(new Uint8Array(b.subarray(o + 8, o + 8 + b.readUInt32LE(o + 4))).buffer);
}
const N = 16384;
const FE = 48000;
/** La transformée de Fourier d'un bloc de N, sur place. */
function fourier(re: Float64Array, im: Float64Array): void {
  for (let i = 1, j = 0; i < N; i++) {
    let b = N >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) {
      [re[i], re[j]] = [re[j] ?? 0, re[i] ?? 0];
      [im[i], im[j]] = [im[j] ?? 0, im[i] ?? 0];
    }
  }
  for (let n = 2; n <= N; n *= 2)
    for (let k = 0; k < n / 2; k++) {
      const [c, s] = [Math.cos((-2 * Math.PI * k) / n), Math.sin((-2 * Math.PI * k) / n)];
      for (let i = k; i < N; i += n) {
        const j = i + n / 2;
        const [x, y] = [(re[j] ?? 0) * c - (im[j] ?? 0) * s, (re[j] ?? 0) * s + (im[j] ?? 0) * c];
        re[j] = (re[i] ?? 0) - x;
        im[j] = (im[i] ?? 0) - y;
        re[i] = (re[i] ?? 0) + x;
        im[i] = (im[i] ?? 0) + y;
      }
    }
}
/** Les blocs du milieu de la note, fenêtrés, à gauche. */
function blocs(son: Float32Array): [Float64Array, Float64Array][] {
  return Array.from({ length: 14 }, (_, b) => {
    const de = 12000 + b * (N / 4);
    const re = Float64Array.from(
      { length: N },
      (_x, i) => (son[2 * (de + i)] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)),
    );
    const im = new Float64Array(N);
    fourier(re, im);
    return [re, im];
  });
}
/** Ce que le filtre fait du bruit autour de chaque fréquence : ce qui, dans la sortie, suit l'entrée (en dB). */
function reponseMesuree(x: [Float64Array, Float64Array][], y: [Float64Array, Float64Array][], hz: number): number {
  const k = Math.round((hz * N) / FE);
  let [re, im, n] = [0, 0, 0];
  x.forEach(([a, b], i) => {
    const [c, d] = y[i] ?? [a, b];
    const [xr, xi, yr, yi] = [a[k] ?? 0, b[k] ?? 0, c[k] ?? 0, d[k] ?? 0];
    re += yr * xr + yi * xi;
    im += yi * xr - yr * xi;
    n += xr * xr + xi * xi;
  });
  return 10 * Math.log10((re * re + im * im) / (n * n));
}

const TYPES = Object.entries(TYPE);
const CAS: readonly (readonly [string, Reglages])[] = [
  ...TYPES.flatMap(([nom, type]) =>
    (
      [
        [300, 0],
        [1000, 45],
        [3000, 80],
        [9000, 30],
      ] as const
    ).map(
      ([coupure, reso], i) =>
        [
          // prettier-ignore
          `${nom} ${coupure} Hz ${reso} %`,
          { 'filtre1.actif': 1, 'filtre1.type': type, 'filtre1.coupure': coupure, 'filtre1.reso': reso, 'filtre1.voyelle': i * 30, 'filtre1.bouche': i * 33 }, // prettier-ignore
        ] as const,
    ),
  ),
  ['à moitié mêlé', { 'filtre1.actif': 1, 'filtre1.coupure': 500, 'filtre1.reso': 50, 'filtre1.melange': 50 }],
  ['deux à la suite', { 'filtre1.actif': 1, 'filtre1.coupure': 2000, 'filtre2.actif': 1, 'filtre2.type': TYPE.haut, 'filtre2.coupure': 300, 'filtre2.reso': 40 }], // prettier-ignore
  ['deux de front', { 'filtre1.actif': 1, 'filtre1.coupure': 400, 'filtre2.actif': 1, 'filtre2.type': TYPE.bande, 'filtre2.coupure': 4000, 'filtre2.reso': 60, 'filtres.routage': 1 }], // prettier-ignore
];

describe('la courbe du filtre', () => {
  it(
    'suit la réponse du moteur à 1 dB près, tous types, tant qu’il laisse passer plus de −48 dB',
    { timeout: 120_000 },
    () => {
      const entree = blocs(rendre(SANS));
      const lignes = CAS.map(([nom, r]) => {
        const p = avec(SANS, r);
        const sortie = blocs(rendre(p));
        const lu = filtresDe(p, BRAS);
        let [pire, ou] = [0, 0];
        for (let i = 0; i <= 120; i++) {
          // La fréquence exacte de la raie, sans quoi un peigne serré se comparerait à côté.
          const f = (Math.round((GRAVE * (AIGU / GRAVE) ** (i / 120) * N) / FE) * FE) / N;
          const [loi, mesure] = [gainDesFiltres(lu, f), reponseMesuree(entree, sortie, f)];
          if (loi < -48 && mesure < -48) continue;
          if (Math.abs(loi - mesure) > Math.abs(pire)) [pire, ou] = [loi - mesure, f];
        }
        return { nom, pire, ou };
      });
      writeFileSync(join(BUILD, 'compose-voir-filtre.txt'), lignes.map((x) => `${x.nom} : ${x.pire.toFixed(2)} dB à ${x.ou.toFixed(0)} Hz\n`).join('')); // prettier-ignore
      expect(lignes.filter((x) => Math.abs(x.pire) > 1)).toEqual([]);
    },
  );
});

describe('l’enveloppe', () => {
  const E: Enveloppe = { delai: 0, attaque: 2, palier: 0, declin: 200, maintien: 60, relache: 100, courbe: 0, courbe_attaque: 0, boucle: 0 }; // prettier-ignore
  const noms = (e: Enveloppe): string => segmentsDe(e).map((s) => s.nom).join(' '); // prettier-ignore

  it('ne montre que les temps qui font quelque chose, d’un bord à l’autre', () => {
    expect(noms(E)).toBe('attaque declin maintien relache');
    expect(noms({ ...E, delai: 50, palier: 30 })).toBe('delai attaque palier declin maintien relache');
    expect(noms({ ...E, maintien: 100 })).toBe('attaque maintien relache');
    expect(noms({ ...E, maintien: 0 })).toBe('attaque declin relache');
    expect(noms({ ...E, boucle: 1 })).toBe('attaque declin relache');
    for (const e of [E, { ...E, delai: 10000, relache: 10000, attaque: 0 }]) {
      const l = segmentsDe(e);
      expect([l[0]?.de, l.at(-1)?.a]).toEqual([0, expect.closeTo(1, 9)]);
      // Deux millisecondes se voient à côté de dix secondes.
      expect(Math.min(...l.map((s) => s.a - s.de))).toBeGreaterThan(0.05);
    }
  });

  it('monte à un, descend à son maintien, s’éteint ; les temps se touchent', () => {
    for (const e of [
      E,
      { ...E, courbe: 80, courbe_attaque: -60 },
      { ...E, boucle: 1 },
      { ...E, attaque: 0, relache: 0 },
    ]) {
      const c = courbeDeLEnveloppe(e);
      expect(c[0]?.[1]).toBe(0);
      expect(Math.max(...c.map(([, y]) => y))).toBeCloseTo(1, 6);
      expect(c.at(-1)?.[1]).toBeCloseTo(0, 6);
      expect(valeurAu(e, 'declin', 1)).toBeCloseTo(0.6, 6);
      expect(valeurAu(e, 'relache', 0)).toBeCloseTo(0.6, 6);
      for (let i = 1; i < c.length; i++) {
        const [[x0, y0], [x1, y1]] = [c[i - 1] ?? [0, 0], c[i] ?? [0, 0]];
        expect(x1).toBeGreaterThanOrEqual(x0);
        // D'un temps au suivant, pas de marche.
        if (x1 === x0) expect(y1).toBeCloseTo(y0, 6);
      }
    }
  });

  it('chaque temps s’écrit, même à l’étroit, et sans jamais couper un nombre', () => {
    // La largeur de la vue dans la plus petite fenêtre, moins l'air entre deux mots.
    const LARGE = 165;
    const TEMPS = [0, 0.95, 2, 20, 200, 999, 1250, 10000];
    for (const delai of TEMPS)
      for (const attaque of TEMPS)
        for (const palier of TEMPS)
          for (const relache of TEMPS)
            for (const s of segmentsDe({ ...E, delai, attaque, palier, relache })) {
              const lu = ditDuTemps(s, (s.a - s.de) * LARGE - 6);
              const n = Number.parseFloat(lu) * (/S$/.test(lu) && !lu.endsWith('MS') ? 1000 : 1);
              expect(Math.abs(n - s.vaut), `${s.nom} ${s.vaut} : « ${lu} »`).toBeLessThanOrEqual(
                Math.max(0.5, s.vaut * 0.25),
              );
            }
  });

  it('place la dernière note là où le moteur la dit', () => {
    const l = segmentsDe(E);
    const m = { segments: [4, 0, 6], places: [0.5, 0, 0.25], niveaux: [0.7, 0, 0.3] };
    expect(dIci(m, 0)).toEqual({ temps: 'declin', part: 0.5, niveau: 0.7 });
    expect(dIci(m, 1)).toBeNull();
    const declin = l.find((s) => s.nom === 'declin');
    expect(surLEnveloppe(l, 'declin', 0.5)).toBeCloseTo(((declin?.de ?? 0) + (declin?.a ?? 0)) / 2, 9);
    expect(surLEnveloppe(l, 'palier', 0.5)).toBeNull();
  });
});

describe('un LFO', () => {
  const L: OndeDuLfo = { forme: FORME.sinus, dessin: [], place: 0.25, valeur: 1, seul: false, fige: false };
  it('avance sous son point, qui reste au milieu et sur l’onde', () => {
    for (const place of [0, 0.1, 0.5, 0.99]) {
      const valeur = Math.sin(2 * Math.PI * place);
      const { onde, point } = ondeDuLfo({ ...L, place, valeur });
      expect(point?.[0]).toBe(0.5);
      expect(onde.find(([x]) => x === 0.5)?.[1]).toBeCloseTo(valeur, 9);
    }
  });
  it('trop vite pour se lire, ou animations réduites : l’onde reste, le point court', () => {
    const [a, b] = [0.2, 0.8].map((place) => ondeDuLfo({ ...L, place, fige: true }));
    expect(a?.onde).toEqual(b?.onde);
    expect([a?.point?.[0], b?.point?.[0]]).toEqual([0.2, 0.8]);
  });
  it('au hasard : seulement le tour en cours, à ce que dit le moteur', () => {
    const { onde } = ondeDuLfo({ ...L, forme: FORME.hasard, place: 0.5, valeur: -0.3 });
    expect(new Set(onde.map(([, y]) => y))).toEqual(new Set([-0.3]));
    expect([onde[0]?.[0], onde.at(-1)?.[0]]).toEqual([expect.closeTo(1 / 6, 1), expect.closeTo(5 / 6, 1)]);
  });
  it('une seule fois par note : plate avant et après', () => {
    const { onde } = ondeDuLfo({ ...L, forme: FORME.scie, seul: true, place: 0.9, valeur: null });
    expect(onde.at(-1)?.[1]).toBeCloseTo(1, 6);
    expect(onde[0]?.[1]).toBeGreaterThan(-1);
  });
  it('arrêté : il se montre, sans point', () =>
    expect(ondeDuLfo({ ...L, place: null, valeur: null }).point).toBeNull());
});

describe('qui bouge quoi', () => {
  const P = projetFait(laDemoReprise(), [
    ...Array.from({ length: 32 }, (_, rang) => ({ op: 'poser_fil', tranche: BRAS, rang, fil: null }) as const),
    { op: 'poser_fil', tranche: BRAS, rang: 0, fil: { source: 'lfo2', cible: 'filtre1.coupure', reglages: { 'fil.quantite': 25 } } }, // prettier-ignore
    ...(['filtre1.env', 'filtre1.suivi', 'filtre1.velocite', 'filtre2.actif'] as const).map((id) => regle(BRAS, id, 0)),
    regle(BRAS, 'filtre1.actif', 1),
    regle(BRAS, 'filtre1.type', TYPE.bas12),
    regle(BRAS, 'ampli.velocite', 100),
  ]);
  const dit = (p: Projet, tranche = BRAS): string[] =>
    quiBouge(p, tranche).map((b) => `${b.source} ${b.cible} ${b.combien ?? ''}`.trim());

  it('dit les fils, et aussi l’enveloppe et la force, qui n’en sont pas', () => {
    expect(dit(P)).toEqual(['lfo2 Cutoff 25', 'velocite Volume']);
    expect(dit(avec(P, { 'filtre1.env': 9, 'filtre1.velocite': 40, 'ampli.velocite': 50 }))).toEqual([
      'lfo2 Cutoff 25',
      'env_filtre Cutoff 9',
      'velocite Cutoff 40',
      'velocite Volume 50',
    ]);
  });
  it('deux filtres allumés se nomment par leur numéro', () => {
    const deux = avec(P, { 'filtre2.actif': 1, 'filtre2.env': -12 });
    expect(dit(deux)).toEqual(['lfo2 Cutoff 1 25', 'env_filtre Cutoff 2 -12', 'velocite Volume']);
  });
  it('une voyelle garde son nom ; un filtre éteint ne se dit pas ; un kit n’a pas de filtre', () => {
    expect(dit(avec(P, { 'filtre1.env': 9, 'filtre1.type': TYPE.formant }))).toContain('env_filtre Vowel 9');
    expect(dit(avec(P, { 'filtre1.env': 9, 'filtre1.actif': 0 })).join()).not.toContain('env_filtre');
    expect(dit(P, 4).join()).not.toMatch(/Cutoff|env_/);
  });
  it('chaque ligne mène à une page qui montre son réglage', () => {
    for (const b of quiBouge(avec(P, { 'filtre1.env': 9 }), BRAS))
      expect(ouSeRegle(P, b.adresse), b.cle).not.toBeNull();
    expect(ouSeRegle(P, { tranche: BRAS, rang: 0, id: 'filtre2.coupure' })).toMatchObject({ etape: 'filtre', page: 1 });
  });
});

it('tirer de côté ne touche pas à la résonance tant que la main ne fait que trembler', () => {
  expect(chemins(60, -5, 'x')).toEqual([60, -0]);
  expect(chemins(60, -28, 'x')).toEqual([60, -20]);
  expect(chemins(-5, 40, 'y')).toEqual([-0, 40]);
});
