// Les suites d'accords (S823) : chaque section peut avoir la sienne. Le témoin ne se sert pas de ces lois : il lit dans le
// projet l'accord qu'on entend, comme le moteur (Sequenceur::accord_a et pas_de, moteur/src/sequence/sequenceur.cpp).
import { afterEach, describe, expect, it, vi } from 'vitest';

import { atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { ouSuite, ouSuiteA } from '../../src/interface/etat/suite.svelte';
import {
  accordsEntendus,
  appliquer,
  auMorceau,
  detacher,
  faireRepartir,
  Historique,
  lesPistes,
  longueurDuMotif,
  nombreDAccords,
  placeDeSuite,
  prendreLaSuite,
  projetNeuf,
  rangDAccord,
  scenesDeLaSuite,
  suiteDeLaScene,
  suiteDuRang,
  valeurDe,
  type Operation,
  type Projet,
} from '../../src/modele';
import { Hasard } from '../../src/modele/essais/hasard';
import type { MessageDuMoteur } from '../../src/pont/api';

const faire = (p: Projet, ...l: readonly (Operation | null)[]): Projet =>
  l.reduce((q, o) => (o === null ? q : appliquer(q, o).projet), p);
const regler = (id: Parameters<typeof auMorceau>[0], valeur: number, rang = 0): Operation => ({
  op: 'regler',
  adresse: auMorceau(id, rang),
  valeur,
});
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
    await atelier.nouveau(() => Promise.resolve(p));
  }
  afterEach(() => {
    for (const f of fins.splice(0)) f();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  /** Le moteur dit où l'on en est. */
  const position = (pas: number, scene: number, lecture = 1): MessageDuMoteur => ({
    type: 'position',
    lecture,
    mesure: Math.floor(pas / 16),
    temps: Math.floor(pas / 4) % 4,
    pas: Math.floor(pas) % 4,
    pas_morceau: pas,
    accord: 0,
    scene,
    scene_suivante: 255,
    mesure_scene: 0,
    tempo: 120,
  });
  const tours = (depuis: number, jusqua: number): MessageDuMoteur => ({ type: 'tours', depuis, jusqua, fills: [], decompte: 0 }); // prettier-ignore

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
