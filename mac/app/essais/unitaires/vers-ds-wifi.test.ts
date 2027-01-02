// Un morceau envoyé à une DS par le Wi-Fi (principal/consoles.ts, colis.ts, S652), en vrai UDP à la boucle locale, sans l'app :
// en face, le code de la DS lui-même (fausse-ds.ts), sa carte dans un dossier. Ce que la DS fait d'une carte coupée, pleine ou
// retirée à chaque instant : essais/recevoir.c. La vraie ROM : outils/envoyer.ts.
import { createSocket } from 'node:dgram';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, describe, expect, it } from 'vitest';

import { importerProjet, versDs } from '../../src/modele';
import type { EtatVersDs } from '../../src/pont/api';
import { lireArrivee, morceauDe, placesVoulues, proposer } from '../../src/principal/colis';
import { relireParLeMoteur } from '../../src/principal/ds';
import { Prise } from '../../src/principal/prise';
import { VersDs } from '../../src/principal/vers-ds';
import { Wifi } from '../../src/principal/wifi';
import { BUILD, dossierDEssai } from './dossier';
import { dsQuiAttend, fausseDs, telQueLEcritLaDs, VECTEURS } from './fausse-ds';

const MOTEUR = join(BUILD, 'moteur', 'atelier-moteur');
const DOSSIER = dossierDEssai('vers-ds-wifi');
const SDS = readFileSync(join(VECTEURS, 'samples.sds'));
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));
const aFermer: (() => unknown)[] = [];
afterEach(() => Promise.all(aFermer.splice(0).map((f) => f())));

interface Monte {
  v: VersDs;
  prise: Prise;
  port: number;
  la: string;
  etats: EtatVersDs[];
  quand(vrai: (e: EtatVersDs) => boolean): Promise<EtatVersDs>;
}
let n = 0;
async function monter(patience = 1500): Promise<Monte> {
  const la = join(DOSSIER, String(++n));
  const [volumes, travail] = [join(la, 'volumes'), join(la, 'travail')];
  for (const d of [volumes, travail]) mkdirSync(d, { recursive: true });
  const etats: EtatVersDs[] = [];
  const guets: (() => void)[] = [];
  const prise = new Prise(0);
  const v = new VersDs({
    programme: MOTEUR,
    travail,
    volumes,
    prise,
    change: (e) => {
      etats.push(e);
      for (const g of guets) g();
    },
    arret: new AbortController().signal,
    patience: { console: patience },
  });
  aFermer.push(() => v.fermer());
  expect(await v.chercher(true)).toMatchObject({ ecoute: 'oui', destinations: [] });
  const quand = (vrai: (e: EtatVersDs) => boolean): Promise<EtatVersDs> =>
    new Promise((ok) => {
      const voir = (): void => {
        const e = etats.at(-1);
        if (e !== undefined && vrai(e)) ok(e);
      };
      guets.push(voir);
      voir();
    });
  return { v, prise, port: Number(prise.etat.adresses[0]?.split(':')[1]), la, etats, quand };
}
const attendre = (
  port: number,
  carte: string,
  options?: Parameters<typeof dsQuiAttend>[2],
): ReturnType<typeof dsQuiAttend> => {
  const ds = dsQuiAttend(port, carte, options);
  aFermer.push(() => ds.tuer());
  return ds;
};
let ecrite = '';
async function demande(): Promise<string> {
  if (ecrite !== '') return ecrite;
  const lu = await relireParLeMoteur(MOTEUR, join(VECTEURS, 'samples.sds'));
  if (!lu.ok) throw new Error(lu.detail);
  const essai = new Uint8Array(readFileSync(join(VECTEURS, 'essai.son')));
  return (ecrite = versDs(importerProjet(JSON.stringify(lu.projet), new Uint8Array(SDS), { essai })).demande);
}
async function preparer(m: Monte): Promise<{ pret: string; fichier: string }> {
  const p = await m.v.preparer(await demande());
  if (!p.ok) throw new Error(p.detail);
  return { pret: p.pret, fichier: p.reponse.fichier ?? '' };
}
const projets = (carte: string): string[] => readdirSync(join(carte, 'takotakt', 'projets')).sort();
const sons = (carte: string): string[] => readdirSync(join(carte, 'takotakt', 'sons')).sort();

