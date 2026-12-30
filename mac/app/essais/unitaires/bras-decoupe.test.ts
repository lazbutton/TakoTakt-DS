// CHOP et KEYS, sans écran (S725, S750) : un son coupé à ses coups qui se rejoue tel quel, ce que ses gestes en font, plusieurs
// fichiers sur le clavier ; et le vrai moteur, qui rend le break et chaque note juste.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';
import {
  ajouter,
  aParts,
  COURTE,
  ecrireDecoupe,
  estAParts,
  finDe,
  glisser,
  lireDecoupe,
  melanger,
  msDe,
  oter,
  placer,
  poser,
  PREMIERE,
  prochainesParts,
  recoller,
  trancheDuPas,
  type Cadre,
  type Decoupe,
} from '../../src/interface/bras/fichiers/decoupe';
import { ceQuIlDit, chopDuFichier } from '../../src/interface/bras/fichiers/loi';
import { force, hauteur } from '../../src/interface/bras/fichiers/onde';
import {
  FICHIERS_MAX,
  laSerie,
  leReste,
  lesNotes,
  noteDuNom,
  partager,
  sonDesTouches,
} from '../../src/interface/bras/fichiers/touches';
import { commencer, noteDeLaLigne, posees, voir } from '../../src/interface/bras/grille/loi';
import { choisie, partout } from '../../src/interface/bras/sound/decoupe.svelte';
import { casesDuSample, COUPE } from '../../src/interface/bras/sound/sample';
import type { Sons } from '../../src/interface/ecrans/batterie/sample';
import {
  appliquer,
  chargerSon,
  compiler,
  deBase64,
  FREQUENCE_VRAIE,
  lireSonLab,
  projetNeuf,
  type Pas,
  type Projet,
} from '../../src/modele';
import { tirage as mulberry32 } from '../tirage';

const MOTEUR = join(import.meta.dirname, '..', '..', '..', 'build', 'moteur', 'atelier-moteur');
const F = 44_100;
const son = (secondes: number, g: (t: number) => number): Sons => ({
  frequence: F,
  voies: [Float32Array.from({ length: Math.round(F * secondes) }, (_, i) => g(i / F))],
});
/** Un break d'une mesure à ce tempo : des coups de forces et de hauteurs diverses, certains hors de la grille. */
const COUPS = [0, 2, 2.96, 4, 6.52, 7.45, 9, 10.04, 12, 13.5, 14.96];
const breakA = (tempo: number, mesures = 1): Sons => {
  const pas = 15 / tempo;
  return son((mesures * 240) / tempo, (t) => {
    const u = t % (240 / tempo);
    let x = 0;
    for (const [k, c] of COUPS.entries()) {
      const v = u - c * pas;
      if (v >= 0) x += (0.35 + 0.05 * (k % 5)) * Math.sin(2 * Math.PI * (180 + 170 * ((k * 5) % 7)) * v) * Math.exp(-v * 45); // prettier-ignore
    }
    return x;
  });
};
const C = (tempo: number): Cadre => ({ tempo, n: 16 });
const dit = (nom: string) => ceQuIlDit(nom, new Uint8Array());
const tranches = (pas: readonly Pas[], n: number): number[] => pas.map((p) => trancheDuPas(p, n)).filter((t) => t >= 0);
const dec = (p: Pas | undefined): number => Number(p?.reglages['pas.decalage'] ?? 0);

