// Les accords par section (S822), sans fenêtre : ce que dit la règle, ce que dit HARMONY, et ce que fait chaque geste. Le témoin ne se
// sert pas de ces lois : il lit dans le morceau l'accord qu'on entend à chaque temps, comme le moteur (Sequenceur::accord_a,
// moteur/src/sequence/sequenceur.cpp).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fondamentaleDe, lAccord, nombreDAccords, tempsDe } from '../../src/interface/bras/chords/loi';
import { dit } from '../../src/interface/bureau/compose/accords/dit.svelte';
import { donner } from '../../src/interface/bureau/compose/accords/etat.svelte';
import {
  ajouter,
  bordDe,
  couper,
  donnerLesAccords,
  ecrireDans,
  enA,
  oter,
  placeApres,
  quiJouentLesMemes,
  regle,
  reglerLAccord,
  tirerLeBord,
  type Ecrit,
  type Quoi,
} from '../../src/interface/bureau/compose/accords/loi';
import { lesLignes, poserLesDegres, type DegreAPoser } from '../../src/interface/bureau/compose/accords/lire';
import { compose } from '../../src/interface/bureau/compose/etat.svelte';
import { ecriture } from '../../src/interface/bureau/compo/etat.svelte';
import { reperes } from '../../src/interface/bureau/compo/reperes/choix.svelte';
import { notesDesDegres } from '../../src/interface/bureau/compo/reperes/lois';
import { moment } from '../../src/interface/bureau/compo/reperes/moment.svelte';
import { bureau } from '../../src/interface/bureau/etat.svelte';
import { accord } from '../../src/interface/bureau/harmonie/accord.svelte';
import { teinteDesAccords } from '../../src/interface/bureau/harmonie/teinte';
import { couleurDuBras } from '../../src/interface/bureau/traits';
import { lAccordChoisi } from '../../src/interface/bureau/panneaux/accord/accord';
import { cliquer, tirer } from '../../src/interface/bureau/panneaux/reglage/mener';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import {
  appliquer,
  auMorceau,
  ecrireProjet,
  projetNeuf,
  suiteDeLaScene,
  valeurDe,
  type Operation,
  type Projet,
} from '../../src/modele';
import { Hasard } from '../../src/modele/essais/hasard';

type Id = Parameters<typeof auMorceau>[0];
const faire = (p: Projet, ...l: readonly (Operation | null)[]): Projet =>
  l.reduce((q, o) => (o === null ? q : appliquer(q, o).projet), p);
const regler = (id: Id, valeur: number, rang = 0): Operation => ({
  op: 'regler',
  adresse: auMorceau(id, rang),
  valeur,
});
const octets = (p: Projet): string => ecrireProjet(p);
/** Ce qu'un geste sur les accords peut changer, clés rangées. */
const ranger = ({ morceau: m }: Projet): string =>
  JSON.stringify([m.reglages, m.accords, m.scenes], (_, v: unknown) =>
    v !== null && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v); // prettier-ignore
/** Un morceau : ce que durent ses accords, en temps, et ses sections, en mesures. L'accord k a la fondamentale k. */
const morceau = (durees: readonly number[], sections: readonly number[], repart = 0): Projet =>
  faire(
    projetNeuf('accords'),
    regler('morceau.nb_accords', durees.length),
    ...durees.flatMap((d, k) => [regler('accord.duree', d, k), regler('accord.fondamentale', k % 12, k)]),
    regler('morceau.nb_scenes', sections.length),
    ...sections.flatMap((m, k): Operation[] => [
      regler('scene.cycle', m, k),
      { op: 'nommer', cible: { quoi: 'scene', rang: k }, nom: ['INTRO', 'VERSE', 'BREAK', 'DROP'][k] ?? `S${k}` },
    ]),
    regler('morceau.repart', repart),
  );

