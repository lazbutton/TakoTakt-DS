// Les boutons d'un plugin dans l'app (S640), devant un faux pont : prendre un bouton avec la valeur qu'il a, suivre ce qu'on
// tourne dans sa fenêtre, lire sa liste, dire ses valeurs en clair. Le format et les messages : src/modele/boutons.test.ts ; le
// moteur : moteur/essais/plugins/boutons.cpp.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PluginBouton } from '../../src/gen/protocole';
import { reglage } from '../../src/gen/registre';
import { cibleDe, groupes } from '../../src/interface/ecrans/pas/verrous';
import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { busDe, deBase64, idDeLaPlace, pluginDe, valeurDe } from '../../src/modele';
import type { MessageDeLInterface, MessageDuMoteur } from '../../src/pont/api';
import { cleDeTelemetrie } from '../../src/principal/telemetrie';
import { FausseHorloge } from './horloge';
import { etatDuGain, GAIN, gainDe } from './plugin-gain';

const [CUTOFF, MODE] = [4_026_531_839, 7];
const bouton = (n: number, nom: string, valeur: number, de: Partial<PluginBouton> = {}): PluginBouton => ({
  bouton: n,
  nom,
  unite: '',
  defaut: 0.5,
  crans: 0,
  valeur,
  ...de,
});
const AUCUNE = 255;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  vi.stubGlobal('requestAnimationFrame', () => 1);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** L'app devant un faux moteur, le plugin d'essai posé dans le premier emplacement de la première piste. */
async function monter() {
  const h = new FausseHorloge();
  const pont = new FauxPont();
  const m = new Magasin(h);
  const a = new Atelier(m);
  a.brancher(pont);
  m.brancher(pont);
  await Promise.resolve();
  pont.demarrer();
  const partis = (): MessageDeLInterface[] => {
    h.avancer(50);
    return pont.lots
      .splice(0)
      .flatMap((l) => l.lot)
      .filter((x) => x.type.startsWith('plugin') || x.type.startsWith('reglage'));
  };
  const dire = (...lot: MessageDuMoteur[]): void => pont.dire(lot);
  const etat = (gain: number): void =>
    dire({ type: 'plugin_etat_dit', tranche: 0, emplacement: 0, id: GAIN.id, etat: deBase64(etatDuGain(gain)) });
  const valeur = (n: number, v: number, texte = ''): void =>
    dire({ type: 'plugin_valeur', tranche: 0, emplacement: 0, id: GAIN.id, bouton: n, valeur: v, texte });
  const tourne = (n: number, v: number, place = AUCUNE, geste = 1, id: string = GAIN.id): void =>
    dire({
      type: 'plugin_tourne',
      tranche: 0,
      emplacement: 0,
      id,
      place,
      geste,
      texte: `${v}`,
      ...bouton(n, n === CUTOFF ? 'Cutoff' : 'Mode', v),
    });
  const place = (k: number): number => valeurDe(a.projet, { tranche: 0, rang: 0, id: idDeLaPlace(k) });
  /** Ce bouton est à cette place, à cette valeur. */
  const prendre = async (n: number, nom: string, v: number, ou?: number): Promise<boolean> => {
    const fait = a.plugins.tenir(0, 0, { bouton: n, nom }, ou);
    valeur(n, v);
    return fait;
  };
  a.plugins.poser(0, 0, { ...GAIN, version: '1', genres: 'Fx', chemin: '' });
  dire({ type: 'plugin_dit', tranche: 0, emplacement: 0, ...GAIN, presence: 1, retard: 64, pourquoi: '' });
  etat(0.5);
  partis();
  return { a, partis, dire, etat, valeur, tourne, place, prendre };
}

