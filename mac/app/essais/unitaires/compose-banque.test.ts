// La banque de COMPOSE sans écran (S809) : les huit mots, les étoiles, les derniers pris ; ce qu'on mesure d'un son à soi.
import { describe, expect, it } from 'vitest';

import { Gardes, RECENTS_MAX } from '../../src/interface/bureau/banque/gardes.svelte';
import { chercher, MOTS, sesMots, type Rayon } from '../../src/interface/bureau/banque/liste';
import { BRAS, DEPART_TRAMES, laNote, mesurer } from '../../src/interface/bureau/banque/mesurer';
import { CLE_MESURES, Mesures } from '../../src/interface/bureau/banque/mesures.svelte';
import { entreesDe, type Entree } from '../../src/interface/ecrans/sonotheque/catalogue';
import type { Rangement } from '../../src/interface/ecrans/sonotheque/miens';
import { INDEX, lireUsine } from '../../src/interface/ecrans/sonotheque/sources';
import { sonotheque } from '../../src/interface/ecrans/sonotheque/sonotheque.svelte';
import { impulsionsDuBras, pourquoiPasImprimer, valeurDe } from '../../src/modele';

const SONS = entreesDe(INDEX, []).filter((e) => e.son.famille !== 'kits');
const ids = (l: readonly Entree[]): string[] => l.map((e) => e.son.id);
const TOUS: Rayon = { quoi: 'tous' };
const memoire = (): Rangement & { readonly m: Map<string, string> } => {
  const m = new Map<string, string>();
  return { m, getItem: (c) => m.get(c) ?? null, setItem: (c, v) => void m.set(c, v) };
};

describe('les huit mots', () => {
  it('chacun trouve des sons, et rien que ceux qui l’ont ; à deux, ceux qui ont les deux', () => {
    expect(new Set(MOTS).size).toBe(8);
    for (const c of MOTS) {
      const l = chercher(SONS, TOUS, '', { caracteres: [c] });
      expect(ids(l), c).toEqual(ids(SONS.filter((e) => e.son.caracteres.includes(c))));
      expect(l.length, c).toBeGreaterThan(5);
    }
    const deux = chercher(SONS, TOUS, '', { caracteres: ['doux', 'large'] });
    expect(deux.length).toBeGreaterThan(0);
    for (const e of deux) expect(e.son.caracteres).toEqual(expect.arrayContaining(['doux', 'large']));
  });
  it('comptent aussi dans une famille, et pendant qu’on tape', () => {
    const l = chercher(SONS, { quoi: 'famille', famille: 'basses' }, '', { caracteres: ['sombre'] });
    expect(l.length).toBeGreaterThan(2);
    for (const e of l) expect([e.son.famille, e.son.caracteres.includes('sombre')]).toEqual(['basses', true]);
    const t = chercher(SONS, TOUS, 'bass', { caracteres: ['sombre'] });
    expect(t.length).toBeGreaterThan(0);
    for (const e of t) expect(e.son.caracteres).toContain('sombre');
  });
  it('un son de l’app se dit en deux mots au plus', () => {
    for (const e of SONS) expect([1, 2], e.son.id).toContain(sesMots(e).length);
  });
});

describe('FAVORITES et RECENT', () => {
  const [a, b, c] = ids(SONS.slice(3, 6)) as [string, string, string];
  it('les étoiles dans l’ordre de la liste, les derniers pris du plus récent au plus vieux', () => {
    const choisis = { favoris: [c, a], recents: [b, a, c, 'nappes/parti'] };
    expect(ids(chercher(SONS, { quoi: 'favoris' }, '', choisis))).toEqual([a, c]);
    expect(ids(chercher(SONS, { quoi: 'recents' }, '', choisis))).toEqual([b, a, c]);
  });
  it('se gardent dans l’app ; prendre deux fois le même n’en fait qu’un', () => {
    const r = memoire();
    const g = new Gardes(r);
    g.basculer(a);
    g.basculer(b);
    g.basculer(a);
    for (const id of [a, b, c, a]) g.noter(id);
    const relu = new Gardes(r);
    expect([relu.favoris, relu.recents]).toEqual([[b], [a, c, b]]);
    for (let i = 0; i < 40; i++) g.noter(`nappes/${i}`);
    expect(new Gardes(r).recents).toHaveLength(RECENTS_MAX);
  });
  it('un son à soi effacé emporte son étoile ; un son de l’app que cette version n’a pas la garde', () => {
    const r = memoire();
    const g = new Gardes(r);
    for (const id of ['miens/un', 'miens/deux', 'nappes/parti']) {
      g.basculer(id);
      g.noter(id);
    }
    g.ranger(['miens/deux']);
    const relu = new Gardes(r);
    expect(relu.favoris).toEqual(['miens/deux', 'nappes/parti']);
    expect(relu.recents).toEqual(['nappes/parti', 'miens/deux']);
  });
  it('un stockage abîmé ou plein ne casse rien', () => {
    const g = new Gardes({
      getItem: () => '{"pas": "une liste"',
      setItem: () => {
        throw new Error('plein');
      },
    });
    g.basculer(a);
    expect(g.estFavori(a)).toBe(true);
  });
});

