// La ligne de COMPOSE et ce qu'elle propose (S827), sans fenêtre : les vrais états de l'app devant un faux moteur, et les vraies
// zones, dessinées sur une fausse toile qui garde leurs mots. Devant le moteur : essais/app/compose-ligne.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { zonesDuKit } from '../../src/interface/bureau/compo/zones-kit';
import { carte } from '../../src/interface/bureau/compose/carte/etat.svelte';
import { menuDeLaSection } from '../../src/interface/bureau/compose/carte/gestes.svelte';
import { piece as laCarte } from '../../src/interface/bureau/compose/carte/piece';
import { compose } from '../../src/interface/bureau/compose/etat.svelte';
import { arrangement } from '../../src/interface/bureau/compose/ligne/arranger.svelte';
import { piece as laLigne } from '../../src/interface/bureau/compose/ligne/piece';
import { tirage } from '../../src/interface/bureau/compose/ligne/tirage.svelte';
import { ouvert } from '../../src/interface/bureau/compose/ligne/vue.svelte';
import { placeDeCompose, type PlaceDeCompose } from '../../src/interface/bureau/compose/place';
import { bureau } from '../../src/interface/bureau/etat.svelte';
import type { Actes, Contexte, Zone } from '../../src/interface/bureau/page';
import { mettreEnPlace } from '../../src/interface/bureau/place';
import { ToileDuMac } from '../../src/interface/bureau/toile';
import { laScene } from '../../src/interface/bras/scenes/jeu.svelte';
import { annulation } from '../../src/interface/etabli/defaire';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { appliquer, attraper, BATTERIE, caseDuBras, ecrireProjet, estUneBoucle, lesSections, TRANCHES_DE_PISTE, versBase64, type Operation, type Projet } from '../../src/modele'; // prettier-ignore
import type { MessageDuMoteur } from '../../src/pont/api';
import { morceauDesSections } from '../app/morceau-des-sections';

// --- La fausse toile -----------------------------------------------------------------------------------------------------

interface Mot {
  readonly s: string;
  /** Sa place dans sa zone, en unités. */
  readonly x: number;
  readonly l: number;
}
function toile(): { readonly E: ToileDuMac; readonly mots: Mot[] } {
  const rien = (): undefined => undefined;
  const etat: Record<string, unknown> = { measureText: () => ({ width: 20 }) };
  const c = new Proxy(etat, { get: (e, k) => Reflect.get(e, k) ?? rien, set: (e, k, v) => Reflect.set(e, k, v) });
  const canvas = { width: 1440, height: 900, getContext: () => c, addEventListener: rien };
  const E = new ToileDuMac(canvas as unknown as HTMLCanvasElement);
  const mots: Mot[] = [];
  type Vue = { z: number; ox: number; textes: { s: string; x: number; l: number }[]; finir(): unknown };
  const { crayon } = E as unknown as { crayon: Vue };
  const finir = crayon.finir.bind(crayon);
  crayon.finir = () => {
    for (const m of crayon.textes)
      if (m.s.trim() !== '') mots.push({ s: m.s, x: crayon.ox + m.x * crayon.z, l: m.l * crayon.z - crayon.z });
    return finir();
  };
  return { E, mots };
}
/** Les mots que trace cette zone, et ce qui s'y touche. */
function dessiner(z: Zone): { readonly mots: readonly Mot[]; readonly cibles: readonly Actes[] } {
  const { E, mots } = toile();
  const cibles: Actes[] = [];
  const X: Contexte = {
    E,
    place: mettreEnPlace(1440, 900, { bras: false, droite: true, bas: 54, debout: true }),
    cible: (_x, _y, _l, _h, a) => void cibles.push(a),
    dans: (_x, _y, faire) => faire(X),
    joue: false,
    pas: 0,
    pasEntier: 0,
    niveau: () => 0,
    age: () => null,
  };
  z.dessiner(X, z.l, z.h);
  return { mots, cibles };
}
const place = (banque = false): PlaceDeCompose =>
  placeDeCompose({ x: 16, y: 44, l: 652, h: 490 }, { s: 1.23, bras: atelier.places.length, kit: false, partage: 0, etage: 'notes', banque }); // prettier-ignore
