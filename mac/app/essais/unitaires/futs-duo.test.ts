// L'APC mini et le MiniLab 3 dans un kit (S330), branchés à l'app, sans écran ni moteur : des octets entrent, l'app
// change, des octets sortent. Les rôles : src/modele/manettes/compo/essais/kit.test.ts ; devant le vrai moteur :
// essais/app/futs-duo.test.ts.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { futs } from '../../src/interface/etat/futs.svelte';
import { lieux } from '../../src/interface/etat/lieux.svelte';
import { live } from '../../src/interface/etat/live.svelte';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { Manettes } from '../../src/interface/etat/manettes.svelte';
import { modes } from '../../src/interface/etat/modes.svelte';
import { ecriture } from '../../src/interface/modes/zones/grille/ecriture.svelte';
import { bande } from '../../src/interface/modes/zones/pistes/bande.svelte';
import { auMorceau, BATTERIE, sonDuFut, sonsDuFut } from '../../src/modele';
import type { MessageDeLInterface } from '../../src/pont/api';
import { morceauCompo } from './compo-morceau';
import { apc, Lampes, minilab, ports, type Envoi } from './duo';
import { avecShift, pad, place, tenant } from './duo-compo';

const MELODIE = 3;
const LE_KIT = 5;
const [SNARE, HAT, CLAP] = [1, 2, 4] as const;
const MORCEAU = morceauCompo();
const finir: (() => void)[] = [];

async function monter() {
  const pont = new FauxPont();
  pont.reponse = 'abandonner';
  finir.push(atelier.brancher(pont));
  const m = new Manettes(null);
  finir.push(m.brancher());
  finir.push(magasin.brancher(pont));
  finir.push(live.brancher(magasin));
  pont.demarrer();
  expect(await atelier.ouvrirImporte(MORCEAU)).toBe(true);
  live.remettre();
  bande.banque = 'volumes';
  lieux.fermer();
  modes.mesurer(1440, 900);
  modes.aller('compo');
  futs.scenes = false;
  lieux.choisirPiste(BATTERIE);
  futs.choisir(HAT);
  ecriture.regarder(0);
  const lampes = new Lampes();
  let vus = 0;
  const laisser = (ms: number): void => {
    m.suivreLApp();
    vi.advanceTimersByTime(ms);
    for (const x of pont.envoyes.slice(vus)) if (x.type === 'midi_envoyer') lampes.recevoir(x.id, x.messages);
    vus = pont.envoyes.length;
  };
  laisser(100);
  pont.dire([ports('apc', 'minilab')]);
  laisser(100);
  let heure = 0;
  return {
    m,
    pont,
    lampes,
    laisser,
    jouer: (...l: readonly Envoi[]): void => {
      for (const [entree, octets] of l) {
        pont.dire([{ type: 'surface_midi', entree, heure: (heure += 0.01), message: Uint8Array.from(octets) }]);
        laisser(0);
      }
      laisser(40);
    },
    partis: <T extends MessageDeLInterface['type']>(type: T): Extract<MessageDeLInterface, { type: T }>[] =>
      pont.envoyes.filter((x) => x.type === type) as never,
  };
}
const mod = (v: number): Envoi => ['mini', [0xb0, 1, v]];
const valeur = (id: IdReglage, rang = 0): number => atelier.valeur({ tranche: BATTERIE, rang, id });
const verrous = (f: number, k: number): unknown => atelier.projet.pistes[BATTERIE]?.futs[f]?.frappes[k]?.verrous;

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'queueMicrotask'] });
});
afterAll(() => {
  vi.useRealTimers();
});
beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', () => 1);
});
afterEach(() => {
  for (const f of finir.splice(0).reverse()) f();
  vi.advanceTimersByTime(1000);
  vi.unstubAllGlobals();
});

