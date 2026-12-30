// Ce que Jouer fait d'une colonne ou d'une scène, à la souris comme depuis un contrôleur : couper, isoler, faire jouer
// dans une scène, ajouter une scène. Tout passe par atelier : un geste, une annulation. Lancer une scène, elle, n'est
// pas au projet : atelier.lancerScene.
import { auMorceau, NOMME_VIDE, valeurDe, type Adresse, type Nomme } from '../../../../../modele';
import { atelier } from '../../../../etat/atelier.svelte';
import { futsQuiSEntendent, futsSeuls, sEntendent } from '../../../../etat/vues';
import { JOUER } from '../../../../textes/jouer';
import { adresseDansLaScene, adresseDeColonne, estCoupee, sEntend, type Colonne } from './colonnes';
import { SCENES_A_L_ECRAN } from '../../../../etendue';

// --- S'entendre, écouter seule, couper -------------------------------------------------------------

/** Le réglage qui l'écoute seule. */
const adresseSeule = (c: Colonne): Adresse =>
  c.fut === null
    ? { tranche: c.piste, rang: 0, id: 'tranche.solo' }
    : { tranche: c.piste, rang: c.fut, id: 'fut_jeu.solo' };
const estSeule = (c: Colonne): boolean => atelier.valeur(adresseSeule(c)) !== 0;

/** S'entend-elle ? L'écoute seule l'emporte sur tout. Sinon, en jouant, ce que dit le moteur, scène comprise ; à
 * l'arrêt, les coupures : le moteur, lui, parlerait encore de la dernière scène de la boucle. */
export const estEntendue = (c: Colonne): boolean =>
  atelier.joue
    ? sEntend(c, atelier.entendues, atelier.futsEntendus)
    : sEntend(c, sEntendent(atelier.projet), futsQuiSEntendent(atelier.projet));

/** Une piste, où qu'elle soit. Un kit l'est aussi par ses fûts : c'est lui qu'on entend, et son casque les quitte. */
export const laPisteEstIsolee = (tranche: number): boolean =>
  atelier.valeur({ tranche, rang: 0, id: 'tranche.solo' }) !== 0 || futsSeuls(atelier.projet, tranche).length > 0;
/** N'écouter qu'elle, avec celles qu'on écoute déjà seules ; ou y renoncer. */
export function isolerLaPiste(tranche: number): void {
  const elle: Adresse = { tranche, rang: 0, id: 'tranche.solo' };
  const seule = atelier.valeur(elle) !== 0;
  const futs = futsSeuls(atelier.projet, tranche).map((rang): Adresse => ({ tranche, rang, id: 'fut_jeu.solo' }));
  if (futs.length === 0) return atelier.regler(elle, seule ? 0 : 1);
  const operations = [...(seule ? [elle] : []), ...futs].map((adresse) => ({
    op: 'regler' as const,
    adresse,
    valeur: 0,
  }));
  atelier.faire({ op: 'ensemble', nom: 'isoler', operations });
}

export const estIsolee = (c: Colonne): boolean => (c.fut === null ? laPisteEstIsolee(c.piste) : estSeule(c));
export function isoler(c: Colonne): void {
  if (c.fut === null) isolerLaPiste(c.piste);
  else atelier.regler(adresseSeule(c), estSeule(c) ? 0 : 1);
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
  if (n >= SCENES_A_L_ECRAN) return;
  atelier.faire({ op: 'inserer_scene', rang: n, scene: { ...laScene(n - 1), nom: JOUER.scenes.scene(n + 1) } });
}
export function doublerLaScene(rang: number): void {
  if (nombreDeScenes() < SCENES_A_L_ECRAN) atelier.faire({ op: 'inserer_scene', rang: rang + 1, scene: laScene(rang) });
}
export const deplacerLaScene = (de: number, vers: number): void => atelier.faire({ op: 'deplacer_scene', de, vers });
export function retirerLaScene(rang: number): void {
  if (nombreDeScenes() > 1) atelier.faire({ op: 'retirer_scene', rang });
}
export function nommerLaScene(rang: number, nom: string): void {
  if (nom.trim() !== nomDeScene(rang)) atelier.faire({ op: 'nommer', cible: { quoi: 'scene', rang }, nom });
}
