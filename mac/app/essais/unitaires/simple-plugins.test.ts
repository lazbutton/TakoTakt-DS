// Les plugins du Mac dans l'app (S223), devant un faux pont : poser, ouvrir, garder l'état au morceau et l'annuler,
// enregistrer le dernier, dire ceux qui manquent. Le format et les messages : src/modele/plugins.test.ts ; avec le vrai
// moteur et le plugin d'essai : essais/app/simple-plugins.test.ts.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { MsgPlugins } from '../../src/gen/protocole';
import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { deplacees, parEditeur, type Trouve } from '../../src/interface/etat/plugins';
import { AIDE, SIMPLE_PLUGINS } from '../../src/interface/textes/simple-plugins';
import { deBase64, ecrireProjet, ETAT_MAX, lireProjet, pluginDe, versBase64 } from '../../src/modele';
import type { MessageDeLInterface, MessageDuMoteur } from '../../src/pont/api';
import { FausseHorloge } from './horloge';
import { ABSENT, etatDuGain, GAIN, gainDe, MONO } from './plugin-gain';

const [MANQUE, LA, REFUSE, ECARTE, ATTEND] = [0, 1, 2, 3, 4] as const;
const trouve = (p: { id: string; nom: string; editeur: string }): Trouve => ({
  ...p,
  version: '1.0',
  genres: 'Fx',
  chemin: `/Library/Audio/Plug-Ins/VST3/${p.nom}.vst3`,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function monter() {
  const h = new FausseHorloge();
  const pont = new FauxPont();
  const m = new Magasin(h);
  const a = new Atelier(m);
  a.brancher(pont);
  m.brancher(pont);
  await Promise.resolve();
  pont.demarrer();
  /** Ce qui est parti au moteur depuis la dernière fois et qui parle de plugins ou d'effets. */
  const partis = (): string[] => {
    h.avancer(50);
    return pont.lots
      .splice(0)
      .flatMap((l) => l.lot)
      .flatMap((x: MessageDeLInterface): string[] => {
        if (x.type === 'effet_deplacer') return [`deplacer ${x.tranche}/${x.de}>${x.vers}`];
        if (x.type === 'plugins_lire') return [`plugins_lire ${x.refaire}`];
        if (x.type === 'plugin_etat')
          return [`plugin_etat ${x.tranche}/${x.emplacement} ${gainDe(versBase64(x.etat))}`];
        if (x.type === 'plugin_ouvrir') return [`plugin_ouvrir ${x.tranche}/${x.emplacement} ${x.piste}`];
        if (x.type === 'effet' || x.type === 'plugin' || x.type === 'plugin_etat_lire')
          return [`${x.type} ${x.tranche}/${x.emplacement}`];
        return [];
      });
  };
  const dire = (...lot: MessageDuMoteur[]): void => pont.dire(lot);
  const dit = (presence: number, p: { id: string; nom: string; editeur: string } = GAIN, rang = 0, pourquoi = '') =>
    dire({
      type: 'plugin_dit',
      tranche: 0,
      emplacement: rang,
      id: p.id,
      presence,
      nom: presence === MANQUE ? '' : p.nom,
      editeur: p.editeur,
      retard: 64,
      pourquoi,
    });
  const etat = (gain: number, rang = 0, id: string = GAIN.id): void =>
    dire({ type: 'plugin_etat_dit', tranche: 0, emplacement: rang, id, etat: deBase64(etatDuGain(gain, 0, id)) });
  const change = (rang = 0): void => dire({ type: 'plugin_change', tranche: 0, emplacement: rang });
  const gain = (rang = 0): number | null => {
    const e = pluginDe(a.projet, 0, rang)?.etat;
    return e === undefined || e === '' ? null : gainDe(e);
  };
  /** Le plugin d'essai posé, là, son premier état lu. */
  const poser = (): void => {
    a.plugins.poser(0, 0, trouve(GAIN));
    dit(ATTEND);
    dit(LA);
    etat(0.5);
    partis();
  };
  partis();
  return { a, pont, partis, dire, dit, etat, change, gain, poser };
}

describe('poser un plugin', () => {
  it('le moteur le charge, l’app lit son état, sa fenêtre s’ouvre ; une seule annulation', async () => {
    const { a, partis, dit, etat, gain } = await monter();
    a.plugins.poser(0, 0, trouve(GAIN));
    expect(partis()).toEqual(['effet 0/0', 'plugin 0/0']);
    expect(a.plugins.etat(0, 0, GAIN.id)).toBe('charge');
    dit(ATTEND);
    expect(a.plugins.etat(0, 0, GAIN.id)).toBe('charge');
    dit(LA);
    expect(a.plugins.etat(0, 0, GAIN.id)).toBe('la');
    expect(partis()).toEqual(['plugin_etat_lire 0/0', `plugin_ouvrir 0/0 ${a.nomDe(0)}`]);
    etat(0.5);
    expect(gain()).toBe(0.5);
    a.annuler();
    expect([pluginDe(a.projet, 0, 0), a.aAnnuler]).toEqual([undefined, null]);
    // Rétabli, il est neuf : son état se relit, sa fenêtre ne s'impose plus.
    a.refaire();
    partis();
    dit(LA);
    expect(partis()).toEqual(['plugin_etat_lire 0/0']);
  });

  it('un morceau ouvert ne relit pas ce qu’il sait déjà, et n’ouvre aucune fenêtre', async () => {
    const { a, partis, dit, poser } = await monter();
    poser();
    const texte = ecrireProjet(a.projet);
    a.ouvrirLe({ chemin: '/x.atelier', nom: 'x', texte });
    expect(partis()).toEqual(expect.arrayContaining(['effet 0/0', 'plugin 0/0', 'plugin_etat 0/0 0.5']));
    dit(LA);
    expect(partis()).toEqual([]);
    expect(a.modifie).toBe(false);
  });
});

describe('ce qu’on tourne dans sa fenêtre', () => {
  it('une rafale vaut une annulation, une autre plus tard une autre ; annuler rend son état au moteur', async () => {
    const { a, partis, change, etat, gain, poser } = await monter();
    poser();
    for (const g of [0.6, 0.7, 0.8]) {
      change();
      expect(partis()).toEqual(['plugin_etat_lire 0/0']);
      etat(g);
      vi.advanceTimersByTime(250);
    }
    expect([gain(), a.modifie]).toEqual([0.8, true]);
    vi.advanceTimersByTime(2000);
    change();
    etat(0.9);
    expect(partis()).toEqual(['plugin_etat_lire 0/0']);
    a.annuler();
    expect([gain(), partis()]).toEqual([0.8, ['plugin_etat 0/0 0.8']]);
    a.annuler();
    expect([gain(), partis()]).toEqual([0.5, ['plugin_etat 0/0 0.5']]);
    a.refaire();
    expect([gain(), partis()]).toEqual([0.8, ['plugin_etat 0/0 0.8']]);
  });

  it('une annulation l’emporte sur l’état qu’on lisait, et sur ce que le plugin en dit aussitôt', async () => {
    const { a, partis, change, etat, gain, poser } = await monter();
    poser();
    change();
    etat(0.7);
    vi.advanceTimersByTime(2000);
    change();
    a.annuler();
    // La réponse à la lecture partie avant l'annulation, puis un changement qui était en route.
    etat(0.75);
    change();
    expect([gain(), a.aRefaire === null]).toEqual([0.5, false]);
    partis();
    // Ce qu'on tourne vraiment ensuite compte.
    vi.advanceTimersByTime(1000);
    change();
    etat(0.9);
    expect([gain(), partis()]).toEqual([0.9, ['plugin_etat_lire 0/0']]);
  });

  it('déplacé pendant qu’on le lit : l’état se redemande là où il est, jamais rangé chez un autre', async () => {
    const { a, partis, dit, change, etat, gain, poser } = await monter();
    poser();
    a.faire({
      op: 'poser_effet',
      tranche: 0,
      emplacement: 1,
      effet: { sorte: 'plugin', reglages: {}, plugin: { ...GAIN, etat: etatDuGain(0.1) } },
    });
    dit(LA, GAIN, 1);
    partis();
    change(0);
    a.faire({ op: 'deplacer_effet', tranche: 0, de: 0, vers: 1 });
    expect(partis()).toEqual(['plugin_etat_lire 0/0', 'deplacer 0/0>1', 'plugin_etat_lire 0/1']);
    // La première réponse parle de la place d'avant, où est maintenant l'autre.
    etat(0.8, 0);
    expect([gain(0), gain(1)]).toEqual([0.1, 0.5]);
    etat(0.8, 1);
    expect([gain(0), gain(1)]).toEqual([0.1, 0.8]);
    // Où ils en sont les a suivis.
    expect([a.plugins.etat(0, 0, GAIN.id), a.plugins.etat(0, 1, GAIN.id)]).toEqual(['la', 'la']);
  });

  it('une lecture demandée pendant une autre se fait après elle', async () => {
    const { partis, change, etat, gain, poser } = await monter();
    poser();
    change();
    change();
    expect(partis()).toEqual(['plugin_etat_lire 0/0']);
    etat(0.6);
    expect(partis()).toEqual(['plugin_etat_lire 0/0']);
    etat(0.7);
    expect([gain(), partis()]).toEqual([0.7, []]);
  });

  it('fermer sa fenêtre relit un plugin qui n’a rien dit', async () => {
    const { a, partis, dire, etat, gain, poser } = await monter();
    poser();
    const fenetre = (e: number): void =>
      dire({ type: 'plugin_fenetre', tranche: 0, emplacement: 0, etat: e, pourquoi: '' });
    fenetre(2);
    expect([a.plugins.ouverte(0, 0), partis()]).toEqual([false, []]);
    fenetre(1);
    expect([a.plugins.ouverte(0, 0), partis()]).toEqual([true, ['plugin_etat_lire 0/0']]);
    etat(0.5);
    fenetre(0);
    expect([a.plugins.ouverte(0, 0), partis()]).toEqual([false, ['plugin_etat_lire 0/0']]);
    etat(0.7);
    expect(gain()).toBe(0.7);
    a.annuler();
    expect(gain()).toBe(0.5);
  });

  it('trop lourd, il se dit une fois, et le morceau garde le dernier qui tenait', async () => {
    const { a, dire, change, gain, poser } = await monter();
    poser();
    const lourd = new Uint8Array(ETAT_MAX);
    const plugin = { ...GAIN, etat: versBase64(lourd) };
    // Trois états au plus gros et un petit : avec un quatrième, les 16 Mo du morceau sont passés.
    for (const emplacement of [0, 1, 2])
      a.faire({ op: 'poser_effet', tranche: 1, emplacement, effet: { sorte: 'plugin', reglages: {}, plugin } });
    a.faire({
      op: 'poser_effet',
      tranche: 1,
      emplacement: 3,
      effet: { sorte: 'plugin', reglages: {}, plugin: { ...GAIN, etat: etatDuGain(0.5, 0, GAIN.id) } },
    });
    const dits: (string | undefined)[] = [];
    for (let i = 0; i < 2; i++) {
      a.annoncer('');
      change();
      dire({ type: 'plugin_etat_dit', tranche: 0, emplacement: 0, id: GAIN.id, etat: lourd });
      dits.push(a.annonce?.texte);
      vi.advanceTimersByTime(2000);
    }
    expect([gain(), dits]).toEqual([0.5, [SIMPLE_PLUGINS.annonces.tropLourd(GAIN.nom), undefined]]);
    // Une piste dont les états ne tiendraient pas deux fois ne se duplique pas, et l'app le dit.
    a.faire({ op: 'dupliquer_piste', tranche: 1 });
    expect(a.annonce).toEqual({ texte: SIMPLE_PLUGINS.annonces.piste, erreur: true });
    expect(a.places).toHaveLength(5);
  });
});

describe('enregistrer', () => {
  it('écrit ce que vaut le plugin maintenant, même s’il n’a rien dit ; un plugin qui ne répond pas n’arrête rien', async () => {
    const { a, pont, partis, etat, poser } = await monter();
    const ecrits: string[] = [];
    pont.fichiers = {
      ...pont.fichiers,
      enregistrerSous: (_, texte) => {
        ecrits.push(texte);
        return Promise.resolve({ ok: true, chemin: '/x.atelier', nom: 'x' });
      },
    };
    poser();
    const fait = a.enregistrerSous();
    expect(partis()).toEqual(['plugin_etat_lire 0/0']);
    etat(0.9);
    expect(await fait).toBe(true);
    expect(gainDe(pluginDe(lireProjet(ecrits[0] ?? ''), 0, 0)?.etat ?? '')).toBe(0.9);
    expect(a.modifie).toBe(false);

    const autre = a.enregistrerSous();
    vi.advanceTimersByTime(1500);
    expect(await autre).toBe(true);
    expect(gainDe(pluginDe(lireProjet(ecrits[1] ?? ''), 0, 0)?.etat ?? '')).toBe(0.9);
  });
});

describe('un plugin qu’on n’entend pas', () => {
  it('ceux qui manquent se disent d’un coup, une fois par morceau ; leur nom et leur état restent', async () => {
    const { a, partis, dit } = await monter();
    const effet = (p: typeof ABSENT | typeof MONO) => ({
      sorte: 'plugin',
      reglages: {},
      plugin: { ...p, etat: etatDuGain(0.3, 0, p.id) },
    });
    a.faire({ op: 'poser_effet', tranche: 0, emplacement: 0, effet: effet(ABSENT) });
    a.faire({ op: 'poser_effet', tranche: 0, emplacement: 1, effet: effet(MONO) });
    const avant = ecrireProjet(a.projet);
    partis();
    dit(MANQUE, ABSENT);
    dit(MANQUE, MONO, 1);
    vi.advanceTimersByTime(400);
    expect(a.annonce?.texte).toBe(SIMPLE_PLUGINS.annonces.manquent([ABSENT.nom, MONO.nom]));
    const [un] = a.projet.pistes[0]?.effets ?? [];
    expect(un && a.plugins.nomDe(0, 0, un)).toBe(SIMPLE_PLUGINS.manque(ABSENT.nom));
    expect(a.plugins.muets(a.projet).map((x) => x.nom)).toEqual([ABSENT.nom, MONO.nom]);
    // Éteint, il n'aurait de toute façon pas joué.
    a.regler({ tranche: 0, rang: 0, id: 'emplacement.actif' }, 0);
    expect(a.plugins.muets(a.projet).map((x) => x.nom)).toEqual([MONO.nom]);
    a.annuler();
    a.annoncer('');
    dit(ATTEND, ABSENT);
    dit(MANQUE, ABSENT);
    vi.advanceTimersByTime(400);
    expect([a.annonce, partis(), ecrireProjet(a.projet)]).toEqual([null, expect.anything(), avant]);
  });

  it('écarté ou refusé, il dit pourquoi ; un moteur neuf repart de rien', async () => {
    const { a, pont, dit, poser } = await monter();
    poser();
    dit(ECARTE, GAIN, 0, 'It crashed the sound engine');
    expect([a.plugins.etat(0, 0, GAIN.id), a.annonce]).toEqual([
      'ecarte',
      { texte: SIMPLE_PLUGINS.annonces.arrete(GAIN.nom, 'It crashed the sound engine'), erreur: true },
    ]);
    dit(REFUSE, GAIN, 0, 'No');
    expect(a.plugins.pourquoi(0, 0, GAIN.id)).toBe('No');
    pont.demarrer('arrete');
    expect([a.plugins.etat(0, 0, GAIN.id), a.plugins.liste]).toEqual(['charge', null]);
  });
});

describe('la liste', () => {
  const liste = (cherche: number, trouves: Trouve[]): MsgPlugins => ({
    type: 'plugins',
    cherche,
    faits: trouves.length,
    total: 3,
    dossiers: ['/Library'],
    trouves,
    refuses: [],
  });

  it('se demande, arrive au fur et à mesure, se refait', async () => {
    const { a, partis, dire } = await monter();
    a.plugins.chercher();
    a.plugins.chercher(true);
    expect(partis()).toEqual(['plugins_lire 0', 'plugins_lire 1']);
    dire(liste(1, [trouve(GAIN)]));
    expect([a.plugins.cherche, a.plugins.liste?.trouves.length]).toEqual([true, 1]);
    dire(liste(0, [trouve(GAIN), trouve(MONO)]));
    expect([a.plugins.cherche, a.plugins.liste?.trouves.length]).toEqual([false, 2]);
  });

  it('se range par éditeur ; la recherche prend chaque mot, dans le nom ou l’éditeur, sans les accents', () => {
    const tous = [
      { id: '1', nom: 'Rev PLATE-140', editeur: 'Arturia' },
      { id: '2', nom: 'EchoBoy', editeur: 'Soundtoys' },
      { id: '3', nom: 'Decapitator', editeur: 'Soundtoys' },
      { id: '4', nom: 'Éssai Gain', editeur: ' ' },
    ].map(trouve);
    const noms = (cherche: string): string[] =>
      parEditeur(tous, cherche, SIMPLE_PLUGINS.autres).map(
        (e) => `${e.nom}: ${e.plugins.map((p) => p.nom).join(', ')}`,
      );
    expect(noms('')).toEqual(['Arturia: Rev PLATE-140', 'Other: Éssai Gain', 'Soundtoys: Decapitator, EchoBoy']);
    expect(noms('sound ECHO')).toEqual(['Soundtoys: EchoBoy']);
    expect(noms('essai')).toEqual(['Other: Éssai Gain']);
    expect(noms('rien')).toEqual([]);
  });

  it('ce qui était rangé par place suit un effet déplacé, comme dans le moteur', () => {
    const par = { '0/0': 'a', '0/1': 'b', '0/2': 'c', '1/0': 'autre' };
    expect(deplacees(par, 0, 0, 2)).toEqual({ '0/2': 'a', '0/0': 'b', '0/1': 'c', '1/0': 'autre' });
    expect(deplacees(par, 0, 2, 0)).toEqual({ '0/1': 'a', '0/2': 'b', '0/0': 'c', '1/0': 'autre' });
  });
});

it('l’écran dit « plugin », en anglais, jamais le nom de la marque', () => {
  const texte = readFileSync(join(import.meta.dirname, '../../src/interface/textes/simple-plugins.ts'), 'utf8');
  const chaines = texte.replaceAll(/^\s*(\/\/|\/?\*).*$/gm, '');
  expect(chaines).not.toMatch(/\bVST/i);
  expect(chaines).not.toMatch(/[àâçéèêëîïôûùœ]/i);
  for (const cle of Object.keys(AIDE)) expect(cle).toMatch(/^plugins-/);
});