describe('CHOP', () => {
  it('une tranche par coup, à moins de deux millisecondes, et les pas à l’instant de chacun', () => {
    const { d, pas, son: s } = chopDuFichier(breakA(120), 'Break 120', 120, dit('Break 120'));
    expect(pas).toHaveLength(16);
    expect(d.coupes).toHaveLength(COUPS.length);
    for (const [i, c] of COUPS.entries()) {
      const coup = c * 125;
      expect(Math.abs(msDe(d.coupes[i] ?? 0) - coup)).toBeLessThan(2);
      const k = pas.findIndex((p) => trancheDuPas(p, 16) === i);
      expect(Math.abs(k * 125 + dec(pas[k]) - coup)).toBeLessThan(2);
    }
    // Une touche par tranche, à la suite.
    const lu = lireSonLab(deBase64(s.son.sample?.octets ?? ''));
    expect(lu?.zones.map((z) => [z.racine, z.derniere])).toEqual(COUPS.map((_, i) => [PREMIERE + i, PREMIERE + i]));
  });
  it('recollées, ses tranches redonnent le son au bit près, autant de fois qu’on recoupe', () => {
    let { d } = chopDuFichier({ ...breakA(97), voies: [...breakA(97).voies, son(240 / 97, (t) => 0.3 * Math.sin(900 * t)).voies[0] ?? new Float32Array()] }, 'x', 97, dit('x 97')); // prettier-ignore
    expect(d.canaux).toBe(2);
    const { x } = d;
    for (let i = 0; i < 6; i++) {
      const lu = recoller(ecrireDecoupe(d, 'x'));
      expect(lu?.coupes).toEqual(d.coupes);
      expect(Buffer.compare(Buffer.from(lu?.x.buffer ?? new ArrayBuffer()), Buffer.from(x.buffer))).toBe(0);
      d = { ...d, coupes: i % 2 === 0 ? aParts(d.trames, 16 - i) : (glisser(d, [], 1, d.trames, C(97)).d.coupes) }; // prettier-ignore
    }
    expect(lireDecoupe(undefined)).toBeNull();
  });
  it('seize au plus, les plus forts ; deux coups du même pas en ont chacun un ; une nappe n’en a qu’une', () => {
    // Trente-deux coups, un sur deux plus fort.
    const roule = son(2, (t) => {
      const [k, u] = [Math.floor(t / 0.0625), t % 0.0625];
      return (k % 2 === 0 ? 0.8 : 0.3) * Math.sin(2 * Math.PI * 700 * u) * Math.exp(-u * 70);
    });
    const { d, pas } = chopDuFichier(roule, 'Roll', 120, dit('Roll 120'));
    expect(d.coupes).toHaveLength(16);
    for (const [i, c] of d.coupes.entries()) expect(Math.abs(msDe(c) - i * 125)).toBeLessThan(3);
    expect(tranches(pas, 16)).toEqual(Array.from({ length: 16 }, (_, i) => i));
    const serres = placer([0, 4600, 4900, 9000], 16_000, 16, 120);
    expect(serres.map((p) => p.k)).toEqual([0, 4, 5, 9]);
    expect(chopDuFichier(son(2, (t) => 0.4 * Math.sin(2 * Math.PI * 220 * t)), 'Pad', 120, dit('Pad')).d.coupes).toEqual([0]); // prettier-ignore
  });
  it('chaque note tient jusqu’à la suivante, ou son propre bout, au bout de la boucle aussi', () => {
    const hasard = mulberry32(7);
    for (let i = 0; i < 200; i++) {
      const tempo = 70 + hasard() * 110;
      const l = [0, ...Array.from({ length: 1 + Math.floor(hasard() * 15) }, () => Math.floor(hasard() * 60_000))];
      const coupes = [...new Set(l)].toSorted((a, b) => a - b).filter((c, k, t) => k === 0 || c - (t[k - 1] ?? 0) >= COURTE); // prettier-ignore
      const d: Decoupe = { canaux: 1, trames: 61_000, x: new Int16Array(61_000), coupes };
      const pas = melanger(d, poser(d, 16, tempo), C(tempo), 0, hasard);
      const ms = 15_000 / tempo;
      const notes = pas.flatMap((p, k) => (trancheDuPas(p, 16) < 0 ? [] : [{ de: k * ms + dec(p), bout: k * ms + dec(p) + msDe(finDe(d, trancheDuPas(p, 16)) - (d.coupes[trancheDuPas(p, 16)] ?? 0)), fin: (k + Number(p.reglages['pas.duree'] ?? 1)) * ms + dec(p) }])); // prettier-ignore
      const tour = [
        ...notes,
        ...notes.map((n) => ({ de: n.de + 16 * ms, bout: n.bout + 16 * ms, fin: n.fin + 16 * ms })),
      ];
      for (const [k, n] of tour.slice(0, -1).entries()) {
        const apres = tour[k + 1];
        if (apres === undefined || notes.length < 2) continue;
        expect(n.fin).toBeGreaterThan(Math.min(apres.de, n.bout) - 0.02);
        // Et la suivante lui survit : une seule voix n'y revient pas.
        expect(apres.fin).toBeGreaterThan(n.fin - 0.02);
      }
    }
  });
  it('glisser une coupe ne bouge pas le coup ; en ajouter une, l’ôter, et l’on est revenu', () => {
    const { d, pas } = chopDuFichier(breakA(120), 'Break 120', 120, dit('Break 120'));
    const n = d.coupes.length;
    const g = glisser(d, pas, 3, (d.coupes[3] ?? 0) - 400, C(120));
    expect(g.d.coupes[3]).toBe((d.coupes[3] ?? 0) - 400);
    const k = pas.findIndex((p) => trancheDuPas(p, n) === 3);
    expect(dec(g.pas[k]) - dec(pas[k])).toBeCloseTo(-msDe(400), 1);
    // Elle s'arrête à ses voisines, et la première ne bouge pas.
    expect(glisser(d, pas, 3, 0, C(120)).d.coupes[3]).toBe((d.coupes[2] ?? 0) + COURTE);
    expect(glisser(d, pas, 0, 9000, C(120)).d).toBe(d);
    const a = ajouter(d, pas, 0, C(120));
    expect(a?.d.coupes).toHaveLength(n + 1);
    expect(tranches(a?.pas ?? [], n + 1)).toEqual(Array.from({ length: n + 1 }, (_, i) => i));
    const o = a === null ? null : oter(a.d, a.pas, 1, C(120));
    expect(o?.d.coupes).toEqual(d.coupes);
    expect(o?.pas).toEqual(pas);
    expect(oter(d, pas, 0, C(120))).toBeNull();
    const plein = { ...d, coupes: aParts(d.trames, 16) };
    expect(ajouter(plein, pas, 2, C(120))).toBeNull();
  });
  it('EVEN : seize, huit, quatre, deux, et l’on recommence ; SHUFFLE garde le rythme et change l’ordre', () => {
    let { d } = chopDuFichier(breakA(120), 'Break 120', 120, dit('Break 120'));
    const vues: number[] = [];
    for (let i = 0; i < 5; i++) {
      d = { ...d, coupes: aParts(d.trames, prochainesParts(d)) };
      expect(estAParts(d)).toBe(true);
      vues.push(d.coupes.length);
    }
    expect(vues).toEqual([16, 8, 4, 2, 16]);
    const pas = poser(d, 16, 120);
    const m = melanger(d, pas, C(120), 0, mulberry32(3));
    expect(tranches(m, 16)).not.toEqual(tranches(pas, 16));
    expect(tranches(m, 16).toSorted((a, b) => a - b)).toEqual(tranches(pas, 16));
    expect(m.map((p) => dec(p))).toEqual(pas.map((p) => dec(p)));
    expect(finDe(d, 15)).toBe(d.trames);
  });
});

