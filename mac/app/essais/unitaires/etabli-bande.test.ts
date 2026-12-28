// La bande de l'établi (S412), sans écran : quel doigt tient quelle touche, la force, ce qu'un glissé lâche ; par quel do
// commencent les touches ; la note qui part sans attendre son lot ; la vibration ; la phrase gardée pour la grille.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  forceDe,
  nombreDeBlanches,
  premiereTouche,
  sousLeDoigt,
  touches,
} from '../../src/interface/etabli/bande/clavier';
import { Doigts } from '../../src/interface/etabli/bande/doigts';
import { PriseDeLaBande, SILENCE } from '../../src/interface/etabli/bande/prise.svelte';
import { quoiEnBas } from '../../src/interface/etabli/bande/quoi';
import { Vibration } from '../../src/interface/etabli/bande/vibration.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Jeu } from '../../src/interface/etat/jeu.svelte';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { lesPistes, sorteDe } from '../../src/modele';
import type { MessageDeLInterface } from '../../src/pont/api';
import { huitPistes } from './compo-raccords-morceau';
import { FausseHorloge } from './horloge';

/** La bande d'un iPhone à l'horizontal (844 × 390), d'après la planche SoundIphone. */
const [L, H] = [710, 68];
const l = touches(48, L, H);
const blanche = L / nombreDeBlanches(L);

/** Des doigts sur un vrai Jeu : ce qui part au moteur, et ce qui sonne. */
function surLeJeu(): { d: Doigts; jeu: Jeu; partis: MessageDeLInterface[]; sonnent: () => number[] } {
  const partis: MessageDeLInterface[] = [];
  const jeu = new Jeu((m) => partis.push(m) > 0);
  const d = new Doigts((note, force) => {
    jeu.jouer(0, note, force);
    return () => jeu.relacher(note);
  });
  /** Ce que tient encore le moteur, d'après ses seuls messages. */
  const sonnent = (): number[] => {
    const tenues = new Set<number>();
    for (const m of partis) if (m.type === 'note') tenues[m.velocite > 0 ? 'add' : 'delete'](m.note);
    return [...tenues].sort((a, b) => a - b);
  };
  return { d, jeu, partis, sonnent };
}

describe('les doigts', () => {
  it('trois doigts tiennent un accord, et chacun lâche la sienne', () => {
    const { d, jeu, sonnent } = surLeJeu();
    for (const [i, cible] of [60, 64, 67].entries()) d.poser(i, { cible, force: 90 });
    expect(sonnent()).toEqual([60, 64, 67]);
    d.lever(1);
    expect(sonnent()).toEqual([60, 67]);
    d.lever(0);
    d.lever(2);
    expect(sonnent()).toEqual([]);
    expect(jeu.notes).toEqual([]);
  });

  it('en glissant, la suivante est prise avant que la sienne se lâche, et rien ne reste tenu', () => {
    const { d, partis, sonnent } = surLeJeu();
    d.poser(7, { cible: 60, force: 80 });
    d.glisser(7, { cible: 60, force: 120 });
    d.glisser(7, { cible: 62, force: 90 });
    expect(partis.map((m) => m.type === 'note' && [m.note, m.velocite])).toEqual([
      [60, 80],
      [62, 90],
      [60, 0],
    ]);
    for (let n = 63; n < 80; n++) d.glisser(7, { cible: n, force: 90 });
    d.glisser(7, null);
    expect(sonnent()).toEqual([]);
    d.glisser(7, { cible: 50, force: 90 });
    d.lever(7);
    expect(sonnent()).toEqual([]);
    expect(d.nombre).toBe(0);
  });

  it('deux doigts sur la même touche : elle ne se lâche qu’au second', () => {
    const { d, sonnent } = surLeJeu();
    d.poser(1, { cible: 60, force: 80 });
    d.poser(2, { cible: 62, force: 80 });
    d.glisser(2, { cible: 60, force: 80 });
    d.lever(1);
    expect(sonnent()).toEqual([60]);
    d.lever(2);
    expect(sonnent()).toEqual([]);
  });

  it('tout se lâche d’un coup ; un doigt jamais levé qui se repose ne laisse rien', () => {
    const { d, sonnent } = surLeJeu();
    d.poser(1, { cible: 60, force: 80 });
    d.poser(1, { cible: 64, force: 80 });
    d.poser(2, { cible: 67, force: 80 });
    expect(sonnent()).toEqual([64, 67]);
    d.toutLever();
    expect(sonnent()).toEqual([]);
    // Levés, ils ne jouent plus en bougeant.
    d.glisser(1, { cible: 72, force: 80 });
    expect(sonnent()).toEqual([]);
  });

  it('au hasard, dix mille gestes de cinq doigts : une fois tous levés, rien ne sonne', () => {
    const { d, sonnent } = surLeJeu();
    let graine = 412;
    const de = (n: number): number => (graine = (graine * 1103515245 + 12345) % 2147483648) % n;
    for (let i = 0; i < 10_000; i++) {
      const [doigt, quoi, cible] = [de(5), de(8), 48 + de(24)];
      const sous = de(12) === 0 ? null : { cible, force: 1 + de(127) };
      if (quoi < 2) d.poser(doigt, sous);
      else if (quoi < 6) d.glisser(doigt, sous);
      else d.lever(doigt);
    }
    d.toutLever();
    expect(sonnent()).toEqual([]);
  });

  it('une scène, une piste ne se jouent qu’en les touchant', () => {
    const vues: number[] = [];
    const d = new Doigts((cible) => {
      vues.push(cible);
      return null;
    });
    d.poser(1, { cible: 2, force: 100 }, false);
    d.glisser(1, { cible: 3, force: 100 });
    d.lever(1);
    expect(vues).toEqual([2]);
  });
});

