// TakoTakt Atelier : les projets de la DS (`.sds`), en lecture seule. La carte de la R4 est un volume
// qui porte takotakt/projets/ ; un dossier du Mac va aussi bien. Rien ici n'écrit sur la carte, et
// le moteur ne la touche pas non plus : il relit une copie. (Y poser un morceau : vers-ds.ts.)
import { execFile } from 'node:child_process';
import { constants, watch, type FSWatcher } from 'node:fs';
import { lstat, mkdtemp, open, readdir, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, join, sep } from 'node:path';

import { sonsNommes } from '../modele/sonLab';
import type { DossierSds, FichierSds, ImportSds, Resultat } from '../pont/api';
import { codeDe, echec, lire, nomDe, raisonDe } from './fichiers';

/** Un projet de la DS fait quelques Ko (projet_t, source/coeur/projet.h). */
export const SDS_MAX = 1024 * 1024;
/** Le dossier de l'app sur une carte (source/ds/stockage.c). */
const PROJETS_DE_LA_CARTE = ['takotakt', 'projets'];
/** Le dossier des sons du Lab, à côté de celui des projets. */
const SONS_DE_LA_CARTE = 'sons';
/** Un son du Lab : deux mégaoctets au plus sur une DS, davantage d'un iPhone ; au-delà de ceci, aucun morceau ne le porterait. */
export const SON_MAX = 16 * 1024 * 1024;
/** Un nom que la DS accepte (projet_fichier_valide, source/coeur/projet.c) : jamais un chemin. */
export const NOM_DE_SON = /^[^./\\:\p{Cc}][^/\\:\p{Cc}]{0,30}$/u;
/** Le vidage d'un projet de la DS fait quelques centaines de Ko. */
const JSON_MAX = 16 * 1024 * 1024;
/** Relire un projet prend des millisecondes ; au-delà, le moteur est bloqué. */
const PATIENCE_IMPORT = 20_000;
/** Une carte porte quelques dizaines de projets, cinquante au plus sur la DS ; au-delà de ceci, la liste s'arrête. */
export const SDS_PAR_DOSSIER = 2000;
/** Combien de moteurs relisent à la fois : une carte peut porter cinquante projets. */
const IMPORTS_A_LA_FOIS = 4;

const parNom = (a: { nom: string }, b: { nom: string }): number => a.nom.localeCompare(b.nom, 'en', { numeric: true });

/** Les `.sds` d'un dossier, sans ses sous-dossiers. Un fichier qui part pendant la liste n'y est pas. */
export async function listerSds(dossier: string, nom = basename(dossier)): Promise<Resultat<{ dossier: DossierSds }>> {
  let entrees;
  try {
    entrees = await readdir(dossier, { withFileTypes: true });
  } catch (e) {
    return echec(raisonDe(e, 'lecture'), e);
  }
  const fichiers = await Promise.all(
    entrees
      // « ._demo.sds » : ce que macOS pose à côté de chaque fichier sur une carte FAT.
      .filter((f) => f.isFile() && !f.name.startsWith('.') && /\.sds$/i.test(f.name))
      .slice(0, SDS_PAR_DOSSIER)
      .map(async (f): Promise<FichierSds | null> => {
        const chemin = join(dossier, f.name);
        const infos = await stat(chemin).catch(() => null);
        return infos === null ? null : { chemin, nom: nomDe(chemin), taille: infos.size, modifie: infos.mtimeMs };
      }),
  );
  return {
    ok: true,
    dossier: { nom, chemin: dossier, fichiers: fichiers.filter((f) => f !== null).sort(parNom) },
  };
}

/**
 * Les projets d'un volume. Ses deux dossiers doivent être les siens : un lien, qu'un disque prêté peut porter, mènerait
 * la liste ailleurs sur le Mac, ou à un partage du réseau que macOS monterait en le suivant.
 */
