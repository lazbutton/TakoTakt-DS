// Les suites d'accords (S823) : chaque section peut avoir la sienne. Le témoin ne se sert pas de ces lois : il lit dans le
// projet l'accord qu'on entend, comme le moteur (Sequenceur::accord_a et pas_de, moteur/src/sequence/sequenceur.cpp).
import { afterEach, describe, expect, it, vi } from 'vitest';

import { reglage } from '../../src/gen/registre';
import { accordAu } from '../../src/interface/bras/accords';
import { lienDe } from '../../src/interface/bras/chords/lier';
import { quiIraient, transposer } from '../../src/interface/bras/chords/loi';
import { luA } from '../../src/interface/bras/pas/jouee';
import { rec } from '../../src/interface/bras/rec/rec.svelte';
import { prise } from '../../src/interface/bureau/rec/prise.svelte';
import { reprise } from '../../src/interface/bureau/rec/reprendre';
import { Partition } from '../../src/interface/ecrans/pas/partition';
import { rangAuPas } from '../../src/interface/etabli/sections/compose/chords/accords';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { capturer } from '../../src/interface/etat/capture';
import { FauxPont } from '../../src/interface/etat/faux';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { ouSuite, ouSuiteA } from '../../src/interface/etat/suite.svelte';
import {
  accordsDeLaSuite,
  accordsEntendus,
  appliquer,
  auMorceau,
  compiler,
  compilerEcart,
  detacher,
  ecrireProjet,
  etatDImpression,
  faireRepartir,
  Historique,
  joueSonImpression,
  lesPistes,
  lesSections,
  lireProjet,
  lisibleSurIPhone,
  longueurDuMotif,
  MIGRATIONS,
  nombreDAccords,
  oreille,
  pasDe,
  placeDeSuite,
  pourquoiPasImprimer,
  prendreLaSuite,
  projetNeuf,
  rangDAccord,
  SANS_PLUGIN,
  scenesDeLaSuite,
  suiteDeLaScene,
  suiteDuRang,
  suitePourLaDs,
  valeurDe,
  valeurParmi,
  VERSION_PROJET,
  versDs,
  vueDUnTrait,
  type Operation,
  type Projet,
} from '../../src/modele';
import { importe, lireVecteur, projetPlein } from '../../src/modele/essais/exemples';
import { FauxMoteur } from '../../src/modele/essais/faux_moteur';
import { Hasard } from '../../src/modele/essais/hasard';
import type { MessageDuMoteur } from '../../src/pont/api';

const faire = (p: Projet, ...l: readonly (Operation | null)[]): Projet =>
  l.reduce((q, o) => (o === null ? q : appliquer(q, o).projet), p);
const regler = (id: Parameters<typeof auMorceau>[0], valeur: number, rang = 0): Operation => ({
  op: 'regler',
  adresse: auMorceau(id, rang),
  valeur,
});
const enDur = <T>(x: T | null | undefined): T => {
  if (x === undefined || x === null) throw new Error('rien là');
  return x;
};
/** Un morceau : ce que durent ses accords, en temps, et ses sections, en mesures. L'accord k a la fondamentale k. */
function morceau(durees: readonly number[], sections: readonly number[], repart = 0): Projet {
  return faire(
    projetNeuf('suites'),
    regler('morceau.nb_accords', durees.length),
    ...durees.flatMap((d, k) => [regler('accord.duree', d, k), regler('accord.fondamentale', k % 12, k)]),
    regler('morceau.nb_scenes', sections.length),
    ...sections.map((m, k) => regler('scene.cycle', m, k)),
    regler('morceau.repart', repart),
  );
}

