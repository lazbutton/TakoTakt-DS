// Ce que montre l'app en s'ouvrant, et quand le départ paraît (S210).
//
//   1. Au lancement : le dernier morceau, là où on l'a laissé. Le départ ne s'ouvre que s'il n'y en a pas, s'il n'est
//      plus à sa place ou s'il refuse de s'ouvrir. entree.ts attend la réponse avant de poser la fenêtre : on ne voit
//      ni un projet vide ni un départ qui s'en va.
//   2. ⌘N, « Nouveau » du menu de macOS et le menu du morceau, par « ouvrirLeDepart » : il demande d'abord quoi faire
//      d'un projet modifié.
//
// Une page rechargée après un plantage n'est pas un lancement : ni départ, ni dernier morceau (s'il a fait tomber la
// page, il recommencerait).
import type { FichierLu, Pont, Recent, Resultat } from '../../../pont/api';
import { atelier } from '../../etat/atelier.svelte';
import { placeLaissee } from '../../etat/laisse.svelte';
import { lieux } from '../../etat/lieux.svelte';
import { SIMPLE_DEPART as T } from '../../textes/simple-depart';

/** Un disque qui ne répond pas ne retient pas l'app : passé ce temps, elle s'ouvre sans son dernier morceau. */
const PATIENCE = 3000;

/** ⌘N, les menus : jamais par-dessus un projet modifié sans demander. */
export async function ouvrirLeDepart(): Promise<void> {
  if (await atelier.laisserLaPlace()) lieux.ouvrir('depart');
}

/** La page a-t-elle été rechargée (après un plantage), et non ouverte ? */
export function rechargee(entrees: readonly { type?: string }[]): boolean {
  return entrees[0]?.type === 'reload';
}

/** Le dernier morceau, et ce qu'en dit le disque ; null : il n'y en a pas. « lu » manque s'il n'est plus à sa place. */
export type Dernier = { readonly recent: Recent; readonly lu?: Resultat<FichierLu> } | null;

export async function lireLeDernier(fichiers: Pick<Pont['fichiers'], 'recents' | 'rouvrir'>): Promise<Dernier> {
  const [recent] = await fichiers.recents();
  if (recent === undefined) return null;
  return recent.present ? { recent, lu: await fichiers.rouvrir(recent.chemin) } : { recent };
}

const attendre = (ms: number): Promise<null> => new Promise((ok) => setTimeout(() => ok(null), ms));

/** Rouvre le dernier morceau. Faux : il n'y en a pas, ou il ne s'ouvre pas, et l'app l'annonce. */
async function rouvrirLeDernier(pont: Pont, patience: number): Promise<boolean> {
  const dernier = await Promise.race([lireLeDernier(pont.fichiers), attendre(patience)]);
  if (dernier === null) return false;
  const { recent, lu } = dernier;
  if (lu?.ok === true) return atelier.ouvrirLe(lu, placeLaissee(lu.chemin));
  if (lu !== undefined) console.warn(`${lu.raison} : ${lu.detail}`);
  atelier.annoncer(lu === undefined || lu.raison === 'absent' ? T.disparu(recent.nom) : T.refuse(recent.nom), true);
  return false;
}

/** Au lancement, avant que la fenêtre ne se montre. */
export async function auLancement(pont: Pont, rechargement: boolean, patience = PATIENCE): Promise<void> {
  if (!rechargement && (await rouvrirLeDernier(pont, patience))) return;
  // Derrière le départ : ce qu'on trouve si on le ferme sans rien choisir. Ouvrir un morceau efface l'annonce.
  const dit = atelier.annonce;
  await atelier.nouveau();
  if (dit !== null) atelier.annoncer(dit.texte, dit.erreur);
  if (!rechargement) lieux.ouvrir('depart');
}
