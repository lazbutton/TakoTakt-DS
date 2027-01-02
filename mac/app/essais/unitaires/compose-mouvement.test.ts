// Les cinq mouvements (S803) à côté de la maquette, sans écran : son propre code (outils/maquette_compose/vivant.js) tourne
// ici tel quel, sur une fausse toile qui note tout, et les nôtres sur la même. Même durée, même ampleur, point par point :
// elle compte en points, l'app en unités d'un point et demi. Sur un vrai écran : essais/app/compose-mouvement.test.ts.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Toile } from '../../src/interface/bras/toile';
import {
  ACCORDS,
  ageEnLecture,
  ambre,
  bras,
  contour,
  corde,
  cordeDebout,
  cordeFrappee,
  courant,
  debord,
  lancer,
  ouvert,
  ouvrir,
  pincer,
  poser,
  pousse,
  tempsAvant,
  trace,
  tracer,
  vers,
} from '../../src/interface/bureau/mouvement';
import { enRoute, Parti } from '../../src/interface/bureau/compose/fil/loi';
import * as loi from '../../src/interface/bureau/mouvement/lois';
import { mouvements } from '../../src/interface/bureau/mouvement/registre';
import type { Contexte } from '../../src/interface/bureau/page';

const PTS = 1.5;

// --- Une toile qui note --------------------------------------------------------------------------------------------------

interface Fait {
  readonly quoi: 'trait' | 'plein';
  readonly points: readonly (readonly [number, number])[];
  readonly ronds: readonly (readonly [x: number, y: number, r: number])[];
  readonly paves: readonly (readonly [x: number, y: number, l: number, h: number])[];
  readonly gras: number;
  readonly clarte: number;
  readonly couleur: string;
  readonly tirets: readonly number[];
  readonly decal: number;
}
function fausseToile(): { canvas: HTMLCanvasElement; faits: Fait[] } {
  const faits: Fait[] = [];
  let [points, ronds, paves, tirets]: [[number, number][], [number, number, number][], [number, number, number, number][], number[]] = [[], [], [], []]; // prettier-ignore
  const etat = { lineWidth: 1, globalAlpha: 1, strokeStyle: '#000', fillStyle: '#000', lineDashOffset: 0 };
  const pile: (typeof etat)[] = [];
  const noter = (quoi: Fait['quoi']) => (): void =>
    void faits.push({
      quoi,
      points,
      ronds,
      paves,
      gras: etat.lineWidth,
      clarte: etat.globalAlpha,
      couleur: quoi === 'trait' ? etat.strokeStyle : etat.fillStyle,
      tirets,
      decal: etat.lineDashOffset,
    });
  const gestes: Record<string, unknown> = {
    save: () => void pile.push({ ...etat }),
    restore: () => void Object.assign(etat, pile.pop()),
    beginPath: () => void ([points, ronds, paves] = [[], [], []]),
    moveTo: (x: number, y: number) => void points.push([x, y]),
    lineTo: (x: number, y: number) => void points.push([x, y]),
    // Une courbe se juge au point qu'elle vise.
    quadraticCurveTo: (x: number, y: number) => void points.push([x, y]),
    arc: (x: number, y: number, r: number) => void ronds.push([x, y, r]),
    roundRect: (x: number, y: number, l: number, h: number) => void paves.push([x, y, l, h]),
    setLineDash: (t: number[]) => void (tirets = t),
    measureText: () => ({ width: 20 }),
    stroke: noter('trait'),
    fill: noter('plein'),
  };
  const c = new Proxy(etat, {
    get: (e, k) => Reflect.get(e, k) ?? gestes[k as string] ?? (() => undefined),
    set: (e, k, v) => Reflect.set(e, k, v),
  });
  const canvas = {
    width: 1440,
    height: 900,
    getContext: () => c,
    addEventListener: () => undefined,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1440, height: 900 }),
  };
  return { canvas: canvas as unknown as HTMLCanvasElement, faits };
}