describe('prendre un bouton', () => {
  it('à la première place libre, avec la valeur que le plugin a ; une annulation le rend', async () => {
    const { a, partis, prendre, place } = await monter();
    const fait = prendre(CUTOFF, 'Cutoff', 0.25);
    expect(partis()).toEqual([{ type: 'plugin_valeur_lire', tranche: 0, emplacement: 0, bouton: CUTOFF, valeur: -1 }]);
    expect(await fait).toBe(true);
    expect(partis()).toEqual([
      { type: 'plugin_tenir', tranche: 0, emplacement: 0, places: [{ place: 0, bouton: CUTOFF, valeur: 0.25 }] },
      { type: 'reglage', tranche: 0, rang: 0, id: reglage('plugin.bouton1').code, valeur: 0.25 },
    ]);
    expect([pluginDe(a.projet, 0, 0)?.boutons, place(0)]).toEqual([[{ bouton: CUTOFF, nom: 'Cutoff' }], 0.25]);
    expect(await prendre(MODE, 'Mode', 1)).toBe(true);
    expect(pluginDe(a.projet, 0, 0)?.boutons?.[1]?.bouton).toBe(MODE);
    a.annuler();
    expect([pluginDe(a.projet, 0, 0)?.boutons?.length, place(1)]).toEqual([1, 0]);
  });

  it('déjà tenu, sans réponse, l’effet parti entre-temps, les huit prises : rien ne change', async () => {
    const { a, prendre, valeur } = await monter();
    await prendre(CUTOFF, 'Cutoff', 0.25);
    const avant = a.projet;
    expect(await prendre(CUTOFF, 'Cutoff', 0.3, 4)).toBe(false);
    const muet = a.plugins.tenir(0, 0, { bouton: MODE, nom: 'Mode' });
    vi.advanceTimersByTime(2000);
    expect([await muet, a.projet === avant]).toEqual([false, true]);
    expect(await a.plugins.tenir(0, 3, { bouton: MODE, nom: 'Mode' })).toBe(false);
    for (let k = 1; k < 8; k++) expect(await prendre(100 + k, `B${k}`, 0)).toBe(true);
    expect(await prendre(MODE, 'Mode', 0)).toBe(false);
    const parti = a.plugins.tenir(0, 0, { bouton: MODE, nom: 'Mode' }, 2);
    a.faire({ op: 'poser_effet', tranche: 0, emplacement: 0, effet: null });
    valeur(MODE, 1);
    expect(await parti).toBe(false);
  });

  it('lâché, son état se relit : ce qu’il valait n’était qu’au réglage de sa place', async () => {
    const { a, partis, prendre, etat } = await monter();
    await prendre(CUTOFF, 'Cutoff', 0.25);
    a.regler({ tranche: 0, rang: 0, id: 'plugin.bouton1' }, 0.8);
    partis();
    a.plugins.lacher(0, 0, 0);
    expect(partis().map((x) => x.type)).toEqual(['plugin_tenir', 'reglage', 'plugin_etat_lire']);
    etat(0.8);
    expect([pluginDe(a.projet, 0, 0)?.boutons, gainDe(pluginDe(a.projet, 0, 0)?.etat ?? '')]).toEqual([undefined, 0.8]);
    a.plugins.lacher(0, 0, 0);
    expect(partis()).toEqual([]);
  });
});