const ditPar = (zones: readonly Zone[], nom: string): string => {
  const z = zones.find((x) => x.nom === nom);
  if (z === undefined) throw new Error(`pas de zone « ${nom} » : ${zones.map((x) => x.nom).join(', ')}`);
  return dessiner(z)
    .mots.map((m) => m.s)
    .join(' | ');
};

const BOUCLE = {
  mesures: 2,
  mesure: 0,
  tempo: 120,
  frequence: 48_000,
  canaux: 1,
  gain: 0,
  tranches: Array.from({ length: 8 }, () => versBase64(new Uint8Array(64))),
} as const;

// --- Le morceau ----------------------------------------------------------------------------------------------------------

const [INTRO, VERSE, BREAK, DROP] = [0, 1, 2, 3] as const;
const [BASSE, ARPEGE] = [1, 2] as const;
const octets = (): string => ecrireProjet(atelier.projet);
async function ouvrir(p: Projet = morceauDesSections(4, 5)): Promise<void> {
  expect(await atelier.ouvrirImporte(p)).toBe(true);
  // L'arrêt qu'ouvrir demande part maintenant, pas au milieu de ce qu'on va jouer.
  magasin.presser();
  bureau.aller('compose');
}
function montrer(section: number, tranche: number): void {
  compose.montrer(section);
  bureau.choisir(tranche);
}
let pont: FauxPont;
let fins: (() => void)[] = [];
beforeEach(() => {
  pont = new FauxPont();
  pont.reponse = 'abandonner';
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('window', Object.assign(globalThis, { atelier: pont, addEventListener: () => undefined }));
  fins = [atelier.brancher(pont), magasin.brancher(pont)];
  pont.demarrer();
});
afterEach(() => {
  arrangement.rendre();
  tirage.revenir();
  ouvert.fermer();
  for (const f of fins) f();
  vi.unstubAllGlobals();
});

// --- ARRANGE ---------------------------------------------------------------------------------------------------------------

/** Ce que joue chaque bras dans cette section, sa lettre comprise. */
const ceQuiJoue = (p: Projet, s: number): unknown => p.places.map((t) => caseDuBras(p, s, t));
const auClicDroit = (k: number): void => {
  const l = menuDeLaSection(k, { x: 0, l: 80, w: 76 })();
  const arranger = l.find((x) => x.mot === 'ARRANGE');
  if (arranger === undefined) throw new Error('pas d’ARRANGE au clic droit');
  arranger.faire();
};

describe('ARRANGE au clic droit', () => {
  it('part de la section qu’on a touchée, pas de celle qu’on montre ; la carte et la ligne disent laquelle', async () => {
    await ouvrir();
    const p = atelier.projet;
    montrer(DROP, BASSE);
    const [verse, drop] = [ceQuiJoue(p, VERSE), ceQuiJoue(p, DROP)];
    expect(verse).not.toEqual(drop);
    auClicDroit(VERSE);
    const propose = carte.propose?.projet ?? p;
    expect(lesSections(propose).map((s) => s.nom)).toEqual(['INTRO', 'BUILD', 'DROP', 'BREAK', 'OUTRO']);
    expect(ceQuiJoue(propose, 2)).toEqual(verse);
    expect(arrangement.tient?.retire).toEqual([INTRO, BREAK, DROP]);
    expect(ditPar(laCarte.zones(place()), 'carte, d’où')).toBe('FROM VERSE');
    expect(ditPar(laLigne.zones(place()), 'la ligne')).toContain('FROM VERSE');
    // Gardée, c'est elle qu'on regarde.
    carte.propose?.garder();
    expect([compose.section, ceQuiJoue(atelier.projet, compose.section)]).toEqual([2, verse]);
  });
  it('le mot de la carte, lui, part de celle qu’on montre', async () => {
    await ouvrir();
    montrer(DROP, BASSE);
    const z = laCarte.zones(place()).find((x) => x.nom === 'carte, les noms');
    if (z === undefined) throw new Error('les noms');
    const g = { x: 0, y: 0, dx: 0, dy: 0, maj: false, alt: false, cmd: false, numero: 1, sens: null };
    dessiner(z)
      .cibles.find((c) => c.nom === 'ARRANGE')
      ?.faire?.(g as never);
    expect(arrangement.tient?.retire).toEqual([INTRO, VERSE, BREAK]);
  });
});