/** Ce qu'on entend, temps par temps, section par section : l'accord (sans sa durée), et le pas que lit le premier bras. */
function entendu(p: Projet): string[][] {
  const v = (id: Parameters<typeof auMorceau>[0], rang = 0): number => valeurDe(p, auMorceau(id, rang));
  let debut = 0;
  return Array.from({ length: v('morceau.nb_scenes') }, (_, s) => {
    const suite = v('scene.suite', s);
    const nombre = v(suite === 0 ? 'morceau.nb_accords' : (`morceau.nb_accords_${'abcdefghijklmnop'[suite]}` as 'morceau.nb_accords_b')); // prettier-ignore
    const durees = Array.from({ length: nombre }, (_, k) => v('accord.duree', suite * 16 + k));
    const total = durees.reduce((a, b) => a + b, 0);
    const temps = Array.from({ length: 4 * v('scene.cycle', s) }, (_, t) => {
      let reste = (suite !== 0 || v('morceau.repart') !== 0 ? t : debut + t) % total;
      let k = 0;
      while (reste >= (durees[k] ?? Infinity)) reste -= durees[k++] ?? 0;
      const a = p.morceau.accords[suite * 16 + k] ?? {};
      const dit = Object.entries(a).filter(([id]) => id !== 'accord.duree');
      const motif = 4 * (v('morceau.repart') !== 0 ? t : debut + t);
      const pas = lesPistes(p).map(({ piste }) => motif % longueurDuMotif(piste));
      return `${JSON.stringify(dit)} ${pas.join(' ')}`;
    });
    debut += 4 * v('scene.cycle', s);
    return temps;
  });
}

describe('les adresses', () => {
  it('un rang dit sa suite, et la suite combien elle a d’accords', () => {
    expect([0, 15, 16, 18, 255].map(suiteDuRang)).toEqual([0, 0, 1, 1, 15]);
    expect([rangDAccord(0, 3), rangDAccord(1, 2), rangDAccord(15, 15)]).toEqual([3, 18, 255]);
    const p = faire(projetNeuf('x'), regler('morceau.nb_accords_b', 7), regler('morceau.nb_accords_p', 2));
    expect([0, 1, 2, 15].map((s) => nombreDAccords(p, s))).toEqual([4, 7, 4, 2]);
  });

  it('ajouter, ôter, déplacer un accord ne bouge que sa suite', () => {
    const p = faire(morceau([4, 4, 8], [4, 4]), { op: 'regler', adresse: auMorceau('accord.fondamentale', 16), valeur: 9 }); // prettier-ignore
    const [a, b] = [0, 1].map((s) => (q: Projet) => q.morceau.accords.slice(s * 16, s * 16 + 16));
    const plusEnA = faire(p, { op: 'inserer_accord', rang: 1, accord: { 'accord.fondamentale': 5 } });
    expect(b?.(plusEnA)).toEqual(b?.(p));
    expect([0, 1].map((s) => nombreDAccords(plusEnA, s))).toEqual([4, 4]);
    const plusEnB = faire(p, { op: 'inserer_accord', rang: 17, accord: { 'accord.fondamentale': 5 } });
    expect(a?.(plusEnB)).toEqual(a?.(p));
    expect([0, 1].map((s) => nombreDAccords(plusEnB, s))).toEqual([3, 5]);
    const moinsEnB = faire(plusEnB, { op: 'retirer_accord', rang: 16 });
    expect(a?.(moinsEnB)).toEqual(a?.(p));
    expect(valeurDe(moinsEnB, auMorceau('accord.fondamentale', 16))).toBe(5);
    const range = faire(plusEnB, { op: 'deplacer_accord', de: 16, vers: 17 });
    expect([16, 17].map((k) => valeurDe(range, auMorceau('accord.fondamentale', k)))).toEqual([5, 9]);
    expect(() => faire(p, { op: 'deplacer_accord', de: 1, vers: 17 })).toThrow();
  });
});

