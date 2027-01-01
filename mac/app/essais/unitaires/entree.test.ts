// TakoTakt Atelier : l'entrée son dans l'app (etat/entree.svelte.ts), contre la fausse entrée : ce que les écrans de l'iPhone et
// du Mac en lisent, et le fichier qu'ils rangent.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EntreeDuSon, type PriseDEntree } from '../../src/interface/etat/entree.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { frequenceDuFichier } from '../../src/interface/ecrans/batterie/sample';
import { tempsDeLEnTete } from '../../src/interface/bras/fichiers/loi';
import type { MomentDeVie, Pont } from '../../src/pont/api';

let pont: FauxPont;
let m: Magasin;
let e: EntreeDuSon;
let fin: () => void;

beforeEach(() => {
  pont = new FauxPont();
  m = new Magasin();
  m.brancher(pont);
  pont.demarrer();
  e = new EntreeDuSon(m, () => pont);
  fin = e.brancher();
});
afterEach(() => fin());

/** La prise faite ; un essai qui n'en a pas s'arrête là. */
function prise(): PriseDEntree {
  if (e.prise === null) throw new Error('aucune prise');
  return e.prise;
}
const envoyes = (type: string): unknown[] => pont.envoyes.filter((x) => x.type === type);

describe('une entrée son', () => {
  it('s’ouvre, et dit ce qui entre', async () => {
    expect(await e.ouvrir()).toBe(true);
    expect(e.permise).toBe(true);
    expect(e.ouverte?.nom).toBe('Microphone');
    pont.entree.passer(0.03);
    expect(e.niveau).toBe(0.5);
    e.fermer();
    expect(e.ouverte).toBeNull();
    expect(e.niveau).toBe(0);
    expect(envoyes('entree_fermer')).toHaveLength(1);
  });

  it('ne demande le micro au moteur que si le système le permet', async () => {
    pont.micro = { permission: () => Promise.resolve('a_demander'), demander: () => Promise.resolve('refusee') };
    expect(await e.ouvrir()).toBe(false);
    expect([e.permise, e.etat, e.pourquoi]).toEqual([false, 'refusee', 'permission']);
    expect(envoyes('entree_ouvrir')).toHaveLength(0);
  });

  it('dit pourquoi elle ne s’ouvre pas', async () => {
    await e.choisir('partie-hier');
    expect(await e.ouvrir()).toBe(false);
    expect([e.etat, e.pourquoi]).toEqual(['refusee', 'absente']);
    await e.choisir('carte');
    expect(await e.ouvrir()).toBe(true);
    expect([e.etat, e.pourquoi]).toEqual(['repos', null]);
    expect(e.ouverte?.canaux).toBe(2);
    await e.choisir('');
  });

  it('prend quatre mesures à la barre qui vient', async () => {
    e.mesures = 4;
    e.depart = 'bar';
    expect(await e.commencer()).toBe(true);
    await vi.waitFor(() => expect(e.etat).toBe('attend'));
    pont.entree.passer(0.25);
    expect(e.reste).toBe(0.5);
    pont.entree.passer(0.5);
    expect([e.etat, e.reste, e.duree]).toEqual(['enregistre', null, 8]);
    expect(e.secondes).toBeCloseTo(0.25);
    pont.entree.passer(8);
    expect(e.etat).toBe('prete');
    const p = prise();
    expect([p.canaux, p.frequence, p.trames, p.mesures, p.tempo]).toEqual([1, 48_000, 384_000, 4, 120]);
    expect(Math.max(...(p.cotes[0]?.subarray(0, 1000) ?? []))).toBeCloseTo(0.5, 3);
    // Le fichier se relit, et dit qu'il fait seize temps.
    expect(frequenceDuFichier(p.wav)).toBe(48_000);
    expect(tempsDeLEnTete(p.wav)).toBe(16);
  });

  it('part au premier son, et s’arrête sous le doigt', async () => {
    e.mesures = 0;
    e.depart = 'sound';
    pont.entree.son = 0;
    await e.commencer();
    pont.entree.passer(1);
    expect(e.etat).toBe('attend');
    pont.entree.son = 0.25;
    pont.entree.passer(1.5);
    expect([e.etat, e.secondes]).toEqual(['enregistre', 1.5]);
    e.arreter();
    await vi.waitFor(() => expect(e.etat).toBe('prete'));
    expect([e.prise?.mesures, e.prise?.trames, e.prise?.crete]).toEqual([0, 72_000, 0.25]);
    expect(tempsDeLEnTete(prise().wav)).toBeNull();
  });

  it('arrêtée avant de commencer, n’en fait pas ; débranchée en route, garde ce qu’elle a', async () => {
    e.depart = 'bar';
    await e.commencer();
    e.arreter();
    await vi.waitFor(() => expect(e.etat).toBe('repos'));
    expect(e.prise).toBeNull();

    e.depart = 'now';
    e.mesures = 8;
    await e.commencer();
    await vi.waitFor(() => expect(e.duree).toBe(16));
    pont.entree.passer(3);
    pont.entree.debrancher();
    expect([e.etat, e.pourquoi, e.ouverte]).toEqual(['prete', 'partie', null]);
    expect([e.prise?.trames, e.prise?.mesures]).toEqual([144_000, 0]);
  });

  it('se range, et rend le son', async () => {
    const ranges: unknown[][] = [];
    pont.sons = {
      ranger: (...a: unknown[]) => {
        ranges.push(a);
        return Promise.resolve({
          ok: true,
          son: { chemin: 'Samples/Bass.wav', nom: 'Bass', sorte: 'sample', modifie: 0 },
        });
      },
    } as unknown as NonNullable<Pont['sons']>;
    expect((await e.garder('Bass')).ok).toBe(false);
    e.depart = 'now';
    e.mesures = 1;
    await e.commencer();
    pont.entree.passer(2);
    await vi.waitFor(() => expect(e.etat).toBe('prete'));
    expect(await e.garder('Bass')).toMatchObject({ ok: true, son: { chemin: 'Samples/Bass.wav' } });
    expect(ranges).toEqual([['sample', 'Bass', prise().wav]]);
    e.jeter();
    expect([e.etat, e.prise]).toEqual(['repos', null]);
  });

  it('se ferme et se rouvre d’un même geste', async () => {
    await e.ouvrir();
    e.fermer();
    expect(await e.ouvrir()).toBe(true);
    expect([e.etat, e.ouverte?.nom]).toEqual(['repos', 'Microphone']);
  });

  it('fermée par un téléphone qui passe derrière, se rouvre quand il revient ; pas si on l’avait quittée', async () => {
    fin();
    const moments: ((m: MomentDeVie) => void)[] = [];
    pont.vie = { suivre: (f) => (moments.push(f), () => undefined) };
    fin = e.brancher();
    await e.ouvrir();
    pont.entree.endormir();
    expect(e.ouverte).toBeNull();
    for (const f of moments) f('devant');
    await vi.waitFor(() => expect(e.ouverte?.nom).toBe('Microphone'));
    e.fermer();
    for (const f of moments) f('devant');
    await new Promise((suite) => setTimeout(suite, 40));
    expect(e.ouverte).toBeNull();
  });

  it('un moteur neuf la rouvre ; la prise qu’il faisait est perdue', async () => {
    e.depart = 'now';
    await e.commencer();
    await vi.waitFor(() => expect(e.duree).toBe(8));
    pont.demarrer('arrete');
    expect([e.etat, e.ouverte]).toEqual(['repos', null]);
    await vi.waitFor(() => expect(e.ouverte?.nom).toBe('Microphone'));
  });
});
