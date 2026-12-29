// La vraie ROM, dans un melonDS à part (outils/mesurer.sh), et sa carte : de quoi lui envoyer un morceau et regarder ce qu'elle en
// a fait. Pour envoyer.ts et essais/app/bureau-ds-rom.test.ts. melonDS ouvre sa fenêtre le temps d'un envoi.
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, truncateSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const RACINE = join(import.meta.dirname, '..', '..', '..');

/** Une carte neuve dans ce dossier, avec ces projets ; rend le dossier de la carte. */
export function carteNeuve(la: string, projets: Readonly<Record<string, Uint8Array>>): string {
  rmSync(la, { recursive: true, force: true });
  const carte = join(la, 'carte');
  for (const d of ['projets', 'sons']) mkdirSync(join(carte, 'takotakt', d), { recursive: true });
  for (const [nom, octets] of Object.entries(projets))
    writeFileSync(join(carte, 'takotakt', 'projets', `${nom}.sds`), octets);
  return carte;
}

/**
 * Allume la DS sur cette carte ; rend ce qu'elle a dit, une fois éteinte. « eteindre » : dès que ce fichier existe. « garder » :
 * la carte telle que l'a laissée la fois d'avant.
 */
export function allumer(
  rom: string,
  carte: string,
  { secondes = 90, garder = false, eteindre = '' }: { secondes?: number; garder?: boolean; eteindre?: string } = {},
): Promise<string[]> {
  const p = spawn(join(RACINE, 'outils', 'mesurer.sh'), [resolve(rom), String(secondes)], {
    env: { ...process.env, CARTE: carte, VITESSE: '1', COUPER: eteindre, ...(garder ? { GARDER: '1' } : {}) },
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  let dit = '';
  p.stdout.on('data', (o: Buffer) => (dit += o.toString()));
  return new Promise((ok) =>
    p.on('close', () => ok(dit.split('\n').filter((l) => /^(Envoi|Mesure|Memoire|Carte)/.test(l)))),
  );
}
/** Ce qu'elle a lu sur sa carte. */
export const lus = (dit: readonly string[]): string[] => dit.filter((l) => l.startsWith('Carte'));

/** La carte que la DS a laissée (melonDS, tué, ne la recopie pas dans le dossier) : montée en lecture seule, hors du Finder. */
export function regarder<T>(la: string, voir: (takotakt: string) => T): T {
  // L'image de melonDS s'arrête au dernier octet écrit : à sa vraie taille, macOS veut bien l'ouvrir.
  const image = join(la, 'carte.img');
  copyFileSync(join(RACINE, 'build', 'melonds', 'carte.bin'), image);
  truncateSync(image, 256 * 1024 * 1024);
  // (hdiutil refuse un point de montage au chemin trop long : celui d'un worktree l'est.)
  const point = mkdtempSync(join(tmpdir(), 'carte-'));
  const args = ['-imagekey', 'diskimage-class=CRawDiskImage', '-readonly', '-nobrowse', '-mountpoint', point, image];
  execFileSync('hdiutil', ['attach', ...args], { stdio: 'ignore' });
  try {
    return voir(join(point, 'takotakt'));
  } finally {
    execFileSync('hdiutil', ['detach', point, '-force'], { stdio: 'ignore' });
    rmSync(point, { recursive: true });
  }
}