describe('⌘Z pendant qu’ARRANGE attend', () => {
  it('rend la proposition et rien d’autre ; le geste d’avant attend le coup suivant', async () => {
    await ouvrir();
    montrer(VERSE, BASSE);
    const depart = octets();
    const o: Operation = {
      op: 'poser_pas',
      tranche: BASSE,
      rang: 1,
      pas: [{ reglages: { 'pas.actif': 1 }, verrous: {} }],
    };
    atelier.faire(o);
    const ecrit = octets();
    expect(ecrit).not.toBe(depart);
    arrangement.demander();
    expect([annulation.aDefaire, annulation.aRefaire]).toEqual([true, false]);
    annulation.defaire();
    expect([arrangement.tient, carte.propose]).toEqual([null, null]);
    expect(octets()).toBe(ecrit);
    annulation.defaire();
    expect(octets()).toBe(depart);
    // « Refaire » attend aussi qu'on l'ait gardée ou rendue.
    arrangement.demander();
    expect([annulation.aDefaire, annulation.aRefaire]).toEqual([true, false]);
    annulation.refaire();
    expect(octets()).toBe(depart);
    annulation.defaire();
    annulation.refaire();
    expect(octets()).toBe(ecrit);
  });
});

describe('ce qui règle le bras entier le dit', () => {
  const PARTOUT = 'IN EVERY SECTION';

  it('PATTERN : la ligne le dit tant qu’il est ouvert, et lui aussi, même sous la banque', async () => {
    await ouvrir();
    for (const t of [BASSE, ARPEGE, BATTERIE]) {
      montrer(VERSE, t);
      expect(ditPar(laLigne.zones(place()), 'la ligne')).not.toContain(PARTOUT);
      ouvert.basculer('motif');
      expect(ditPar(laLigne.zones(place()), 'la ligne')).toContain(PARTOUT);
      for (const banque of [false, true])
        expect(ditPar(laLigne.zones(place(banque)), 'la ligne, le motif')).toContain(PARTOUT);
      ouvert.fermer();
    }
  });

  it('ENERGY et FILL EVERY d’un kit : dans COMPOSE seulement', async () => {
    await ouvrir();
    montrer(VERSE, BATTERIE);
    for (const l of [652, 374]) {
      const dit = (): string => ditPar(zonesDuKit({ x: 0, y: 0, l, h: 200 }), 'l’énergie');
      expect(dit()).toMatch(l > 400 ? /IN EVERY SECTION/ : /EVERY \| SECTION/);
      // Il ne touche pas le mot d'à côté, même sous la banque.
      const z = zonesDuKit({ x: 0, y: 0, l, h: 200 }).find((x) => x.nom === 'l’énergie');
      if (z === undefined) throw new Error('l’énergie');
      const { mots } = dessiner(z);
      const [a, b] = [/WRITE/, /SECTION$/].map((m) => mots.find((x) => m.test(x.s)));
      expect((b?.x ?? 0) - ((a?.x ?? 0) + (a?.l ?? 0))).toBeGreaterThan(8);
      bureau.aller('compo');
      expect(dit()).not.toMatch(/SECTION/);
      bureau.aller('compose');
      montrer(VERSE, BATTERIE);
    }
  });

  it('CATCH sur une boucle : avant qu’on le touche, et quand on l’a touché sous la banque', async () => {
    const p = morceauDesSections(4, 5);
    await ouvrir(appliquer(p, attraper(p, BOUCLE)).projet);
    const t = atelier.places.find((x) => estUneBoucle(atelier.projet, x));
    if (t === undefined) throw new Error('pas de boucle');
    montrer(VERSE, t);
    expect(ditPar(laLigne.zones(place()), 'la ligne')).toContain('CATCH · EVERY SECTION');
    const z = laLigne.zones(place(true)).find((x) => x.nom === 'la ligne');
    if (z === undefined) throw new Error('la ligne');
    dessiner(z)
      .cibles.find((c) => c.nom === 'la ligne, CATCH')
      ?.faire?.({} as never);
    expect(ditPar(laLigne.zones(place(true)), 'la ligne')).toContain(PARTOUT);
    // Un autre bras : ce mot ne parlait pas de lui.
    bureau.choisir(BASSE);
    expect(ditPar(laLigne.zones(place(true)), 'la ligne')).not.toContain(PARTOUT);
  });

  it('une seule section, ou un bras qui ne joue que là : rien de plus à dire', async () => {
    await ouvrir(morceauDesSections(1, 5));
    montrer(0, BASSE);
    ouvert.basculer('motif');
    expect(ditPar(laLigne.zones(place()), 'la ligne')).not.toContain(PARTOUT);
    expect(ditPar(laLigne.zones(place()), 'la ligne, le motif')).not.toContain(PARTOUT);
  });
});

