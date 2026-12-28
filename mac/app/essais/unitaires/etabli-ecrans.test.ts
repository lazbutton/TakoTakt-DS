// Les quatre écrans neufs de l'établi (S413), contre la maquette : ses quatre fichiers sont lus tels quels, montés comme sa
// page les monte (outils/maquettes_etabli/construire.mjs), et chaque écran portés doit dessiner, pour le même état, les
// mêmes traits, aux mêmes places, dans les mêmes gris, et rendre les mêmes zones.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { beforeAll, describe, expect, it } from 'vitest';

import * as arc from '../../src/interface/etabli/ecrans/arc.ts';
import * as boulier from '../../src/interface/etabli/ecrans/boulier.ts';
import { pointDe, Suivi } from '../../src/interface/etabli/ecrans/doigt.ts';
import * as grille from '../../src/interface/etabli/ecrans/grille.ts';
import * as gue from '../../src/interface/etabli/ecrans/gue.ts';
import { Fine } from '../../src/interface/pupitre/ecrans/toile-hd.js';
import { dossierDEssai } from './dossier.ts';

const RACINE = join(import.meta.dirname, '..', '..', '..', '..');

/** Une toile qui n'écrit rien : elle retient ce qu'on lui demande, au millième de point. */
function temoin(Toile: typeof Fine) {
  const rond = (v: unknown): unknown =>
    typeof v === 'number' ? Math.round(v * 1000) / 1000 : Array.isArray(v) ? v.map(rond) : v;
  class Temoin extends Toile {
    appels: unknown[] = [];
    note(...quoi: unknown[]): void {
      (this.appels ??= []).push(rond(quoi));
    }
    protected override _ligne(P: unknown, v: number, w: number, tirets: unknown): void {
      this.note('ligne', P, v, w, tirets);
    }
    protected override _grain(x: number, y: number, r: number, v: number): void {
      this.note('grain', x, y, r, v);
    }
    protected override _pave(x: number, y: number, l: number, h: number, r: number, v: number): void {
      this.note('pave', x, y, l, h, r, v);
    }
    protected override _cache(P: unknown): void {
      this.note('cache', P);
    }
    protected override _voile(k: number): void {
      this.note('voile', k);
    }
    protected override _fenetre(zone: unknown): void {
      this.note('fenetre', zone);
    }
  }
  return new Temoin();
}

type Maquette = {
  Fine: typeof Fine;
  grille: {
    mesures: typeof grille.mesures;
    caseEn: typeof grille.caseEn;
    dessiner: (T: Fine, e: grille.Etat) => unknown;
  };
  boulier: { FICHE: { molettes: unknown[] }; dessiner: (T: Fine, e: boulier.Etat) => unknown };
  arc: {
    main: typeof arc.main;
    tensionA: typeof arc.tensionA;
    dessiner: (T: Fine, e: arc.Etat) => unknown;
  };
  gue: {
    EAU: number;
    ECART: number;
    VUES: number;
    haut: typeof gue.haut;
    cadre: typeof gue.cadre;
    dessiner: (T: Fine, e: gue.Etat) => unknown;
  };
};

let maquette: Maquette;

beforeAll(async () => {
  const sortie = join(dossierDEssai('etabli-ecrans'), 'maquette');
  const lire = async (f: string): Promise<unknown> => import(pathToFileURL(join(sortie, f)).href);
  const chemin = pathToFileURL(join(RACINE, 'outils', 'maquettes_etabli', 'construire.mjs')).href;
  const { construire } = (await import(chemin)) as { construire: (dossier: string) => number };
  construire(sortie);
  maquette = {
    Fine: ((await lire('dessins/toile-hd.js')) as { Fine: typeof Fine }).Fine,
    grille: (await lire('ecrans/grille.js')) as Maquette['grille'],
    boulier: (await lire('ecrans/boulier.js')) as Maquette['boulier'],
    arc: (await lire('ecrans/arc.js')) as Maquette['arc'],
    gue: (await lire('ecrans/gue.js')) as Maquette['gue'],
  };
});

