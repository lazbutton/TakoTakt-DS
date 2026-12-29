// SOUND sur l'établi (S420 à S422), sans fenêtre : le ciel de PICK contre son dessin, ce que porte chaque étape, le son
// d'avant, les pages de noms.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { sonotheque } from '../../src/interface/ecrans/sonotheque/sonotheque.svelte';
import {
  auCiel,
  CIEL,
  CONSTELLATIONS,
  etoileSous,
  PLACES_DU_CIEL,
  sonsDe,
} from '../../src/interface/etabli/sections/sound/ciel';
import { ETAPES, etapeDe, touchee, type IdEtape } from '../../src/interface/etabli/sections/sound/etapes';
import { pagesDeNoms } from '../../src/interface/etabli/sections/sound/etapes/pick/noms';
import { LeSonDAvant } from '../../src/interface/etabli/sections/sound/garde.svelte';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { ECRANS } from '../../src/interface/pupitre/ecrans/tous.js';
import { ETABLI_PICK, ETAPES_DU_SON } from '../../src/interface/textes/etabli-sound';
import { reglage, type IdReglage } from '../../src/gen/registre';
import { appliquer, chargerSon, type Operation, type Projet, type Sorte } from '../../src/modele';
import { laDemoReprise } from '../app/parcours';

const DESSIN = readFileSync(
  join(import.meta.dirname, '..', '..', 'src', 'interface', 'pupitre', 'ecrans', 'ciel.js'),
  'utf8',
);

