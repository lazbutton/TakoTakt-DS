// Un morceau envoyé par la DS (principal/wifi.ts, colis.ts), en vrai UDP à la boucle locale, sans l'app : en face, le code de
// la DS lui-même (fausse-ds.ts). Ce que l'interface en fait : recus.test.ts. L'app entière : essais/app/wifi.test.ts.
import { createSocket, type Socket } from 'node:dgram';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { EtatWifi } from '../../src/pont/api';
import { lirePaquet } from '../../src/principal/colis';
import { estPrivee, Wifi, type OptionsWifi } from '../../src/principal/wifi';
import { DEMO_SDS } from './demo';
import { dossierDEssai } from './dossier';
import { fausseDs, telQueLEcritLaDs, VECTEURS } from './fausse-ds';

const SAMPLES = new Uint8Array(readFileSync(join(VECTEURS, 'samples.sds')));
const DOSSIER = dossierDEssai('wifi');

const ouverts: { fermer(): void }[] = [];
afterEach(() => {
  for (const o of ouverts.splice(0)) o.fermer();
});

interface Monte {
  wifi: Wifi;
  port: number;
  ou: string;
  etats: EtatWifi[];
  /** Attend cet état. */
  quand(vrai: (e: EtatWifi) => boolean): Promise<EtatWifi>;
}
async function monter(nom: string, options: Partial<OptionsWifi> = {}): Promise<Monte> {
  const ou = join(DOSSIER, nom);
  const etats: EtatWifi[] = [];
  const guets: (() => void)[] = [];
  const wifi = new Wifi({
    dossier: ou,
    juger: () => Promise.resolve(true),
    change: (e) => {
      etats.push(e);
      for (const g of guets) g();
    },
    essai: 0,
    ...options,
  });
  ouverts.push(wifi);
  const { adresses } = await wifi.ecouter(true);
  const quand = (vrai: (e: EtatWifi) => boolean): Promise<EtatWifi> =>
    new Promise((ok) => {
      const voir = (): void => {
        const e = etats.findLast(vrai);
        if (e !== undefined) ok(e);
      };
      guets.push(voir);
      voir();
    });
  return { wifi, port: Number(adresses[0]?.split(':')[1]), ou, etats, quand };
}

/** Une DS qui envoie ce projet, et les sons de ce dossier ; rend ce qu'elle a dit de la fin. */
function envoyer(port: number, sds: Uint8Array, { sons = VECTEURS, pertes = 0, nom = 'x' } = {}): Promise<string> {
  const fichier = join(DOSSIER, `${nom}.sds`);
  writeFileSync(fichier, sds);
  const ds = fausseDs(port, fichier, sons, pertes);
  ouverts.push({ fermer: ds.tuer });
  return ds.fin;
}

describe('un morceau envoyé par la DS', () => {
  it.each([0, 25])('arrive au bit près, ses samples aussi, avec %i paquets perdus sur cent', async (pertes) => {
    const m = await monter(`entier-${pertes}`);
    // « Samples » nomme « essai », deux fois, et un son que la carte n'a pas.
    expect(await envoyer(m.port, SAMPLES, { pertes })).toMatch(/^reçu/);
    const { fini, arrive } = await m.quand((e) => e.fini !== null);
    const [projet] = (await m.wifi.lister()).fichiers;
    expect(fini).toEqual({ n: 1, morceau: 'Samples', console: 'Fausse DS', comment: 'recu', chemin: projet?.chemin });
    expect(arrive).toBeNull();
    expect(new Uint8Array(readFileSync(projet?.chemin ?? ''))).toEqual(telQueLEcritLaDs(SAMPLES));
    const sons = join(m.ou, 'samples', 'sons');
    expect(readdirSync(sons)).toEqual(['essai.son']);
    expect(readFileSync(join(sons, 'essai.son'))).toEqual(readFileSync(join(VECTEURS, 'essai.son')));
    // Rien d'autre ne reste, et l'avancement n'a fait qu'avancer.
    expect(readdirSync(m.ou)).toEqual(['samples']);
    const parts = m.etats.flatMap((e) => (e.arrive === null ? [] : [e.arrive.part]));
    expect(parts.length).toBeGreaterThan(5);
    expect(parts).toEqual(parts.toSorted((a, b) => a - b));
  });

  it('renvoyé, prend la place de celui d’avant, sans un sample qu’il n’a plus', async () => {
    const m = await monter('renvoye');
    await envoyer(m.port, SAMPLES);
    expect(existsSync(join(m.ou, 'samples', 'sons', 'essai.son'))).toBe(true);
    const vide = join(DOSSIER, 'sans-sons');
    mkdirSync(vide, { recursive: true });
    await envoyer(m.port, SAMPLES, { sons: vide });
    await m.quand((e) => e.fini?.n === 2);
    expect(readdirSync(join(m.ou, 'samples', 'sons'))).toEqual([]);
    expect((await m.wifi.lister()).fichiers).toHaveLength(1);
  });

  it('que l’app ne sait pas lire : la DS le sait, et rien n’est gardé', async () => {
    const m = await monter('illisible', { juger: () => Promise.resolve(false) });
    expect(await envoyer(m.port, DEMO_SDS)).toMatch(/^refusé/);
    expect((await m.quand((e) => e.fini !== null)).fini?.comment).toBe('illisible');
    await expect.poll(() => readdirSync(m.ou)).toEqual([]); // le dossier temporaire part juste après la réponse
  });

  it('long à vérifier : la DS attend', async () => {
    const m = await monter('long', { juger: () => new Promise((ok) => setTimeout(() => ok(true), 9000)) });
    expect(await envoyer(m.port, DEMO_SDS)).toMatch(/^reçu/);
  }, 30_000);

  it('deux DS ensemble : l’une après l’autre', async () => {
    const m = await monter('deux');
    const fins = await Promise.all([
      envoyer(m.port, SAMPLES, { nom: 'un' }),
      envoyer(m.port, DEMO_SDS, { nom: 'deux' }),
    ]);
    expect(fins.map((f) => f.split(',')[0])).toEqual(['reçu', 'reçu']);
    await m.quand((e) => e.fini?.n === 2);
    expect(readdirSync(m.ou).sort()).toEqual(['demo', 'samples']);
  });

  it('une app qui n’écoute plus ne répond plus', async () => {
    const m = await monter('sourde');
    expect((await m.wifi.ecouter(false)).ecoute).toBe('non');
    expect(await m.wifi.ecouter(true)).toMatchObject({ ecoute: 'oui' });
    const { adresses } = await m.wifi.ecouter(true);
    expect(await envoyer(Number(adresses[0]?.split(':')[1]), DEMO_SDS)).toMatch(/^reçu/);
  });

  it('le port déjà pris : elle le dit', async () => {
    const m = await monter('premiere');
    const autre = await monter('seconde', { essai: m.port });
    expect(autre.etats.at(-1)?.ecoute).toBe('pris');
  });
});