// --- La maquette ---------------------------------------------------------------------------------------------------------

const MAQUETTE = join(import.meta.dirname, '..', '..', '..', '..', 'outils', 'maquette_compose');
const elle = fausseToile();
const monde = vm.createContext({
  document: { getElementById: () => elle.canvas, addEventListener: () => undefined },
  addEventListener: () => undefined,
  matchMedia: () => ({ matches: false }),
  requestAnimationFrame: () => 0,
  devicePixelRatio: 1,
  performance,
  setTimeout: () => 0,
  setInterval: () => 0,
  console,
});
vm.runInContext('globalThis.window = globalThis', monde);
for (const f of ['son.js', 'morceau.js', 'vivant.js'])
  vm.runInContext(readFileSync(join(MAQUETTE, f), 'utf8'), monde, { filename: f });
/** Fait tourner ceci dans la maquette ; rend ce qu'elle a tracé. */
function laMaquette(code: string): Fait[] {
  elle.faits.length = 0;
  vm.runInContext(`{ ${code} }`, monde);
  return [...elle.faits];
}
const calcul = <T>(code: string): T => vm.runInContext(`(${code})`, monde) as T;

// --- Nous ----------------------------------------------------------------------------------------------------------------

let n = 100;
let reduire = false;
vi.stubGlobal('matchMedia', () => ({
  get matches() {
    return reduire;
  },
}));
const nous = fausseToile();
const E = new Toile(nous.canvas);
let images = 0; // combien de fois on a demandé d'être redessiné à chaque image
function X(joue = false): Contexte {
  return {
    E,
    joue,
    get pas() {
      images++;
      return 0;
    },
    age: (cle: string, duree: number) => mouvements.age(cle, duree),
  } as unknown as Contexte;
}
function dessiner(faire: () => void): Fait[] {
  nous.faits.length = 0;
  faire();
  E.rendre();
  return [...nous.faits];
}
beforeEach(() => {
  vi.spyOn(performance, 'now').mockImplementation(() => n * 1000);
  mouvements.vider();
  reduire = false;
  images = 0;
  n = 100;
});
afterEach(() => void vi.restoreAllMocks());

const IMAGES = Array.from({ length: 121 }, (_, i) => i / 60);
const proches = (a: Fait | undefined, b: Fait | undefined, a_: string): void => {
  expect(a?.points.length, a_).toBe(b?.points.length);
  a?.points.forEach(([x, y], i) => {
    expect(x * PTS, a_).toBeCloseTo(b?.points[i]?.[0] ?? NaN, 3);
    expect(y * PTS, a_).toBeCloseTo(b?.points[i]?.[1] ?? NaN, 3);
  });
};