describe('détacher', () => {
  it('ne change rien de ce qu’on entend, puis ne change plus qu’elle', () => {
    for (const repart of [0, 1]) {
      const p = morceau([4, 4, 8], [4, 4, 4], repart);
      const q = faire(p, detacher(p, 1));
      expect(entendu(q)).toEqual(entendu(p));
      expect([0, 1, 2].map((s) => suiteDeLaScene(q, s))).toEqual([0, 1, 0]);
      const la = faire(q, regler('accord.fondamentale', 11, 16));
      const [avant, apres] = [entendu(p), entendu(la)];
      expect([apres[0], apres[2]]).toEqual([avant[0], avant[2]]);
      expect(apres[1]).not.toEqual(avant[1]);
    }
  });

  it('une section qui commence au milieu de la suite du morceau garde ses accords à leur place', () => {
    // Trois accords de deux mesures : la deuxième section commence au troisième, la troisième au milieu du deuxième.
    const p = morceau([8, 8, 8], [4, 5, 4]);
    for (const s of [0, 1, 2]) expect(entendu(faire(p, detacher(p, s)))).toEqual(entendu(p));
    expect(accordsEntendus(p, 1).map((x) => x.rang)).toEqual([2, 0, 1]);
    const coupe = accordsEntendus(p, 2);
    expect(coupe.map((x) => [x.rang, x.accord['accord.duree'] ?? 4])).toEqual([[1, 4], [2, 8], [0, 8], [1, 4]]); // prettier-ignore
  });

  it('est déjà seule : rien ; toutes se détachent, et chacune se défait d’un coup', () => {
    const p = morceau(
      [4, 4, 8],
      Array.from({ length: 16 }, () => 4),
    );
    const h = new Historique(p);
    for (let s = 0; s < 16; s++) {
      const o = detacher(h.projet, s);
      if (s === 15) expect(o).toBeNull();
      else h.faire(o ?? { op: 'ensemble', nom: '', operations: [] });
    }
    expect(new Set(Array.from({ length: 16 }, (_, s) => suiteDeLaScene(h.projet, s))).size).toBe(16);
    expect(entendu(h.projet)).toEqual(entendu(p));
    for (let s = 0; s < 15; s++) h.annuler();
    expect(h.projet).toEqual(p);
    expect(detacher(morceau([4], [4]), 0)).toBeNull();
  });

  it('reprend une suite laissée, sans rien en garder', () => {
    const p = morceau([4, 4, 8], [4, 4]);
    let q = faire(p, detacher(p, 1), { op: 'inserer_accord', rang: 19, accord: { 'accord.fondamentale': 9 } });
    for (let s = 2; s < 16; s++) q = faire(q, regler('accord.qualite', 1, rangDAccord(s, 5)));
    q = faire(q, prendreLaSuite(q, 0, 1));
    const r = faire(q, detacher(q, 1));
    expect(suiteDeLaScene(r, 1)).toBe(1);
    expect(r.morceau.accords.slice(16, 32)).toEqual(p.morceau.accords.slice(0, 16));
    expect(entendu(r)).toEqual(entendu(p));
  });

  it('au hasard, mille fois : rien ne bouge, sauf un accord coupé quand il y en a déjà seize', () => {
    const h = new Hasard(823);
    for (let i = 0; i < 1000; i++) {
      const durees = Array.from({ length: 1 + h.entier(15) }, () => 1 + h.entier(16));
      const sections = Array.from({ length: 2 + h.entier(6) }, () => 1 + h.entier(8));
      let p = morceau(durees, sections, h.entier(2));
      p = faire(p, { op: 'regler', adresse: { tranche: 1, rang: 0, id: 'motif.longueur' }, valeur: 1 + h.entier(64) });
      const avant = entendu(p);
      for (let k = 0; k < 3; k++) p = faire(p, detacher(p, h.entier(sections.length)));
      expect(entendu(p), `${durees.join(' ')} | ${sections.join(' ')}`).toEqual(avant);
    }
  });
});

describe('repartir', () => {
  it('seulement quand rien de ce qu’on entend n’en change', () => {
    expect(faireRepartir(morceau([4, 4, 8], [4, 4]))).not.toBeNull();
    expect(faireRepartir(morceau([4, 4, 8], [4, 4], 1))).toBeNull();
    // La suite d'A dure trois mesures : la deuxième section la prend en son milieu.
    expect(faireRepartir(morceau([4, 4, 4], [4, 4]))).toBeNull();
    const p = morceau([4, 4, 8], [4, 4]);
    const trois: Operation = { op: 'regler', adresse: { tranche: 1, rang: 0, id: 'motif.longueur' }, valeur: 24 };
    expect(faireRepartir(faire(p, trois))).toBeNull();
  });
});

describe('prendre la suite d’une autre', () => {
  it('la partage ; la retoucher les change toutes deux', () => {
    const p = morceau([4, 4, 8], [4, 4, 4]);
    const q = faire(p, detacher(p, 1));
    const r = faire(q, prendreLaSuite(q, 1, 2));
    expect([0, 1].map((s) => scenesDeLaSuite(r, s))).toEqual([[0], [1, 2]]);
    expect(prendreLaSuite(r, 2, 1)).toBeNull();
    expect(prendreLaSuite(r, 0, 3)).toBeNull();
    expect(scenesDeLaSuite(faire(r, detacher(r, 2)), 1)).toEqual([1]);
  });
});