describe('le ciel de PICK', () => {
  it('ses places sont celles du dessin, famille par famille, et ses familles portent les mêmes noms', () => {
    const table = DESSIN.slice(DESSIN.indexOf('const CIEL = {'), DESSIN.indexOf('const paires'));
    const lignes = [...table.matchAll(/^ {2}([A-Z]+): (\[.*?\]),? *\/\//gm)];
    expect(lignes.map((l) => l[1])).toEqual(ETABLI_PICK.familles.map((f) => f.toUpperCase()));
    expect(ECRANS['ciel']?.FICHE.molettes[0]?.choix).toEqual(ETABLI_PICK.familles.map((f) => f.toUpperCase()));
    const lues = lignes.map((l) =>
      [...(l[2] ?? '').matchAll(/\[(\d+), (\d+)\]/g)].map((m) => [Number(m[1]), Number(m[2])]),
    );
    expect(PLACES_DU_CIEL).toEqual(lues);
    expect(CONSTELLATIONS).toHaveLength(9);
    for (const p of PLACES_DU_CIEL.flat()) expect(p[1] > CIEL.haut - 1 && p[1] < CIEL.bas).toBe(true);
  });

  it('on touche l’étoile la plus proche, sur la page de douze qu’on voit ; le vide n’en est pas une', () => {
    const [x, y] = PLACES_DU_CIEL[2]?.[5] ?? [0, 0];
    expect(etoileSous(2, 0, 30, x, y)).toBe(5);
    expect(etoileSous(2, 0, 30, x + 1, y - 1)).toBe(5);
    // La seconde page de douze, puis la dernière, qui n'a que six sons, étalés sur les douze places.
    expect(etoileSous(2, 14, 30, x, y)).toBe(17);
    const [a, b] = PLACES_DU_CIEL[2]?.[11] ?? [0, 0];
    expect(etoileSous(2, 25, 30, a, b)).toBe(29);
    expect(etoileSous(2, 0, 30, 5, 44)).toBeNull();
    // Une famille d'un seul son : l'autre étoile du dessin ne mène à rien.
    const [c, d] = PLACES_DU_CIEL[0]?.[11] ?? [0, 0];
    expect(etoileSous(0, 0, 1, c, d)).toBeNull();
  });

  it('chaque son de la sonothèque a sa place, et le dessin compte autant de sons qu’elle', () => {
    const p = laDemoReprise();
    for (const [f, famille] of CONSTELLATIONS.entries()) {
      const sons = sonsDe(famille);
      expect(sons.length, famille).toBeGreaterThan(2);
      expect(auCiel(p, 0).sons[f]).toBe(sons.length);
    }
    const ou = auCiel(p, 0);
    expect(sonsDe(CONSTELLATIONS[ou.famille] ?? '')[ou.rang]?.son.id).toBe(sonotheque.deLaPiste(p, 0)?.son.id);
  });
});

describe('les étapes', () => {
  const regler = (id: IdReglage, valeur: number, rang = 0, tranche = 0): Operation => ({
    op: 'regler',
    adresse: { tranche, rang, id },
    valeur,
  });
  const apres = (p: Projet, o: Operation): Projet => appliquer(p, o).projet;
  const touchees = (p: Projet, q: Projet, sorte: 'inst' | 'kit', tranche: number): IdEtape[] => {
    const [a, b] = [p.pistes[tranche], q.pistes[tranche]];
    return a === undefined || b === undefined ? [] : ETAPES[sorte].filter((e) => touchee(e, a, b));
  };

  it('un kit n’a pas de « pick » : sa première étape est KIT ; une étape inconnue vaut la première', () => {
    expect(etapeDe('inst', 'pick')).toBe('pick');
    expect(etapeDe('kit', 'pick')).toBe('kit');
    expect(etapeDe('inst', 'hit')).toBe('pick');
    expect(Object.keys(ETAPES_DU_SON).sort()).toEqual([...new Set([...ETAPES.inst, ...ETAPES.kit])].sort());
  });

  it.each([
    ['osc2.demi_tons', 7, 0, ['source']],
    ['melange.osc1', 13, 0, ['source']],
    ['melange.mode', 2, 0, ['source']],
    ['filtre2.reso', 41, 0, ['tone']],
    ['filtre1.type', 5, 0, ['tone']],
    ['melange.bruit', 33, 0, ['tone']],
    ['macro.valeur', 71, 6, ['tone']],
    ['env_mod.declin', 777, 0, ['shape']],
    ['melange.jeu', 2, 0, ['shape']],
    ['ampli.velocite', 11, 0, ['shape']],
    ['lfo3.forme', 3, 0, ['motion']],
    ['tranche.volume', -20, 0, []],
    ['motif.octave', 1, 0, []],
  ] as const)('%s ne touche que son étape', (id, valeur, rang, attendues) => {
    const p = laDemoReprise();
    expect(touchees(p, apres(p, regler(id, valeur, rang)), 'inst', 0)).toEqual(attendues);
  });
  it.each([
    ['fut_corps.accord', 90, ['hit']],
    ['fut_couleur.volume', 33, ['kit']],
    ['fut_echantillon.fin', 50, ['sample']],
    ['motif.energie', 80, ['feel']],
  ] as const)('d’un kit, %s ne touche que son étape', (id, valeur, attendues) => {
    const p = laDemoReprise();
    expect(touchees(p, apres(p, regler(id, valeur, 0, 4)), 'kit', 4)).toEqual(attendues);
  });
});

describe('le son d’avant', () => {
  beforeEach(async () => {
    await atelier.nouveau(() => Promise.resolve(laDemoReprise()));
  });

  it('suit chaque piste par l’origine de son son : en changer note le nouveau, l’annuler retrouve l’ancien', async () => {
    const avant = new LeSonDAvant();
    const ouvert = atelier.projet;
    avant.suivre(ouvert, true);
    expect(avant.change(0)).toBe(false);
    atelier.regler({ tranche: 0, rang: 0, id: 'filtre1.coupure' }, 300);
    avant.suivre(atelier.projet, false);
    expect([avant.change(0), avant.touche('tone', 0), avant.touche('source', 0), avant.change(1)]).toEqual([
      true,
      true,
      false,
      false,
    ]);
    // Un autre son : il est son propre repère.
    const e = sonsDe('claviers')[3];
    if (e === undefined) throw new Error('pas de quatrième clavier');
    const fichier = await sonotheque.fichier(e.son.id);
    if (fichier === null) throw new Error('illisible');
    atelier.faire(chargerSon(atelier.projet, 0, e.son.id, fichier));
    avant.suivre(atelier.projet, false);
    expect(avant.change(0)).toBe(false);
    // Annulé, le son d'avant revient, retouché comme il l'était, avec son repère à lui.
    atelier.annuler();
    expect(avant.change(0)).toBe(true);
    expect(avant.de(atelier.projet, 0)).toBe(ouvert);
    atelier.annuler();
    expect(avant.change(0)).toBe(false);
    // Le volume de la piste n'est pas le son.
    atelier.regler({ tranche: 0, rang: 0, id: 'tranche.volume' }, -9);
    expect(avant.change(0)).toBe(false);
  });
});

describe('le son d’avant d’un bras qui change de type', () => {
  let avant: LeSonDAvant;
  const retoucher = (tranche: number): void => {
    const id = atelier.estUnKit(tranche) ? 'fut_corps.accord' : 'filtre1.coupure';
    // Jamais au bout de sa course : la même valeur ne changerait rien.
    const la = { tranche, rang: 0, id } as const;
    atelier.regler(la, atelier.valeur(la) === 60 ? 70 : 60);
  };
  /** Ce que fait la page après chaque changement. */
  const suivre = (): void => avant.suivre(atelier.projet, false);
  const devenir = (tranche: number, sorte: Sorte): void => {
    atelier.faire({ op: 'changer_sorte', tranche, sorte });
    suivre();
  };
  const passer = (ms: number): Promise<unknown> => vi.advanceTimersByTimeAsync(ms);
  /** Tient COMPARE, « pendant » les trente millisecondes où la piste se tait ; rend si le son d'avant s'est entendu. */
  async function comparer(pendant: () => void = () => undefined): Promise<boolean> {
    avant.comparer(true);
    await passer(10);
    pendant();
    await passer(200);
    const entendu = atelier.essai !== null;
    avant.comparer(false);
    await passer(200);
    expect(atelier.essai).toBeNull();
    return entendu;
  }
  const rejets: unknown[] = [];
  const rejeter = (e: unknown): void => void rejets.push(e);

  beforeEach(async () => {
    await atelier.nouveau(() => Promise.resolve(laDemoReprise()));
    vi.useFakeTimers();
    // Sans moteur, rien ne s'essaie : ici, il répond.
    vi.spyOn(magasin, 'envoyer').mockReturnValue(true);
    rejets.length = 0;
    process.on('unhandledRejection', rejeter);
    avant = new LeSonDAvant();
    avant.suivre(atelier.projet, true);
    atelier.choisirPiste(0);
  });
  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    // Un geste raté se dit au tour d'après.
    await new Promise((ok) => setTimeout(ok, 0));
    process.off('unhandledRejection', rejeter);
    expect(rejets).toEqual([]);
  });

  it('un instrument devenu un kit, puis l’inverse : le repère repart de là, et COMPARE rend le son d’alors', async () => {
    retoucher(0);
    expect(await comparer()).toBe(true);
    for (const sorte of ['batterie', 'melodie', 'basse'] as const) {
      devenir(0, sorte);
      expect([sorte, avant.change(0)]).toEqual([sorte, false]);
      const pris = atelier.projet;
      retoucher(0);
      suivre();
      expect([sorte, avant.change(0), avant.de(atelier.projet, 0) === pris]).toEqual([sorte, true, true]);
      expect([sorte, await comparer()]).toEqual([sorte, true]);
    }
  });
  it('annulé, refait : jamais le son d’un autre type, même avant que la page n’ait suivi', async () => {
    retoucher(0);
    suivre();
    atelier.faire({ op: 'changer_sorte', tranche: 0, sorte: 'batterie' });
    // La page n'a pas encore suivi : on ne connaît pas de son d'avant à ce kit, plutôt que celui d'un instrument.
    expect([avant.de(atelier.projet, 0), avant.change(0)]).toEqual([null, false]);
    expect(await comparer()).toBe(false);
    suivre();
    retoucher(0);
    for (const geste of ['annuler', 'annuler', 'refaire', 'refaire'] as const) {
      atelier[geste]();
      expect(() => avant.change(0)).not.toThrow();
      await comparer();
      suivre();
      await comparer();
    }
  });
  it('changé, ôté ou quitté pendant que la piste se tait : COMPARE et le retour au son d’avant ne font rien', async () => {
    const partir: Readonly<Record<string, () => void>> = {
      'devenu un kit': () => atelier.faire({ op: 'changer_sorte', tranche: 0, sorte: 'batterie' }),
      ôté: () => atelier.faire({ op: 'retirer_piste', tranche: 0 }),
      quitté: () => atelier.choisirPiste(1),
    };
    for (const [quoi, geste] of Object.entries(partir)) {
      await atelier.nouveau(() => Promise.resolve(laDemoReprise()));
      avant.suivre(atelier.projet, true);
      atelier.choisirPiste(0);
      retoucher(0);
      expect([quoi, await comparer(geste)]).toEqual([quoi, false]);

      await atelier.nouveau(() => Promise.resolve(laDemoReprise()));
      avant.suivre(atelier.projet, true);
      atelier.choisirPiste(0);
      retoucher(0);
      const fini = avant.revenir();
      await passer(10);
      geste();
      const la = atelier.projet;
      await passer(200);
      await fini;
      expect([quoi, atelier.projet === la]).toEqual([quoi, true]);
    }
  });
});