describe('les touches', () => {
  it('à 844 points, deux octaves et deux touches, aucune blanche sous 44 points', () => {
    expect(nombreDeBlanches(L)).toBe(16);
    expect(blanche).toBeGreaterThanOrEqual(44);
    expect(nombreDeBlanches(1100)).toBe(22);
    expect(nombreDeBlanches(1900)).toBe(29);
    const notes = l.map((t) => t.note).sort((a, b) => a - b);
    expect(notes).toEqual(Array.from({ length: 27 }, (_, i) => 48 + i));
  });

  it('chaque touche se trouve sous son milieu', () => {
    for (const t of l) {
      const y = t.noire ? t.h / 2 : H - 8;
      expect(sousLeDoigt(l, L, H, t.x + t.l / 2, y)?.cible).toBe(t.note);
    }
  });

  it('plus bas sur la touche, plus fort', () => {
    const f = [2, 20, 40, 60].map((y) => sousLeDoigt(l, L, H, blanche / 4, y)?.force ?? 0);
    expect(f).toEqual([...f].sort((a, b) => a - b));
    expect(f[0]).toBeLessThan(40);
    expect(f[3]).toBeGreaterThan(120);
    // Une noire est plus courte : son bas joue aussi fort que celui d'une blanche.
    expect(sousLeDoigt(l, L, H, blanche, 0.59 * H)?.force).toBe(127);
    expect(forceDe(0, H)).toBe(30);
    expect(forceDe(H, H)).toBe(127);
  });

  it('un doigt posé sur un bord ne tremble pas entre deux touches', () => {
    // Entre mi et fa, pas de noire.
    const bord = 3 * blanche;
    expect(sousLeDoigt(l, L, H, bord + 2, 60, 52)?.cible).toBe(52);
    expect(sousLeDoigt(l, L, H, bord + 6, 60, 52)?.cible).toBe(53);
    // Du do au do dièse posé dessus, puis de retour.
    const noire = l.find((t) => t.note === 49);
    if (noire === undefined) throw new Error('pas de do dièse');
    expect(sousLeDoigt(l, L, H, noire.x + 2, 10, 48)?.cible).toBe(48);
    expect(sousLeDoigt(l, L, H, noire.x + 6, 10, 48)?.cible).toBe(49);
    expect(sousLeDoigt(l, L, H, noire.x - 2, 10, 49)?.cible).toBe(49);
    expect(sousLeDoigt(l, L, H, noire.x - 6, 10, 49)?.cible).toBe(48);
  });

  it('un doigt sorti de la bande garde sa touche, ou prend la dernière', () => {
    expect(sousLeDoigt(l, L, H, blanche / 4, 400, 48)?.cible).toBe(48);
    expect(sousLeDoigt(l, L, H, -50, 60)?.cible).toBe(48);
    expect(sousLeDoigt(l, L, H, 5000, 60)?.cible).toBe(74);
  });

  it('elles commencent au do de la piste ; celui où elle est écrite, si c’est ailleurs', () => {
    const p = huitPistes();
    const basse = lesPistes(p).find((x) => sorteDe(p, x.tranche) === 'basse')?.tranche ?? -1;
    const autre = lesPistes(p).find((x) => sorteDe(p, x.tranche) === 'melodie')?.tranche ?? -1;
    expect(premiereTouche(p, autre, [], 16)).toBe(48);
    expect(premiereTouche(p, basse, [], 16)).toBe(24);
    expect(premiereTouche(p, basse, [28, 40], 16)).toBe(24);
    expect(premiereTouche(p, basse, [55, 60], 16)).toBe(36);
    expect(premiereTouche(p, autre, [72, 88], 16)).toBe(72);
    expect(premiereTouche(p, autre, [40], 16)).toBe(36);
    // Un motif plus large que les touches : c'est son grave qu'on montre.
    expect(premiereTouche(p, autre, [30, 90], 16)).toBe(24);
  });
});