/** Dessiner des deux côtés et comparer : les traits, les mots et ce que chacun rend. */
function pareil(nous: (T: Fine) => unknown, elle: (T: Fine) => unknown): { appels: unknown[]; rendu: unknown } {
  const a = temoin(Fine);
  const b = temoin(maquette.Fine);
  const rendu = nous(a);
  const sien = elle(b);
  a.finir();
  b.finir();
  expect(a.appels.length).toBeGreaterThan(0);
  expect(a.appels).toEqual(b.appels);
  expect(a.textes).toEqual(b.textes);
  expect(rendu).toEqual(sien);
  return { appels: a.appels, rendu };
}

// --- La grille ----------------------------------------------------------------------------------------------------------

type Planche = {
  nom: string;
  mesures: { ecran: number };
  ecrans: { ecran: string; place: number[] }[];
};
const planches = (
  JSON.parse(readFileSync(join(RACINE, 'mac', 'maquettes', 'etabli', 'donnees.json'), 'utf8')) as {
    planches: Planche[];
  }
).planches;

/** La toile de la grille à la taille d'une planche : ses unités, comme la page les calcule (172 unités de 2 écrans). */
function toileDe(nom: string): { L: number; H: number; k: number } {
  const p = planches.find((q) => q.nom === nom);
  const air = p?.ecrans.find((e) => e.ecran === 'air');
  if (p === undefined || air === undefined) throw new Error(`planche sans grille : ${nom}`);
  const [, , w = 0, h = 0] = air.place;
  const k = p.mesures.ecran / 172;
  return { L: w / k, H: h / k, k };
}

/** Les notes de la piste CHORDS de la planche, sur les huit lignes de la planche `Compose`. */
function etatNotes(g: grille.Mesures, mot = true): grille.Etat {
  const E = [2, 9];
  return {
    g,
    lignes: Array.from({ length: 8 }, (_, r) => {
      const d = (E[1] as number) - r;
      return { nom: String((((d % 7) + 7) % 7) + 1), fort: d % 7 === 0 };
    }),
    premier: 0,
    pages: 1,
    page: 0,
    notes: [
      { p: 0, r: 3, l: 6, f: 0.9 },
      { p: 6, r: 3, l: 4, f: 0.7 },
      { p: 10, r: 5, l: 6, f: 0.8 },
    ],
    ou: -1,
    vif: -1,
    ...(mot ? { mots: [{ s: 'ANSWER', tirets: true }] } : {}),
  };
}
/** La batterie de la planche : huit fûts, leurs coups. */
function etatKit(g: grille.Mesures): grille.Etat {
  const futs = ['KICK', 'SNARE', 'HAT', 'OPEN', 'CLAP', 'TOM', 'PERC', 'RIDE'];
  const coups = [
    '9...9...9...9...',
    '....9.......9...',
    '..7...7...7...7.',
    '..........7.....',
    '............8...',
    '..............67',
    '...6..5....6....',
    '5...5...5...5...',
  ];
  return {
    g,
    lignes: [...futs].reverse().map((nom, r) => ({ nom, fort: 7 - r === 0 })),
    coups: coups.flatMap((c, f) => [...c].flatMap((v, p) => (v === '.' ? [] : [{ p, r: 7 - f, v: Number(v) }]))),
    ou: -1,
  };
}