describe('un bras lancé à la main dans LIVE', () => {
  const AUCUNE = 255;
  /** Le moteur joue cette section ; ce bras, lancé à la main, y joue la lettre C. */
  const jouer = async (section: number, ...tenus: readonly number[]): Promise<void> => {
    const rien = TRANCHES_DE_PISTE.map(() => 0);
    const messages = [
      {
        type: 'jouent',
        pistes: Array.from({ length: 11 }, (_, t) =>
          tenus.includes(t) || caseDuBras(atelier.projet, section, t)?.joue === true ? 1 : 0,
        ),
        futs: Array.from({ length: 8 }, () => 1),
      },
      { type: 'tours', depuis: 0, jusqua: 65_535, tours: [] },
      { type: 'position', lecture: 1, mesure: 1, temps: 0, pas: 0, pas_morceau: 16, accord: 0, scene: section, scene_suivante: AUCUNE, mesure_scene: 1, tempo: 124 }, // prettier-ignore
      { type: 'deroule', lecture: 1, fini: 0, scene: section, mesure: 1, mesures: 16, pas_scene: 0, suivante: AUCUNE, demandee: 0, reste: 4 }, // prettier-ignore
      { type: 'variations', jouent: TRANCHES_DE_PISTE.map((t) => (tenus.includes(t) ? 2 : 0)), attendent: rien.map(() => AUCUNE), mesures: rien }, // prettier-ignore
    ];
    pont.dire(messages as unknown as MessageDuMoteur[]);
    await Promise.resolve();
    expect([atelier.joue, laScene()]).toEqual([true, section]);
    depuis = pont.envoyes.length;
    // (Une lettre qu'on vient d'écrire ne compte pas : le moteur ne l'a pas encore dite.)
    vi.spyOn(performance, 'now').mockReturnValue((heure += 10_000));
  };
  const rendus = async (): Promise<number[]> => {
    magasin.presser();
    await Promise.resolve();
    expect(atelier.joue).toBe(true);
    const neufs = pont.envoyes.slice(depuis);
    depuis += neufs.length;
    return neufs.flatMap((m) => (m.type === 'piste_case' ? [m.tranche] : []));
  };
  let heure = 1e6;
  /** Combien de messages étaient partis avant ce qu'on juge. */
  let depuis = 0;
  afterEach(() => vi.restoreAllMocks());

  it('VARY et le dé, gardés : il revient à sa section, à la mesure ; proposer ou rendre ne lui dit rien', async () => {
    await ouvrir();
    montrer(VERSE, BASSE);
    await jouer(VERSE, BASSE, ARPEGE);
    for (const sorte of ['vary', 'rythme'] as const) {
      tirage.demander(sorte);
      tirage.revenir();
      expect(await rendus()).toEqual([]);
    }
    tirage.demander('vary');
    tirage.garder();
    // L'arpège, lui, reste à la main.
    expect(await rendus()).toEqual([BASSE]);
  });

  it('le dé d’une section rend les bras qu’il récrit, ceux-là seulement ; des effets, aucun', async () => {
    await ouvrir();
    montrer(VERSE, BASSE);
    await jouer(VERSE, BASSE, ARPEGE, BATTERIE);
    tirage.demander('effets');
    await vi.waitFor(() => expect(tirage.tient).not.toBeNull());
    tirage.garder();
    expect(await rendus()).toEqual([]);
    atelier.annuler();
    tirage.demander('section');
    const [avant, apres] = [atelier.projet, atelier.essai];
    const recrits = [BASSE, ARPEGE, BATTERIE].filter((t) => avant.pistes[t] !== apres?.pistes[t]);
    tirage.garder();
    expect((await rendus()).toSorted()).toEqual(recrits);
  });

  it('ARRANGE, gardé : tous ceux qu’une main tenait reviennent à ce que disent les sections', async () => {
    await ouvrir();
    montrer(VERSE, BASSE);
    await jouer(VERSE, BASSE, ARPEGE);
    arrangement.demander();
    expect(await rendus()).toEqual([]);
    arrangement.garder();
    expect((await rendus()).toSorted()).toEqual([BASSE, ARPEGE]);
  });
});
