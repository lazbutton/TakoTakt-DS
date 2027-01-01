// Les sons à soi du Mac (principal/sons.ts) : des dossiers fabriqués ici, jamais ceux de l'utilisateur. Ce qu'il liste, ce
// qu'il refuse, et les dossiers au même octet après.
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  symlinkSync,
  truncateSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { SON_OCTETS_MAX, type SonAMoi } from '../../src/pont/api';
import { SonsAMoi } from '../../src/principal/sons';
import { BUILD, dossierDEssai } from './dossier';

const DOSSIER = dossierDEssai('bureau-sons');
const [COUPS, BOUCLES, LAB, DEHORS, DONNEES] = ['Coups', 'Tours', 'carte', 'dehors', 'donnees'].map((n) => join(DOSSIER, n)) as [string, string, string, string, string]; // prettier-ignore
const MOTEUR = join(BUILD, 'moteur', 'atelier-moteur');
for (const d of [COUPS, BOUCLES, LAB, DEHORS, DONNEES, join(COUPS, 'Kicks', 'Plus bas'), join(COUPS, '.cache')])
  mkdirSync(d, { recursive: true });
const ecrire = (chemin: string, texte = chemin): void => writeFileSync(chemin, texte);
ecrire(join(COUPS, 'clap 10.wav'));
ecrire(join(COUPS, 'clap 9.WAV'));
ecrire(join(COUPS, 'notes.txt'));
ecrire(join(COUPS, '._clap 9.wav'));
ecrire(join(COUPS, '.cache', 'cache.wav'));
ecrire(join(COUPS, 'Kicks', 'gros.aif'));
ecrire(join(COUPS, 'Kicks', 'Plus bas', 'trop loin.wav'));
ecrire(join(COUPS, 'enorme.wav'));
truncateSync(join(COUPS, 'enorme.wav'), SON_OCTETS_MAX + 1);
ecrire(join(DEHORS, 'secret.wav'));
symlinkSync(join(DEHORS, 'secret.wav'), join(COUPS, 'sorti.wav'));
symlinkSync(DEHORS, join(COUPS, 'Dehors'));
symlinkSync(join(COUPS, 'clap 9.WAV'), join(COUPS, 'renvoi.wav'));
ecrire(join(BOUCLES, 'break 174.wav'));
copyFileSync(join(import.meta.dirname, '..', '..', '..', 'contrats', 'vecteurs', 'import', 'essai.son'), join(LAB, 'ma_prise.son')); // prettier-ignore
ecrire(join(LAB, 'autre.wav'));

/** Chaque entrée d'un dossier : son nom, ses octets, sa date. */
function etat(d: string): string[] {
  return readdirSync(d, { recursive: true, encoding: 'utf8' })
    .sort()
    .map((n) => {
      const c = join(d, n);
      const i = lstatSync(c);
      if (i.isSymbolicLink()) return `${n} > ${readlinkSync(c)}`;
      return i.isDirectory() ? n : `${n} ${createHash('sha256').update(readFileSync(c)).digest('hex')} ${i.mtimeMs}`;
    });
}
const tous = [COUPS, BOUCLES, LAB, DEHORS];
const AVANT = tous.map(etat);
const sons = (): SonsAMoi => new SonsAMoi({ donnees: DONNEES, programme: MOTEUR });
const chemins = (l: readonly SonAMoi[]): string[] => l.map((x) => x.chemin);

describe('les sons à soi du Mac', () => {
  it('rien tant qu’aucun dossier n’est choisi', async () => {
    expect(await sons().lister()).toEqual([]);
    expect((await sons().lire('Samples/clap 9.WAV')).ok).toBe(false);
  });

  it('liste un niveau de sous-dossiers, comme sur l’iPhone, sans ce qui sort du dossier ni ce qui est trop gros', async () => {
    const s = sons();
    expect((await s.choisir('sample', COUPS)).ok).toBe(true);
    expect((await s.choisir('boucle', BOUCLES)).ok).toBe(true);
    const l = await s.choisir('lab', LAB);
    expect(l.ok && chemins(l.sons)).toEqual(['takotakt/sons/ma_prise.son']);
    const tout = await s.lister();
    expect(chemins(tout)).toEqual([
      'Samples/clap 9.WAV',
      'Samples/clap 10.wav',
      'Samples/Kicks/gros.aif',
      'Samples/renvoi.wav',
      'Loops/break 174.wav',
      'takotakt/sons/ma_prise.son',
    ]);
    expect(tout.map((x) => x.nom)).toContain('ma prise');
  });

  it('les dossiers se retiennent d’une fois à l’autre, et se relisent au besoin', async () => {
    const r = await sons().lire('Samples/Kicks/gros.aif');
    expect(r.ok && Buffer.from(r.octets).toString()).toBe(join(COUPS, 'Kicks', 'gros.aif'));
  });

  it('refuse ce qu’il n’a pas listé', async () => {
    const s = sons();
    await s.lister();
    for (const chemin of [
      'Samples/sorti.wav',
      'Samples/Dehors/secret.wav',
      'Samples/enorme.wav',
      'Samples/../dehors/secret.wav',
      'Samples/Kicks/Plus bas/trop loin.wav',
      'Samples/notes.txt',
      'takotakt/sons/autre.wav',
      join(DEHORS, 'secret.wav'),
      join(COUPS, 'clap 9.WAV'),
      null,
      12,
    ])
      expect(await s.lire(chemin), String(chemin)).toMatchObject({ ok: false, raison: 'refuse' });
    expect((await s.lireDuLab('Samples/clap 9.WAV')).ok).toBe(false);
  });

  it('un son du Lab se relit par le moteur', async () => {
    const s = sons();
    await s.lister();
    const r = await s.lireDuLab('takotakt/sons/ma_prise.son');
    expect(r.ok && (r.relu as { format?: unknown }).format).toBe('takotakt-lab');
    expect(r.ok && r.octets.length).toBeGreaterThan(0);
  });

  it('un dossier parti ne casse rien', async () => {
    const s = sons();
    expect(await s.choisir('sample', join(DOSSIER, 'absent'))).toMatchObject({ ok: false });
    expect(chemins(await s.lister())).toContain('Samples/clap 9.WAV');
  });

  it('les dossiers sont au même octet après', () => {
    expect(tous.map(etat)).toEqual(AVANT);
  });
});