describe('la corde', () => {
  it('vibre comme celle de la maquette, image par image, de la plus courte à la plus longue', () => {
    for (const l of [50, 150, 400, 950])
      for (const force of [0.6, 1, 1.6]) {
        n = 100;
        pincer('k', force);
        calcul(`(maintenant = 100, pincer('k', ${force}))`);
        for (const t of IMAGES) {
          n = 100 + t;
          const [sien] = laMaquette(`maintenant = ${n}; corde('k', 30, ${30 + l}, 90, '#fff')`);
          const [notre] = dessiner(() => corde(X(), 'k', 20, 20 + l / PTS, 60, 15));
          proches(notre, sien, `${l} points, force ${force}, à ${t.toFixed(3)} s`);
        }
      }
  });
  it('ne sort pas de l’air qu’elle demande, et s’en sert', () => {
    for (const l of [40, 300, 620]) {
      let loin = 0;
      for (let t = 0; t < 0.2; t += 0.001)
        for (const [, y] of loi.pointsDeLaCorde(0, l, 0, loi.elan(t))) loin = Math.max(loin, Math.abs(y));
      expect(loin).toBeLessThanOrEqual(debord(l));
      expect(loin).toBeGreaterThan(debord(l) * 0.95);
    }
  });
  it('prend la note la plus récente, de la main ou de la lecture', () => {
    pincer('k', 1);
    n += 0.5;
    const seule = dessiner(() => corde(X(), 'k', 0, 200, 10, 15));
    const lue = dessiner(() => corde(X(), 'k', 0, 200, 10, 15, { age: 0.03, force: 0.8 }));
    const vieille = dessiner(() => corde(X(), 'k', 0, 200, 10, 15, { age: 1.2 }));
    expect(vieille[0]?.points).toEqual(seule[0]?.points);
    expect(lue[0]?.points).toEqual(dessiner(() => corde(X(), 'autre', 0, 200, 10, 15, { age: 0.03, force: 0.8 }))[0]?.points); // prettier-ignore
    expect(lue[0]?.points).not.toEqual(seule[0]?.points);
  });
  it('debout, c’est la même, tournée', () => {
    pincer('k');
    n += 0.03;
    const [couchee] = dessiner(() => corde(X(), 'k', 5, 105, 40, 15));
    const [debout] = dessiner(() => cordeDebout(X(), 'k', 40, 5, 105, 15));
    expect(debout?.points).toEqual(couchee?.points.map(([x, y]) => [y, x]));
  });
  it('celle que frappe une note n’est là que le temps de sonner', () => {
    expect(dessiner(() => cordeFrappee(X(), 'g', 0, 400, 10, null))).toEqual([]);
    pincer('g');
    n += 0.1;
    const [f] = dessiner(() => cordeFrappee(X(), 'g', 0, 400, 10, null));
    expect(f?.clarte).toBeCloseTo(0.85 * Math.exp(-0.1 / 0.42), 6);
    n += loi.VIBRE;
    expect(dessiner(() => cordeFrappee(X(), 'g', 0, 400, 10, null))).toEqual([]);
  });
});

describe('le courant', () => {
  // Le fil de la maquette : de la règle d'accords au son, puis à la sortie.
  const fil = calcul<[number, number][]>('[[X.grilleFin - 10, Y.acc + 11], [X.fil, Y.acc + 11], [X.fil, 828], [X.pan - 6, 828]]').map(([x, y]) => ({ x: x / PTS, y: y / PTS })); // prettier-ignore

  it('court comme celui de la maquette : mêmes places, mêmes grains, même temps', () => {
    for (const depart of [96, 500, 1000])
      for (const velocite of [40, 100, 127])
        for (const t of IMAGES) {
          const v = 0.5 + velocite / 200;
          const sien = laMaquette(
            `maintenant = ${100 + t}; impulsions.length = 0; impulsions.push({ t0: 100, x: ${depart}, c: '#fff', v: ${v} }); courant()`,
          ).filter((f) => f.ronds.length > 0);
          const notre = dessiner(() =>
            courant(X(), fil, [{ age: 100 + t - 100, de: depart / PTS, force: velocite / 100 }], null),
          ).filter((f) => f.ronds.length > 0);
          expect(notre.length).toBe(sien.length);
          notre.forEach((f, i) => {
            const [[x, y, r] = [NaN, NaN, NaN]] = f.ronds;
            const [[a, b, c] = [NaN, NaN, NaN]] = sien[i]?.ronds ?? [];
            for (const [p, q] of [[x, a], [y, b], [r, c]] as const) expect(p * PTS).toBeCloseTo(q, 3); // prettier-ignore
            expect(f.clarte).toBeCloseTo(Math.min(sien[i]?.clarte ?? NaN, 1), 6);
          });
        }
  });
  it('sans une note, le fil seul, à l’épaisseur de la maquette', () => {
    const faits = dessiner(() => courant(X(), fil, [], null));
    expect(faits).toHaveLength(1);
    expect((faits[0]?.gras ?? 0) * PTS).toBeCloseTo(1.2, 6);
    expect(faits[0]?.clarte).toBe(0.45);
  });
  it('en lecture, l’âge d’une note vient de la place où l’on est', () => {
    expect(ageEnLecture(5, 4, 16, 0.125)).toBeCloseTo(0.125);
    expect(ageEnLecture(0.5, 15, 16, 0.125)).toBeCloseTo(1.5 * 0.125);
    // Au premier tour, le dernier pas n'a pas encore joué.
    expect(ageEnLecture(0.5, 15, 16, 0.125, 0.5)).toBeNull();
    expect(ageEnLecture(4, 4, 16, 0.125, 4)).toBe(0);
  });
});