describe('ce qu’on tourne dans sa fenêtre', () => {
  it('va au morceau sans repartir au moteur ; avec l’état qui le suit, une seule annulation', async () => {
    const { a, partis, prendre, tourne, etat, place, dire } = await monter();
    await prendre(CUTOFF, 'Cutoff', 0.25);
    vi.advanceTimersByTime(1000);
    partis();
    for (const v of [0.3, 0.4, 0.5]) {
      tourne(CUTOFF, v, 0);
      vi.advanceTimersByTime(33);
    }
    dire({ type: 'plugin_change', tranche: 0, emplacement: 0 });
    expect(partis().map((x) => x.type)).toEqual(['plugin_etat_lire']);
    etat(0.9);
    expect([place(0), gainDe(pluginDe(a.projet, 0, 0)?.etat ?? '')]).toEqual([0.5, 0.9]);
    expect(a.plugins.touche(0, 0)).toMatchObject({
      bouton: CUTOFF,
      nom: 'Cutoff',
      valeur: 0.5,
      texte: '0.5',
      place: 0,
    });
    a.annuler();
    expect([place(0), gainDe(pluginDe(a.projet, 0, 0)?.etat ?? '')]).toEqual([0.25, 0.5]);
    expect(partis().map((x) => x.type)).toEqual(['plugin_etat', 'reglage']);
  });

  it('pendant une prise (REC), il en est, comme tout le reste : une seule annulation', async () => {
    const { a, partis, prendre, tourne, place } = await monter();
    await prendre(CUTOFF, 'Cutoff', 0.25);
    vi.advanceTimersByTime(1000);
    partis();
    const melange = { tranche: 0, rang: 0, id: 'plugin.melange' } as const;
    const avant = a.projet;
    const fermer = a.ouvrirUnePrise({ avantDeFaire: () => undefined, defaite: () => undefined });
    a.regler(melange, 60);
    tourne(CUTOFF, 0.75, 0, 1);
    a.regler(melange, 40);
    fermer();
    expect([place(0), valeurDe(a.projet, melange)]).toEqual([0.75, 40]);
    a.annuler();
    expect(a.projet).toEqual(avant);
  });

  it('pas tenu, il ne change rien au morceau, mais se montre ; ce que le plugin change seul n’est pas un geste', async () => {
    const { a, prendre, tourne, place } = await monter();
    await prendre(CUTOFF, 'Cutoff', 0.25);
    vi.advanceTimersByTime(1000);
    const avant = a.projet;
    tourne(MODE, 0.7);
    expect([a.projet === avant, a.plugins.touche(0, 0)]).toMatchObject([true, { bouton: MODE, place: null }]);
    tourne(CUTOFF, 0.6, 0, 0);
    expect([place(0), a.plugins.touche(0, 0)?.bouton]).toEqual([0.6, MODE]);
    // Un autre plugin, une autre place : ce message n'est plus pour nous.
    tourne(CUTOFF, 0.1, 0, 1, 'F'.repeat(32));
    tourne(CUTOFF, 0.1, 3);
    expect(place(0)).toBe(0.6);
  });

  it('réglé ici à l’instant : ce que le moteur en disait était peut-être en route, on le lui redemande', async () => {
    const { a, partis, prendre, tourne, valeur, place } = await monter();
    await prendre(CUTOFF, 'Cutoff', 0.25);
    vi.advanceTimersByTime(1000);
    a.regler({ tranche: 0, rang: 0, id: 'plugin.bouton1' }, 0.8);
    partis();
    tourne(CUTOFF, 0.3, 0);
    expect([place(0), partis()]).toEqual([
      0.8,
      [{ type: 'plugin_valeur_lire', tranche: 0, emplacement: 0, bouton: CUTOFF, valeur: -1 }],
    ]);
    // Le moteur en est bien à ce qu'on lui a dit : rien. S'il en était ailleurs, une main y serait.
    valeur(CUTOFF, 0.8);
    expect(place(0)).toBe(0.8);
    tourne(CUTOFF, 0.35, 0);
    valeur(CUTOFF, 0.4);
    expect(place(0)).toBe(0.4);
  });
});

