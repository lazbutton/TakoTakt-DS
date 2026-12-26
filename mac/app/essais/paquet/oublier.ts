// macOS retient toute app qu'on lance, et les fichiers qu'elle dit ouvrir. Une forme d'essai restée dans build/ passait
// devant l'app installée : un double-clic sur un morceau ouvrait une version d'essai de l'avant-veille (26 décembre 2026).
// En partant, les essais du paquet font oublier les leurs. Rien n'est effacé.
import { execFileSync } from 'node:child_process';

import { ESSAI, GARDEE, LSREGISTER } from './formes';

/** Vitest l'appelle après le dernier essai (« globalSetup », dans vitest.config.ts). */
export function teardown(): void {
  for (const app of [ESSAI, GARDEE]) {
    try {
      execFileSync(LSREGISTER, ['-u', app], { stdio: 'ignore' });
    } catch {
      // macOS ne la connaissait pas.
    }
  }
}