describe('l’ambre', () => {
  it('marche à la vitesse de la maquette, du même côté, à tirets égaux', () => {
    const siens: number[] = [];
    const notres: number[] = [];
    for (const t of [0, 1 / 60, 2 / 60, 3 / 60]) {
      n = 100 + t;
      const sien = laMaquette(
        `maintenant = ${n}; U.joue = true; U.attente = 2; U.section = 1; carte(1); U.attente = null; U.joue = false`,
      ).find((f) => f.couleur === '#f7bd63' && f.tirets.length > 0);
      const [notre] = dessiner(() => ambre(X(true), 10, 110, 6));
      expect(sien?.tirets).toEqual([7, 7]);
      notre?.tirets.forEach((d) => expect(d * PTS).toBeCloseTo(7, 6));
      siens.push(sien?.decal ?? NaN);
      notres.push((notre?.decal ?? NaN) * PTS);
    }
    const tour = (x: number): number => ((x % 14) + 14) % 14;
    for (const i of [1, 2, 3]) {
      const avance = tour((siens[i] ?? 0) - (siens[i - 1] ?? 0));
      expect(tour((notres[i] ?? 0) - (notres[i - 1] ?? 0))).toBeCloseTo(avance, 3);
      expect(14 - avance).toBeCloseTo(26 / 60, 3); // vers la droite
    }
  });
  it('à l’arrêt, il ne demande aucune image et ne bouge pas', () => {
    const a = dessiner(() => ambre(X(), 10, 110, 6));
    n += 3;
    expect(dessiner(() => ambre(X(), 10, 110, 6))).toEqual(a);
    expect(images).toBe(0);
    dessiner(() => ambre(X(true), 10, 110, 6));
    expect(images).toBe(1);
  });
  it('compte les mêmes temps qu’elle', () => {
    for (let pas = 0; pas < 48; pas += 0.5) expect(tempsAvant(pas)).toBe(calcul(`tempsAvant(${pas})`));
  });
});