async function listerVolume(volume: string, nom: string): Promise<Resultat<{ dossier: DossierSds }>> {
  let la = volume;
  for (const d of PROJETS_DE_LA_CARTE) {
    la = join(la, d);
    try {
      if (!(await lstat(la)).isDirectory()) return echec('absent', `${la}: not a folder of the volume`);
    } catch (e) {
      return echec(raisonDe(e, 'lecture'), e);
    }
  }
  return listerSds(la, nom);
}

/** Les cartes de la DS parmi les volumes : `/Volumes/<nom>/takotakt/projets/`. */
export async function listerCartes(volumes: string): Promise<DossierSds[]> {
  const entrees = await readdir(volumes, { withFileTypes: true }).catch(() => []);
  const cartes = await Promise.all(
    entrees
      // Le disque du Mac y est un alias : passé.
      .filter((v) => v.isDirectory() && !v.name.startsWith('.'))
      .map((v) => listerVolume(join(volumes, v.name), v.name)),
  );
  return cartes.flatMap((c) => (c.ok ? [c.dossier] : [])).sort(parNom);
}

/** Ce chemin (d'un fichier à écrire) est-il sur une carte de la DS ? L'app n'y enregistre ni n'y exporte jamais. */
export async function surUneCarte(chemin: string, volumes: string): Promise<boolean> {
  // Le fichier peut ne pas exister encore, son dossier si ; un alias peut y mener.
  const [racine, fichier, dossier] = await Promise.all([
    realpath(volumes).catch(() => volumes),
    realpath(chemin).catch(() => null),
    realpath(dirname(chemin)).catch(() => dirname(chemin)),
  ]);
  const vrai = fichier ?? join(dossier, basename(chemin));
  if (!vrai.startsWith(racine + sep)) return false;
  const volume = vrai.slice(racine.length + 1).split(sep)[0] ?? '';
  try {
    await stat(join(racine, volume, ...PROJETS_DE_LA_CARTE));
    return true;
  } catch (e) {
    // Dans le doute (un accès refusé), on n'écrit pas.
    return codeDe(e) !== 'ENOENT' && codeDe(e) !== 'ENOTDIR';
  }
}

/** Appelle « change » quand un volume arrive ou part. Rien n'est lu sur les volumes eux-mêmes. */
export function suivreVolumes(volumes: string, change: () => void): () => void {
  let attente: NodeJS.Timeout | null = null;
  let guet: FSWatcher | null = null;
  try {
    guet = watch(volumes, { persistent: false }, () => {
      // Un montage fait plusieurs signaux : un seul avis, une fois posé.
      if (attente !== null) clearTimeout(attente);
      attente = setTimeout(change, 300);
    });
    guet.on('error', () => guet?.close());
  } catch {
    // Pas de dossier des volumes : la liste reste vide, rien à suivre.
  }
  return () => {
    if (attente !== null) clearTimeout(attente);
    guet?.close();
  };
}

/** Lance « atelier-moteur --importer » et rend le JSON qu'il écrit (mac/contrats/IMPORT.md). */
export function relireParLeMoteur(
  programme: string,
  fichier: string,
  {
    patience = PATIENCE_IMPORT,
    arret,
    format = 'takotakt-ds',
  }: { patience?: number | undefined; arret?: AbortSignal | undefined; format?: 'takotakt-ds' | 'takotakt-lab' } = {},
): Promise<Resultat<{ projet: unknown }>> {
  return new Promise((ok) => {
    execFile(
      programme,
      ['--importer', fichier],
      { encoding: 'utf8', maxBuffer: JSON_MAX, timeout: patience, killSignal: 'SIGKILL', signal: arret },
      (e, sortie, erreurs) => {
        if (e !== null) {
          const detail = erreurs.trim() || e.message;
          // Un code de sortie : il a jugé le fichier. Sinon il ne s'est pas lancé, ou on l'a tué.
          ok(echec(typeof e.code === 'number' ? 'illisible' : 'moteur', detail));
          return;
        }
        try {
          const projet: unknown = JSON.parse(sortie);
          const dit = typeof projet === 'object' && projet !== null ? (projet as { format?: unknown }).format : null;
          if (dit !== format) throw new Error(`this is not a ${format} dump`);
          ok({ ok: true, projet });
        } catch (erreur) {
          ok(echec('moteur', erreur));
        }
      },
    );
  });
}