describe('la sourdine', () => {
  const VOLUME = reglage('tranche.volume');
  /** Ce qui part au moteur, dans l'ordre : le fader de la piste 0, ou le changement. */
  let partis: (number | string)[] = [];
  beforeEach(async () => {
    await atelier.nouveau(() => Promise.resolve(laDemoReprise()));
    atelier.regler({ tranche: 0, rang: 0, id: 'tranche.volume' }, -7);
    partis = [];
    vi.useFakeTimers();
    vi.spyOn(magasin, 'envoyer').mockImplementation((...l) => {
      for (const m of l) if (m.type === 'reglage' && m.id === VOLUME.code) partis.push(m.valeur);
      return true;
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  const change = (nom: string) => (): void => void partis.push(nom);

  it('le fader descend avant, reste en bas pendant, et revient où il était ; le morceau n’en sait rien', async () => {
    const avant = atelier.projet;
    const fini = atelier.enSourdine(0, change('un'));
    expect(partis).toEqual([VOLUME.min]);
    await vi.advanceTimersByTimeAsync(29);
    expect(partis).toEqual([VOLUME.min]);
    await vi.advanceTimersByTimeAsync(1);
    expect(partis).toEqual([VOLUME.min, 'un', VOLUME.min]);
    await vi.advanceTimersByTimeAsync(40);
    await fini;
    expect(partis).toEqual([VOLUME.min, 'un', VOLUME.min, -7]);
    expect(atelier.projet).toBe(avant);
  });
  it('deux changements qui se suivent : une seule descente, une seule remontée, après le second ; un échec la fait remonter aussi', async () => {
    void atelier.enSourdine(0, change('un'));
    await vi.advanceTimersByTimeAsync(10);
    void atelier.enSourdine(0, change('deux'));
    await vi.advanceTimersByTimeAsync(200);
    expect(partis[0]).toBe(VOLUME.min);
    expect(partis.filter((x) => x !== VOLUME.min)).toEqual(['un', 'deux', -7]);
    partis = [];
    const rate = atelier.enSourdine(0, () => Promise.reject(new Error('illisible')));
    const vu = expect(rate).rejects.toThrow('illisible');
    await vi.advanceTimersByTimeAsync(200);
    await vu;
    expect(partis.at(-1)).toBe(-7);
  });
});

describe('ALL NAMES', () => {
  it('rien ne défile : au-delà d’une page, la dernière ligne porte leurs numéros', () => {
    expect(pagesDeNoms(12, 4, 250, 44)).toMatchObject({ parPage: 20, pages: 1 });
    expect(pagesDeNoms(37, 4, 250, 44)).toMatchObject({ parPage: 16, pages: 3 });
    for (const h of [156, 250, 300, 520]) {
      for (const n of [1, 20, 37, 90]) {
        const m = pagesDeNoms(n, 4, h, 44);
        expect(m.rang).toBeGreaterThanOrEqual(44);
        expect(m.pages * m.parPage).toBeGreaterThanOrEqual(n);
        expect((m.parPage / 4 + (m.pages > 1 ? 1 : 0)) * m.rang).toBeLessThanOrEqual(h);
      }
    }
  });
});
