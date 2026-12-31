// TakoTakt Atelier : les calculs de TakoTakt Lab (S752), des cordes, des voix, des nappes et des bandes tirées d'un sample.
// C'est un programme à part, atelier-lab (mac/moteur/src/outils/lab.c), posé à côté du moteur : il fait avec un WAV le geste
// du Lab et écrit son .son, que le moteur relit ensuite comme tout son du Lab (contrats/IMPORT.md).
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import type { Resultat, SonCuit, TypeCuit } from '../pont/api';
import { relireParLeMoteur } from './ds';
import { echec, lire } from './fichiers';

/** Une nappe d'une prise d'une minute prend quelques secondes ; au-delà, le programme est bloqué. */
const PATIENCE_LAB = 60_000;
/** Ce que le Lab écrit : la plus longue prise, ses zones et la prise brute, avec de la marge. */
const SON_MAX = 64 * 1024 * 1024;

/** Le programme du Lab, à côté d'atelier-moteur. */
export const programmeDuLab = (moteur: string): string => join(dirname(moteur), 'atelier-lab');

export interface OptionsCuire {
  /** Celui d'atelier-moteur : le Lab est à côté. */
  moteur: string;
  /** Où poser la carte d'un instant, dans un dossier retiré après. */
  travail: string;
  patience?: number;
  /** L'app se ferme : le programme est tué. */
  arret?: AbortSignal | undefined;
}

/** Il devient le nom du fichier : ni dossier, ni fichier caché. */
export const nomPourLeLab = (nom: unknown): nom is string =>
  typeof nom === 'string' && /^[^./\\\p{Cc}][^/\\\p{Cc}]*$/u.test(nom) && Buffer.byteLength(nom) <= 90;

const fabriquer = (
  dossier: string,
  fichier: string,
  type: TypeCuit,
  o: OptionsCuire,
): Promise<Resultat<{ cible: string }>> =>
  // prettier-ignore
  new Promise((ok) => {
    execFile(
      programmeDuLab(o.moteur),
      [dossier, fichier, type],
      { encoding: 'utf8', timeout: o.patience ?? PATIENCE_LAB, killSignal: 'SIGKILL', signal: o.arret },
      (e, sortie, erreurs) => {
        if (e === null) ok({ ok: true, cible: sortie.trim() });
        // Un code de sortie : il a jugé le son (« short », « unreadable »…). Sinon il ne s'est pas lancé, ou on l'a tué.
        else ok(echec(typeof e.code === 'number' ? 'illisible' : 'moteur', erreurs.trim() || e.message));
      },
    );
  });

/** Ce que fait le Lab de ce WAV, importé sous ce nom : son .son, et ce que le moteur en relit. */
export async function cuire(type: TypeCuit, nom: string, wav: Uint8Array, o: OptionsCuire): Promise<Resultat<SonCuit>> {
  let dossier: string | null = null;
  try {
    dossier = await mkdtemp(join(o.travail, 'atelier-lab-'));
    const importes = join(dossier, 'takotakt', 'import');
    await mkdir(importes, { recursive: true });
    await writeFile(join(importes, `${nom}.wav`), wav, { flag: 'wx', mode: 0o600 });
    const fait = await fabriquer(dossier, `${nom}.wav`, type, o);
    if (!fait.ok) return fait;
    const son = join(dossier, 'takotakt', 'sons', `${fait.cible}.son`);
    const lu = await lire(son, SON_MAX, { lien: false });
    if (!lu.ok) return lu;
    const relu = await relireParLeMoteur(o.moteur, son, { arret: o.arret, format: 'takotakt-lab' });
    if (!relu.ok) return relu;
    return { ok: true, octets: lu.octets, relu: relu.projet };
  } catch (e) {
    return echec('moteur', e);
  } finally {
    if (dossier !== null) await rm(dossier, { recursive: true, force: true }).catch(() => undefined);
  }
}
