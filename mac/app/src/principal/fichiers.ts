// TakoTakt Atelier : lire et écrire des fichiers sans jamais lever. Tout échec est un « Echec » avec
// sa raison : une carte retirée au milieu d'une lecture n'est qu'une réponse de plus.
import { randomBytes } from 'node:crypto';
import { constants, readdirSync, renameSync, rmdirSync } from 'node:fs';
import { lstat, open, realpath, rename, rm, stat } from 'node:fs/promises';
import { basename, dirname, extname, isAbsolute, join } from 'node:path';

import type { Echec, RaisonFichier, Recent, Resultat } from '../pont/api';

/** Un projet `.atelier` est un JSON de quelques centaines de Ko ; au-delà, ce n'en est pas un. */
export const PROJET_MAX = 64 * 1024 * 1024;
export const RECENTS_MAX = 12;

export function echec(raison: RaisonFichier, detail: unknown): Echec {
  return { ok: false, raison, detail: detail instanceof Error ? detail.message : String(detail) };
}

/** Le code d'une erreur du système (ENOENT…), s'il y en a un. */
export function codeDe(e: unknown): string {
  return typeof e === 'object' && e !== null && 'code' in e ? String(e.code) : '';
}

/** La raison d'une erreur du système ; « sinon » : celle qu'on donne quand elle ne dit rien de plus. */
export function raisonDe(e: unknown, sinon: RaisonFichier): RaisonFichier {
  switch (codeDe(e)) {
    case 'ENOENT':
    case 'ENOTDIR':
    case 'ENXIO':
    case 'ENODEV':
    case 'ESTALE':
      return 'absent';
    case 'EACCES':
    case 'EPERM':
      return 'interdit';
    default:
      return sinon;
  }
}

/** Le nom d'un fichier, sans dossier ni extension. */
export const nomDe = (chemin: string): string => basename(chemin, extname(chemin));

export interface OptionsLire {
  /** Celui de Node, sauf dans les essais. */
  ouvrir?: typeof open | undefined;
  /** Faux : un lien à cette place n'est pas suivi. */
  lien?: boolean;
}

/** Lit un fichier entier, `max` octets au plus. « modifie » : sa dernière modification, en millisecondes. */
export async function lire(
  chemin: string,
  max: number,
  { ouvrir = open, lien = true }: OptionsLire = {},
): Promise<Resultat<{ octets: Uint8Array<ArrayBuffer>; modifie: number }>> {
  let fichier;
  try {
    // O_NONBLOCK : un tube nommé posé là ne nous retient pas.
    fichier = await ouvrir(chemin, constants.O_RDONLY | constants.O_NONBLOCK | (lien ? 0 : constants.O_NOFOLLOW));
  } catch (e) {
    return echec(raisonDe(e, 'lecture'), e);
  }
  try {
    const infos = await fichier.stat();
    if (!infos.isFile()) return echec('lecture', `${chemin}: not a file`);
    if (infos.size > max) return echec('trop_grand', `${chemin}: ${infos.size} bytes, ${max} at most`);
    const octets = new Uint8Array(infos.size);
    let lus = 0;
    while (lus < octets.length) {
      const { bytesRead } = await fichier.read(octets, lus, octets.length - lus, lus);
      if (bytesRead === 0) return echec('lecture', `${chemin}: cut at ${lus} bytes of ${octets.length}`);
      lus += bytesRead;
    }
    return { ok: true, octets, modifie: infos.mtimeMs };
  } catch (e) {
    return echec(raisonDe(e, 'lecture'), e);
  } finally {
    // Sur un volume retiré, fermer échoue aussi.
    await fichier.close().catch(() => undefined);
  }
}

/** Lit un fichier de texte en UTF-8. */
export async function lireTexte(chemin: string, max = PROJET_MAX): Promise<Resultat<{ texte: string }>> {
  const lu = await lire(chemin, max);
  if (!lu.ok) return lu;
  try {
    return { ok: true, texte: new TextDecoder('utf-8', { fatal: true }).decode(lu.octets) };
  } catch (e) {
    return echec('lecture', e);
  }
}

/**
 * Écrit un fichier entier ou pas du tout : à côté d'abord, puis le nouveau prend la place de
 * l'ancien d'un coup. Une coupure de courant ou un disque plein laissent l'ancien intact.
 */
