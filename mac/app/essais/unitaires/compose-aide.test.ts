// La bulle et le menu du clic droit, sans fenêtre (S826) : chaque réglage du registre a sa phrase, chaque cible nommée dans le
// code aussi ; les phrases tiennent et s'écrivent ; rien ne sort de la fenêtre ni ne recouvre ce qu'il explique.
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { reglage, REGLAGES, type IdReglage } from '../../src/gen/registre';
import { HUIT_D_UN_INSTRUMENT, HUIT_D_UN_KIT } from '../../src/modele/huit';
import { largeurPetit } from '../../src/interface/etabli/lettres';
import {
  aCote,
  BORD,
  ditDe,
  duRegistre,
  enLignes,
  lIdDe,
  sousLaSouris,
  type Ici,
} from '../../src/interface/bureau/aide/loi';
import { mettreEnPlace, type Boite } from '../../src/interface/bureau/place';
import { Souris, type Cible } from '../../src/interface/bureau/souris';
import {
  A_PART,
  DANS_COMPOSE,
  EXACTS,
  GESTES,
  GRILLE,
  HUIT,
  MENU,
  MOTIFS,
  TOUS,
} from '../../src/interface/textes/compose-aide';
import { REGLAGES as PHRASES } from '../../src/interface/textes/compose-aide-reglages';
import { LIVE as DOIGT } from '../../src/interface/textes/bras-live';
import { LIVE } from '../../src/interface/textes/bureau-live';
import { tirage } from '../tirage';

const BUREAU = join(import.meta.dirname, '../../src/interface/bureau');
const ICI: Ici = { sorte: 'note', compose: false, macro: (r) => ({ nom: HUIT_D_UN_INSTRUMENT[r] ?? '', kit: false }) };
const KIT: Ici = { sorte: 'kit', compose: false, macro: (r) => ({ nom: HUIT_D_UN_KIT[r] ?? '', kit: true }) };
const vivants = REGLAGES.filter((r) => !r.retire && r.portee !== 'app');
const toutes = [
  ...Object.values(PHRASES),
  ...Object.values(EXACTS).map((d) => d.dit),
  ...[...MOTIFS, ...DANS_COMPOSE].map(([, d]) => d.dit),
  ...Object.values(A_PART),
  ...Object.values(GRILLE),
  ...Object.values(HUIT.instrument),
  ...Object.values(HUIT.kit),
  TOUS,
];

