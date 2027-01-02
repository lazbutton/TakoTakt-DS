// Le socle de la nouvelle fenêtre du Mac (S601), sans écran : où va chaque chose, ce que fait la souris, ce que dit le
// menu, et deux règles du code. Devant le vrai moteur : essais/app/bureau-socle.test.ts.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { MenuItemConstructorOptions } from 'electron';
import { describe, expect, it } from 'vitest';

import {
  BRAS_MAX,
  CIBLE,
  ligneDuBras,
  mettreEnPlace,
  PANNEAU,
  rangeeDesMots,
  type Boite,
} from '../../src/interface/bureau/place';
import { DELAIS, Souris, sousLePoint, type Actes, type Cible, type Geste } from '../../src/interface/bureau/souris';
import { BUREAU } from '../../src/interface/textes/bureau-socle';
import type { CommandeMenu } from '../../src/interface/textes/menus';
import { gabaritDesMenus } from '../../src/principal/menus.gabarit';

const TAILLES = [
  [1180, 760],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
] as const;
/** Ce que demandent COMPO, SOUND, MIX, LIVE et une feuille. */
const DEMANDES = [
  { bras: true, droite: true, bas: 54 },
  { bras: true, droite: true, bas: 46 },
  { bras: false, droite: true, bas: 0 },
  { bras: false, droite: false, bas: 0 },
  { bras: true, droite: false, bas: 0 },
];

