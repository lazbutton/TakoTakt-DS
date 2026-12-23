// Lance une app gardée (essais/paquet/formes/gardee/garde.mjs) : elle finit au moment de créer sa fenêtre, quoi qu'elle ait
// écouté. C'est ainsi qu'un essai regarde ce que fait une app publiée sans jamais risquer d'en montrer une.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

/** « ferme » : elle a fini sans ouvrir de fenêtre. « ecoute » : elle s'ouvrait, et avait pris ATELIER_DONNEES. */
export type Gardee = { ferme: number | string; dit: string } | { ecoute: boolean; dit: string };

/** Lue après coup, dans son dossier : pour qui la lance autrement (open). */
export function ouverture(dossier: string): { ecoute: boolean } | null {
  const ou = join(dossier, 'ouverte.json');
  return existsSync(ou) ? (JSON.parse(readFileSync(ou, 'utf8')) as { ecoute: boolean }) : null;
}

export function lancerGardee(
  programme: string,
  dossier: string,
  options: readonly string[] = [],
  env: Readonly<Record<string, string>> = {},
): Gardee {
  rmSync(dossier, { recursive: true, force: true });
  mkdirSync(dossier, { recursive: true });
  const r = spawnSync(programme, options, {
    env: {
      ...process.env,
      GARDE_DOSSIER: dossier,
      ATELIER_ESSAI: '1',
      ATELIER_DONNEES: join(dossier, 'donnees-de-l-essai'),
      ATELIER_MOTEUR: '/usr/bin/false',
      ...env,
    },
    encoding: 'utf8',
    timeout: 60_000,
    killSignal: 'SIGKILL',
  });
  const dit = r.stdout + r.stderr;
  const o = ouverture(dossier);
  return o === null ? { ferme: r.signal ?? r.status ?? 'jamais lancée', dit } : { ...o, dit };
}