describe('les phrases', () => {
  it('chaque réglage du registre a la sienne, et aucune ne parle d’un réglage qui n’y est plus', () => {
    expect(vivants.filter((r) => duRegistre(r.id) === null).map((r) => `${r.module}.${r.court}`)).toEqual([]);
    const cles = new Set(REGLAGES.map((r) => `${r.module}.${r.court}`));
    expect(Object.keys(PHRASES).filter((k) => !cles.has(k))).toEqual([]);
  });

  it('elles tiennent sur trois lignes, et s’écrivent avec les lettres qu’on a', () => {
    const mesure = (s: string): number => 1.35 * largeurPetit(s);
    expect(toutes.filter((s) => enLignes(s.toUpperCase(), 236, mesure).length > 3)).toEqual([]);
    // Une phrase, ou deux courtes ; un point au bout ; ni accent, ni signe que les lettres du Pupitre n'ont pas.
    expect(toutes.filter((s) => !/^[A-Z0-9][A-Za-z0-9 .,:'’-]*\.$/.test(s))).toEqual([]);
    const mots = [
      ...Object.values(MENU).flatMap((x) => (typeof x === 'string' ? [x] : Object.values(x))),
      ...[...Object.values(EXACTS), ...[...MOTIFS, ...DANS_COMPOSE].map(([, d]) => d)].flatMap((d) =>
        [d.clic, d.double, d.droit].flatMap((x) => x ?? []),
      ),
      ...GESTES.flat(),
    ];
    expect(mots.filter((s) => !/^[A-Z0-9][A-Z0-9 ,']*$/.test(s))).toEqual([]);
  });

  it('elles ne promettent rien de ce que le registre dément', () => {
    // Un nombre écrit dans une phrase est une borne, un repos ou un milieu de ce réglage : « At 0 », « at 100 », « at 16 ».
    const faux: string[] = [];
    for (const r of vivants) {
      const s = duRegistre(r.id) ?? '';
      const permis = new Set([r.min, r.max, r.defaut, (r.min + r.max) / 2, ...(r.min <= 0 && r.max >= 0 ? [0] : [])]);
      for (const [, n] of s.matchAll(/\b(?:[Aa]t|[Bb]elow|[Aa]bove) (-?\d+)\b/g))
        if (!permis.has(Number(n))) faux.push(`${r.id} (${r.min} à ${r.max}, ${r.defaut}) : ${s}`);
      // « Below 0 » n'a de sens que s'il y descend.
      if (/\bbelow 0\b|\bBelow 0\b/.test(s) && r.min >= 0) faux.push(`${r.id} ne descend pas sous 0 : ${s}`);
      if (/^On: |^Off: |^Synced: /.test(s) && r.genre !== 'bascule' && r.choix.length !== 2) faux.push(`${r.id} n'est pas une bascule : ${s}`); // prettier-ignore
      if (/\bsemitones\b/.test(s) && r.unite !== 'st' && r.unite !== 'dt' && r.unite !== 'semi') faux.push(`${r.id} est en « ${r.unite} » : ${s}`); // prettier-ignore
      if (/\bin steps\b/.test(s) && !['steps', 'pas', ''].includes(r.unite)) faux.push(`${r.id} est en « ${r.unite} » : ${s}`); // prettier-ignore
    }
    expect(faux).toEqual([]);
  });

  it('une des huit se dit sous son nom ; réassignée, comme une macro', () => {
    expect(ditDe('réglage macro.valeur@0', ICI)?.dit).toBe(HUIT.instrument.Cutoff);
    expect(ditDe('réglage macro.valeur@0', KIT)?.dit).toBe(HUIT.kit.Tune);
    const sien: Ici = { ...ICI, macro: () => ({ nom: 'Growl', kit: false }) };
    expect(ditDe('réglage macro.valeur@0', sien)?.dit).toBe(PHRASES['macro.valeur']);
    for (const ici of [ICI, KIT])
      for (let k = 0; k < 8; k++)
        expect(ditDe(`réglage macro.valeur@${k}`, ici)?.dit).not.toBe(PHRASES['macro.valeur']);
  });

  it('une des huit garde sa phrase à droite de tout le son, où elle porte un nom à elle', () => {
    const source = readFileSync(join(BUREAU, 'sound/etat.svelte.ts'), 'utf8');
    const prefixe = /A_DROITE = '([^']+)'/.exec(source)?.[1];
    expect(prefixe).toBeDefined();
    for (const ici of [ICI, KIT])
      for (const la of ['macro.valeur@0', 'macro.valeur@7', 'fut_huit.accord@0'])
        expect(ditDe(`réglage ${prefixe}${la}`, ici)).toEqual(ditDe(`réglage ${la}`, ici));
  });

  it('un réglage se retrouve, quel que soit son exemplaire', () => {
    expect(lIdDe('réglage osc2.onde@0')).toBe('osc2.onde');
    expect(ditDe('réglage osc2.onde@0', ICI)?.dit).toBe(PHRASES['osc.onde']);
    expect(ditDe('réglage lfo3.vers', ICI)?.dit).toBe(A_PART['vers']);
    expect(ditDe('réglage env_mod.quantite', ICI)?.dit).toBe(A_PART['quantite']);
    expect(lIdDe('couper 3')).toBeNull();
    expect(ditDe('réglage pas de ce nom', ICI)).toBeNull();
    expect(reglage('osc2.onde' satisfies IdReglage).module).toBe('osc');
  });
});

describe('les cibles du code', () => {
  /** Les noms écrits après chaque « cible( », et ceux que donnent « bouton » et « mots ». Ce qui change dans un nom est un 1. */
  const lus =
    ['barre*.ts', 'barre/**/*.ts', 'colonne.ts', '{bandes,banque,boucle,compo,compose,effets,harmonie,live,mix,panneaux,rec}/**/*.ts'] // prettier-ignore
      .flatMap((m) => globSync(m, { cwd: BUREAU }))
      .flatMap((f) => {
        const s = readFileSync(join(BUREAU, f), 'utf8');
        return [...s.matchAll(/\bcible\((?:(?!\bcible\()[\s\S]){0,400}?\bnom: (?:'([^']+)'|`([^`]+)`)/g)].map((m) => ({
          f,
          nom: m[1] ?? (m[2] ?? '').replace(/\$\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g, '1'),
        }));
      });

  it('on en lit de quoi juger', () => {
    expect(lus.length).toBeGreaterThan(50);
  });
  it('chacune a sa phrase : sinon, une ligne de plus dans textes/compose-aide.ts', () => {
    // Leur nom entier vient d'ailleurs : on leur en donne un vrai.
    const VRAIS: Readonly<Record<string, string>> = {
      'variation 1': 'variation A',
      '1 1': 'volume 1',
      'geste 1': 'geste KNOBS',
      'tenir 1': 'tenir BREAK',
      'réglage 1': 'réglage live.energie',
    };
    const vrai = (nom: string): string => VRAIS[nom] ?? nom;
    const sans = lus
      .filter(({ f, nom }) => ditDe(vrai(nom), { ...ICI, compose: f.startsWith('compose/') }) === null)
      .map(({ f, nom }) => `${f} : ${nom}`);
    expect([...new Set(sans)]).toEqual([]);
  });
  it('tout ce qu’on tient et tout ce que fait le pavé, dans LIVE, chacun la sienne', () => {
    const noms = [
      ...Object.values(LIVE.tenus).map(([nom]) => `tenir ${nom}`),
      ...Object.values(DOIGT.doigt).map(([nom]) => `geste ${nom}`),
    ];
    const dits = noms.map((nom) => ditDe(nom, ICI)?.dit ?? nom);
    expect(dits.filter((d) => noms.includes(d))).toEqual([]);
    expect(new Set(dits).size).toBe(noms.length);
  });
});

describe('où elles vont', () => {
  const TAILLES = [[1180, 760], [1280, 800], [1440, 900], [1531, 800], [1920, 1080], [2560, 1440]] as const; // prettier-ignore
  const seTouchent = (a: Boite, b: Boite): boolean =>
    a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h;

  it('jamais hors de la fenêtre, jamais sur ce qu’elles expliquent', () => {
    const de = tirage(826);
    for (const [l, h] of TAILLES) {
      const { L, H, barre } = mettreEnPlace(l, h, { bras: false, droite: true, bas: 54 });
      const F = { L, H, barre: barre.h };
      for (let i = 0; i < 4000; i++) {
        const q = { x: de() * (L - 20), y: de() * (H - 20), l: 0, h: 0 };
        q.l = 14 + de() * (L - q.x - 14);
        q.h = 10 + de() * (H - q.y - 10);
        const ou = { x: q.x + de() * q.l, y: q.y + de() * q.h };
        const [lb, hb] = [40 + de() * 212, 20 + de() * 28];
        const b = aCote(q, ou, lb, hb, F);
        const m = sousLaSouris(ou, 60 + de() * 220, 20 + de() * 160, F);
        for (const x of [b, m]) {
          expect(x.x).toBeGreaterThanOrEqual(BORD - 1e-9);
          expect(x.y).toBeGreaterThanOrEqual(BORD - 1e-9);
          expect(x.x + x.l).toBeLessThanOrEqual(L - BORD + 1e-9);
          expect(x.y + x.h).toBeLessThanOrEqual(H - BORD + 1e-9);
        }
        expect(m.y).toBeGreaterThanOrEqual(barre.h);
        const libre = Math.max(q.y, H - q.y - q.h) >= hb + 14 || Math.max(q.x, L - q.x - q.l) >= lb + 14;
        if (libre) expect(seTouchent(b, q)).toBe(false);
        else expect(b.y <= ou.y && ou.y < b.y + b.h && b.x <= ou.x && ou.x < b.x + b.l).toBe(false);
      }
    }
  });
  it('une phrase se coupe entre deux mots', () => {
    const mesure = (s: string): number => s.length;
    expect(enLignes('HOW FAST IT MOVES', 9, mesure)).toEqual(['HOW FAST', 'IT MOVES']);
    expect(enLignes('EXTRAORDINARY', 4, mesure)).toEqual(['EXTRAORDINARY']);
  });
});

describe('le bouton droit de la souris', () => {
  const cible = (o: Partial<Cible>): Cible => ({ nom: 'x', x: 0, y: 0, l: 10, h: 10, ...o });
  const souris = (q: Cible, menu?: (q: Cible) => boolean) => {
    const agir = vi.fn<(q: Cible | null) => void>();
    const s = new Souris({
      trouver: (x) => (x < 10 ? q : null),
      nouveauGeste: () => 1,
      echelle: () => 1,
      agir,
      ...(menu === undefined ? {} : { menu }),
    });
    return { s, agir };
  };
  it('va au menu d’abord ; refusé, à la cible', () => {
    const droit = vi.fn<() => void>();
    const q = cible({ droit });
    souris(q, () => true).s.appuyer(5, 5, 0, undefined, true);
    expect(droit).not.toHaveBeenCalled();
    souris(q, () => false).s.appuyer(5, 5, 0, undefined, true);
    expect(droit).toHaveBeenCalledTimes(1);
  });
  it('une cible qui n’a que son menu (« ··· ») l’ouvre d’un simple clic ; une autre garde son clic', () => {
    const [faire, menu] = [vi.fn<() => void>(), vi.fn<(q: Cible) => boolean>(() => true)];
    for (const q of [cible({ menu: () => [] }), cible({ menu: () => [], faire })]) {
      const { s } = souris(q, menu);
      s.appuyer(5, 5, 0);
      s.lacher();
    }
    expect([menu.mock.calls.length, faire.mock.calls.length]).toEqual([1, 1]);
  });
  it('dit chaque geste, pour que la bulle s’en aille', () => {
    const { s, agir } = souris(cible({ molette: () => undefined }));
    s.appuyer(5, 5, 0);
    s.lacher();
    s.rouler(5, 5, 0, -30, 10);
    s.appuyer(50, 5, 20);
    expect(agir.mock.calls.map(([q]) => q?.nom ?? null)).toEqual(['x', 'x', null]);
  });
});