describe('le trait', () => {
  it('une section s’écrit de gauche à droite, note par note, comme la maquette', () => {
    // Les notes de la basse : la largeur de chacune, à mesure qu'elle se trace.
    const places = calcul<number[]>('U.M.bras[1].motifs[U.M.sections[1].joue[1]].map((e) => e.p)');
    expect(places.length).toBeGreaterThan(3);
    const largeurs = (t: number): number[] =>
      laMaquette(`maintenant = ${100 + t}; dt = 0; U.bras = 1; U.section = 1; essuie = 100; editeur(0)`)
        .flatMap((f) => (f.quoi === 'plein' ? f.paves.map(([, , l]) => l) : []))
        .slice(0, places.length);
    const pleines = largeurs(9);
    tracer('section', 32);
    for (const t of IMAGES.slice(0, 50)) {
      n = 100 + t;
      const siennes = largeurs(t);
      places.forEach((p, i) => {
        // Un trait d'une largeur nulle y garde un demi-point : en dessous, elle ne dit plus rien.
        const [sienne, pleine] = [siennes[i] ?? NaN, pleines[i] ?? NaN];
        if (sienne > 0.5) expect(trace(X(), 'section', p)).toBeCloseTo(sienne / pleine, 4);
        else expect(trace(X(), 'section', p) * pleine).toBeLessThanOrEqual(0.5);
      });
    }
  });
  it('ne cache rien qu’on n’a pas lancé, et finit entier', () => {
    expect(trace(X(), 'rien', 12)).toBe(1);
    tracer('a', 16, ACCORDS);
    expect(trace(X(), 'a', 16, ACCORDS)).toBe(0);
    n += loi.entier(16, ACCORDS);
    expect(trace(X(), 'a', 16, ACCORDS)).toBe(1);
  });
  it('une note posée pousse, dépasse et se pose, comme la maquette', () => {
    poser('note');
    let haut = 0;
    for (const t of IMAGES.slice(0, 20)) {
      n = 100 + t;
      const u = pousse(X(), 'note');
      expect(u).toBeCloseTo(calcul(`rebond(${t} / 0.22)`), 6);
      haut = Math.max(haut, u);
    }
    expect(haut).toBeGreaterThan(1.05);
    expect(pousse(X(), 'note')).toBe(1);
  });
  it('un panneau dessine son contour au même pas, jusqu’au bout', () => {
    ouvrir('pop');
    calcul('(lisse.set("pop", 0), dt = 1 / 60)');
    const long = (f: Fait | undefined): number =>
      (f?.points ?? []).reduce((s, p, i, P) => s + Math.hypot(p[0] - (P[i - 1] ?? p)[0], p[1] - (P[i - 1] ?? p)[1]), 0);
    const plein = long(dessiner(() => contour(X(), 'rien', 0, 0, 200, 80))[0]);
    for (let i = 1; i < 40; i++) {
      n = 100 + i / 60;
      const sien = calcul<number>('vers("pop", 1, 0.06)');
      if (i >= 32) continue; // à 0,5 % près, l'un et l'autre y sont
      expect(ouvert(X(), 'pop')).toBeCloseTo(sien, 6);
      expect(long(dessiner(() => contour(X(), 'pop', 0, 0, 200, 80))[0]) / plein).toBeCloseTo(sien, 2);
    }
    n = 101;
    expect(long(dessiner(() => contour(X(), 'pop', 0, 0, 200, 80))[0])).toBe(plein);
  });
  it('une place se rejoint comme dans la maquette, même si elle change en route', () => {
    calcul('(lisse.delete("cx"), dt = 1 / 60, vers("cx", 10, 0.07))');
    expect(vers(X(), 'cx', 10, 0.07)).toBe(10);
    for (let i = 0; i < 90; i++) {
      const cible = i < 12 ? 200 : i < 20 ? 60 : 300;
      const notre = vers(X(), 'cx', cible, 0.07); // elle se lit à l'image d'après son départ
      n += 1 / 60;
      const sien = calcul<number>(`vers("cx", ${cible}, 0.07)`);
      expect(Math.abs(vers(X(), 'cx', cible, 0.07) - sien)).toBeLessThan(0.1);
      void notre;
    }
    n += 1;
    expect(vers(X(), 'cx', 300, 0.07)).toBe(300);
    expect(mouvements.vivants()).toBe(0);
  });
});