describe('où l’on en est', () => {
  const fins: (() => void)[] = [];
  let pont = new FauxPont();
  /** Ce morceau ouvert, devant un faux moteur. */
  async function ouvrir(p: Projet): Promise<void> {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', () => 0);
    pont = new FauxPont();
    fins.push(atelier.brancher(pont), magasin.brancher(pont));
    pont.demarrer();
    // L'essai d'avant a pu laisser un morceau changé : il ne se garde pas.
    while (atelier.aAnnuler !== null) atelier.annuler();
    expect(await atelier.nouveau(() => Promise.resolve(p))).toBe(true);
  }
  afterEach(() => {
    for (const f of fins.splice(0)) f();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  /** Le moteur dit où l'on en est. */
  const position = (pas: number, scene: number, lecture = 1, scene_suivante = 255): MessageDuMoteur => ({
    type: 'position',
    lecture,
    mesure: Math.floor(pas / 16),
    temps: Math.floor(pas / 4) % 4,
    pas: Math.floor(pas) % 4,
    pas_morceau: pas,
    accord: 0,
    scene,
    scene_suivante,
    mesure_scene: 0,
    tempo: 120,
  });
  const tours = (depuis: number, jusqua: number): MessageDuMoteur => ({ type: 'tours', depuis, jusqua, fills: [], decompte: 0 }); // prettier-ignore

  const jouee = (pas: number, note: number, velocite = 100, tranche = 1): MessageDuMoteur => ({
    type: 'note_jouee',
    tranche,
    note,
    velocite,
    midi: 1,
    lecture: 1,
    pas_morceau: pas,
  });
  /** La fondamentale, la tierce, la quinte et l'octave de l'accord que dit ce rang, telles que les joue la basse. */
  const surLaccord = (p: Projet, rang: number): number[] => {
    const piste = enDur(p.pistes[1]);
    const suite = suiteDuRang(rang);
    const debut = accordsDeLaSuite(p, suite).slice(0, rang - rangDAccord(suite, 0)).reduce((n, a) => n + valeurParmi(a, reglage('accord.duree')), 0); // prettier-ignore
    const part = (degre: number): number =>
      enDur(new Partition(p.morceau, { ...piste, pas: piste.pas.map(() => pasDe({ 'pas.degre': degre })) }, 1, { suite }).notes(4 * debut).notes[0]); // prettier-ignore
    return [0, 1, 2, 4].map(part);
  };
  const degres = (p: Projet): string[] =>
    enDur(p.pistes[1]).pas.flatMap((x, k) =>
      x.reglages['pas.actif'] === 1 ? [`${k}:${valeurParmi(x.reglages, reglage('pas.degre'))}`] : [],
    );

  describe.each([
    ['REC sur l’iPhone', () => rec],
    ['REC sur le Mac', () => prise],
  ])('%s', (_, lequel) => {
    it('dans une section à part : les degrés des accords qu’on y entend, à leur pas', async () => {
      // La section commence à la cinquième mesure, au milieu d'une basse de trois mesures ; ses accords sont à elle.
      let p = faire(morceau([4, 4, 8], [5, 4], 1), {
        op: 'regler',
        adresse: { tranche: 1, rang: 0, id: 'motif.longueur' },
        valeur: 48,
      });
      p = faire(
        p,
        detacher(p, 1),
        regler('accord.fondamentale', 9, 16),
        regler('accord.qualite', 1, 16),
        regler('accord.fondamentale', 5, 17),
      );
      await ouvrir(p);
      const r = lequel();
      fins.push(r.suivre());
      r.basculer();
      pont.dire([tours(5, 9), position(80.1, 1)]);
      const [un, deux] = [surLaccord(p, 16), surLaccord(p, 17)];
      // Quatre notes sous le premier accord, deux sous le second : la même fondamentale n'y est pas la même note. (L'octave d'un
      // accord de trois sons s'écrit « 7 » : le premier degré qui la joue.)
      const notes = [[80, un[0]], [82, un[1]], [85, un[2]], [87, un[3]], [96, deux[0]], [100, deux[1]]] as const; // prettier-ignore
      for (const [pas, n] of notes) pont.dire([position(pas + 0.05, 1), jouee(pas + 0.1, enDur(n)), jouee(pas + 0.9, enDur(n), 0)]); // prettier-ignore
      // La note arrondie à la barre est déjà de la section d'après : son premier accord, son premier pas.
      pont.dire([position(104, 1)]);
      r.fermer();
      expect(degres(atelier.projet)).toEqual(['0:0', '2:1', '5:2', '7:3', '16:0', '20:1']);
      expect(atelier.projet.morceau).toEqual(p.morceau);
      atelier.annuler();
      expect(ecrireProjet(atelier.projet)).toBe(ecrireProjet(p));
    });
  });

  it('une note jouée juste avant la barre est au premier pas de la section qui vient, sous son accord', async () => {
    let p = faire(morceau([4, 4, 8], [4, 4], 1), { op: 'regler', adresse: { tranche: 1, rang: 0, id: 'motif.longueur' }, valeur: 48 }); // prettier-ignore
    p = faire(p, detacher(p, 1), regler('accord.fondamentale', 9, 16));
    await ouvrir(p);
    fins.push(rec.suivre());
    rec.basculer();
    pont.dire([tours(0, 4), position(63.7, 0, 1, 1), jouee(63.8, enDur(surLaccord(p, 16)[2]))]);
    pont.dire([tours(4, 8), position(64.1, 1), position(70, 1)]);
    rec.fermer();
    expect(degres(atelier.projet)).toEqual(['0:2']);
  });

  it('CAPTURE, des deux fenêtres, de même', () => {
    let p = faire(morceau([4, 4, 8], [5, 4], 1), { op: 'regler', adresse: { tranche: 1, rang: 0, id: 'motif.longueur' }, valeur: 48 }); // prettier-ignore
    p = faire(p, detacher(p, 1), regler('accord.fondamentale', 9, 16));
    const ou = (): ReturnType<typeof placeDeSuite> => placeDeSuite(p, 1, 5);
    const notes = surLaccord(p, 16).slice(0, 3).map((note, k) => ({ tranche: 1, note, velocite: 90, debut: 80 + 2 * k, fin: 81 + 2 * k })); // prettier-ignore
    const lues = [
      capturer(p, 1, notes, 90, ou)?.operation,
      reprise(p, 1, notes, { variation: 0, ici: 90, libre: null, ou }),
    ];
    for (const o of lues) expect(degres(faire(p, enDur(o)))).toEqual(['0:0', '2:1', '4:2']);
  });

  it('l’accord, la tête et la tonalité : ce que montre l’écran suit la section', async () => {
    const p = morceau([4, 4, 8], [5, 4], 1);
    await ouvrir(faire(p, detacher(p, 1), regler('accord.fondamentale', 9, 17)));
    pont.dire([tours(5, 9), position(97, 1)]);
    expect(accordAu(atelier.projet, 1, 97)['accord.fondamentale']).toBe(9);
    expect(rangAuPas(atelier.projet, 97)).toBe(17);
    const melodie = faire(atelier.projet, { op: 'regler', adresse: { tranche: 3, rang: 0, id: 'motif.longueur' }, valeur: 64 }); // prettier-ignore
    expect(luA(melodie, 3, enDur(melodie.pistes[3]), 97)).toBe(17);
    // KEY monte toutes les suites ; un morceau d'une seule suite ne touche que la sienne.
    const monte = faire(atelier.projet, transposer(atelier.projet, 2));
    expect([0, 1].flatMap((s) => accordsDeLaSuite(monte, s).map((a) => a['accord.fondamentale'] ?? 0))).toEqual([2, 3, 4, 2, 11, 4]); // prettier-ignore
    const seule = transposer(p, 2);
    const ecrits = seule.op === 'ensemble' ? JSON.stringify(seule.operations) : '';
    expect(ecrits).not.toContain('"rang":16');
  });

  it('une suite se compte du début du morceau pour A, de sa section pour les autres', () => {
    const p = faire(morceau([4, 4, 8], [4, 4, 4]), regler('scene.suite', 1, 1));
    expect(placeDeSuite(p, 0, 4)).toEqual({ suite: 0, depuis: 0, motifs: 0 });
    expect(placeDeSuite(p, 1, 4)).toEqual({ suite: 1, depuis: 384, motifs: 0 });
    const q = faire(p, regler('morceau.repart', 1));
    expect(placeDeSuite(q, 0, 4)).toEqual({ suite: 0, depuis: 384, motifs: 384 });
  });
  it('à l’arrêt : celle de la section d’où l’on repartirait, comptée de zéro', async () => {
    const p = morceau([4, 4, 8], [4, 4, 4]);
    await ouvrir(faire(p, detacher(p, 1)));
    expect(ouSuite()).toEqual({ suite: 0, depuis: 0, motifs: 0 });
    atelier.partirDe(1);
    expect(ouSuite()).toEqual({ suite: 1, depuis: 0, motifs: 0 });
    expect(ouSuiteA(3)).toEqual(ouSuite());
  });
  it('en jouant : celle qu’on entend ; et, à une place passée, celle qui y jouait', async () => {
    const p = morceau([4, 4, 8], [4, 4, 4]);
    await ouvrir(faire(p, detacher(p, 1)));
    const [a, b, la] = [
      { suite: 0, depuis: 0, motifs: 0 },
      { suite: 1, depuis: 384, motifs: 384 },
      { suite: 0, depuis: 768, motifs: 768 },
    ];
    pont.dire([tours(0, 4), position(0, 0)]);
    expect(ouSuite()).toEqual(a);
    pont.dire([tours(4, 8), position(64.2, 1)]);
    expect([ouSuite(), ouSuiteA(63.9), ouSuiteA(64)]).toEqual([b, a, b]);
    // « position » passe la barre avant « tours » : la deuxième section reste la sienne.
    pont.dire([position(128.1, 2), tours(8, 12), position(128.3, 2)]);
    expect([ouSuite(), ouSuiteA(127), ouSuiteA(3)]).toEqual([la, b, a]);
    // À l'arrêt, la prise qu'on vient de finir s'écrit encore ; une lecture neuve repart de rien.
    pont.dire([position(140, 2, 0)]);
    expect(ouSuiteA(127)).toEqual(b);
    pont.dire([tours(0, 65_535), position(0, 1)]);
    expect([ouSuite(), ouSuiteA(0)]).toEqual([{ suite: 1, depuis: 0, motifs: 0 }, { suite: 1, depuis: 0, motifs: 0 }]); // prettier-ignore
  });
});

describe('les lois d’un accord', () => {
  it('dans une suite à part, LINK et ce qui irait bien disent ce qu’ils diraient de la même dans A', () => {
    const p = faire(morceau([4, 4, 8], [4, 4]), { op: 'poser_pas', tranche: 3, rang: 0, pas: [pasDe({ 'pas.actif': 1, 'pas.note': 67, 'pas.duree': 8 })] }); // prettier-ignore
    const q = faire(p, detacher(p, 1));
    // Ce que dit A ne doit plus compter : elle change.
    const r = faire(q, regler('accord.fondamentale', 6, 0), regler('accord.qualite', 8, 1));
    for (const k of [0, 1, 2]) {
      const [a, b] = [lienDe(p, k), lienDe(r, rangDAccord(1, k))];
      expect([b.accord, suiteDuRang(b.suivant), b.suivant % 16]).toEqual([a.accord, 1, a.suivant]);
      expect(quiIraient(r, rangDAccord(1, k))).toEqual(quiIraient(p, k));
      const mieux = oreille.accordQuiIraitMieux(r, rangDAccord(1, k));
      expect(mieux?.accord).toEqual(oreille.accordQuiIraitMieux(p, k)?.accord);
      if (mieux !== null) expect(faire(r, mieux.operation).morceau.accords.slice(0, 16)).toEqual(r.morceau.accords.slice(0, 16)); // prettier-ignore
    }
    expect(oreille.accordQuiIraitMieux(r, rangDAccord(1, 3))).toBeNull();
  });
});

describe('la partition d’une section', () => {
  it('au hasard : l’accord et le pas que lit le témoin ; et la vue d’un trait dit la même chose', () => {
    const h = new Hasard(8230);
    for (let i = 0; i < 200; i++) {
      const durees = Array.from({ length: 1 + h.entier(8) }, () => 1 + h.entier(16));
      const sections = Array.from({ length: 2 + h.entier(5) }, () => 1 + h.entier(6));
      let p = morceau(durees, sections, h.entier(2));
      p = faire(p, { op: 'regler', adresse: { tranche: 2, rang: 0, id: 'motif.longueur' }, valeur: 1 + h.entier(64) });
      for (let k = 0; k < 3; k++) {
        const s = h.entier(sections.length);
        p = faire(p, detacher(p, s));
        p = faire(p, regler('accord.fondamentale', h.entier(12), rangDAccord(suiteDeLaScene(p, s), 0)));
      }
      const [temoin, piste] = [entendu(p), enDur(p.pistes[2])];
      for (const { rang, debut, mesures } of lesSections(p)) {
        const ou = placeDeSuite(p, rang, debut);
        const la = new Partition(p.morceau, piste, 2, ou);
        const vue = vueDUnTrait(p, ou);
        const trait = new Partition(vue.morceau, piste, 2);
        for (let t = 0; t < 4 * mesures; t++) {
          const ici = (4 * debut + t) * 24;
          const a = enDur(p.morceau.accords[la.accordA(ici).rang]);
          const dit = JSON.stringify(Object.entries(a).filter(([id]) => id !== 'accord.duree'));
          expect(`${dit} ${la.rang(ici / 6)}`).toBe(`${enDur(temoin[rang]?.[t]).split(' ')[0]} ${enDur(temoin[rang]?.[t]?.split(' ')[3])}`); // prettier-ignore
          const k = (ici - ou.motifs) / 6;
          expect([trait.accordA(ici - ou.motifs).notes, trait.rang(k)]).toEqual([la.accordA(ici).notes, la.rang(ici / 6)]); // prettier-ignore
        }
      }
    }
    const p = morceau([4, 4, 8], [4, 4]);
    expect(vueDUnTrait(p, placeDeSuite(p, 1, 4))).toBe(p);
  });
});

const versionDe = (p: Projet): number => (JSON.parse(ecrireProjet(p)) as { version: number }).version;
/** Quatre sections, quatre suites de longueurs différentes : INTRO garde celle du morceau. */
function quatreSuites(): Projet {
  let p = faire(
    morceau([8, 4, 4], [4, 4, 2, 8], 1),
    ...['Intro', 'Verse', 'Break', 'Drop'].map((nom, rang): Operation => ({ op: 'nommer', cible: { quoi: 'scene', rang }, nom })), // prettier-ignore
  );
  for (const s of [1, 2, 3]) p = faire(p, detacher(p, s));
  return faire(
    p,
    regler('accord.qualite', 1, rangDAccord(1, 2)),
    { op: 'inserer_accord', rang: rangDAccord(1, 3), accord: { 'accord.fondamentale': 7, 'accord.qualite': 2, 'accord.duree': 8 } }, // prettier-ignore
    { op: 'retirer_accord', rang: rangDAccord(2, 1) },
    { op: 'retirer_accord', rang: rangDAccord(2, 1) },
    { op: 'deplacer_accord', de: rangDAccord(3, 0), vers: rangDAccord(3, 2) },
    regler('accord.renversement', 2, rangDAccord(3, 1)),
  );
}

describe('le fichier', () => {
  it('passe à la version 10 pour ces choses seulement ; défaites, il revient à l’octet près', () => {
    const seules: readonly (readonly [string, Operation])[] = [
      ['une section a sa suite', regler('scene.suite', 1, 1)],
      ['les sections repartent', regler('morceau.repart', 1)],
      ['un accord en P', regler('accord.fondamentale', 3, 255)],
    ];
    for (const depart of [projetNeuf('Neuf'), importe(), projetPlein()]) {
      const avant = ecrireProjet(depart);
      expect(versionDe(depart)).toBeLessThan(9);
      for (const [nom, o] of seules) {
        const h = new Historique(depart);
        h.faire(o);
        expect(versionDe(h.projet), nom).toBe(10);
        expect(lisibleSurIPhone(h.projet), nom).toBe(false);
        expect(lireProjet(ecrireProjet(h.projet)), nom).toEqual(h.projet);
        h.annuler();
        expect(ecrireProjet(h.projet), nom).toBe(avant);
      }
      // Ce que la suite A disait déjà reste où il est, jusqu'à son seizième accord.
      const pleine = faire(depart, regler('morceau.nb_accords', 16), regler('accord.fondamentale', 3, 15));
      expect(versionDe(pleine)).toBe(versionDe(depart));
    }
    expect(VERSION_PROJET).toBe(10);
    expect(MIGRATIONS.get(9)?.({ version: 9, x: 1 })).toEqual({ version: 9, x: 1 });
  });

  it('v10_suites.atelier : quatre sections, quatre suites ; il se relit, se réécrit, et part entier au moteur', () => {
    const p = quatreSuites();
    const texte = lireVecteur('projets/v10_suites.atelier');
    expect(ecrireProjet(p)).toBe(texte);
    const relu = lireProjet(texte);
    expect(entendu(relu)).toEqual(entendu(p));
    expect([0, 1, 2, 3].map((s) => nombreDAccords(relu, s))).toEqual([3, 4, 1, 3]);
    // Ce que tient le moteur, rang par rang, est ce qu'on lit : rechargé d'un trait, ou mené geste à geste.
    const entier = new FauxMoteur('fil gardé').recevoir(compiler(relu));
    const mene = new FauxMoteur('fil gardé').recevoir(compiler(projetNeuf('suites')));
    mene.recevoir(compilerEcart(projetNeuf('suites'), relu));
    for (const m of [entier, mene]) expect(m.etat()).toEqual(new FauxMoteur('fil gardé').recevoir(compiler(p)).etat());
    expect(mene.etat()).toEqual(entier.etat());
  });
});

describe('une boucle imprimée', () => {
  const [BASSE, MELODIE] = [1, 3];
  const suit = (t: number): Operation => ({ op: 'regler', adresse: { tranche: t, rang: 0, id: 'motif.suit' }, valeur: 1 }); // prettier-ignore
  it('ne se fait plus d’un bras qui suit les accords d’une autre suite ; les autres s’impriment encore', () => {
    const p = morceau([4, 4, 8], [4, 4], 1);
    const q = faire(p, detacher(p, 1));
    expect([pourquoiPasImprimer(p, BASSE), pourquoiPasImprimer(q, BASSE)]).toEqual([null, 'suite']);
    // La mélodie écrit ses notes : elle ne lit aucun accord. Ni une basse qui se tait dans cette section.
    expect(pourquoiPasImprimer(q, MELODIE)).toBeNull();
    expect(pourquoiPasImprimer(faire(q, suit(MELODIE)), MELODIE)).toBe('suite');
    expect(pourquoiPasImprimer(faire(q, regler('scene.basse', 0, 1)), BASSE)).toBeNull();
  });
  it('déjà faite, elle ne se joue plus dès qu’une de ses sections se détache', () => {
    const p = lireProjet(lireVecteur('projets/v8_imprime.atelier'));
    const t = enDur(p.places.find((x) => p.pistes[x]?.imprime !== undefined));
    const q = faire(p, regler('morceau.nb_scenes', 2));
    const r = faire(q, detacher(q, 1));
    expect([q, r].map((x) => joueSonImpression(x, t, SANS_PLUGIN))).toEqual([true, false]);
    expect(joueSonImpression(r, t, { manque: () => true, imprimes: [t] })).toBe(false);
    expect(etatDImpression(q, t)).toMatchObject({ perime: false, autresNotes: false });
    expect(etatDImpression(r, t)).toMatchObject({ perime: true, autresNotes: true });
  });
});

describe('vers la DS', () => {
  const fonds = (p: Projet): number[] => (JSON.parse(versDs(p).demande) as { accords: { fond: number }[] }).accords.map((a) => a.fond); // prettier-ignore
  it('la suite que jouent le plus de ses scènes ; ce qui s’en écarte se dit', () => {
    const p = morceau([4, 4, 8], [4, 4, 4]);
    expect([suitePourLaDs(p), versDs(p).morceau]).toEqual([0, []]);
    let q = faire(p, detacher(p, 1));
    // Une suite à part qui dit la même chose : rien ne se perd encore.
    expect(versDs(q).morceau).toEqual([]);
    q = faire(q, regler('accord.fondamentale', 9, 16));
    expect([suitePourLaDs(q), fonds(q), versDs(q).morceau]).toEqual([0, [0, 1, 2], ['accords']]);
    q = faire(q, prendreLaSuite(q, 1, 2));
    expect([suitePourLaDs(q), fonds(q), versDs(q).morceau]).toEqual([1, [9, 1, 2], ['accords']]);
  });
  it('une section qui recommence au milieu d’un motif : la DS, elle, continue', () => {
    const p = morceau([4, 4, 8], [4, 4], 1);
    const trois: Operation = { op: 'regler', adresse: { tranche: 1, rang: 0, id: 'motif.longueur' }, valeur: 24 };
    expect([versDs(p).morceau, versDs(faire(p, trois)).morceau]).toEqual([[], ['repart']]);
  });
});
