// TakoTakt Atelier : ce que le dossier des morceaux (morceaux.ts) demande à macOS : où il est, le nom de ce Mac, la corbeille.
// En mode d'essai, rien de cela n'est à l'utilisateur : ATELIER_DOSSIER tient lieu d'iCloud Drive (sans lui, les données de
// l'essai tiennent lieu de Documents), ATELIER_APPAREIL de nom, et la corbeille est un dossier des données.
import { execFile } from 'node:child_process';
import { mkdir, rename } from 'node:fs/promises';
import { hostname } from 'node:os';
import { basename, join } from 'node:path';

import { app, shell } from 'electron';

import { enEssai, env } from './mode';
import type { Endroit } from './morceaux';

export function endroits(): readonly Endroit[] {
  if (enEssai()) {
    const icloud = env('ATELIER_DOSSIER');
    return [
      ...(icloud === undefined ? [] : [{ sorte: 'icloud', dans: icloud } as const]),
      { sorte: 'documents', dans: app.getPath('userData') },
    ];
  }
  return [
    { sorte: 'icloud', dans: join(app.getPath('home'), 'Library', 'Mobile Documents', 'com~apple~CloudDocs') },
    { sorte: 'documents', dans: app.getPath('documents') },
  ];
}

/** Le nom que l'utilisateur a donné à ce Mac (Réglages Système › Général › Partage), pas celui du réseau. */
export function appareil(): Promise<string> {
  const sinon = hostname().replace(/\.local$/, '');
  if (enEssai()) return Promise.resolve(env('ATELIER_APPAREIL') ?? 'Test Mac');
  return new Promise((ok) => {
    execFile('/usr/sbin/scutil', ['--get', 'ComputerName'], { encoding: 'utf8', timeout: 2000 }, (e, nom) =>
      ok(e === null && nom.trim() !== '' ? nom.trim() : sinon),
    );
  });
}

export async function jeter(chemin: string): Promise<void> {
  if (!enEssai()) return shell.trashItem(chemin);
  const corbeille = join(app.getPath('userData'), 'corbeille');
  await mkdir(corbeille, { recursive: true });
  await rename(chemin, join(corbeille, `${Date.now()} ${basename(chemin)}`));
}
