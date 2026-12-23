// TakoTakt Atelier : ce que l'app écoute du dehors avant même de s'ouvrir, son environnement et sa ligne de
// commande. (Le mode d'essai lui-même : essai.ts.)
//
// Une app publiée n'en écoute rien. Le mode d'essai exécute du code dans la page, cache la fenêtre et remplace le
// moteur ; un autre programme du Mac n'aurait qu'à la lancer avec ces variables pour agir à sa place, avec l'accord
// que macOS lui a donné pour lire les cartes. Deux lieux seulement les écoutent :
//   - le dépôt : « electron build/app », ce que font « make -C mac lancer » et les essais ;
//   - un paquet d'essai, jamais publié : le fichier TEMOIN est dans ses ressources.
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { app } from 'electron';

/** Le fichier qui fait d'un paquet un paquet d'essai, dans ses ressources (Contents/Resources). */
export const TEMOIN = 'essais-permis';

/** D'où l'app se lance, tel qu'Electron le dit. */
export interface Lieu {
  /** app.isPackaged : le programme ne s'appelle pas « Electron ». Un nom se change, donc cela ne suffit pas. */
  emballee: boolean;
  /** process.defaultApp : Electron a reçu l'app en argument. Celle d'un paquet est dans ses ressources, quel que soit
   *  le nom de son programme. */
  enArgument: boolean;
  /** process.resourcesPath. */
  ressources: string;
}

/** L'app est lancée depuis le dépôt. */
export const auDepot = (l: Lieu): boolean => !l.emballee && l.enArgument;

/** Cette app écoute les variables ATELIER_… et prend des options. */
export const essaisPermis = (l: Lieu, existe: (chemin: string) => boolean = existsSync): boolean =>
  auDepot(l) || existe(join(l.ressources, TEMOIN));

/**
 * Pourquoi cette app ne s'ouvre pas ; null : elle s'ouvre. Chromium prend des dizaines d'options : l'une laisse mener la
 * page par une prise (--remote-debugging-port), d'autres lancent un programme avec les droits de l'app
 * (--renderer-cmd-prefix) ou lui ôtent son bac à sable. L'app publiée n'en a besoin d'aucune, donc toutes sont
 * refusées, avant qu'une page n'existe. « sansBac » : l'environnement l'ôte aussi (ELECTRON_DISABLE_SANDBOX).
 */
export function refusDeSOuvrir(permis: boolean, argv: readonly string[], sansBac: boolean): string | null {
  if (permis) return null;
  // Chromium prend une option à un tiret comme à deux. « -psn_0_123 » : macOS le mettait lui-même.
  const option = argv.slice(1).find((a) => a.startsWith('-') && !/^-psn_\d+_\d+$/.test(a));
  if (option !== undefined) return `elle ne prend pas d'option (${option.slice(0, 80)})`;
  return sansBac ? 'le bac à sable de ses pages est ôté' : null;
}

const ici = (): Lieu => ({
  emballee: app.isPackaged,
  enArgument: process.defaultApp === true,
  ressources: process.resourcesPath,
});
let permis: boolean | null = null;
/** Regardé une fois : ce qu'on poserait dans les ressources ensuite n'y change rien. */
const ecoute = (): boolean => (permis ??= essaisPermis(ici()));

/** Lancée depuis le dépôt : les outils de développement sont là. */
export const enDeveloppement = (): boolean => auDepot(ici());

/** Finit tout de suite, sans fenêtre ni moteur, si l'app est lancée d'une façon qu'elle refuse. */
export function refuserLesOptions(): void {
  const refus = refusDeSOuvrir(ecoute(), process.argv, app.commandLine.hasSwitch('no-sandbox'));
  if (refus === null) return;
  process.stderr.write(`TakoTakt Atelier ne s'ouvre pas : ${refus}\n`);
  process.exit(64);
}

/** Une variable d'environnement, absente si elle est vide ou si cette app ne les écoute pas. */
export function env(nom: string): string | undefined {
  const v = ecoute() ? process.env[nom] : undefined;
  return v === '' ? undefined : v;
}

export function enEssai(): boolean {
  return env('ATELIER_ESSAI') === '1';
}