export async function ecrire(chemin: string, texte: string): Promise<Resultat<object>> {
  let provisoire: string | null = null;
  try {
    // Un alias reste un alias : c'est le fichier qu'il désigne qui change.
    const vrai = await realpath(chemin).catch(() => chemin);
    const avant = await stat(vrai).catch(() => null);
    if (avant !== null && !avant.isFile()) return echec('ecriture', `${chemin}: not a file`);
    // Sans le nom du fichier : le sien peut déjà faire les 255 octets que macOS permet.
    provisoire = join(dirname(vrai), `.atelier-${randomBytes(6).toString('hex')}.tmp`);
    const fichier = await open(provisoire, 'wx', avant === null ? 0o644 : avant.mode & 0o777);
    try {
      await fichier.writeFile(texte, 'utf8');
      await fichier.sync();
    } finally {
      await fichier.close();
    }
    await rename(provisoire, vrai);
    return { ok: true };
  } catch (e) {
    if (provisoire !== null) await rm(provisoire, { force: true }).catch(() => undefined);
    return echec(raisonDe(e, 'ecriture'), e);
  }
}

/**
 * Range les fichiers des pistes que le moteur a écrits dans « travail » : ils vont dans « dossier », sous le nom que
 * l'app leur a donné, par la tranche que dit le début de leur nom (« 9 Track 6.wav » : la tranche 8). Un fichier sans
 * nom prévu garde le sien. « travail », vide, est retiré. Rien n'est fait deux fois : deux fichiers ne portent jamais
 * le même nom (leur numéro). Ne lève pas : rend ce qui a raté, ou null.
 */
export function ranger(travail: string, dossier: string, noms: ReadonlyMap<number, string>): string | null {
  try {
    for (const f of readdirSync(travail)) {
      const tranche = Number.parseInt(f, 10) - 1;
      const nom = noms.get(tranche);
      renameSync(join(travail, f), join(dossier, nom === undefined ? f : `${nom}.wav`));
    }
    rmdirSync(travail);
    return null;
  } catch (e) {
    return String(e);
  }
}

/** Un chemin que rien n'occupe : « Démo.atelier », sinon « Démo 2.atelier »… */
export async function cheminLibre(dossier: string, nom: string, extension: string): Promise<string> {
  for (let n = 1; ; n++) {
    const chemin = join(dossier, `${nom}${n === 1 ? '' : ` ${n}`}${extension}`);
    // Un alias qui ne mène nulle part occupe la place aussi.
    if (
      await lstat(chemin).then(
        () => false,
        (e: unknown) => codeDe(e) === 'ENOENT',
      )
    )
      return chemin;
    if (n >= 1000) return chemin;
  }
}

/** Les derniers projets ouverts ou enregistrés, le plus récent d'abord, gardés dans un petit JSON. */
export class Recents {
  private liste: Promise<string[]> | null = null;
  private ecriture: Promise<unknown> = Promise.resolve();

  constructor(private readonly ou: string) {}

  private lire(): Promise<string[]> {
    this.liste ??= lireTexte(this.ou, 1024 * 1024).then((lu) => {
      if (!lu.ok) return [];
      try {
        const v: unknown = JSON.parse(lu.texte);
        return Array.isArray(v)
          ? v.filter((c): c is string => typeof c === 'string' && isAbsolute(c)).slice(0, RECENTS_MAX)
          : [];
      } catch {
        return [];
      }
    });
    return this.liste;
  }

  private changer(faire: (liste: string[]) => string[]): Promise<void> {
    const suite = this.lire().then(faire);
    this.liste = suite;
    // Une écriture à la fois : la dernière gagne. Un échec ne coûte que la mémoire des récents.
    this.ecriture = Promise.all([suite, this.ecriture]).then(([l]) => ecrire(this.ou, JSON.stringify(l, null, 2)));
    return this.ecriture.then(() => undefined);
  }

  ajouter(chemin: string): Promise<void> {
    return this.changer((l) => [chemin, ...l.filter((c) => c !== chemin)].slice(0, RECENTS_MAX));
  }

  /** Il a changé de nom : il garde son rang. */
  remplacer(de: string, vers: string): Promise<void> {
    return this.changer((l) => [...new Set(l.map((c) => (c === de ? vers : c)))]);
  }

  oublier(): Promise<void> {
    return this.changer(() => []);
  }

  async contient(chemin: string): Promise<boolean> {
    return (await this.lire()).includes(chemin);
  }

  async lister(): Promise<Recent[]> {
    const liste = await this.lire();
    return Promise.all(
      liste.map(async (chemin) => {
        const infos = await stat(chemin).catch(() => null);
        const present = infos?.isFile() ?? false;
        return {
          chemin,
          nom: nomDe(chemin),
          present,
          ...(present && infos !== null ? { modifie: Math.round(infos.mtimeMs) } : {}),
        };
      }),
    );
  }
}