/** L'accord qu'on entend à chaque temps d'une section : le rang dans le morceau, et tout ce qu'il est sauf sa durée. */
function temoin(p: Projet, section: number): { readonly rang: number; readonly dit: string }[] {
  const v = (id: Id, rang = 0): number => valeurDe(p, auMorceau(id, rang));
  const debut = Array.from({ length: section }, (_, s) => 4 * v('scene.cycle', s)).reduce((a, b) => a + b, 0);
  const suite = v('scene.suite', section);
  const nombre = v(suite === 0 ? 'morceau.nb_accords' : (`morceau.nb_accords_${'abcdefghijklmnop'[suite]}` as Id));
  const durees = Array.from({ length: nombre }, (_, k) => v('accord.duree', suite * 16 + k));
  const total = durees.reduce((a, b) => a + b, 0);
  return Array.from({ length: 4 * v('scene.cycle', section) }, (_, t) => {
    let reste = (suite !== 0 || v('morceau.repart') !== 0 ? t : debut + t) % total;
    let k = 0;
    while (reste >= (durees[k] ?? Infinity)) reste -= durees[k++] ?? 0;
    const rang = suite * 16 + k;
    const a = Object.entries(p.morceau.accords[rang] ?? {}).filter(([id]) => id !== 'accord.duree');
    return { rang, dit: JSON.stringify(a.sort(([x], [y]) => (x < y ? -1 : 1))) };
  });
}
const entendu = (p: Projet, section: number): readonly string[] => temoin(p, section).map((x) => x.dit);
/** Un entier, les deux bornes comprises. */
const entre = (h: Hasard, a: number, b: number): number => a + h.entier(b - a + 1);
const combien = (p: Projet): number => valeurDe(p, auMorceau('morceau.nb_scenes'));
/** Un morceau au hasard : des accords de toute durée, des sections qui partagent ou non leur suite. */
function auHasard(h: Hasard): Projet {
  const durees = Array.from({ length: entre(h, 1, 7) }, () => entre(h, 1, 8));
  const sections = Array.from({ length: entre(h, 2, 6) }, () => entre(h, 1, 6));
  let p = morceau(durees, sections, entre(h, 0, 1));
  for (let n = entre(h, 0, 3); n > 0; n--) {
    const s = entre(h, 0, sections.length - 1);
    p = faire(
      p,
      ecrireDans(p, s, false, 0, reglerLAccord({ 'accord.fondamentale': entre(h, 0, 11) }))?.operation ?? null,
    );
    if (entre(h, 0, 1) === 1)
      p = faire(p, regler('scene.suite', suiteDeLaScene(p, s), entre(h, 0, sections.length - 1)));
  }
  return p;
}

describe('ce que dit la règle', () => {
  it('est ce qu’on entend, temps par temps, dans des morceaux au hasard ; HARMONY aussi', () => {
    for (let graine = 1; graine <= 400; graine++) {
      const h = new Hasard(graine);
      const p = auHasard(h);
      const phrase = [2, 4, 8, 16][entre(h, 0, 3)] ?? 4;
      for (let s = 0; s < combien(p); s++) {
        const vrai = temoin(p, s);
        const debut = Array.from({ length: s }, (_, i) => 4 * valeurDe(p, auMorceau('scene.cycle', i))).reduce((a, b) => a + b, 0); // prettier-ignore
        const r = regle(p, s, phrase);
        for (let t = Math.max(0, debut - r.debut); t < r.temps; t++) {
          const la = r.accords.find((x) => t >= x.de && t < x.a);
          const ici = vrai[r.debut - debut + t];
          if (ici !== undefined) expect([graine, s, t, r.suite * 16 + (la?.k ?? -1)]).toEqual([graine, s, t, ici.rang]);
        }
        const l = lesLignes(p)[s];
        for (const x of l?.accords ?? [])
          for (let t = x.de; t < x.a; t++) expect([graine, s, t, (l?.suite ?? 0) * 16 + x.k]).toEqual([graine, s, t, vrai[t]?.rang]); // prettier-ignore
      }
    }
  });
  it('une phrase plus longue que la suite la montre autant de fois ; plus courte, la suite entière', () => {
    const p = morceau([4, 4], [4, 4]);
    expect(regle(p, 0, 16).accords.map((x) => [x.k, x.de, x.a])).toEqual([[0, 0, 4], [1, 4, 8], [0, 8, 12], [1, 12, 16]]); // prettier-ignore
    expect(regle(p, 0, 4)).toMatchObject({ temps: 8, phrase: 4 });
  });
  it('la section finit avant ses accords : il le sait', () => {
    expect(regle(morceau([4, 4, 4, 4], [2, 4], 1), 0, 4)).toMatchObject({ temps: 16, fin: 8 });
  });
  it('en lecture, le tour qu’on entend, quand la suite ne tombe pas juste sur la phrase', () => {
    const p = morceau([4, 8], [12], 1);
    const la = regle(p, 0, 16, { ou: { suite: 0, depuis: 0, motifs: 0 }, temps: 17 });
    expect([la.debut, ...la.accords.map((x) => `${x.k}:${x.de}-${x.a}`)]).toEqual([16, '1:0-8', '0:8-12', '1:12-16']);
  });
});