// Une DS écrite ici, un paquet après l'autre.
const enTete = (sorte: string, numero: number, taille: number): Buffer => {
  const b = Buffer.alloc(taille);
  b.write(`TC${sorte}\x01`, 'latin1');
  b.writeUInt32LE(numero, 4);
  return b;
};
function offre(numero: number, fichiers: [string, number][], { nom = 'Nuit' } = {}): Buffer {
  const b = enTete('O', numero, 60 + fichiers.length * 36);
  b[8] = fichiers.length;
  b.write('Laz', 12);
  b.write(nom, 36);
  fichiers.forEach(([f, taille], i) => {
    b.writeUInt32LE(taille, 60 + i * 36);
    b.write(f, 64 + i * 36);
  });
  return b;
}
function morceau(numero: number, fichier: number, position: number, octets: Uint8Array): Buffer {
  const b = enTete('M', numero, 16 + octets.length);
  b[8] = fichier;
  b.writeUInt16LE(octets.length, 10);
  b.writeUInt32LE(position, 12);
  b.set(octets, 16);
  return b;
}
async function main(port: number): Promise<{ s: Socket; dire: (b: Uint8Array) => void; lus: Buffer[] }> {
  const s = createSocket('udp4');
  const lus: Buffer[] = [];
  s.on('message', (o) => lus.push(o));
  await new Promise<void>((ok) => s.bind(0, '127.0.0.1', ok));
  ouverts.push({ fermer: () => s.close() });
  return { s, dire: (b) => s.send(b, port, '127.0.0.1'), lus };
}
const attendre = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));

describe('ce qui n’arrive pas au bout', () => {
  it('la DS arrête, ou se tait : l’app le dit, et prend le suivant', async () => {
    const m = await monter('coupe', { patience: 300 });
    const ds = await main(m.port);
    ds.dire(offre(1, [['nuit', 5000]]));
    await m.quand((e) => e.arrive?.morceau === 'Nuit');
    ds.dire(enTete('A', 1, 8));
    expect((await m.quand((e) => e.fini?.n === 1)).fini).toMatchObject({ comment: 'coupe', console: 'Laz' });
    ds.dire(offre(2, [['nuit', 5000]]));
    expect((await m.quand((e) => e.fini?.n === 2)).fini?.comment).toBe('coupe');
    expect(existsSync(m.ou)).toBe(false);
    ds.dire(offre(3, [['nuit', 3]]));
    ds.dire(morceau(3, 0, 0, Buffer.from('abc')));
    expect((await m.quand((e) => e.fini?.n === 3)).fini?.comment).toBe('recu');
    // Elle n'a pas entendu « j'ai tout » : elle offre encore, l'app le redit et ne prend rien.
    const avant = ds.lus.filter((o) => o[2] === 0x46).length;
    ds.dire(offre(3, [['nuit', 3]]));
    while (ds.lus.filter((o) => o[2] === 0x46).length === avant) await attendre(5);
    expect(m.etats.at(-1)).toMatchObject({ arrive: null, fini: { n: 3 } });
  });

  it('un son que sa carte ne lit plus : le morceau vient sans lui', async () => {
    const m = await monter('carte-partie');
    const ds = await main(m.port);
    ds.dire(
      offre(9, [
        ['nuit', 3],
        ['nappe', 5000],
      ]),
    );
    ds.dire(morceau(9, 0, 0, Buffer.from('abc')));
    ds.dire(morceau(9, 1, 0, new Uint8Array(1024)));
    ds.dire(morceau(9, 1, 1024, new Uint8Array(0)));
    expect((await m.quand((e) => e.fini !== null)).fini?.comment).toBe('recu');
    expect(readdirSync(join(m.ou, 'nuit', 'sons'))).toEqual([]);
  });
});