describe('dans le kit', () => {
  it('un pad choisit son fût, les molettes règlent le sien, toucher la piste mène au kit', async () => {
    const d = await monter();
    d.jouer(...pad(SNARE, 1));
    expect([futs.choisi, futs.onglet, d.lampes.ecran.startsWith('Snare')]).toEqual([SNARE, 'fut', true]);
    const avant = atelier.projet;
    d.jouer(minilab.molette(5, 40), minilab.molette(5, 60), minilab.molette(5, 80));
    expect(valeur('fut_huit.declin', SNARE)).toBeGreaterThan(1);
    atelier.annuler();
    expect(atelier.projet).toEqual(avant);
    d.jouer(...place(LE_KIT));
    expect(futs.onglet).toBe('kit');
    const macro = valeur('macro.valeur');
    d.jouer(minilab.molette(0, 10), minilab.molette(0, macro > 50 ? 2 : 90));
    expect(valeur('macro.valeur')).not.toBe(macro);
  });

  it('DRUM : le bas et les faders sont aux fûts, le neuvième au kit', async () => {
    const d = await monter();
    d.jouer(...tenant('DRUM'), ...tenant('MUTE', ...place(CLAP + 1)), ...tenant('SOLO', ...place(HAT + 1)));
    expect([valeur('fut_jeu.muet', CLAP), valeur('fut_jeu.solo', HAT)]).toEqual([1, 1]);
    const [id] = (['fut.ds_volume', 'fut_couleur.volume'] as const).filter(
      (x) => d.m.compo.image.kit?.futs[SNARE]?.menes.volumes.adresse.id === x,
    );
    d.jouer(apc.fader(SNARE, 0), apc.fader(SNARE, 127), apc.fader(SNARE, 64), apc.fader(8, 0), apc.fader(8, 127));
    expect(valeur(id ?? 'fut.modele', SNARE)).toBeCloseTo(id === 'fut.ds_volume' ? 64 : 50, -1);
    expect(valeur('tranche.volume')).toBe(6);
    d.jouer(...tenant('DRUM'), ...place(4));
    expect(atelier.piste).toBe(MELODIE);
  });

  it('un pad tenu : une molette verrouille cette frappe, une touche lui donne sa note, d’une annulation', async () => {
    const d = await monter();
    d.jouer(minilab.molette(5, 40), apc.pad(SNARE, 1));
    // Le temps qu'on tient, tout le clavier est à l'app.
    expect(d.partis('midi_surface').findLast((x) => x.id === 'mini')).toMatchObject({ canaux: 0xffff });
    d.jouer(minilab.molette(5, 80), minilab.touche(72, 90), minilab.touche(72, 0), apc.lever(SNARE, 1));
    expect(Object.keys(verrous(SNARE, 1) as object).sort()).toEqual(['fut_huit.accord@1', 'fut_huit.declin@1']);
    expect(d.partis('midi_surface').findLast((x) => x.id === 'mini')).toMatchObject({ canaux: 1 << 9 });
    atelier.annuler();
    expect(atelier.projet).toEqual(MORCEAU);
  });

  it('la bande mène Energy tant que la piste est un kit, et la rend ensuite', async () => {
    const d = await monter();
    const controles = (): readonly number[] =>
      d.partis('midi_surface').findLast((x) => x.id === 'mini')?.controles as readonly number[];
    expect(controles()).toContain(1);
    d.jouer(mod(127));
    expect(live.energie).toBe(1);
    d.jouer(mod(64));
    expect(live.energie).toBe(0);
    lieux.choisirPiste(MELODIE);
    d.laisser(40);
    expect(controles()).not.toContain(1);
  });

  it('NOTE roule un fût ; débrancher les appareils ne laisse rien tenu', async () => {
    const d = await monter();
    d.jouer(...tenant('NOTE'), apc.pad(HAT, 6), mod(100));
    expect(live.rouleaux).toEqual([{ tranche: BATTERIE, fut: HAT, pas: 3 }]);
    expect(live.energie).toBeGreaterThan(0);
    d.pont.dire([ports()]);
    d.laisser(100);
    expect([live.rouleaux, live.energie]).toEqual([[], 0]);
    expect(d.partis('fut_rouler').map((x) => x.pas)).toEqual([3, 0]);
  });

  it('Shift + NOTE prend le fût d’un kit, et lui seul ; la molette écoute le son d’à côté, puis le garde', async () => {
    const d = await monter();
    d.jouer(...avecShift('NOTE'), ...pad(3, SNARE));
    const kit = sonsDuFut(SNARE).filter((s) => s.sorte === 'kit')[3];
    expect(sonDuFut(atelier.projet, BATTERIE, SNARE)).toMatchObject({ nom: kit?.nom, de: kit?.de });
    expect(d.m.compo.image.kit?.futs[SNARE]?.kit).toBe(3);
    atelier.annuler();
    expect(atelier.projet).toEqual(MORCEAU);
    d.jouer(minilab.centrale(1), minilab.centrale(1));
    // Écouté, pas écrit ; le panneau reste au fût, et son nom se lit déjà.
    expect([atelier.projet, atelier.essai !== null, futs.choisi]).toEqual([MORCEAU, true, SNARE]);
    const nom = d.m.compo.image.kit?.futs[SNARE]?.son;
    d.jouer(minilab.pousser());
    expect(atelier.essai).toBeNull();
    expect(sonDuFut(atelier.projet, BATTERIE, SNARE).nom).toBe(nom);
    atelier.annuler();
    expect(atelier.projet).toEqual(MORCEAU);
  });

  it('pousser le niveau d’un fût ne lui ôte ni son nom ni son kit', async () => {
    const d = await monter();
    const avant = d.m.compo.image.kit?.futs.map((f) => [f.son, f.kit]);
    expect(avant?.every(([, kit]) => typeof kit === 'number')).toBe(true);
    for (let rang = 0; rang < 8; rang++) atelier.regler({ tranche: BATTERIE, rang, id: 'fut_couleur.volume' }, 33);
    expect(d.m.compo.image.kit?.futs.map((f) => [f.son, f.kit])).toEqual(avant);
  });

  it('en Live, Shift + DRUM ouvre les scènes par fût, et un pad y met un fût', async () => {
    const d = await monter();
    modes.aller('live');
    d.laisser(40);
    d.jouer(...avecShift('DRUM'));
    expect(futs.scenes).toBe(true);
    const avant = atelier.valeur(auMorceau('scene.fut5', 1));
    d.jouer(...pad(1, CLAP));
    expect(atelier.valeur(auMorceau('scene.fut5', 1))).toBe(1 - avant);
    d.jouer(...avecShift('DRUM'));
    expect([futs.scenes, modes.mode]).toEqual([false, 'live']);
  });
});