describe('les degrés de la ligne HARMONY', () => {
  const mot = (l: number, x: number, dure = 4): DegreAPoser => ({ l, x, dure });
  it('à leur place quand ils l’ont ; sinon plus petits, puis à la suite', () => {
    expect(poserLesDegres([mot(4, 1), mot(8, 30)], 1, 60)).toEqual({ z: 1.25, xs: [1, 30] });
    expect(poserLesDegres([mot(8, 1), mot(8, 15)], 1, 60)).toEqual({ z: 1, xs: [1, 15] });
    expect(poserLesDegres([mot(8, 1), mot(8, 8)], 1, 60)).toEqual({ z: 1, xs: [1, 14] });
  });
  it('sans place pour tous, le plus court des accords cède, et à durée égale le second', () => {
    expect(poserLesDegres([mot(8, 1, 1), mot(8, 6, 3)], 1, 23)).toEqual({ z: 1, xs: [null, 6] });
    expect(poserLesDegres([mot(8, 1), mot(8, 6)], 1, 23)).toEqual({ z: 1, xs: [1, null] });
  });
  it('jamais deux mots qui se touchent, ni un mot qui touche la section d’après ; et il en reste un', () => {
    for (let graine = 1; graine <= 5000; graine++) {
      const h = new Hasard(graine);
      const n = entre(h, 1, 16);
      const large = 22 + 200 * h.part();
      const temps = Array.from({ length: n }, () => entre(h, 1, 8));
      const total = temps.reduce((a, b) => a + b, 0);
      let t = 0;
      const mots = temps.map((dure) => {
        const x = 1 + (t * (large - 4)) / total;
        t += dure;
        return mot(h.un([2, 6, 8, 10, 12]), x, dure);
      });
      const { z, xs } = poserLesDegres(mots, 1, large + 1);
      const ecrits = mots.flatMap((m, i) => (xs[i] === null || xs[i] === undefined ? [] : [[xs[i], xs[i] + m.l * z]])) as [number, number][]; // prettier-ignore
      expect(ecrits.length, `${graine}`).toBeGreaterThan(0);
      for (const [i, [, a]] of ecrits.entries())
        expect((ecrits[i + 1]?.[0] ?? large + 1) - a, `${graine}, ${i}`).toBeGreaterThanOrEqual(5 * z - 1e-9);
    }
  });
});