describe('de l’Atelier à la carte d’une DS, par le Wi-Fi', () => {
  it.each([0, 20])('%i paquets perdus sur cent : chaque octet y est', { timeout: 60_000 }, async (pertes) => {
    const m = await monter(8000);
    const carte = join(m.la, 'carte');
    const { pret, fichier } = await preparer(m);
    const ds = attendre(m.port, carte, { pertes });
    const la = (await m.quand((e) => e.destinations.length === 1)).destinations[0];
    expect(la).toMatchObject({ sorte: 'console', nom: 'Laz' });
    expect(await m.v.envoyer(pret, la?.id ?? '')).toEqual({ ok: true, fichier });
    expect(await ds.fin).toBe(`rangé ${fichier}`);
    // (Ce que la DS range est à sa version d'aujourd'hui.)
    expect(readFileSync(join(carte, 'takotakt', 'projets', `${fichier}.sds`)).equals(telQueLEcritLaDs(SDS))).toBe(true); // prettier-ignore
    expect(sons(carte)).toEqual(['essai.son']);
    const parts = m.etats.flatMap((e) => (e.envoi === null ? [] : [e.envoi.part]));
    expect(parts).toEqual([...parts].sort((a, b) => a - b));
    expect(parts.at(-1)).toBeGreaterThan(0.9);
    // Elle n'attend plus : pour un autre, son utilisateur le lui redemande.
    expect(m.etats.at(-1)).toMatchObject({ envoi: null, destinations: [] });

    // Renvoyé : un autre nom, et son sample, que la carte a, ne repart pas.
    const avant = m.etats.length;
    const encore = attendre(m.port, carte, { pertes });
    const lb = (await m.quand((e) => e.destinations.length === 1)).destinations[0];
    expect(await m.v.envoyer(pret, lb?.id ?? '')).toEqual({ ok: true, fichier: `${fichier}_2` });
    expect(await encore.fin).toBe(`rangé ${fichier}_2`);
    expect(projets(carte)).toEqual([`${fichier}.sds`, `${fichier}_2.sds`]);
    expect(sons(carte)).toEqual(['essai.son']);
    expect(m.etats.length - avant).toBeLessThan(20);
  });

  it('rien ne part qu’à celle qu’on a choisie', { timeout: 30_000 }, async () => {
    const m = await monter();
    const { pret, fichier } = await preparer(m);
    const [a, b] = [join(m.la, 'a'), join(m.la, 'b')];
    attendre(m.port, a, { nom: 'Aube' });
    const elue = attendre(m.port, b, { nom: 'Brume' });
    const { destinations } = await m.quand((e) => e.destinations.length === 2);
    expect(destinations.map((d) => d.nom)).toEqual(['Aube', 'Brume']);
    expect(await m.v.envoyer(pret, 'console:127.0.0.1:0')).toMatchObject({ ok: false, raison: 'partie' });
    expect(await m.v.envoyer(pret, destinations[1]?.id ?? '')).toEqual({ ok: true, fichier });
    expect(await elue.fin).toBe(`rangé ${fichier}`);
    expect([projets(a), sons(a), projets(b)]).toEqual([[], [], [`${fichier}.sds`]]);
    // Celle qui attend encore reste ; tuée, elle disparaît.
    expect(m.etats.at(-1)?.destinations.map((d) => d.nom)).toEqual(['Aube']);
  });

  it('arrêté d’un côté ou de l’autre, ou perdu : la carte est comme avant', { timeout: 60_000 }, async () => {
    const m = await monter();
    const { pret } = await preparer(m);
    const carte = join(m.la, 'carte');
    const envoyer = async (
      options: Parameters<typeof dsQuiAttend>[2],
      pendant?: (ds: ReturnType<typeof dsQuiAttend>) => void,
    ) => {
      const ds = attendre(m.port, carte, options);
      const la = (await m.quand((e) => e.destinations.length === 1)).destinations[0];
      const fin = m.v.envoyer(pret, la?.id ?? '');
      if (pendant !== undefined) {
        await m.quand((e) => (e.envoi?.part ?? 0) > 0.2);
        pendant(ds);
      }
      return { fin: await fin, ds };
    };
    // Sur la DS.
    const la = await envoyer({ arret: 30 });
    expect([la.fin, await la.ds.fin]).toMatchObject([{ ok: false, raison: 'partie' }, 'arrêté']);
    expect([projets(carte), sons(carte), existsSync(join(carte, 'takotakt', 'arrive'))]).toEqual([[], [], false]);
    // Ici : la DS l'apprend.
    const ici = await envoyer({ pertes: 20 }, () => m.v.arreter());
    expect([ici.fin, await ici.ds.fin]).toMatchObject([{ ok: false, raison: 'arret' }, 'perdu']);
    expect([projets(carte), sons(carte), existsSync(join(carte, 'takotakt', 'arrive'))]).toEqual([[], [], false]);
    // La DS éteinte au milieu : au démarrage suivant, elle remet sa carte en ordre.
    const eteinte = await envoyer({}, (ds) => ds.tuer());
    expect(eteinte.fin).toMatchObject({ ok: false, raison: 'partie' });
    expect(projets(carte)).toEqual([]);
    const apres = attendre(m.port, carte);
    await m.quand((e) => e.destinations.length === 1);
    expect([projets(carte), sons(carte), existsSync(join(carte, 'takotakt', 'arrive'))]).toEqual([[], [], false]);
    apres.tuer();
    await m.quand((e) => e.destinations.length === 0);
  });

  it('la même prise reçoit et envoie, chacun quand on le lui demande', { timeout: 30_000 }, async () => {
    const m = await monter();
    const { pret, fichier } = await preparer(m);
    const recus = join(m.la, 'recus');
    const wifi = new Wifi({
      dossier: recus,
      juger: () => Promise.resolve(true),
      change: () => undefined,
      prise: m.prise,
    });
    aFermer.push(() => wifi.fermer());
    // On n'a pas demandé à recevoir : une DS qui offre n'est pas entendue.
    const sourde = fausseDs(m.port, join(VECTEURS, 'demo.sds'));
    await new Promise((ok) => setTimeout(ok, 600));
    expect(existsSync(recus)).toBe(false);
    sourde.tuer();
    expect((await wifi.ecouter(true)).adresses).toEqual([`127.0.0.1:${m.port}`]);
    const carte = join(m.la, 'carte');
    const offre = fausseDs(m.port, join(VECTEURS, 'demo.sds'));
    const attend = attendre(m.port, carte);
    const la = (await m.quand((e) => e.destinations.length === 1)).destinations[0];
    expect(await m.v.envoyer(pret, la?.id ?? '')).toEqual({ ok: true, fichier });
    expect(await offre.fin).toMatch(/^reçu/);
    expect(await attend.fin).toBe(`rangé ${fichier}`);
    // L'un cesse, l'autre garde la prise ; le dernier la ferme.
    await m.v.chercher(false);
    expect(m.prise.etat.ecoute).toBe('oui');
    await wifi.ecouter(false);
    expect(m.prise.etat.ecoute).toBe('non');
  });
});