describe('où va chaque chose', () => {
  for (const [l, h] of TAILLES)
    it(`à ${l} × ${h}, tout tient dans la fenêtre et rien ne se couvre`, () => {
      for (const d of DEMANDES) {
        const p = mettreEnPlace(l, h, d);
        expect([p.L * p.s, p.H * p.s].map(Math.round)).toEqual([l, h]);
        const boites = [p.barre, p.bras, p.milieu, p.droite, p.bas].filter((b): b is Boite => b !== null);
        expect(boites).toHaveLength(2 + Number(d.bras) + Number(d.droite) + Number(d.bas > 0));
        for (const [i, a] of boites.entries()) {
          expect(Math.min(a.x, a.y, a.l - 1, a.h - 1)).toBeGreaterThanOrEqual(0);
          expect(a.x + a.l).toBeLessThanOrEqual(p.L + 1e-9);
          expect(a.y + a.h).toBeLessThanOrEqual(p.H + 1e-9);
          for (const b of boites.slice(i + 1))
            expect(a.x + a.l <= b.x || b.x + b.l <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
        }
        // Le réglage, toujours à la même distance du bord, et de la largeur d'un iPhone.
        if (p.droite !== null) expect([p.droite.l, p.L - p.droite.x]).toEqual([PANNEAU, 270]);
      }
    });
  for (const [l, h] of TAILLES)
    it(`à ${l} × ${h}, les huit lignes et leurs mots tiennent dans la colonne, à ${CIBLE} points au moins`, () => {
      const p = mettreEnPlace(l, h, { bras: true, droite: true, bas: 54 });
      const b = p.bras;
      if (b === null) throw new Error('pas de colonne');
      for (let i = 0; i < BRAS_MAX; i++) {
        const r = ligneDuBras(b, i);
        expect(r.h * p.s).toBeGreaterThanOrEqual(CIBLE);
        expect(r.y + r.h).toBeCloseTo(ligneDuBras(b, i + 1).y, 9);
      }
      const mots = rangeeDesMots(b);
      expect(mots.y + mots.h).toBeLessThanOrEqual(p.H);
      expect(mots.h * p.s).toBeGreaterThanOrEqual(CIBLE);
    });
  it('tout grossit avec la fenêtre ; passé 2,6 points par unité, c’est le milieu qui s’élargit', () => {
    const sur = (l: number, h: number): number => mettreEnPlace(l, h, { bras: true, droite: true, bas: 54 }).s;
    expect(sur(1920, 1080)).toBeCloseTo(1.84, 2);
    // Un écran de 2560 × 1440, la barre de menus et la fenêtre en moins : une fois et demie un portable.
    expect(sur(2560, 1327)).toBeCloseTo(2.26, 2);
    const [a, b] = [
      [3008, 1692],
      [3840, 2160],
    ].map(([l = 0, h = 0]) => mettreEnPlace(l, h, { bras: true, droite: true, bas: 54 }));
    if (a === undefined || b === undefined) throw new Error('deux places');
    expect([a.s, b.s]).toEqual([2.6, 2.6]);
    expect(b.bras?.l).toBe(a.bras?.l);
    expect(b.milieu.l).toBeGreaterThan(a.milieu.l * 1.4);
  });
});

/** Une souris au-dessus de ces cibles, à deux points par unité ; et ce qu'elle a fait. */
function souris(...cibles: (Actes & Partial<Cible>)[]): { m: Souris; dits: string[] } {
  const dits: string[] = [];
  let gestes = 0;
  const posees = cibles.map((c, i): Cible => ({ x: i * 100, y: 0, l: 100, h: 100, ...c }));
  const m = new Souris({
    trouver: (x, y) => sousLePoint(posees, x, y),
    nouveauGeste: () => ++gestes,
    echelle: () => 2,
  });
  return { m, dits };
}
const MAJ = { maj: true, alt: false, cmd: false };

describe('la souris', () => {
  it('un clic ; un second au même endroit est un double ; un troisième recommence', () => {
    const dits: string[] = [];
    const { m } = souris({ nom: 'a', faire: () => dits.push('faire'), double: () => dits.push('double') });
    for (const t of [0, 100, 200]) {
      m.appuyer(50, 50, t);
      m.lacher();
    }
    expect(dits).toEqual(['faire', 'double', 'faire']);
    // Trop tard, ou trop loin : deux clics.
    dits.length = 0;
    for (const [x, t] of [
      [50, 1000],
      [50, 1000 + DELAIS.double],
      [60, 1100 + DELAIS.double],
    ] as const) {
      m.appuyer(x, 50, t);
      m.lacher();
    }
    expect(dits).toEqual(['faire', 'faire', 'faire']);
  });
  it('tirer règle, sans saut, sous un seul numéro ; ce n’est pas cliquer', () => {
    const vus: [number, number, Geste][] = [];
    let fait = 0;
    const { m } = souris({
      nom: 'a',
      faire: () => fait++,
      valeur: () => 7,
      glisser: (d, v0, g) => vus.push([d, v0, g]),
    });
    m.appuyer(50, 50, 0);
    // Deux points d'écran : rien encore.
    m.bouger(51, 50);
    expect(vus).toEqual([]);
    for (const x of [52, 60, 70]) m.bouger(x, 50);
    m.lacher();
    expect(fait).toBe(0);
    expect(vus.map(([d]) => d)).toEqual([0.5, 8.5, 18.5]);
    expect(new Set(vus.map(([, v0, g]) => `${v0} ${g.numero} ${g.sens}`)).size).toBe(1);
    // Vers le haut, c'est plus ; et le sens se retient.
    vus.length = 0;
    m.appuyer(50, 50, 1000);
    m.bouger(50, 30);
    m.bouger(90, 30);
    m.lacher();
    expect(vus.map(([d, , g]) => [d, g.sens])).toEqual([[18.5, 'y'], [58.5, 'y']]); // prettier-ignore
  });
  it('⇧ est dix fois plus fin, pris ou lâché en route, sans saut', () => {
    const vus: number[] = [];
    const { m } = souris({ nom: 'a', glisser: (d) => vus.push(d) });
    m.appuyer(20, 50, 0);
    m.bouger(31.5, 50);
    m.bouger(41.5, 50, MAJ);
    m.bouger(51.5, 50);
    expect(vus.map((d) => Math.round(d * 1e6) / 1e6)).toEqual([10, 11, 21]);
  });
  it('tirée hors de sa cible, elle la tient encore ; reprise, tout se lâche et rien ne se fait', () => {
    const dits: string[] = [];
    const { m } = souris({
      nom: 'a',
      faire: () => dits.push('faire'),
      suivre: (x, y, debut) => dits.push(`${x} ${y} ${debut}`),
      lacher: (annule) => dits.push(`lâché ${annule}`),
    });
    m.appuyer(10, 10, 0);
    m.bouger(-500, 900);
    expect(m.tient).toBe('a');
    m.toutLacher();
    expect(dits).toEqual(['10 10 true', '-500 900 false', 'lâché true']);
    expect(m.tient).toBe(null);
    m.lacher();
    expect(dits).toHaveLength(3);
  });
  it('elle joue : la note d’après part avant que celle d’avant ne s’arrête', () => {
    const dits: string[] = [];
    const joue = (nom: string): Actes => ({
      nom,
      tenir: () => {
        dits.push(`+${nom}`);
        return () => dits.push(`-${nom}`);
      },
    });
    const { m } = souris(joue('do'), joue('ré'));
    m.appuyer(50, 50, 0);
    m.bouger(100.5, 50);
    expect(dits).toEqual(['+do']);
    m.bouger(130, 50);
    m.lacher();
    expect(dits).toEqual(['+do', '+ré', '-do', '-ré']);
  });
  it('le bouton droit ; d’une cible de l’iPhone, ce que fait un doigt qui reste', () => {
    const dits: string[] = [];
    const { m } = souris(
      { nom: 'a', faire: () => dits.push('faire'), droit: () => dits.push('droit') },
      { nom: 'b', long: () => dits.push('long') },
      { nom: 'c', faire: () => dits.push('non') },
    );
    for (const x of [50, 150, 250]) m.appuyer(x, 50, 0, undefined, true);
    expect(dits).toEqual(['droit', 'long']);
    expect(m.tient).toBe(null);
  });
  it('la molette ne règle que ce qui le veut ; ses crans de suite font un seul geste', () => {
    const vus: [number, number][] = [];
    const crans: number[] = [];
    const { m } = souris(
      { nom: 'a', valeur: () => 0, glisser: (d, _, g) => vus.push([d, g.numero]), molette: true },
      { nom: 'b', valeur: () => 0, glisser: () => crans.push(99) },
      { nom: 'c', molette: (n) => crans.push(n) },
    );
    expect(m.rouler(50, 50, 0, -10, 0)).toBe(true);
    m.rouler(50, 50, 0, -10, 100);
    m.rouler(50, 50, 0, -10, 100 + DELAIS.molette);
    expect(vus.map(([d]) => d)).toEqual([2, 4, 2]);
    expect(vus[1]?.[1]).toBe(vus[0]?.[1]);
    expect(vus[2]?.[1]).not.toBe(vus[0]?.[1]);
    // Avec ⇧, macOS la couche : vers le haut reste vers le haut.
    m.rouler(50, 50, -10, 0, 5000, MAJ);
    expect(vus.at(-1)?.[0]).toBeCloseTo(0.2, 9);
    expect(m.rouler(150, 50, 0, -100, 0)).toBe(false);
    for (let i = 0; i < 4; i++) m.rouler(250, 50, 0, -15, i);
    expect(crans).toEqual([1, 1]);
  });
});

describe('le menu', () => {
  const affichage = (lieux: string[] | null): MenuItemConstructorOptions[] => {
    const g = gabaritDesMenus({
      nom: 'x',
      developpement: false,
      faire: () => undefined,
      ...(lieux === null ? {} : { montree: { neuve: true, lieux } }),
    });
    return g.flatMap((m) => m.submenu as MenuItemConstructorOptions[]);
  };
  const entree = (l: MenuItemConstructorOptions[], id: CommandeMenu): MenuItemConstructorOptions | undefined =>
    l.find((e) => e.id === id);
  it('coche la fenêtre qu’on voit', () => {
    for (const [lieux, neuve] of [
      [null, false],
      [['compo'], true],
    ] as const) {
      const l = affichage(lieux as string[] | null);
      expect([entree(l, 'fenetre-neuve')?.checked, entree(l, 'fenetre-classique')?.checked]).toEqual([neuve, !neuve]);
    }
  });
  // Ses lieux sont ceux de la page qu'on montre : COMPOSE, ou celle d'avant (S832).
  it.each([
    ['COMPOSE', ['composer', 'mixer', 'jouer'], ['compose', 'mix', 'live'], false],
    ['l’ancienne page', ['composer', 'sculpter', 'mixer', 'jouer'], ['compo', 'sound', 'mix', 'live'], true],
  ] as const)('dans %s, ⌘1, ⌘2… suivent sa barre ; un lieu pas fait est éteint', (_, commandes, lieux, ancienne) => {
    const l = affichage([lieux[0], 'mix']);
    const siens = commandes.map((c) => entree(l, c));
    expect(siens.map((e) => e?.label?.toUpperCase())).toEqual(lieux.map((x) => BUREAU.lieux[x]));
    expect(siens.map((e) => String(e?.accelerator).at(-1))).toEqual(commandes.map((_x, i) => String(i + 1)));
    expect(siens.map((e) => e?.enabled)).toEqual(lieux.map((x) => x === lieux[0] || x === 'mix'));
    expect(entree(l, 'sculpter') === undefined).toBe(!ancienne);
    expect([entree(l, 'page-classique')?.checked, entree(l, 'page-classique')?.enabled]).toEqual([ancienne, true]);
    const raccourcis = l.flatMap((e) => (e.accelerator === undefined ? [] : [String(e.accelerator)]));
    expect(new Set(raccourcis).size).toBe(raccourcis.length);
    expect(entree(l, 'expert')).toBe(undefined);
  });
});

describe('les règles du code', () => {
  const ICI = join(import.meta.dirname, '../../src/interface/bureau');
  const fichiers = readdirSync(ICI, { recursive: true, encoding: 'utf8' }).filter((f) => /\.(ts|svelte)$/.test(f));
  it('le morceau ne s’écrit que par l’atelier', () => {
    expect(fichiers.length).toBeGreaterThan(15);
    for (const f of fichiers) expect(readFileSync(join(ICI, f), 'utf8'), f).not.toMatch(/magasin\.envoyer|innerHTML/);
  });
  it('aucun contrôleur, aucune marque dans les mots de la fenêtre', () => {
    const textes = join(ICI, '../textes');
    for (const f of readdirSync(textes).filter((x) => x.startsWith('bureau-')))
      expect(readFileSync(join(textes, f), 'utf8'), f).not.toMatch(/\bAPC\b|minilab|\bBCR|\bVST/i);
  });
});