/** Chaque geste qu'on fait sur la règle ou dans l'accord ouvert. */
const GESTES: Readonly<Record<string, (h: Hasard) => Quoi>> = {
  degré: (h) => reglerLAccord({ 'accord.fondamentale': entre(h, 0, 11), 'accord.qualite': entre(h, 0, 30) }),
  invert: (h) => reglerLAccord({ 'accord.renversement': entre(h, 0, 3) }),
  beats: (h) => reglerLAccord({ 'accord.duree': entre(h, 1, 16) }),
  split: () => couper,
  plus: () => ajouter,
  remove: () => oter,
};
describe('retoucher un accord', () => {
  it('ne change que sa section, à l’octet près ; cinq mille gestes au hasard, et chacun se défait', () => {
    let faits = 0;
    for (let graine = 1; faits < 5000; graine++) {
      const h = new Hasard(graine);
      let p = auHasard(h);
      for (let n = 0; n < 12; n++) {
        const s = entre(h, 0, combien(p) - 1);
        const q = enA(p, suiteDeLaScene(p, s));
        const k = entre(h, 0, nombreDAccords(q) - 1);
        const nom = entre(h, 0, 6);
        const bord = bordDe(p, s, false, k);
        const e: Ecrit | null =
          nom === 6
            ? bord === null
              ? null
              : tirerLeBord(p, s, false, bord, entre(h, -5, 5))
            : ecrireDans(p, s, false, k, (Object.values(GESTES)[nom] ?? (() => oter))(h));
        if (e === null) continue;
        faits++;
        const { projet, inverse } = appliquer(p, e.operation);
        for (let i = 0; i < combien(p); i++) {
          if (i === s) continue;
          expect(entendu(projet, i), `${graine} ${n} : ${i} changée par ${s}`).toEqual(entendu(p, i));
          // La scène et sa suite, telles qu'elles sont écrites.
          const suite = suiteDeLaScene(p, i);
          expect(projet.morceau.scenes[i]).toEqual(p.morceau.scenes[i]);
          expect(projet.morceau.accords.slice(suite * 16, suite * 16 + 16)).toEqual(p.morceau.accords.slice(suite * 16, suite * 16 + 16)); // prettier-ignore
        }
        expect(ranger(faire(projet, inverse))).toBe(ranger(p));
        if (faits % 20 === 0) expect(octets(faire(projet, inverse))).toBe(octets(p));
        expect(nombreDAccords(enA(projet, suiteDeLaScene(projet, s)))).toBeGreaterThan(0);
        p = projet;
      }
    }
  });
  it('un degré ne change que les temps où son accord jouait', () => {
    for (let graine = 1; graine <= 300; graine++) {
      const h = new Hasard(graine);
      const p = auHasard(h);
      const s = entre(h, 0, combien(p) - 1);
      const suite = suiteDeLaScene(p, s);
      const k = entre(h, 0, nombreDAccords(enA(p, suite)) - 1);
      const e = ecrireDans(p, s, false, k, reglerLAccord({ 'accord.qualite': 30 }));
      if (e === null) continue;
      const q = faire(p, e.operation);
      const [avant, apres] = [temoin(p, s), temoin(q, s)];
      for (const [t, x] of avant.entries()) expect(apres[t]?.dit !== x.dit, `${graine}, temps ${t}`).toBe(x.rang === suite * 16 + k); // prettier-ignore
      expect(valeurDe(q, auMorceau('accord.qualite', suiteDeLaScene(q, s) * 16 + e.place))).toBe(30);
    }
  });
  it('ALSO IN : toutes celles qui jouaient les mêmes changent ensemble, et elles seules', () => {
    const p = faire(
      morceau([4, 4], [2, 2, 2, 2], 1),
      regler('scene.suite', 1, 3),
      regler('accord.fondamentale', 9, 16),
    );
    const e = ecrireDans(p, 1, true, 1, reglerLAccord({ 'accord.qualite': 5 }));
    const q = faire(p, e?.operation ?? null);
    expect(e?.detache).toBe(false);
    expect([0, 1, 2].map((s) => entendu(q, s))).toEqual([entendu(q, 0), entendu(q, 0), entendu(q, 0)]);
    expect(entendu(q, 0)).not.toEqual(entendu(p, 0));
    expect(entendu(q, 3)).toEqual(entendu(p, 3));
    expect(quiJouentLesMemes(q, 1)).toEqual([0, 2]);
  });
});