describe('la grille', () => {
  for (const planche of ['Compose', 'ComposeIphone']) {
    describe(planche, () => {
      it('tombe sur les mêmes mesures et les mêmes cases', () => {
        const { L, H } = toileDe(planche);
        const [a, b] = [grille.mesures(L, H, 8, 16, 11), maquette.grille.mesures(L, H, 8, 16, 11)];
        const sans = (g: grille.Mesures) => ({ ...g, x: undefined, y: undefined });
        expect(sans(a)).toEqual(sans(b));
        for (let p = 0; p <= 16; p++) expect(a.x(p)).toBeCloseTo(b.x(p), 9);
        for (let r = 0; r < 8; r++) expect(a.y(r)).toBeCloseTo(b.y(r), 9);
        for (let x = 0; x < L; x += 3.7)
          for (let y = 0; y < H; y += 2.3) expect(grille.caseEn(a, x, y)).toEqual(maquette.grille.caseEn(b, x, y));
      });
      it('dessine les notes et le mot proposé', () => {
        const { L, H } = toileDe(planche);
        const g = grille.mesures(L, H, 8, 16, 11);
        const e = etatNotes(g);
        const { rendu } = pareil(
          (T) => grille.dessiner(T, e),
          (T) => maquette.grille.dessiner(T, e),
        );
        const zones = rendu as grille.Zone[];
        expect(zones.map((z) => z.mot)).toEqual(['ANSWER']);
        const [mot] = zones;
        // en haut à droite de la toile, sur dix unités et demie de haut
        expect((mot as grille.Zone).x + (mot as grille.Zone).l).toBeLessThanOrEqual(L - 3 + 1);
        expect((mot as grille.Zone).y).toBe(0);
      });
      it('dessine la batterie', () => {
        const { L, H } = toileDe(planche);
        const e = etatKit(grille.mesures(L, H, 8, 16, 26));
        pareil(
          (T) => grille.dessiner(T, e),
          (T) => maquette.grille.dessiner(T, e),
        );
      });
    });
  }

  it('dessine tout ce qui n’est pas sur les planches', () => {
    const { L, H } = toileDe('ComposeIphone');
    const g = grille.mesures(L, H, 8, 16, 17);
    const base = etatNotes(g, false);
    const tout: grille.Etat = {
      ...base,
      premier: 16,
      pages: 3,
      page: 1,
      ou: 5.5,
      vif: 3,
      mots: [
        { s: 'BACK', n: 8 },
        { s: 'KEEP', n: 15 },
      ],
      notes: [
        { p: 0, r: 0, l: 1, neuf: true },
        { p: 3, r: 1, l: 1, la: true },
        { p: -2, r: 2, l: 4 },
        { p: 15, r: 4, l: 8 },
        { p: 4, r: 9, l: 2 },
        { p: 20, r: 1, l: 2 },
      ],
    };
    const { rendu } = pareil(
      (T) => grille.dessiner(T, tout),
      (T) => maquette.grille.dessiner(T, tout),
    );
    expect((rendu as grille.Zone[]).map((z) => z.mot)).toEqual(['KEEP', 'BACK', 'PAGE']);
    // des lignes serrées : seules les fortes gardent leur nom
    const serre: grille.Etat = {
      ...base,
      g: grille.mesures(120, 50, 10, 32, 11),
      lignes: Array.from({ length: 10 }, (_, i) => ({ nom: String(i), fort: i === 0 })),
    };
    expect(serre.g.rh).toBeLessThan(5.6);
    pareil(
      (T) => grille.dessiner(T, serre),
      (T) => maquette.grille.dessiner(T, serre),
    );
  });
});

// --- Le boulier -----------------------------------------------------------------------------------------------------------

describe('le boulier', () => {
  const tous = [
    [0, 0, 100],
    [7, 0, 60],
    [-12, 6, 40],
  ];
  const etats: boulier.Etat[] = [
    { v: [7, 0, 60, 0], actif: -1, osc: 1, tous },
    { v: [12, 0, 60, 0], actif: 0, osc: 1, tous },
    { v: [12, 33, 60, 2], actif: 1, osc: 1, tous },
    { v: [-24, -50, 0, 3], actif: 3, osc: 2, tous },
    { v: [0, 0, 100, 1], actif: -1, osc: 0, tous },
    { v: [0, 6, 40, 0], actif: 2, osc: 2, tous: [] },
  ];
  it.each(etats.map((e, i) => [i, e] as const))('dessine comme la maquette (état %i)', (_, e) => {
    pareil(
      (T) => boulier.dessiner(T, e),
      (T) => maquette.boulier.dessiner(T, e),
    );
  });
  it('a les quatre molettes de la maquette, à la même place', () => {
    const sien = maquette.boulier.FICHE.molettes as { nom: string; de?: number; a?: number }[];
    expect(boulier.FICHE.molettes.map((m) => m.nom)).toEqual(sien.map((m) => m.nom));
    expect(boulier.FICHE.molettes.map((m) => [m.de, m.a])).toEqual(sien.map((m) => [m.de, m.a]));
    // chaque nom dans sa colonne de 32 : c'est là que la page de la maquette cherche la molette
    const a = temoin(Fine);
    boulier.dessiner(a, etats[0] as boulier.Etat);
    for (const [i, { nom }] of boulier.FICHE.molettes.entries()) {
      const mot = a.textes.find((t) => t.s === nom) as unknown as { x: number; l: number };
      expect(Math.floor((mot.x + mot.l / 2) / 32)).toBe(i);
    }
  });
});