describe('CHOP dans SOUND et dans STEPS', () => {
  const { son: s, pas } = chopDuFichier(breakA(120), 'Break 120', 120, dit('Break 120'));
  const { p, t } = enMelodie(s, partout(pas), 120);
  const cut = (q: Projet) => casesDuSample(q, t, 0).find((c) => c?.id === COUPE);
  it('CUT part toujours de sa photo : aller et revenir n’écrit rien', () => {
    choisie.prendre(t, 3);
    const depart = cut(p);
    if (depart === undefined || depart === null) throw new Error('pas de CUT');
    const o = depart.ecrire(depart.place - 0.01, depart);
    expect(o).not.toBeNull();
    const q = o === null ? p : appliquer(p, o).projet;
    const d = lireDecoupe(q.pistes[t]?.son.sample);
    expect((d?.coupes[3] ?? 0) / (d?.trames ?? 1)).toBeCloseTo(depart.place - 0.01, 4);
    const retour = cut(q)?.ecrire(depart.place, depart);
    const r = retour ? appliquer(q, retour).projet : q;
    expect(r.pistes[t]?.son.sample?.octets).toBe(p.pistes[t]?.son.sample?.octets);
    expect(r.pistes[t]?.pas).toEqual(p.pistes[t]?.pas);
    expect(depart.ecrire(depart.place, depart)).toBeNull();
  });
  it('STEPS : une ligne par tranche, la première en haut ; ce qu’on pose tient jusqu’à la suivante', () => {
    const v = voir(p, t, 0, 0);
    if (v === null) throw new Error('rien');
    expect([v.lignes, noteDeLaLigne(v, 0), noteDeLaLigne(v, 9)]).toEqual([10, PREMIERE, PREMIERE + 9]);
    expect(posees(v).map((x) => x.l)).toEqual(COUPS.map((_, i) => i));
    // Au pas 2, qui était vide, sur la queue de la première : elle se rejoue.
    const w = commencer(v, 0.5, 1.5);
    expect(w.efface).toBe(false);
    expect([w.pas[1]?.reglages['pas.note'], w.pas[1]?.reglages['pas.duree'] ?? 1]).toEqual([PREMIERE, 1]);
    expect(w.pas[0]?.reglages['pas.duree'] ?? 1).toBe(1);
    expect(commencer({ ...v, pas: w.pas }, 0.5, 1.5).efface).toBe(true);
  });
  it('le plus long des fichiers se recoupe assez vite pour un doigt', () => {
    const x = new Int16Array(2 * 392_742);
    const d: Decoupe = { canaux: 2, trames: 392_742, x, coupes: aParts(392_742, 16) };
    const octets = ecrireDecoupe(d, 'x');
    const debut = performance.now();
    for (let i = 0; i < 5; i++) recoller(ecrireDecoupe(d, 'x'));
    console.log('12 s en stéréo :', octets.length, 'octets,', ((performance.now() - debut) / 5).toFixed(0), 'ms');
  });
});