describe('les bras', () => {
  const combien = calcul<number>('U.M.bras.length');
  /** Les bras que trace la maquette à cet instant, avec ces niveaux et ces longueurs. */
  const siens = (t: number, niveau: number, long: number, joue: boolean): { fils: Fait[]; mains: Fait[] } => {
    const faits = laMaquette(
      `maintenant = ${t}; dt = 0; debut = -99; U.joue = ${joue}; dernierKick = -9; U.bras = 1;
       for (let i = 0; i < ${combien}; i++) { lisse.set('niv' + i, ${niveau}); lisse.set('bras' + i, ${long}); }
       pieuvre(); U.joue = false`,
    );
    return { fils: faits.filter((f) => f.quoi === 'trait' && f.points.length === 27), mains: faits.filter((f) => f.quoi === 'plein' && f.ronds.length > 0) }; // prettier-ignore
  };
  it('suivent le même fil, point par point, à chaque instant', () => {
    for (const t of [7, 7.4, 9.1])
      for (const [niveau, joue] of [
        [0, false],
        [0.3, true],
        [1, true],
      ] as const) {
        const { fils } = siens(t, niveau, 1, joue);
        expect(fils).toHaveLength(combien);
        fils.forEach((sien, rang) => {
          const main = { x: 97 / PTS, y: (172 + 36 * rang - 5) / PTS };
          const points = loi.filDuBras({ x: 54 / PTS, y: 114 / PTS }, main, { niveau, long: 1, rang, combien, joue, n: t }); // prettier-ignore
          proches({ ...sien, points }, sien, `bras ${rang}, niveau ${niveau}, à ${t} s`);
        });
      }
  });
  it('ont la même grosseur, et leur main le même poids', () => {
    for (const niveau of [0, 0.2, 0.7]) {
      const { fils, mains } = siens(7, niveau, 1, true);
      const notres = fils.map((_, rang) =>
        dessiner(
          () =>
          bras(X(true), { x: 36, y: 76 }, { x: 64, y: 111 + 24 * rang }, { niveau, long: 1, rang, combien, la: rang === 1, teinte: [1, 1, 1] }), // prettier-ignore
        ),
      );
      fils.forEach((sien, rang) => expect((notres[rang]?.[0]?.gras ?? 0) * PTS).toBeCloseTo(sien.gras, 6));
      mains.slice(0, combien).forEach((sienne, rang) => {
        const notre = notres[rang]?.[1];
        expect((notre?.ronds[0]?.[2] ?? 0) * PTS).toBeCloseTo(sienne.ronds[0]?.[2] ?? NaN, 6);
        expect(notre?.clarte).toBeCloseTo(sienne.clarte, 6);
      });
      // Leur gris aussi : le choisi est blanc, les autres d'autant plus clairs qu'on les entend.
      expect(notres[0]?.[0]?.couleur.replaceAll(' ', '')).toBe(fils[0]?.couleur);
    }
  });
  it('un bras coupé se range, et n’a plus de main', () => {
    const faits = dessiner(
      () =>
      bras(X(), { x: 36, y: 76 }, { x: 64, y: 200 }, { niveau: 0, long: loi.RANGE, rang: 3, la: false, teinte: [1, 1, 1] }), // prettier-ignore
    );
    expect(faits).toHaveLength(1);
    expect(Math.max(...(faits[0]?.points ?? []).map(([, y]) => y))).toBeLessThan(165);
  });
  it('la montre ne compte que les images : un écran figé une minute repart d’où il était', () => {
    const m = new loi.Montre();
    m.lire(10);
    const a = m.lire(10.016);
    expect(m.lire(70) - a).toBeCloseTo(0.1, 6);
    expect(m.lire(70)).toBe(m.lire(70));
  });
});

describe('« réduire les animations »', () => {
  const tout = (x: Contexte): void => {
    corde(x, 'k', 0, 300, 20, 15, { age: 0.03 });
    cordeDebout(x, 'k', 10, 0, 100, 15);
    cordeFrappee(x, 'k', 0, 300, 30, null, { age: 0.03 });
    courant(x, [{ x: 0, y: 0 }, { x: 50, y: 0 }], [{ age: 0.2, de: 0, force: 1 }], null); // prettier-ignore
    ambre(x, 0, 100, 40);
    contour(x, 'p', 0, 50, 80, 40);
    for (const rang of [0, 5])
      bras(x, { x: 30, y: 30 }, { x: 60, y: 90 }, { niveau: n % 1, long: 1, rang, la: false, teinte: [1, 1, 1] });
  };
  it('les arrête tous : rien ne part, rien ne se redemande, deux instants font la même image', () => {
    reduire = true;
    lancer('k', 1);
    pincer('k');
    ouvrir('p');
    tracer('t', 9);
    expect(mouvements.vivants()).toBe(0);
    n = 100.3;
    const a = dessiner(() => tout(X(true)));
    n = 100.75;
    expect(dessiner(() => tout(X(true)))).toEqual(a);
    expect(images).toBe(0);
    expect([trace(X(), 't', 9), ouvert(X(), 'p'), pousse(X(), 'n')]).toEqual([1, 1, 1]);
    vers(X(), 'calme', 0);
    expect(vers(X(), 'calme', 50)).toBe(50);
  });
  it('coupe aussi ce qui bougeait déjà', () => {
    pincer('k');
    n += 0.03;
    const droite = (): number => dessiner(() => corde(X(), 'k', 0, 300, 20, 15))[0]?.points.length ?? 0;
    expect(droite()).toBeGreaterThan(2);
    reduire = true;
    expect(droite()).toBe(2);
  });
});