describe('ce que l’écran en lit', () => {
  it('les huit places : ce que dit le morceau, complété par le moteur ; un bouton que le plugin n’a plus', async () => {
    const { a, dire, prendre } = await monter();
    await prendre(CUTOFF, 'Cutoff', 0.25);
    await prendre(MODE, 'Mode', 1, 3);
    const places = () => a.plugins.places(0, 0, busDe(a.projet, 0)?.effets[0]);
    expect(places()).toHaveLength(8);
    expect([places()[0], places()[1]]).toEqual([
      { place: 0, bouton: CUTOFF, nom: 'Cutoff', valeur: 0.25, la: undefined, unite: '', defaut: 0, crans: 0 },
      null,
    ]);
    dire({
      type: 'plugin_places',
      tranche: 0,
      emplacement: 0,
      id: GAIN.id,
      places: [
        { place: 0, la: 1, bouton: CUTOFF, nom: 'Frequency', unite: 'Hz', defaut: 0.5, crans: 0 },
        { place: 3, la: 0, bouton: MODE, nom: '', unite: '', defaut: 0, crans: 0 },
      ],
    });
    expect(places()[0]).toMatchObject({ nom: 'Frequency', unite: 'Hz', la: true, defaut: 0.5 });
    expect(places()[3]).toMatchObject({ nom: 'Mode', la: false, valeur: 1 });
    expect(a.plugins.places(0, 1, null)).toEqual([]);
  });

  it('la liste, par morceaux ; les valeurs en clair ; l’effet déplacé les emmène', async () => {
    const { a, partis, dire, valeur } = await monter();
    const morceau = (debut: number, faits: number, boutons: PluginBouton[], id: string = GAIN.id): void =>
      dire({ type: 'plugin_boutons', tranche: 0, emplacement: 0, id, debut, faits, total: 3, boutons });
    a.plugins.lireLesBoutons(0, 0);
    expect(partis()).toEqual([{ type: 'plugin_boutons_lire', tranche: 0, emplacement: 0 }]);
    expect(a.plugins.boutons(0, 0)).toBeUndefined();
    morceau(1, 2, [bouton(CUTOFF, 'Cutoff', 0), bouton(MODE, 'Mode', 0)]);
    expect(a.plugins.boutons(0, 0)).toMatchObject({ entiere: false });
    morceau(0, 3, [bouton(9, 'Autre', 0)], 'F'.repeat(32));
    morceau(0, 3, [bouton(8, 'Mix', 0)]);
    expect(a.plugins.boutons(0, 0)?.boutons.map((b) => b.nom)).toEqual(['Cutoff', 'Mode', 'Mix']);
    expect(a.plugins.boutons(0, 0)?.entiere).toBe(true);
    a.plugins.ecrire(0, 0, CUTOFF, 1.5);
    expect(partis()).toMatchObject([{ type: 'plugin_valeur_lire', bouton: CUTOFF, valeur: 1 }]);
    valeur(CUTOFF, 1, '20.0 k');
    expect(a.plugins.enClair(0, 0, CUTOFF)).toEqual({ valeur: 1, texte: '20.0 k' });
    a.faire({ op: 'deplacer_effet', tranche: 0, de: 0, vers: 2 });
    partis();
    expect([a.plugins.enClair(0, 2, CUTOFF)?.texte, a.plugins.boutons(0, 2)?.boutons.length]).toEqual(['20.0 k', 3]);
    expect([a.plugins.enClair(0, 0, CUTOFF), a.plugins.boutons(0, 0)]).toEqual([undefined, undefined]);
  });

  it('un pas ne propose que les boutons tenus, sous leur nom', async () => {
    const { a, prendre } = await monter();
    await prendre(CUTOFF, 'Cutoff', 0.25);
    expect(cibleDe(a.projet, 0, 'plugin.bouton1@0')).toMatchObject({ nom: 'Cutoff', long: 'Éssai Gain, Cutoff' });
    expect(cibleDe(a.projet, 0, 'plugin.bouton2@0')).toBeNull();
    const du_plugin = groupes(a.projet, 0).flatMap((g) => g.cibles.filter((c) => c.r.module === 'plugin'));
    expect(du_plugin.map((c) => c.nom)).toEqual(['Mix', 'Cutoff']);
  });

  it('dans un lot de télémétrie, seule compte la dernière valeur d’un même bouton', () => {
    const cle = (n: number, emplacement = 0): string | null =>
      cleDeTelemetrie({
        type: 'plugin_tourne',
        tranche: 0,
        emplacement,
        id: GAIN.id,
        place: 0,
        geste: 1,
        texte: '',
        ...bouton(n, '', 0),
      });
    expect(cle(1)).toBe(cle(1));
    expect(new Set([cle(1), cle(2), cle(1, 1)]).size).toBe(3);
  });
});