it('donner ses accords : on entend dans l’une ce qu’on entend dans l’autre, et nulle part ailleurs ; des morceaux au hasard', () => {
  let copies = 0;
  for (let graine = 1; graine <= 3000; graine++) {
    const h = new Hasard(graine);
    const p = auHasard(h);
    const n = combien(p);
    const de = h.entier(n);
    const vers = (de + entre(h, 1, n - 1)) % n;
    const o = donnerLesAccords(p, de, vers);
    const q = faire(p, o);
    const long = Math.min(entendu(p, de).length, entendu(q, vers).length);
    expect(entendu(q, vers).slice(0, long), `${graine} : ${de} vers ${vers}`).toEqual(entendu(p, de).slice(0, long));
    for (let s = 0; s < n; s++) if (s !== vers) expect(entendu(q, s), `${graine} : ${s}`).toEqual(entendu(p, s));
    // Redonner ne fait rien de plus.
    expect(donnerLesAccords(q, de, vers), `${graine}, encore`).toBe(null);
    if (suiteDeLaScene(q, de) !== suiteDeLaScene(q, vers)) copies++;
    if (o !== null) expect(ranger(faire(q, appliquer(p, o).inverse))).toBe(ranger(p));
  }
  // Les deux façons ont servi.
  expect([copies > 100, copies < 2500]).toEqual([true, true]);
});

describe('leur nombre et leurs bords, dans une section de huit temps', () => {
  const p = morceau([4, 2, 2], [2], 1);
  const durees = (q: Projet): number[] => Array.from({ length: nombreDAccords(q) }, (_, k) => tempsDe(lAccord(q, k)));
  const fonds = (q: Projet): number[] => durees(q).map((_, k) => fondamentaleDe(lAccord(q, k)));
  const apres = (quoi: Quoi, k = 0, q = p): Projet => faire(q, ecrireDans(q, 0, false, k, quoi)?.operation ?? null);

  it('SPLIT : en deux, au temps ; le second est un autre accord', () => {
    const q = apres(couper);
    expect(durees(q)).toEqual([2, 2, 2, 2]);
    expect(fonds(q)[1]).not.toBe(0);
    expect(durees(apres(couper, 0, morceau([5], [2], 1)))).toEqual([3, 2]);
    expect(ecrireDans(morceau([1, 1], [2], 1), 0, false, 0, couper)).toBe(null);
  });
  it('« + » coupe le dernier ; trop court, le plus long ; seize au plus', () => {
    expect(durees(apres(ajouter))).toEqual([4, 2, 1, 1]);
    expect(durees(apres(ajouter, 0, morceau([6, 1], [2], 1)))).toEqual([3, 3, 1]);
    expect(ecrireDans(morceau([1, 1], [2], 1), 0, false, 0, ajouter)).toBe(null);
    expect(ecrireDans(morceau(Array.from({ length: 16 }, () => 2), [2], 1), 0, false, 0, ajouter)).toBe(null); // prettier-ignore
  });
  it('REMOVE : celui d’avant dure jusqu’au suivant, le premier laisse sa place ; il en reste un', () => {
    expect([durees(apres(oter, 1)), fonds(apres(oter, 1))]).toEqual([[6, 2], [0, 2]]); // prettier-ignore
    expect([durees(apres(oter, 0)), fonds(apres(oter, 0))]).toEqual([[6, 2], [1, 2]]); // prettier-ignore
    expect(ecrireDans(morceau([4], [2], 1), 0, false, 0, oter)).toBe(null);
    // Seize temps au plus : ce qui dépasse va à celui d'après.
    expect(durees(apres(oter, 1, morceau([15, 4, 3], [2], 1)))).toEqual([16, 6]);
  });
  it('un bord se tire au temps, sans passer ses voisins ni changer la durée de la suite', () => {
    const bord = bordDe(p, 0, false, 1);
    expect([bordDe(p, 0, false, 0), bord]).toEqual([null, { k: 1, debut: 4 }]);
    const a = (de: number): number[] => durees(faire(p, bord === null ? null : (tirerLeBord(p, 0, false, bord, de)?.operation ?? null))); // prettier-ignore
    expect([-9, -1.4, -0.4, 0.6, 9].map(a)).toEqual([[1, 5, 2], [3, 3, 2], [4, 2, 2], [5, 1, 2], [5, 1, 2]]); // prettier-ignore
  });
  it('une section qui prend la suite en son milieu : ses bords sont ceux de sa copie', () => {
    // Le deuxième accord (4 à 8) est coupé par la mesure où commence la deuxième section.
    const q = morceau([6, 6], [2, 4]);
    expect(regle(q, 1, 4).accords.map((x) => [x.k, x.tete])).toEqual([[1, false], [0, true], [1, true]]); // prettier-ignore
    expect([bordDe(q, 1, false, 0), bordDe(q, 1, false, 1)]).toEqual([{ k: 1, debut: 4 }, { k: 2, debut: 10 }]); // prettier-ignore
    expect([placeApres(q, 1, 0), placeApres(q, 1, 1)]).toEqual([1, 0]);
  });
});