describe('ce qui vient du réseau n’est pas à croire', () => {
  it('une adresse d’Internet n’est pas entendue', () => {
    for (const ip of ['10.0.2.15', '192.168.1.42', '172.16.0.9', '172.31.255.1', '169.254.3.4', '127.0.0.1']) {
      expect(estPrivee(ip), ip).toBe(true);
    }
    for (const ip of ['8.8.8.8', '172.15.0.1', '172.32.0.1', '192.169.1.1', '100.1.2.3', '1.10.0.1']) {
      expect(estPrivee(ip), ip).toBe(false);
    }
  });

  it('une offre de travers ne se prend pas : ni chemin, ni nom caché, ni taille folle', () => {
    expect(
      lirePaquet(
        offre(1, [
          ['nuit', 5000],
          ['nappe', 0],
        ]),
      ),
    ).toMatchObject({ sorte: 'offre' });
    for (const nom of ['../x', '/etc/x', 'a/b', '.cache', '', 'a:b', 'a\\b', 'a\nb']) {
      expect(lirePaquet(offre(1, [[nom, 5000]])), nom).toBeNull();
      expect(
        lirePaquet(
          offre(1, [
            ['nuit', 5000],
            [nom, 9],
          ]),
        ),
        nom,
      ).toBeNull();
    }
    expect(lirePaquet(offre(1, []))).toBeNull();
    expect(
      lirePaquet(
        offre(
          1,
          Array.from({ length: 13 }, (_, i) => [`s${i}`, 1]),
        ),
      ),
    ).toBeNull();
    for (const taille of [0, 1024 * 1024 + 1, 0xffffffff]) expect(lirePaquet(offre(1, [['nuit', taille]]))).toBeNull();
    const bonne = offre(1, [['nuit', 5000]]);
    for (let n = 0; n < bonne.length; n++) expect(lirePaquet(bonne.subarray(0, n)), String(n)).toBeNull();
    expect(lirePaquet(Buffer.concat([bonne, Buffer.alloc(1)]))).toBeNull();
  });

  it('des paquets au hasard, une taille folle, des morceaux hors du fichier : rien ne casse, rien ne s’écrit', async () => {
    const m = await monter('hasard', { patience: 500 });
    const ds = await main(m.port);
    let g = 7;
    const hasard = (n: number): number => (g = (g * 48271) % 2147483647) % n;
    for (let i = 0; i < 3000; i++) {
      const b = Buffer.from(Array.from({ length: hasard(90) }, () => hasard(256)));
      if (i % 2 === 0) b.write(`TC${'OMA'[hasard(3)] ?? ''}\x01`, 'latin1');
      ds.dire(b);
      if (i % 100 === 0) await attendre(1);
    }
    await attendre(50);
    expect(m.etats.every((e) => e.arrive === null)).toBe(true);
    // Un son de quatre gigaoctets n'est pas demandé ; un morceau d'un octet, ailleurs ou d'un autre fichier, pas gardé.
    ds.dire(
      offre(5, [
        ['nuit', 3],
        ['enorme', 0xffffffff],
      ]),
    );
    for (const [f, ou, n] of [
      [0, 0, 1],
      [0, 1, 3],
      [0, 1024, 3],
      [1, 0, 1024],
      [7, 0, 3],
    ] as const) {
      ds.dire(morceau(5, f, ou, new Uint8Array(n)));
    }
    ds.dire(morceau(6, 0, 0, Buffer.from('non')));
    await m.quand((e) => e.arrive !== null);
    await attendre(50);
    expect(m.etats.at(-1)?.arrive?.part).toBe(0);
    ds.dire(morceau(5, 0, 0, Buffer.from('oui')));
    const { fini } = await m.quand((e) => e.fini !== null);
    expect(readFileSync(fini?.chemin ?? '', 'utf8')).toBe('oui');
  });

  it('ne garde que les cinquante derniers morceaux', async () => {
    const m = await monter('beaucoup');
    for (let i = 0; i < 50; i++) {
      const la = join(m.ou, `vieux-${i}`, 'projets');
      mkdirSync(la, { recursive: true });
      writeFileSync(join(la, `vieux-${i}.sds`), 'x');
    }
    await envoyer(m.port, DEMO_SDS);
    const { fichiers } = await m.wifi.lister();
    expect(fichiers).toHaveLength(50);
    expect(fichiers.map((f) => f.nom)).toContain('demo');
    rmSync(m.ou, { recursive: true });
  });
});