describe('mesurer un son à soi', () => {
  /** Huit secondes en deux voies : un la de 440 Hz qui part à sa place, à ce volume-là au fil du temps (en secondes). */
  const boucle = (volume: (t: number) => number): Int16Array => {
    const x = new Int16Array(2 * 384_000);
    for (let i = 0; i < 384_000; i++) {
      const t = ((i - DEPART_TRAMES + 384_000) % 384_000) / 48_000;
      const v = Math.round(20_000 * volume(t) * Math.sin(2 * Math.PI * 440 * t));
      x[2 * i] = v;
      x[2 * i + 1] = v;
    }
    return x;
  };
  it('sa durée et sa forme, à une tranche de huit millisecondes près', () => {
    const court = mesurer(boucle((t) => (t < 0.4 ? 1 : 0)));
    expect(court?.duree).toBe(400);
    expect(court?.forme.slice(0, 8).every((v) => v >= 99)).toBe(true);
    expect(court?.forme.slice(9).every((v) => v === 0)).toBe(true);
    // Une descente de 30 dB en une seconde.
    const long = mesurer(boucle((t) => 10 ** (-1.5 * t)));
    expect(Math.abs((long?.duree ?? 0) - 1000)).toBeLessThanOrEqual(16);
    expect(long?.forme).toHaveLength(44);
    expect(mesurer(new Int16Array(2 * 384_000))).toBeNull();
  });
  it('la note qu’il joue : la sienne, une seconde, à 120, dans une boucle qui s’imprime', async () => {
    const e = SONS.find((x) => x.son.famille === 'basses');
    const son = await lireUsine(e?.son.id ?? '');
    const p = laNote(son);
    expect(valeurDe(p, { tranche: BRAS, rang: 2, id: 'pas.note' })).toBe(son.note);
    expect(p.pistes[BRAS]?.pas.filter((x) => Object.keys(x.reglages).length > 0)).toHaveLength(1);
    expect([impulsionsDuBras(p, BRAS), pourquoiPasImprimer(p, BRAS)]).toEqual([384, null]);
  });

  const mien = (id: string): Entree => ({
    son: { id, nom: 'Mine', famille: 'basses', caracteres: [], description: '', ds: '', pousseDe: '', forme: [], mesures: null }, // prettier-ignore
    pousse: null,
    origine: 'miens',
  });
  const MESURE = { duree: 640, forme: Array.from({ length: 44 }, (_, k) => 100 - k) };
  it('se fait une fois, se garde, et s’en va avec lui ; un échec se redemande', async () => {
    const r = memoire();
    const usine = SONS[0]?.son.id ?? '';
    let fois = 0;
    const m = new Mesures(r, () => Promise.resolve(fois++ === 0 ? null : MESURE));
    // Un son de l'app dit les siennes : rien à rendre.
    await m.demander(SONS[0] as Entree);
    expect([fois, m.de(SONS[0] as Entree)?.duree]).toEqual([0, SONS[0]?.son.mesures?.duree]);
    // Sous un identifiant que la sonothèque sait lire.
    const e = mien(usine);
    await sonotheque.fichier(usine);
    await m.demander(e);
    expect([fois, m.de(e)]).toEqual([1, null]);
    await Promise.all([m.demander(e), m.demander(e)]);
    await m.demander(e);
    expect([fois, new Mesures(r).de(e)]).toEqual([2, MESURE]);
    m.ranger([]);
    expect([m.de(e), r.m.get(CLE_MESURES)]).toEqual([null, '{}']);
  });
});