describe('ce qui se dit sur la ligne HARMONY', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    dit.taire();
    vi.useRealTimers();
  });
  it('une suite attend que le mot d’avant soit lu, et se dit une fois', () => {
    dit.dire('VERSE HAS ITS OWN');
    dit.ensuite('NOT ON IPHONE YET', () => true);
    expect(dit.mot).toBe('VERSE HAS ITS OWN');
    // Un autre geste d'ici là : son mot d'abord, elle attend encore.
    vi.advanceTimersByTime(3000);
    dit.dire('DROP HAS ITS OWN');
    vi.advanceTimersByTime(5000);
    expect(dit.mot).toBe('DROP HAS ITS OWN');
    vi.advanceTimersByTime(1100);
    expect(dit.mot).toBe('NOT ON IPHONE YET');
    vi.advanceTimersByTime(6100);
    expect(dit.mot).toBe(null);
  });
  it('défaite entre-temps, elle ne se dit pas ; sans rien avant elle, tout de suite', () => {
    let vrai = true;
    dit.dire('VERSE HAS ITS OWN');
    dit.ensuite('NOT ON IPHONE YET', () => vrai);
    vrai = false;
    vi.advanceTimersByTime(6100);
    expect(dit.mot).toBe(null);
    dit.ensuite('NOT ON IPHONE YET', () => true);
    expect(dit.mot).toBe('NOT ON IPHONE YET');
  });
});

describe('la teinte des accords', () => {
  it('celle du bras qui les joue, où qu’il soit ; sans lui, aucune : jamais celle d’un autre', async () => {
    const teinte = async (...sortes: readonly ('accords' | 'basse' | 'melodie')[]): Promise<unknown> => {
      let p: Projet = { ...projetNeuf('Essai') };
      for (const t of [...p.places]) p = appliquer(p, { op: 'retirer_piste', tranche: t }).projet;
      for (const sorte of sortes) p = appliquer(p, { op: 'ajouter_piste', sorte }).projet;
      expect(await atelier.ouvrirImporte(p)).toBe(true);
      return teinteDesAccords();
    };
    expect(await teinte('accords', 'basse')).toEqual(couleurDuBras(1));
    expect(await teinte('basse', 'melodie', 'accords')).toEqual(couleurDuBras(3));
    expect(await teinte('basse', 'melodie')).toBe(null);
  });
});

