// « Ducks bass » et « Glue » (S304), rendus par le vrai moteur : la basse s'efface sous chaque kick et revient, la colle
// serre le kit sans changer son intensité, et rendues à rien, elles ne laissent rien.
//
//   npx vitest run essais/unitaires/futs-effets
import { execFile } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';
import {
  appliquer,
  BATTERIE,
  chargerSon,
  coller,
  compiler,
  laBasse,
  lireFichierSon,
  pousserLaBasse,
  type Operation,
  type Projet,
} from '../../src/modele';
import { morceauDesFuts } from './futs-morceau';

const BUILD = join(import.meta.dirname, '..', '..', '..', 'build');
const MOTEUR = join(BUILD, 'moteur', 'atelier-moteur');
const DOSSIER = join(BUILD, `futs-effets-${process.pid}`);
const SONS = join(BUILD, '..', 'sons', 'kits');
const KITS = ['beton', 'cabane', 'crypte', 'forge', 'neon', 'orage', 'poussiere', 'velours'] as const;
const FREQUENCE = 48_000;
/** Ce qui a été mesuré : mac/build/futs-effets.txt. */
const RELEVE = join(BUILD, 'futs-effets.txt');
const noter = (x: string): void => appendFileSync(RELEVE, `${x}\n`);
rmSync(RELEVE, { force: true });
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

interface Rendu {
  readonly octets: Buffer;
  /** Les deux voies, l'une après l'autre dans chaque trame. */
  readonly son: Float32Array;
  readonly crete: number;
  readonly lufs: number;
}
let rendus = 0;
/** « piste » : ce fichier-là d'un rendu piste par piste, pris avant le général ; les autres pistes jouent. */
async function rendre(p: Projet, piste?: string): Promise<Rendu> {
  mkdirSync(DOSSIER, { recursive: true });
  const ou = join(DOSSIER, `${++rendus}${piste === undefined ? '.wav' : ''}`);
  const options = ['--rendre', '-', ou, '--messages', '--format', '32', '--mesures', '2'];
  const dit = await new Promise<string>((ok, non) => {
    const e = execFile(MOTEUR, piste === undefined ? options : [...options, '--pistes'], (erreur, sorti) => {
      if (erreur === null) ok(sorti);
      else non(new Error(erreur.message));
    });
    e.stdin?.end(Buffer.concat(compiler(p).map((m) => coder(m))));
  });
  const [, crete, lufs] = /vraie crête (-?[\d.]+) dB, (-?[\d.]+) LUFS/.exec(dit) ?? [];
  const fichier = piste === undefined ? ou : dit.split('\n').find((l) => l.startsWith('ecrit ') && l.includes(piste));
  const octets = readFileSync(fichier?.replace(/^ecrit /, '') ?? '');
  let o = 12;
  while (octets.toString('latin1', o, o + 4) !== 'data') o += 8 + octets.readUInt32LE(o + 4);
  const son = new Float32Array(new Uint8Array(octets.subarray(o + 8, o + 8 + octets.readUInt32LE(o + 4))).buffer);
  return { octets, son, crete: Number(crete), lufs: Number(lufs) };
}
const faire = (p: Projet, ...l: readonly (Operation | null)[]): Projet =>
  l.reduce<Projet>((q, o) => (o === null ? q : appliquer(q, o).projet), p);
/** Le morceau des planches, avec ces pistes seulement. */
const avecSeulement = (...pistes: readonly number[]): Projet => {
  const p = morceauDesFuts();
  const autres = p.places.filter((t) => !pistes.includes(t));
  return faire(p, ...autres.map((tranche): Operation => ({ op: 'retirer_piste', tranche })));
};

it('Ducks bass : la basse baisse à chaque kick, puis revient ; à « off », rien n’en reste', async () => {
  const basse = laBasse(morceauDesFuts()) ?? 1;
  const p = faire(avecSeulement(basse, BATTERIE), {
    op: 'regler',
    adresse: { tranche: basse, rang: 0, id: 'tranche.muet' },
    valeur: 0,
  });
  const pousse = faire(p, pousserLaBasse(p, BATTERIE, 50));
  const [sans, avec] = await Promise.all([rendre(p, 'Bass'), rendre(pousse, 'Bass')]);
  expect((await rendre(faire(pousse, pousserLaBasse(pousse, BATTERIE, 0)), 'Bass')).octets.equals(sans.octets)).toBe(true); // prettier-ignore

  /** Le gain de la pompe sur ces millisecondes, là où la basse sonne ; rien : elle se tait. */
  const gain = (de: number, a: number): number[] => {
    let [x, y] = [0, 0];
    for (let i = 2 * Math.round((de * FREQUENCE) / 1000); i < 2 * Math.round((a * FREQUENCE) / 1000); i++) {
      x += (sans.son[i] ?? 0) ** 2;
      y += (avec.son[i] ?? 0) ** 2;
    }
    return x < 1e-4 ? [] : [Math.sqrt(y / x)];
  };
  // Un kick par temps : à 170, tous les 353 ms.
  const temps = 60_000 / 170;
  const l = Array.from({ length: 8 }, (_, k) => k * temps);
  const creux = l.flatMap((t) => gain(t + 15, t + 45));
  const fins = l.flatMap((t) => gain(t + temps - 20, t + temps - 5));
  noter(
    `Ducks bass à 50 % : ${creux.map((x) => x.toFixed(2)).join(' ')} puis ${fins.map((x) => x.toFixed(2)).join(' ')}`,
  );
  expect(Math.min(creux.length, fins.length)).toBeGreaterThanOrEqual(4);
  for (const x of creux) expect(x).toBeCloseTo(0.5, 1);
  for (const x of fins) expect(x).toBeGreaterThan(0.95);
}, 180_000);

it('Glue à 50 % : les crêtes se resserrent, l’intensité reste à 1 LU près ; à « off », rien n’en reste', async () => {
  const planches = avecSeulement(BATTERIE);
  const kit = (nom: string): Projet =>
    faire(
      planches,
      chargerSon(planches, BATTERIE, `kits/${nom}`, lireFichierSon(readFileSync(join(SONS, `${nom}.json`)))),
    );
  // Le morceau des planches pousse ses fûts bien plus haut que les kits d'usine : la colle doit tenir aux deux.
  const kits = [['planches', planches], ...KITS.map((k) => [k, kit(k)] as const)] as const;
  for (const [nom, p] of kits) {
    const [sans, avec] = await Promise.all([rendre(p), rendre(faire(p, coller(p, BATTERIE, 50)))]);
    const lu = avec.lufs - sans.lufs;
    const crete = avec.crete - avec.lufs - (sans.crete - sans.lufs);
    noter(`Glue à 50 %, ${nom} : ${lu.toFixed(1)} LU, crête sur intensité ${crete.toFixed(1)} dB`);
    expect(Math.abs(lu), nom).toBeLessThanOrEqual(1);
    expect(crete, nom).toBeLessThan(-0.2);
  }
  const colle = faire(planches, coller(planches, BATTERIE, 50));
  const [sans, rendu] = await Promise.all([rendre(planches), rendre(faire(colle, coller(colle, BATTERIE, 0)))]);
  expect(rendu.octets.equals(sans.octets)).toBe(true);
}, 300_000);
