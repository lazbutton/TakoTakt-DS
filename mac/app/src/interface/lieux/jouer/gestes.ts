// Ce que Jouer fait d'une colonne ou d'une scène, à la souris comme depuis un contrôleur : couper, isoler, faire jouer
// dans une scène, ajouter une scène. Tout passe par atelier : un geste, une annulation. Lancer une scène, elle, n'est
// pas au projet : atelier.lancerScene.
import { NOMBRES } from '../../../gen/registre';
import { auMorceau, BATTERIE, NOMME_VIDE, valeurDe, type Adresse, type Nomme } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { sEntendent } from '../../etat/vues';
import { JOUER } from '../../textes/jouer';
import { adresseDansLaScene, adresseDeColonne, COLONNES, estCoupee, sEntend, type Colonne } from './colonnes';

// --- S'entendre, écouter seule, couper -------------------------------------------------------------

/** Le réglage qui l'écoute seule. */
const adresseSeule = (c: Colonne): Adresse =>
  c.fut === null
    ? { tranche: c.piste, rang: 0, id: 'tranche.solo' }
    : { tranche: c.piste, rang: c.fut, id: 'fut_jeu.solo' };
const estSeule = (c: Colonne): boolean => atelier.valeur(adresseSeule(c)) !== 0;
const futsSeuls = (): readonly Colonne[] => COLONNES.filter((c) => c.fut !== null && estSeule(c));

/** S'entend-elle ? L'écoute seule l'emporte sur tout. Sinon, en jouant, ce que dit le moteur, scène comprise ; à
 * l'arrêt, les coupures : le moteur, lui, parlerait encore de la dernière scène de la boucle. */
export function estEntendue(c: Colonne): boolean {
  const futs = futsSeuls();
  if (c.fut !== null && futs.length > 0) return futs.includes(c);
  if (c.fut === null && (futs.length > 0 || COLONNES.some((x) => x.fut === null && estSeule(x)))) return estIsolee(c);
  return atelier.joue
    ? sEntend(c, atelier.entendues, atelier.futsEntendus)
    : (sEntendent(atelier.projet)[c.piste] ?? true) && (c.fut === null || !estCoupee(atelier.projet, c));
}

/** La batterie l'est aussi par ses fûts : c'est elle qu'on entend, et son casque les quitte. */
export const estIsolee = (c: Colonne): boolean =>
  estSeule(c) || (c.fut === null && c.piste === BATTERIE && futsSeuls().length > 0);

/** N'écouter qu'elle, avec celles qu'on écoute déjà seules ; ou y renoncer. */
export function isoler(c: Colonne): void {
  const futs = c.fut === null && c.piste === BATTERIE ? futsSeuls() : [];
  if (futs.length === 0) return atelier.regler(adresseSeule(c), estSeule(c) ? 0 : 1);
  const operations = [c, ...futs].filter(estSeule).map((x) => ({
    op: 'regler' as const,
    adresse: adresseSeule(x),
    valeur: 0,
  }));
  atelier.faire({ op: 'ensemble', nom: 'isoler', operations });
}

export const couper = (c: Colonne): void =>
  atelier.regler(adresseDeColonne('muet', c.rang), estCoupee(atelier.projet, c) ? 0 : 1);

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