describe('dans COMPOSE', () => {
  let fins: (() => void)[] = [];
  beforeEach(async () => {
    const pont = new FauxPont();
    pont.reponse = 'abandonner';
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('window', Object.assign(globalThis, { atelier: pont }));
    fins = [atelier.brancher(pont), magasin.brancher(pont)];
    pont.demarrer();
    expect(await atelier.ouvrirImporte(morceau([4, 4, 4, 4], [4, 4, 4, 4], 1))).toBe(true);
    bureau.aller('compose');
    compose.montrer(1);
  });
  afterEach(() => {
    compose.accord = null;
    dit.taire();
    bureau.aller('compo');
    for (const f of fins) f();
    vi.unstubAllGlobals();
  });
  const suites = (): number[] => [0, 1, 2, 3].map((s) => suiteDeLaScene(atelier.projet, s));
  const sections = (): (readonly string[])[] => [0, 1, 2, 3].map((s) => entendu(atelier.projet, s));

  it('changer un accord de VERSE : les autres gardent les leurs, l’écran le dit, un « défaire » rend tout', () => {
    const [avant, avantOctets] = [sections(), octets(atelier.projet)];
    accord.ouvrir(2);
    accord.poser(accord.place, 9, 2);
    const apres = sections();
    expect([0, 2, 3].map((s) => apres[s])).toEqual([0, 2, 3].map((s) => avant[s]));
    expect(apres[1]).not.toEqual(avant[1]);
    expect([suites(), dit.mot]).toEqual([[0, 1, 0, 0], 'VERSE HAS ITS OWN CHORDS NOW']);
    // Le deuxième geste reste chez elle.
    accord.poser(accord.place, 4, 1);
    expect(suites()).toEqual([0, 1, 0, 0]);
    atelier.annuler();
    expect(dit.mot).not.toBe(null);
    atelier.annuler();
    expect([octets(atelier.projet), dit.mot]).toEqual([avantOctets, null]);
  });
  it('ALSO IN change les quatre ; rouvrir un accord l’oublie', () => {
    accord.ouvrir(0);
    accord.avec = true;
    accord.poser(accord.place, 7, 1);
    expect([suites(), new Set(sections().map((l) => JSON.stringify(l))).size]).toEqual([[0, 0, 0, 0], 1]);
    accord.ouvrir(1);
    expect(accord.avec).toBe(false);
  });
  it('les lignes : tirer INVERT met la section à part du même geste ; cliquer l’avance', () => {
    const avant = octets(atelier.projet);
    accord.ouvrir(1);
    for (const d of [14, 28, 42]) tirer(lAccordChoisi, 'accord.renversement', d, 7001);
    expect([suites(), valeurDe(atelier.projet, auMorceau('accord.renversement', 17))]).toEqual([[0, 1, 0, 0], 3]);
    // Revenir d'où il est parti rend la valeur.
    tirer(lAccordChoisi, 'accord.renversement', 0, 7001);
    expect(valeurDe(atelier.projet, auMorceau('accord.renversement', 17))).toBe(0);
    atelier.annuler();
    expect(octets(atelier.projet)).toBe(avant);
    bureau.croix = 'accord.voicing';
    cliquer(lAccordChoisi, 'accord.voicing', 7002);
    expect(valeurDe(atelier.projet, auMorceau('accord.voicing', 17))).toBe(1);
    expect(valeurDe(atelier.projet, auMorceau('accord.voicing', 1))).toBe(0);
  });
  it('« + », SPLIT, REMOVE, LINK : chacun chez elle, d’un seul « défaire », et l’accord qu’il laisse est ouvert', () => {
    const avant = octets(atelier.projet);
    for (const [nom, geste, ouvert] of [
      ['+', () => accord.ajouter(ajouter, 7003), 4],
      ['SPLIT', () => (accord.ouvrir(1), accord.refaire(couper)), 2],
      ['REMOVE', () => (accord.ouvrir(2), accord.oter()), 1],
      ['LINK', () => (accord.ouvrir(1), accord.lier()), 2],
    ] as const) {
      geste();
      expect([nom, suites(), compose.accord]).toEqual([nom, [0, 1, 0, 0], ouvert]);
      atelier.annuler();
      expect(octets(atelier.projet), nom).toBe(avant);
      compose.accord = null;
    }
  });
  it('la grille se lit sous les accords de la section qu’on montre : leurs noms, la basse qui les suit, le bras en filigrane', () => {
    const lus = (): unknown[] => {
      const v = ecriture.vue;
      if (v === null) throw new Error('pas de bras');
      return [moment.accords.map((a) => a.nom), notesDesDegres(moment.projet, v, moment.tourVu)(0), moment.derriere];
    };
    bureau.choisir(1);
    reperes.prendre(0);
    for (const [t, k] of [
      [0, 0],
      [1, 0],
    ] as const)
      // prettier-ignore
      atelier.faire({ op: 'regler', adresse: { tranche: t, rang: k, id: 'pas.actif' }, valeur: 1 });
    accord.ouvrir(0);
    accord.poser(0, 9, 1);
    const verse = lus();
    expect(verse[0]).toEqual(['Am']);
    compose.montrer(0);
    const intro = lus();
    expect(intro[0]).toEqual(['C']);
    expect(Number(verse[1]) - Number(intro[1])).toBe(9);
    // En filigrane, do majeur et la mineur n'ont pas les mêmes écarts.
    expect(JSON.stringify(verse[2])).not.toBe(JSON.stringify(intro[2]));
  });
  it('donner les accords d’une section à une autre : elles les partagent, et se le disent', () => {
    accord.ouvrir(0);
    accord.poser(0, 9, 2);
    donner(1, 3);
    expect([suites(), dit.mot]).toEqual([[0, 1, 0, 1], 'DROP PLAYS THE CHORDS OF VERSE']);
    const avant = octets(atelier.projet);
    donner(1, 3);
    expect([octets(atelier.projet), dit.mot]).toEqual([avant, 'VERSE AND DROP ALREADY SHARE THEIR CHORDS']);
    atelier.annuler();
    expect(suites()).toEqual([0, 1, 0, 0]);
  });
  it('un morceau d’avant, où une section prend la suite en son milieu : elle joue ce qu’on entend dans celle qu’on lui donne', async () => {
    // I V vi IV, deux mesures chacun ; INTRO en entend la moitié, VERSE commence sur le troisième.
    expect(await atelier.ouvrirImporte(morceau([8, 8, 8, 8], [4, 8, 8], 0))).toBe(true);
    bureau.aller('compose');
    compose.montrer(1);
    const debut = (s: number): readonly string[] => entendu(atelier.projet, s).slice(0, 16);
    const [intro, drop, tout] = [entendu(atelier.projet, 0), entendu(atelier.projet, 2), octets(atelier.projet)];
    expect(debut(1)).not.toEqual(intro);
    // Elles jouent la même suite, et pas la même chose.
    donner(0, 1);
    expect([debut(1), dit.mot]).toEqual([intro, 'VERSE PLAYS THE CHORDS OF INTRO']);
    atelier.annuler();
    expect(octets(atelier.projet)).toBe(tout);
    // VERSE a les siens, puis prend ceux d'INTRO.
    accord.ouvrir(0);
    accord.poser(0, 6, 2);
    donner(0, 1);
    expect([debut(1), dit.mot]).toEqual([intro, 'VERSE PLAYS THE CHORDS OF INTRO']);
    expect([0, 2].map((s) => entendu(atelier.projet, s))).toEqual([intro, drop]);
    // Encore : c'est déjà fait.
    const fait = octets(atelier.projet);
    donner(0, 1);
    expect([octets(atelier.projet), dit.mot]).toEqual([fait, 'INTRO AND VERSE ALREADY SHARE THEIR CHORDS']);
  });
  it('dans COMPO, rien ne se détache : la suite qu’on entend change partout où elle se joue', () => {
    bureau.aller('compo');
    accord.choisir(1);
    accord.poser(1, 9, 2);
    expect([suites(), new Set(sections().map((l) => JSON.stringify(l))).size]).toEqual([[0, 0, 0, 0], 1]);
    expect(valeurDe(atelier.projet, auMorceau('accord.fondamentale', 1))).toBe(9);
  });
});
