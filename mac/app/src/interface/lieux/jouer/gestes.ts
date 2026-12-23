// Ce que Jouer fait d'une colonne ou d'une scène, à la souris comme depuis un contrôleur : couper, isoler, faire jouer
// dans une scène, ajouter une scène. Tout passe par atelier : un geste, une annulation. Lancer une scène, elle, n'est
// pas au projet : atelier.lancerScene.
import { NOMBRES } from '../../../gen/registre';
import { auMorceau, BATTERIE, NOMME_VIDE, valeurDe, type Nomme } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { sEntendent } from '../../etat/vues';
import { JOUER } from '../../textes/jouer';
import { adresseDansLaScene, adresseDeColonne, estCoupee, sEntend, type Colonne } from './colonnes';
import { ecrireIsoles, isolerLeFut, isolesDe, lireIsoles, rendreLesFuts, type Isolement } from './isoler';

const CLE = 'jouer.isoles';
/** Les fûts qu'on écoute seuls. */
const isoles = () => isolesDe(atelier.projet, lireIsoles(atelier.ecran[CLE]));
function appliquer({ operation, garde }: Isolement): void {
  atelier.faire(operation);
  atelier.noterEcran(CLE, ecrireIsoles(garde));
}

/** S'entend-elle ? En jouant, ce que dit le moteur, scène comprise. À l'arrêt, ce que disent les coupures et l'écoute
 * seule : le moteur, lui, parlerait encore de la dernière scène de la boucle. */
export const estEntendue = (c: Colonne): boolean =>
  atelier.joue
    ? sEntend(c, atelier.entendues, atelier.futsEntendus)
    : (sEntendent(atelier.projet)[c.piste] ?? true) && (c.fut === null || !estCoupee(atelier.projet, c));

export const estIsolee = (c: Colonne): boolean =>
  c.fut === null
    ? atelier.valeur({ tranche: c.piste, rang: 0, id: 'tranche.solo' }) !== 0
    : isoles().futs.includes(c.fut);

/** N'écouter qu'elle, avec celles qu'on écoute déjà seules ; ou y renoncer. */
export function isoler(c: Colonne): void {
  const ici = isoles();
  if (c.fut !== null) appliquer(isolerLeFut(atelier.projet, ici, c.fut));
  // La batterie n'est seule que pour un de ses fûts : les quitter la rend comme avant.
  else if (c.piste === BATTERIE && ici.futs.length > 0) appliquer(rendreLesFuts(ici));
  else atelier.basculer(c.piste, 'tranche.solo');
}

export function couper(c: Colonne): void {
  const ici = isoles();
  // Rouvrir un fût pendant qu'on en écoute un autre seul, c'est l'écouter aussi.
  if (c.fut !== null && ici.futs.length > 0 && !ici.futs.includes(c.fut)) isoler(c);
  else atelier.regler(adresseDeColonne('muet', c.rang), estCoupee(atelier.projet, c) ? 0 : 1);
}

export function basculerDansLaScene(c: Colonne, scene: number): void {
  const a = adresseDansLaScene(c, scene);
  atelier.regler(a, atelier.valeur(a) === 0 ? 1 : 0);
}

// --- Les scènes ----------------------------------------------------------------------------------

export const nombreDeScenes = (): number => valeurDe(atelier.projet, auMorceau('morceau.nb_scenes'));
const laScene = (rang: number): Nomme => atelier.projet.morceau.scenes[rang] ?? NOMME_VIDE;
/** Son nom, ou « Scène 3 ». */
export const nomDeScene = (rang: number): string => laScene(rang).nom || JOUER.scenes.scene(rang + 1);

/** Une scène de plus à la fin : elle part de la dernière, on y change ce qu'on veut. */
export function ajouterUneScene(): void {
  const n = nombreDeScenes();
  if (n >= NOMBRES.scenes) return;
  atelier.faire({ op: 'inserer_scene', rang: n, scene: { ...laScene(n - 1), nom: JOUER.scenes.scene(n + 1) } });
}
export function doublerLaScene(rang: number): void {
  if (nombreDeScenes() < NOMBRES.scenes) atelier.faire({ op: 'inserer_scene', rang: rang + 1, scene: laScene(rang) });
}
export const deplacerLaScene = (de: number, vers: number): void => atelier.faire({ op: 'deplacer_scene', de, vers });
export function retirerLaScene(rang: number): void {
  if (nombreDeScenes() > 1) atelier.faire({ op: 'retirer_scene', rang });
}
export function nommerLaScene(rang: number, nom: string): void {
  if (nom.trim() !== nomDeScene(rang)) atelier.faire({ op: 'nommer', cible: { quoi: 'scene', rang }, nom });
}