it('la bande suit la section, et la piste choisie', () => {
  expect(['song', 'compose', 'sound', 'mix', 'live'].map((s) => quoiEnBas(s, false))).toEqual([
    'scenes',
    'touches',
    'touches',
    'pistes',
    'scenes',
  ]);
  expect(quoiEnBas('compose', true)).toBe('futs');
  expect(quoiEnBas('sound', true)).toBe('futs');
});

describe('une note jouée à la main', () => {
  it('part à la fin de la tâche, même juste après un réglage, et derrière lui ; un accord part ensemble', async () => {
    const h = new FausseHorloge();
    const pont = new FauxPont();
    const m = new Magasin(h);
    m.brancher(pont);
    await Promise.resolve();
    pont.demarrer();
    h.avancer(100);
    const avant = pont.lots.length;
    const regler = (valeur: number): MessageDeLInterface => ({ type: 'reglage', tranche: 0, rang: 0, id: 1, valeur });
    m.envoyer(regler(1));
    h.avancer(0);
    h.avancer(1);
    m.envoyer(regler(2));
    h.avancer(0);
    expect(pont.lots).toHaveLength(avant + 1);
    const note = (n: number): MessageDeLInterface => ({ type: 'note', tranche: 0, note: n, velocite: 90 });
    m.envoyer(note(60));
    m.envoyer(note(64));
    h.avancer(0);
    expect(pont.lots.slice(avant + 1).map((x) => x.lot)).toEqual([[regler(2), note(60), note(64)]]);
    // Les réglages, eux, attendent toujours leur tour.
    m.envoyer(regler(3));
    h.avancer(1);
    expect(pont.lots).toHaveLength(avant + 2);
    h.avancer(17);
    expect(pont.lots).toHaveLength(avant + 3);
  });
});

describe('la vibration', () => {
  it('vibre après la note, et se coupe', async () => {
    const ordre: string[] = [];
    const v = new Vibration(() => ordre.push('vibre'));
    queueMicrotask(() => ordre.push('note'));
    v.coup();
    await Promise.resolve();
    await Promise.resolve();
    expect(ordre).toEqual(['note', 'vibre']);
    v.oui = false;
    v.coup();
    await Promise.resolve();
    expect(ordre).toHaveLength(2);
  });
});

describe('la phrase gardée', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('garde ce qu’on joue, à l’arrêt aussi ; un silence en commence une autre', () => {
    let t = 0;
    const prise = new PriseDeLaBande(() => t);
    const finDo = prise.noter(0, 60, 90);
    t = 200;
    prise.noter(0, 64, 80)();
    t = 300;
    finDo();
    expect(prise.notes).toEqual([
      { tranche: 0, note: 60, velocite: 90, debut: 0, fin: 300, pas: null },
      { tranche: 0, note: 64, velocite: 80, debut: 200, fin: 200, pas: null },
    ]);
    t = 300 + SILENCE + 1;
    prise.noter(0, 67, 90);
    expect(prise.notes.map((n) => n.note)).toEqual([67]);
    // Une autre piste : une autre phrase.
    prise.noter(1, 40, 90);
    expect(prise.notes.map((n) => n.note)).toEqual([40]);
  });

  it('apprend du moteur où chaque note est tombée', () => {
    const prise = new PriseDeLaBande(() => 0);
    prise.noter(0, 60, 90);
    prise.noter(0, 60, 90);
    const m = { type: 'note_jouee', tranche: 0, note: 60, velocite: 90, lecture: 1 } as const;
    prise.entendre({ ...m, midi: 1, pas_morceau: 1 });
    prise.entendre({ ...m, midi: 0, pas_morceau: 2.5 });
    prise.entendre({ ...m, midi: 0, velocite: 0, pas_morceau: 3 });
    prise.entendre({ ...m, midi: 0, pas_morceau: 4 });
    expect(prise.notes.map((n) => n.pas)).toEqual([2.5, 4]);
  });
});
