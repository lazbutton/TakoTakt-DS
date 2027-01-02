// Les accords par section, sur l'iPhone et l'iPad (S830), sans écran : on écrit ceux de la section qu'on entend, on sait avec qui
// elle les partage, on lui donne les siens ; un morceau d'avant ne change pas d'un octet. Devant le vrai moteur, aux six tailles :
// essais/app/compose-iphone.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { reglage } from '../../src/gen/registre';
import { casesDesAccords, meneur as meneurDesAccords } from '../../src/interface/bras/chords/cases';
import { mener } from '../../src/interface/bras/pas/mener';
import { casesDeLaScene, meneur as meneurDeLaScene } from '../../src/interface/bras/scenes/cases';
import { ecrite } from '../../src/interface/bras/scenes/ecrire.svelte';
import { sousLeDoigt } from '../../src/interface/bras/sousledoigt.svelte';
import {
  avecQui,
  choisir,
  choisirLaPlace,
  fluteChoisie,
  laSection,
  mettreAPart,
  molettesDeLaFlute,
  nombreDAccords,
  placeChoisie,
  rangChoisi,
  tendre,
} from '../../src/interface/etabli/sections/compose/chords/accords';
import { estLibre } from '../../src/interface/etabli/brique';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import type { Direct } from '../../src/interface/pupitre/pages';
import {
  accordsDeLaSuite,
  appliquer,
  auMorceau,
  detacher,
  ecrireProjet,
  lireProjet,
  projetNeuf,
  suiteDeLaScene,
  valeurDe,
  valeurParmi,
  type Operation,
  type Projet,
} from '../../src/modele';
import type { MessageDuMoteur } from '../../src/pont/api';

const faire = (p: Projet, ...l: readonly (Operation | null)[]): Projet =>
  l.reduce((q, o) => (o === null ? q : appliquer(q, o).projet), p);
const regler = (id: Parameters<typeof auMorceau>[0], valeur: number, rang = 0): Operation => ({
  op: 'regler',
  adresse: auMorceau(id, rang),
  valeur,
});
const NOMS = ['Verse', 'Chorus', 'Drop', 'Outro'] as const;
/** Quatre sections de quatre mesures, qui partagent une suite de trois accords : 4, 4 et 8 temps. */
const DAVANT: Projet = faire(
  projetNeuf('sections'),
  regler('morceau.nb_accords', 3),
  ...[4, 4, 8].flatMap((d, k) => [regler('accord.duree', d, k), regler('accord.fondamentale', 2 * k, k)]),
  regler('morceau.nb_scenes', 4),
  ...NOMS.flatMap((nom, rang): Operation[] => [
    { op: 'nommer', cible: { quoi: 'scene', rang }, nom },
    regler('scene.cycle', 4, rang),
  ]),
);
/** Le même, comme le Mac l'écrit quand chacune a les siens ; le premier accord de chaque suite y est à elle. */
const QUATRE: Projet = [1, 2, 3].reduce(
  (p, s) => faire(p, detacher(p, s), regler('accord.fondamentale', 5 + s, 16 * s)),
  DAVANT,
);