const seule = (note: number, secondes = 1, fort = 0.5): Sons =>
  son(secondes, (t) => fort * Math.sin(2 * Math.PI * 440 * 2 ** ((note - 69) / 12) * t) * Math.exp(-t));
describe('KEYS', () => {
  it('la note d’un nom, et ce qui reste sans elle', () => {
    for (const [nom, n] of [
      ['Piano C3', 60],
      ['Rhodes_F#2', 54],
      ['bass Bb1', 46],
      ['C-1 low', 12],
      ['Pad Cs4', 73],
      ['EP A0 soft', 33],
    ] as const)
      // prettier-ignore
      expect([nom, noteDuNom(nom)]).toEqual([nom, n]);
    for (const nom of ['Clap 02', 'Take2', 'Drum808', 'Break 120bpm', 'Bell', 'Abc3'])
      expect(noteDuNom(nom)).toBeNull();
    expect(leReste('Piano C3 soft')).toBe('Piano soft');
    expect(leReste('Tom_03')).toBe('Tom');
  });
  it('un fichier amène sa série ; au-delà de seize, ils s’espacent, et il en est', () => {
    const f = (nom: string, d = 'Samples/K/') => ({ nom, chemin: `${d}${nom}.wav` });
    const l = [f('Bell'), f('Piano A2'), f('Piano C3'), f('Piano E3'), f('Rhodes C3'), f('Piano C4', 'Samples/')];
    expect(laSerie(l[2] ?? f(''), l).map((x) => x.nom)).toEqual(['Piano A2', 'Piano C3', 'Piano E3']);
    expect(laSerie(l[0] ?? f(''), l).map((x) => x.nom)).toEqual(['Bell']);
    const long = Array.from({ length: 88 }, (_, i) => f(`Grand ${['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][i % 12] ?? ''}${Math.floor(i / 12)}`)); // prettier-ignore
    const s = laSerie(long[41] ?? f(''), long);
    expect(s).toHaveLength(FICHIERS_MAX);
    expect(new Set(s).size).toBe(FICHIERS_MAX);
    expect(s).toContain(long[41]);
  });
  it('un paquet qui écrit C4 le do du milieu tombe juste ; un fichier un peu faux se corrige ; sans rien, une touche', () => {
    expect(lesNotes([{ nom: 'P C4', lue: 60.02 }, { nom: 'P E4', lue: 64.2 }, { nom: 'P G4', lue: null }])).toEqual([60.02, 64.2, 67]); // prettier-ignore
    expect(lesNotes([{ nom: 'P C3', lue: null }])).toEqual([60]);
    // Une octave mal entendue ne déplace pas les autres.
    expect(lesNotes([{ nom: 'P C3', lue: 60 }, { nom: 'P E3', lue: 64 }, { nom: 'P G3', lue: 55 }])).toEqual([60, 64, 67]); // prettier-ignore
    expect(
      lesNotes([
        { nom: 'a', lue: null },
        { nom: 'b', lue: null },
      ]),
    ).toEqual([48, 49]);
  });
  it('un nom d’octave au-dessus, et tout se partage : les courts laissent leur place aux longs', () => {
    expect(partager([1, 10, 10], 12)).toEqual([1, 5.5, 5.5]);
    expect(partager([70], 120)).toEqual([60]);
    expect(partager([1, 2], 12)).toEqual([1, 2]);
  });
  it('huit notes de force inégale : chacune sa zone, à mi-chemin, au même niveau', () => {
    const notes = [36, 43, 48, 55, 60, 67, 72, 79];
    const l = notes.map((n, i) => ({ nom: `Piano ${i}`, sons: seule(n, 1 + i / 8, 0.1 + 0.1 * i) }));
    const { son: s, coupe } = sonDesTouches(l, 'Piano');
    expect(coupe).toBeNull();
    const lu = lireSonLab(deBase64(s.son.sample?.octets ?? ''));
    expect(lu?.zones.map((z) => z.derniere)).toEqual([39, 45, 51, 57, 63, 69, 75, 127]);
    const niveaux = lu?.zones.map((z, i) => {
      expect(Math.abs(z.racine - (notes[i] ?? 0))).toBeLessThan(0.05);
      const v = new Int16Array(z.octets.slice().buffer);
      return force({ frequence: FREQUENCE_VRAIE, voies: [Float32Array.from(v, (x) => x / 32_768)] });
    });
    expect(Math.max(...(niveaux ?? [])) - Math.min(...(niveaux ?? []))).toBeLessThan(0.2);
    // Seize longs fichiers : pas plus lourd qu'un seul.
    const gros = sonDesTouches(Array.from({ length: 16 }, (_, i) => ({ nom: `x ${i}`, sons: seule(40 + 3 * i, 8) })), 'x'); // prettier-ignore
    expect(gros.coupe).toBe(8);
    expect(gros.son.son.sample?.octets.length).toBeLessThan(10.6e6);
  });
});

