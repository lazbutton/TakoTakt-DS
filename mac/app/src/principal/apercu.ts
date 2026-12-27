// TakoTakt Atelier : les deux écrans de la DS pour un projet, dessinés par le code de la DS lui-même.
// C'est un programme à part, atelier-apercu (mac/moteur/src/outils/apercu.c), posé à côté du moteur :
// celui qui joue n'en sait rien.
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import type { ApercuDs, Resultat } from '../pont/api';
import { echec } from './fichiers';

/** Dessiner prend des centièmes de seconde ; au-delà, le programme est bloqué. */
const PATIENCE_APERCU = 20_000;

/** Le programme de l'aperçu, à côté d'atelier-moteur. */
export const programmeDApercu = (moteur: string): string => join(dirname(moteur), 'atelier-apercu');

export interface OptionsApercu {
  programme: string;
  /** Où poser le projet et l'image, dans un dossier retiré après. */
  travail: string;
  patience?: number;
  /** L'app se ferme : le programme est tué. */
  arret?: AbortSignal;
}

const dessiner = (sds: string, png: string, o: OptionsApercu): Promise<Resultat<object>> =>
  new Promise((ok) => {
    execFile(
      o.programme,
      [sds, png],
      { encoding: 'utf8', timeout: o.patience ?? PATIENCE_APERCU, killSignal: 'SIGKILL', signal: o.arret },
      (e, _, erreurs) => {
        if (e === null) ok({ ok: true });
        // Un code de sortie : il a jugé le projet. Sinon il ne s'est pas lancé, il est tombé, ou on l'a tué.
        else ok(echec(typeof e.code === 'number' ? 'illisible' : 'moteur', erreurs.trim() || e.message));
      },
    );
  });

/** Dessine les écrans de la DS pour ces octets d'un `.sds`. */
export async function apercevoir(sds: Uint8Array, options: OptionsApercu): Promise<Resultat<ApercuDs>> {
  let dossier: string | null = null;
  try {
    dossier = await mkdtemp(join(options.travail, 'atelier-apercu-'));
    const [projet, png] = [join(dossier, 'projet.sds'), join(dossier, 'ecrans.png')];
    await writeFile(projet, sds, { flag: 'wx', mode: 0o600 });
    const fait = await dessiner(projet, png, options);
    if (!fait.ok) return fait;
    return { ok: true, image: `data:image/png;base64,${(await readFile(png)).toString('base64')}` };
  } catch (e) {
    return echec('moteur', e);
  } finally {
    if (dossier !== null) await rm(dossier, { recursive: true, force: true }).catch(() => undefined);
  }
}