// --- L'arc ------------------------------------------------------------------------------------------------------------------

describe('l’arc', () => {
  const base: arc.Etat = {
    accords: ['F#m', 'D', 'A', 'E'],
    tensions: [0, 0.35, 0.3, 0.7],
    choisi: 3,
    joue: -1,
    propose: ['C#7', 0.9],
    aide: [1, 3],
  };
  const etats: [string, arc.Etat][] = [
    ['la planche', base],
    ['pendant la lecture', { ...base, joue: 1, choisi: 0 }],
    ['la corde tirée', { ...base, tire: 0.55 }],
    ['rien à proposer', { ...base, propose: null, choisi: 0 }],
    ['au repos', { ...base, propose: ['D', 0.7], tensions: [0.7, 0, 0, 0.7] }],
  ];
  it.each(etats)('dessine comme la maquette : %s', (_, e) => {
    pareil(
      (T) => arc.dessiner(T, e),
      (T) => maquette.arc.dessiner(T, e),
    );
  });
  it('rend la place de ce que l’app propose', () => {
    const { rendu } = pareil(
      (T) => arc.dessiner(T, base),
      (T) => maquette.arc.dessiner(T, base),
    );
    expect(rendu).not.toBeNull();
    const z = rendu as arc.Zone;
    expect(z.h).toBe(15);
  });
  it('a la même main et la même tension', () => {
    for (const q of [0, 0.25, 0.5, 1]) {
      expect(arc.main(q)).toBe(maquette.arc.main(q));
      expect(arc.tensionA(arc.main(q))).toBeCloseTo(q, 9);
      expect(arc.tensionA(40)).toBe(maquette.arc.tensionA(40));
    }
  });
});

// --- Le gué -----------------------------------------------------------------------------------------------------------------

describe('le gué', () => {
  const parties = [
    { nom: 'INTRO', mesures: 8, energie: 25 },
    { nom: 'VERSE', mesures: 16, energie: 45 },
    { nom: 'BUILD', mesures: 8, energie: 70 },
    { nom: 'DROP', mesures: 16, energie: 100 },
  ];
  const base: gue.Etat = {
    ton: 'F# MINOR',
    parties,
    ici: 3,
    propose: { nom: 'BREAK', mesures: 8, energie: 10 },
    joue: false,
    pas: 0,
  };
  const huit = [
    ...parties,
    ...['RISE', 'PEAK', 'BRIDGE LONGUE', 'OUTRO'].map((nom, i) => ({ nom, mesures: 4 << i, energie: 30 * i })),
  ];
  const etats: [string, gue.Etat][] = [
    ['la planche', base],
    ['huit parties', { ...base, parties: huit, ici: 5, propose: null }],
    ['en train de jouer', { ...base, joue: true, pas: 9, ici: 1 }],
    ['elle retombe', { ...base, joue: true, pas: 4, ici: 1 }],
    ['elle saute à la suivante', { ...base, joue: true, pas: 8 * 16 - 2, ici: 0 }],
    ['bouclée, elle ne saute pas', { ...base, joue: true, pas: 8 * 16 - 2, ici: 0, boucle: true }],
    ['en l’air vers une autre', { ...base, parties: huit, ici: 6, bond: { de: 1, v: 0.4 } }],
    ['l’eau se referme', { ...base, ici: 2, bond: { de: 0, v: 1.3 } }],
    ['on tire une pierre', { ...base, ici: 0, vif: 2 }],
  ];
  it.each(etats)('dessine comme la maquette : %s', (_, e) => {
    pareil(
      (T) => gue.dessiner(T, e),
      (T) => maquette.gue.dessiner(T, e),
    );
  });
  it('rend les pierres où la maquette les met', () => {
    const { rendu } = pareil(
      (T) => gue.dessiner(T, base),
      (T) => maquette.gue.dessiner(T, base),
    );
    const Z = rendu as gue.Pierre[];
    // les quatre parties et la pierre proposée, de 25 en 25 : comme sur la planche
    expect(Z.map((z) => [z.i, z.x])).toEqual([
      [0, 14],
      [1, 39],
      [2, 64],
      [3, 89],
      [4, 114],
    ]);
    expect(Z.at(-1)?.neuf).toBe(true);
  });
  it('a les mêmes places de pieds et le même défilement', () => {
    expect([gue.EAU, gue.ECART, gue.VUES]).toEqual([maquette.gue.EAU, maquette.gue.ECART, maquette.gue.VUES]);
    for (const energie of [0, 10, 25, 26, 50, 75, 90, 100, 130])
      expect(gue.haut({ energie })).toBe(maquette.gue.haut({ energie }));
    for (let n = 0; n <= 9; n++) for (let i = 0; i < n; i++) expect(gue.cadre(i, n)).toBe(maquette.gue.cadre(i, n));
  });
});