/** La piste de mélodie d'un morceau neuf, avec ce son et ces pas. */
function enMelodie(
  son_: Parameters<typeof chargerSon>[3],
  pas: readonly Pas[],
  tempo: number,
): { p: Projet; t: number } {
  const vide = projetNeuf('');
  let p = vide;
  for (const t of vide.places) p = appliquer(p, { op: 'retirer_piste', tranche: t }).projet;
  p = appliquer(p, { op: 'ajouter_piste', sorte: 'melodie' }).projet;
  const t = p.places[0] ?? 3;
  for (const o of [
    chargerSon(p, t, 'fichiers/x', son_),
    { op: 'regler', adresse: { tranche: 255, rang: 0, id: 'morceau.tempo' }, valeur: tempo },
    { op: 'regler', adresse: { tranche: t, rang: 0, id: 'motif.longueur' }, valeur: pas.length },
    { op: 'poser_pas', tranche: t, rang: 0, pas },
  ] as const)
    p = appliquer(p, o).projet;
  return { p, t };
}
describe.skipIf(!existsSync(MOTEUR))('le vrai moteur', () => {
  const rendre = (p: Projet, mesures: number): Float32Array => {
    const dossier = mkdtempSync(join(tmpdir(), 'decoupe-'));
    const ou = join(dossier, 'x.wav');
    try {
      execFileSync(MOTEUR, ['--rendre', '-', ou, '--messages', '--format', '32', '--mesures', String(mesures)], { input: Buffer.concat(compiler(p).map((m) => coder(m))) }); // prettier-ignore
      const o = readFileSync(ou);
      const d = o.subarray(o.indexOf('data') + 8);
      const lr = new Float32Array(d.buffer.slice(d.byteOffset, d.byteOffset + (d.length & ~7)));
      return Float32Array.from({ length: lr.length / 2 }, (_, i) => lr[2 * i] ?? 0);
    } finally {
      rmSync(dossier, { recursive: true, force: true });
    }
  };
  /** Combien « y », décalé et dosé au mieux, ressemble à « x » (1 : pareil), et ce décalage, en trames. */
  function ressemble(x: Float32Array, y: Float32Array, n: number, plus: number): { r: number; ici: number } {
    let [r, ici] = [-1, 0];
    for (let d = 0; d < plus; d++) {
      let [xy, xx, yy] = [0, 1e-12, 1e-12];
      for (let i = 0; i < n; i += 3) {
        const [a, b] = [x[i] ?? 0, y[i + d] ?? 0];
        [xy, xx, yy] = [xy + a * b, xx + a * a, yy + b * b];
      }
      if (xy / Math.sqrt(xx * yy) > r) [r, ici] = [xy / Math.sqrt(xx * yy), d];
    }
    return { r, ici };
  }
  it('le break rejoué dans l’ordre redonne le break, au premier tour comme au second', () => {
    const { son: s, pas } = chopDuFichier(breakA(120), 'Break 120', 120, dit('Break 120'));
    const y = rendre(enMelodie(s, pas, 120).p, 2);
    const [v = new Float32Array()] = breakA(120).voies;
    const x = Float32Array.from({ length: 96_000 }, (_, i) => {
      const u = (i * F) / 48_000;
      const e = Math.floor(u);
      return (v[e] ?? 0) + (u - e) * ((v[e + 1] ?? 0) - (v[e] ?? 0));
    });
    const un = ressemble(x, y, 90_000, 1200);
    const deux = ressemble(x, y.subarray(96_000), 90_000, 1200);
    console.log('ressemblance', un, deux);
    expect(un.r).toBeGreaterThan(0.99);
    expect(deux.r).toBeGreaterThan(0.99);
    expect(deux.ici).toBe(un.ici);
  }, 60_000);
  it('huit notes sur le clavier : chacune juste, sur sa touche et entre deux, sans saut de niveau', () => {
    const notes = [36, 43, 48, 55, 60, 67, 72, 79];
    const { son: s } = sonDesTouches(notes.map((n, i) => ({ nom: `P ${i}`, sons: seule(n, 1.5, 0.15 + 0.1 * i) })), 'P'); // prettier-ignore
    const jouees = [36, 40, 45, 48, 52, 57, 63, 64, 69, 71, 72, 76, 79, 82, 47, 60];
    const pas = jouees.flatMap((n): Pas[] => [
      { reglages: { 'pas.actif': 1, 'pas.note': n, 'pas.velocite': 100, 'pas.duree': 3 }, verrous: {} },
      ...Array.from({ length: 3 }, (): Pas => ({ reglages: {}, verrous: {} })),
    ]);
    const y = rendre(enMelodie(s, pas, 100).p, 4);
    const noire = 48_000 * 0.6;
    const niveaux = jouees.map((n, k) => {
      const v = { frequence: 48_000, voies: [y.slice(Math.round(k * noire + 2400), Math.round(k * noire + 21_000))] };
      expect(Math.abs((hauteur(v) ?? 0) - n)).toBeLessThan(0.06);
      return force(v);
    });
    console.log('écart de niveau, dB', Math.max(...niveaux) - Math.min(...niveaux));
    expect(Math.max(...niveaux) - Math.min(...niveaux)).toBeLessThan(1.5);
  }, 60_000);
});