export interface OptionsImport {
  programme: string;
  /** Où poser la copie que le moteur relit, dans un dossier retiré après. */
  travail: string;
  patience?: number;
  /** L'app se ferme : le moteur qui relit est tué. */
  arret?: AbortSignal;
  ouvrir?: typeof open;
}

/**
 * Les sons du Lab que nomme ce projet, d'où qu'il vienne : sur une carte, takotakt/sons/ est à côté de takotakt/projets/ ;
 * d'un dossier copié sur le Mac, ils peuvent aussi être dedans, ou avec les projets. Celui qui n'y est pas manque, sans
 * empêcher l'import. Ni un lien, ni un dossier qui en est un, ne se suit (voir listerVolume).
 */
async function trouverSons(
  chemin: string,
  noms: readonly string[],
  ouvrir?: typeof open,
): Promise<Record<string, Uint8Array>> {
  const sons: Record<string, Uint8Array> = {};
  const la = dirname(chemin);
  for (const dossier of [join(dirname(la), SONS_DE_LA_CARTE), join(la, SONS_DE_LA_CARTE), la]) {
    const manquent = noms.filter((n) => NOM_DE_SON.test(n) && !Object.hasOwn(sons, n));
    if (manquent.length === 0) break;
    const vrai = await lstat(dossier).catch(() => null);
    if (vrai === null || !vrai.isDirectory()) continue;
    const entrees = await readdir(dossier, { withFileTypes: true }).catch(() => []);
    // La carte de la DS ne distingue pas Aurora.son d'aurora.son.
    const presents = new Map(entrees.filter((e) => e.isFile()).map((e) => [e.name.toLowerCase(), e.name]));
    for (const nom of manquent) {
      const fichier = presents.get(`${nom}.son`.toLowerCase());
      if (fichier === undefined) continue;
      const lu = await lire(join(dossier, fichier), SON_MAX, { ouvrir, lien: false });
      if (lu.ok) sons[nom] = lu.octets;
    }
  }
  return sons;
}

/** Lit un `.sds` une seule fois, puis le fait relire par le moteur : le projet et le fichier vont ensemble. */
export async function importerSds(chemin: string, options: OptionsImport): Promise<Resultat<ImportSds>> {
  // La liste ne donne pas de lien : s'il y en a un à cette place, il est arrivé depuis.
  const lu = await lire(chemin, SDS_MAX, { ouvrir: options.ouvrir, lien: false });
  if (!lu.ok) return lu;
  let dossier: string | null = null;
  try {
    dossier = await mkdtemp(join(options.travail, 'atelier-import-'));
    // Le même nom : le vidage le reprend (« fichier »).
    const copie = join(dossier, basename(chemin));
    await writeFile(copie, lu.octets, { flag: constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL, mode: 0o600 });
    const relu = await relireParLeMoteur(options.programme, copie, options);
    if (!relu.ok) return relu;
    const sons = await trouverSons(chemin, sonsNommes(relu.projet), options.ouvrir);
    return { ok: true, projet: relu.projet, sds: lu.octets, sons };
  } catch (e) {
    return echec('moteur', e);
  } finally {
    if (dossier !== null) await rm(dossier, { recursive: true, force: true }).catch(() => undefined);
  }
}

/** Laisse passer « nombre » tâches à la fois ; les autres attendent leur tour. */
export function parPaquets(nombre = IMPORTS_A_LA_FOIS): <T>(tache: () => Promise<T>) => Promise<T> {
  let libres = nombre;
  const file: (() => void)[] = [];
  return async (tache) => {
    if (libres > 0) libres--;
    else await new Promise<void>((ok) => file.push(ok));
    try {
      return await tache();
    } finally {
      const suivante = file.shift();
      if (suivante === undefined) libres++;
      else suivante();
    }
  };
}