describe('ce qui vient du réseau', () => {
  const attente = (jeton: number, nom: string, projet = 10): Uint8Array => {
    const o = new Uint8Array(40);
    o.set([0x54, 0x43, 0x52, 1]);
    new DataView(o.buffer).setUint32(4, jeton, true);
    o[8] = projet;
    o.set(new TextEncoder().encode(nom), 12);
    return o;
  };

  it('une DS d’avant ne se voit pas porter un projet qu’elle ne lirait pas ; une autre machine ne prend pas sa place', async () => {
    const m = await monter();
    const { pret } = await preparer(m);
    const [vieille, intruse] = [createSocket('udp4'), createSocket('udp4')];
    aFermer.push(() => vieille.close(), () => intruse.close()); // prettier-ignore
    const recus: Uint8Array[] = [];
    vieille.on('message', (o) => recus.push(o));
    vieille.send(attente(7, 'Vieille', 9), m.port, '127.0.0.1');
    let la = (await m.quand((e) => e.destinations.length === 1)).destinations[0];
    expect(la?.lit).toBe(9);
    expect(await m.v.envoyer(pret, la?.id ?? '')).toMatchObject({ ok: false, raison: 'refuse' });
    expect(recus).toEqual([]);

    // La bonne version ; une autre machine dit « rangé » à sa place, avec son jeton : elle n'est pas crue.
    vieille.send(attente(8, 'Neuve'), m.port, '127.0.0.1');
    la = (await m.quand((e) => e.destinations[0]?.nom === 'Neuve')).destinations[0];
    const fin = m.v.envoyer(pret, la?.id ?? '');
    const range = new Uint8Array(44);
    range.set([0x54, 0x43, 0x53, 1, 8, 0, 0, 0, 1]);
    for (let i = 0; i < 5; i++) intruse.send(range, m.port, '127.0.0.1');
    expect(await fin).toMatchObject({ ok: false, raison: 'partie' });
    // Personne n'ayant demandé, seule la proposition est partie, vers elle seule.
    expect(recus.length).toBeGreaterThan(2);
    expect(recus.every((o) => o[2] === 0x50 && o.length === 36 + 2 * 44)).toBe(true);
  });

  it('vingt-cinq consoles inventées n’en font que seize, et un nom de travers se montre propre', async () => {
    const m = await monter();
    const prise = createSocket('udp4');
    aFermer.push(() => prise.close());
    const autres = Array.from({ length: 24 }, () => createSocket('udp4'));
    aFermer.push(() => autres.forEach((a) => a.close()));
    prise.send(attente(1, '\u0007La\nz'), m.port, '127.0.0.1');
    await m.quand((e) => e.destinations.length === 1);
    expect(m.etats.at(-1)?.destinations[0]?.nom).toBe('Laz');
    for (const [i, a] of autres.entries()) a.send(attente(100 + i, `x${i}`), m.port, '127.0.0.1');
    await m.quand((e) => e.destinations.length === 16);
    await new Promise((ok) => setTimeout(ok, 200));
    expect(m.etats.at(-1)?.destinations.length).toBe(16);
  });

  it('des octets quelconques ne sont rien', () => {
    const o = new Uint8Array(60);
    let graine = 652;
    for (let i = 0; i < 20_000; i++) {
      for (let k = 0; k < o.length; k++) o[k] = (graine = (Math.imul(graine, 1103515245) + 12345) >>> 0) >>> 16;
      o.set([0x54, 0x43, [0x52, 0x57, 0x53, 0x41, 0x00][i % 5] ?? 0, 1]);
      const p = lireArrivee(o.subarray(0, i % 60));
      if (p?.sorte === 'veut') {
        // Une place hors du fichier ne donne rien.
        for (const place of placesVoulues(p.position, p.voulus)) {
          const x = morceauDe(1, p.fichier, SDS, place);
          expect(x === null || x.length <= 16 + 1024).toBe(true);
        }
      }
    }
    // Un nom trop long se coupe entre deux lettres.
    const long = proposer(1, 'é'.repeat(40), [{ nom: 'x', octets: SDS, empreinte: 0 }]);
    expect(new TextDecoder('utf-8', { fatal: true }).decode(long.subarray(12, 34))).toBe('é'.repeat(11));
    writeFileSync(join(DOSSIER, 'p.bin'), long);
  });
});