const fins: (() => void)[] = [];
let pont = new FauxPont();
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', () => 0);
});
async function ouvrir(p: Projet): Promise<void> {
  pont = new FauxPont();
  fins.push(atelier.brancher(pont), magasin.brancher(pont));
  pont.demarrer();
  while (atelier.aAnnuler !== null) atelier.annuler();
  expect(await atelier.nouveau(() => Promise.resolve(p))).toBe(true);
  choisirLaPlace(0, { muet: true });
}
afterEach(() => {
  sousLeDoigt.tient = () => false;
  for (const f of fins.splice(0)) f();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
/** Le moteur joue cette section ; chacune fait quatre mesures. */
const entendre = (scene: number, lecture = 1): void =>
  pont.dire([
    { type: 'tours', depuis: 4 * scene, jusqua: 4 * scene + 4, fills: [], decompte: 0 },
    { type: 'position', lecture, mesure: 4 * scene, temps: 0, pas: 0, pas_morceau: 64 * scene, accord: 0, scene, scene_suivante: 255, mesure_scene: 0, tempo: 120 }, // prettier-ignore
  ] as MessageDuMoteur[]);
const octets = (): string => ecrireProjet(atelier.projet);
const fondamentales = (p: Projet, suite: number): number[] =>
  accordsDeLaSuite(p, suite).map((a) => valeurParmi(a, reglage('accord.fondamentale')));

describe('un morceau d’avant', () => {
  it('se regarde, section après section, sans changer d’un octet', async () => {
    await ouvrir(DAVANT);
    const avant = octets();
    for (const s of [0, 1, 2, 3]) {
      entendre(s);
      for (const k of [0, 1, 2]) {
        choisirLaPlace(k, { muet: true });
        expect([rangChoisi(), nombreDAccords(atelier.projet)]).toEqual([k, 3]);
        casesDesAccords(atelier.projet);
      }
      casesDeLaScene(atelier.projet, s);
      expect(laSection(atelier.projet)).toMatchObject({ rang: s, nom: NOMS[s]?.toUpperCase() });
    }
    expect(octets()).toBe(avant);
    expect(JSON.parse(avant)).not.toMatchObject({ version: 10 });
  });
  it('d’une seule section : il n’y a rien à en dire', async () => {
    await ouvrir(faire(DAVANT, regler('morceau.nb_scenes', 1)));
    expect(laSection(atelier.projet)).toBeNull();
    expect(mettreAPart()).toBe(false);
  });
});

describe('la section qu’on entend', () => {
  it('dit avec qui elle partage : leurs noms s’ils tiennent, sinon combien', async () => {
    await ouvrir(DAVANT);
    entendre(1);
    const s = laSection(atelier.projet);
    if (s === null) throw new Error('une section');
    expect(avecQui(s, () => true)).toBe('ALSO IN VERSE · DROP · OUTRO');
    expect(avecQui(s, (dit) => dit.length < 20)).toBe('ALSO IN 3 OTHERS');
    expect(avecQui({ ...s, avec: ['BREAKDOWN'] }, (dit) => dit.length < 16)).toBe('ALSO IN 1 OTHER');
    expect(avecQui(s, (dit) => dit.length < 12)).toBe('+ 3 OTHERS');
    expect(avecQui({ ...s, avec: ['DROP'] }, (dit) => dit.length < 8)).toBe('+ DROP');
    expect(avecQui(s, () => false)).toBe('+ 3');
    expect(avecQui({ ...s, avec: [] }, () => false)).toBe('ONLY HERE');
  });

  it('quatre suites : chacune se lit, se change et revient, sans toucher aux autres', async () => {
    const lu = lireProjet(ecrireProjet(QUATRE));
    await ouvrir(lu);
    const avant = octets();
    for (const s of [0, 1, 2, 3]) {
      entendre(s);
      choisirLaPlace(1, { muet: true });
      expect([rangChoisi(), laSection(atelier.projet)?.avec]).toEqual([16 * s + 1, []]);
      // La flûte montre les siens, et se compte depuis son premier pas.
      const d = { pas: 64 * s + 20 } as unknown as Direct;
      const flute = fluteChoisie(-1);
      expect(flute.etat(atelier.projet, d)['v']).toEqual([2, 2, 0, 0]);
      if (s > 0) expect(flute.pas?.(atelier.projet, d)).toBe(20);
      const [, racine] = molettesDeLaFlute();
      if (racine === undefined || !estLibre(racine)) throw new Error('ROOT');
      racine.toucher?.(false, 9000 + s);
      for (const t of [0, 1, 2, 3])
        expect([t, fondamentales(atelier.projet, t)]).toEqual([t, t === s ? fondamentales(lu, t).with(1, 3) : fondamentales(lu, t)]); // prettier-ignore
      // Écrit, relu : le même. Défait : celui d'avant.
      expect(ecrireProjet(lireProjet(octets()))).toBe(octets());
      atelier.annuler();
      expect(octets()).toBe(avant);
    }
  });

  it('OWN CHORDS : une copie à elle, l’accord choisi le reste, un seul « défaire »', async () => {
    // Trois mesures, puis la section : elle prend la suite A (quatre mesures) en son milieu, dans le troisième accord.
    await ouvrir(faire(DAVANT, regler('scene.cycle', 3, 0)));
    const avant = octets();
    entendre(1);
    choisir(0, { muet: true });
    expect(mettreAPart()).toBe(true);
    const p = atelier.projet;
    expect([suiteDeLaScene(p, 0), suiteDeLaScene(p, 1), suiteDeLaScene(p, 2)]).toEqual([0, 1, 0]);
    expect(fondamentales(p, 1)).toEqual([4, 0, 2, 4]);
    // Celui qu'on réglait, le premier d'A, est le deuxième de sa copie.
    expect([rangChoisi(), valeurDe(p, auMorceau('accord.fondamentale', rangChoisi()))]).toEqual([17, 0]);
    expect(laSection(p)?.avec).toEqual([]);
    expect(mettreAPart()).toBe(false);
    atelier.annuler();
    expect(octets()).toBe(avant);
  });

  it('un geste finit où il a commencé, même si la section change sous le doigt', async () => {
    await ouvrir(QUATRE);
    const [dA, dB] = [fondamentales(QUATRE, 0), fondamentales(QUATRE, 1)];
    // L'iPad : la corde qu'on tire.
    entendre(0);
    tendre(1, 7001);
    entendre(1);
    tendre(0, 7001);
    expect(fondamentales(atelier.projet, 1)).toEqual(dB);
    atelier.annuler();
    expect(fondamentales(atelier.projet, 0)).toEqual(dA);
    // L'iPhone : INVERT, tenu, puis levé.
    sousLeDoigt.tient = (n) => n === 7002;
    entendre(0);
    mener(meneurDesAccords(), 7002, 'accord.renversement', 0.2);
    entendre(1);
    mener(meneurDesAccords(), 7002, 'accord.renversement', 0.5);
    sousLeDoigt.finir();
    const renversement = (rang: number): number => atelier.valeur(auMorceau('accord.renversement', rang));
    expect([renversement(0) > 0, renversement(16)]).toEqual([true, 0]);
  });

  it('une section qui a moins d’accords : celui qu’on règle est l’un des siens', async () => {
    await ouvrir(faire(QUATRE, { op: 'retirer_accord', rang: 18 }, { op: 'retirer_accord', rang: 17 }));
    entendre(0);
    choisirLaPlace(2, { muet: true });
    entendre(1);
    expect([placeChoisie(), rangChoisi()]).toEqual([0, 16]);
    entendre(0);
    expect(rangChoisi()).toBe(2);
  });
});

describe('la feuille d’une scène', () => {
  const accords = (k: number) => {
    const m = casesDeLaScene(atelier.projet, k).find((x) => x.id === 'scene.suite');
    if (m === undefined) throw new Error('la case des accords');
    return m;
  };
  it('CHORDS dit le numéro de la suite, et n’a rien à choisir dans un morceau d’une section', async () => {
    await ouvrir(QUATRE);
    expect([0, 1, 2, 3].map((k) => [accords(k).dit, accords(k).choix])).toEqual([['1', 4], ['2', 4], ['3', 4], ['4', 4]]); // prettier-ignore
    await ouvrir(faire(DAVANT, regler('morceau.nb_scenes', 1)));
    expect([accords(0).dit, accords(0).vain]).toEqual(['1', true]);
  });
  it('menée au bout, elle a les siens ; revenue, rien n’est écrit', async () => {
    await ouvrir(DAVANT);
    const avant = octets();
    ecrite.scene = 2;
    expect([accords(2).choix, accords(2).place]).toEqual([2, 0]);
    sousLeDoigt.tient = (n) => n === 7003;
    mener(meneurDeLaScene, 7003, 'scene.suite', 1);
    expect([suiteDeLaScene(atelier.essai ?? atelier.projet, 2), octets() === avant]).toEqual([1, true]);
    mener(meneurDeLaScene, 7003, 'scene.suite', 0);
    sousLeDoigt.finir();
    expect(octets()).toBe(avant);
    mener(meneurDeLaScene, 7003, 'scene.suite', 1);
    sousLeDoigt.finir();
    expect([suiteDeLaScene(atelier.projet, 2), fondamentales(atelier.projet, 1)]).toEqual([1, [0, 2, 4]]);
    // Ramenée : elle joue de nouveau ceux des autres.
    const o = accords(2).ecrire(0);
    if (o !== null) atelier.faire(o);
    expect(suiteDeLaScene(atelier.projet, 2)).toBe(0);
    atelier.annuler();
    atelier.annuler();
    expect(octets()).toBe(avant);
  });
});