describe('le fil du son, en lecture', () => {
  const PAS = 0.125;
  const basse = [0, 3, 6, 15].map((k) => ({ k, longueur: 16 }));
  const quand = (ici: number, depuis = ici): (readonly [number, number])[] =>
    enRoute(basse, ici, PAS, depuis).map((x) => [x.frappe.k, x.age]);

  it('une note part à son pas, et quitte le fil une demi-seconde après', () => {
    expect(quand(2.999).map(([k]) => k)).toEqual([0]);
    expect(quand(3)).toEqual([[3, 0], [0, 0.375]]); // prettier-ignore
    expect(quand(4)).toEqual([[3, 0.125], [0, 0.5]]); // prettier-ignore
    expect(quand(3 + loi.COURT / PAS - 0.001).map(([k]) => k)).toContain(3);
    expect(quand(3 + loi.COURT / PAS + 0.001).map(([k]) => k)).not.toContain(3);
  });
  it('la fin de la phrase court encore au tour d’après ; au premier, elle n’a pas joué', () => {
    expect(quand(16.5).map(([k]) => k)).toEqual([0, 15]);
    expect(quand(0.5).map(([k]) => k)).toEqual([0]);
  });
  it('chaque fût tourne à sa longueur', () => {
    const futs = [{ k: 0, longueur: 16 }, { k: 0, longueur: 3 }]; // prettier-ignore
    expect(enRoute(futs, 9, PAS, 9).map((x) => x.frappe.longueur)).toEqual([3]);
    expect(enRoute(futs, 48, PAS, 48)).toHaveLength(2);
  });
  it('un kit entier ne fait pas un trait plein : quatorze au plus, les dernières', () => {
    const plein = Array.from({ length: 64 }, (_, i) => ({ k: i % 16, longueur: 16 }));
    const l = enRoute(plein, 10, PAS, 10);
    expect(l).toHaveLength(14);
    expect(Math.max(...l.map((x) => x.pas))).toBeLessThanOrEqual(3);
  });
  it('on compte depuis qu’on lit : partir du milieu, sauter, s’arrêter recommencent', () => {
    const p = new Parti();
    expect(p.lire(64.1)).toBeCloseTo(0.1);
    expect(p.lire(65.4)).toBeCloseTo(1.4);
    expect(p.lire(32.05)).toBeCloseTo(0.05);
    expect(p.lire(33)).toBeCloseTo(1);
    expect(p.lire(80)).toBe(0);
    p.arreter();
    expect(p.lire(81.5)).toBe(0.5);
  });
});

describe('le registre', () => {
  it('dit chaque départ à qui écoute, et ne garde pas ce qui est fini', () => {
    const dits: string[] = [];
    const fin = mouvements.entendre((cle) => dits.push(cle));
    for (let i = 0; i < 2000; i++) {
      n += 0.01;
      poser(`note ${i}`);
    }
    fin();
    poser('après');
    expect(dits).toHaveLength(2000);
    expect((mouvements as unknown as { lances: Map<string, unknown> }).lances.size).toBeLessThanOrEqual(257);
    n += 1;
    expect(mouvements.vivants()).toBe(0);
  });
  it('un âge finit avec le plus court : ce qu’on a lancé, ou ce qu’on en regarde', () => {
    lancer('a', 1);
    n += 0.5;
    expect(mouvements.age('a', 2)).toBeCloseTo(0.5);
    expect(mouvements.age('a', 0.4)).toBeNull();
    n += 0.6;
    expect(mouvements.age('a', 2)).toBeNull();
  });
});