// --- Le doigt -------------------------------------------------------------------------------------------------------------

describe('le doigt', () => {
  it('rend le point touché dans les unités du dessin, à la taille du Mac et de l’iPhone', () => {
    for (const planche of ['Compose', 'ComposeIphone']) {
      const { L, H, k } = toileDe(planche);
      const toile = { left: 224, top: 440, width: L * k, height: H * k };
      expect(pointDe(toile, L, H, toile.left, toile.top)).toEqual([0, 0]);
      const [x, y] = pointDe(toile, L, H, toile.left + 100 * k, toile.top + 20 * k);
      expect(x).toBeCloseTo(100, 9);
      expect(y).toBeCloseTo(20, 9);
    }
  });

  const faux = () => {
    const vu: string[] = [];
    return {
      vu,
      geste: {
        bouge: (x: number, y: number, dx: number, dy: number, tx: number, ty: number) =>
          void vu.push(`bouge ${[x, y, dx, dy, tx, ty].join(' ')}`),
        fin: () => void vu.push('fin'),
        tape: (deux: boolean) => void vu.push(`tape ${deux}`),
      },
    };
  };

  it('tape, et deux fois de suite', () => {
    const s = new Suivi();
    const { vu, geste } = faux();
    s.appuyer(1, 10, 10, () => geste);
    s.glisser(1, 12, 12, () => [0, 0]);
    s.lever(1, false, 5);
    s.appuyer(1, 10, 10, () => geste);
    s.lever(1, false, 5.2);
    s.appuyer(1, 10, 10, () => geste);
    s.lever(1, false, 9);
    expect(vu).toEqual(['fin', 'tape false', 'fin', 'tape true', 'fin', 'tape false']);
  });

  it('tire au-delà de cinq points, sans taper', () => {
    const s = new Suivi();
    const { vu, geste } = faux();
    expect(s.appuyer(1, 10, 10, () => geste)).toBe(true);
    // un second doigt ne prend rien, ni ne lève le premier
    expect(s.appuyer(2, 50, 50, () => geste)).toBe(false);
    s.glisser(2, 90, 90, () => [9, 9]);
    s.lever(2, false, 1);
    expect(s.pris).toBe(true);
    s.glisser(1, 20, 10, () => [1, 2]);
    s.glisser(1, 22, 15, () => [3, 4]);
    s.lever(1, false, 2);
    expect(vu).toEqual(['bouge 1 2 10 0 10 0', 'bouge 3 4 2 5 12 5', 'fin']);
    expect(s.pris).toBe(false);
  });

  it('ne tape pas un geste que le système reprend, ni un appui dont on ne veut pas', () => {
    const s = new Suivi();
    const { vu, geste } = faux();
    expect(s.appuyer(1, 0, 0, () => null)).toBe(false);
    s.lever(1, false, 1);
    s.appuyer(1, 0, 0, () => geste);
    s.lever(1, true, 2);
    expect(vu).toEqual(['fin']);
  });
});
