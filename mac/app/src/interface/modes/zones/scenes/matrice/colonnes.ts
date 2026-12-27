// Les colonnes de Jouer : les cinq pistes, puis les fûts de la batterie, chacun avec le réglage qui dit s'il joue dans
// une scène. Jouer montre les huit premières (Kick, Caisse, Charley : les fûts que la DS coupe à part), Jouer complet
// les treize. Où vit chaque réglage d'une colonne (sa tranche, ou le module Couleur de son fût) est dit par les rôles
// des contrôleurs (modele/manettes/vues.ts) : un fader de l'écran et celui de l'APC règlent donc la même chose.
import { FUTS, NOMS_MODELES, reglage, TRANCHES, type IdReglage } from '../../../../../gen/registre';
import { auMorceau, BATTERIE, valeurDe, valeurParmi, type Adresse, type Projet } from '../../../../../modele';
import { adresseDeColonne, futDeColonne, pisteDeColonne } from '../../../../../modele/colonnes';
import { nomDuSon } from '../../../../etat/vues';

export { adresseDeColonne, adresseDeFader } from '../../../../../modele/colonnes';

export interface Colonne {
  /** Son rang, de 0 à 12. */
  readonly rang: number;
  readonly nom: string;
  /** La piste où elle vit, et son fût ; null : la piste entière. */
  readonly piste: number;
  readonly fut: number | null;
  /** Sa teinte (teintes.css, composants/grille/teintes.css). */
  readonly teinte: string;
  /** Le réglage d'une scène qui la fait jouer. */
  readonly scene: IdReglage;
}

const DES_PISTES = ['scene.accords', 'scene.basse', 'scene.arpege', 'scene.melodie', 'scene.batterie'] as const;
const DES_FUTS = [
  'scene.fut1',
  'scene.fut2',
  'scene.fut3',
  'scene.fut4',
  'scene.fut5',
  'scene.fut6',
  'scene.fut7',
  'scene.fut8',
] as const;
/** Les fûts qui ont leur teinte ; les cinq autres n'en ont pas encore, et prennent celle de la batterie. */
const TEINTES_FUTS = ['kick', 'caisse', 'charley'];

export const COLONNES: readonly Colonne[] = [...DES_PISTES, ...DES_FUTS].map((scene, rang) => {
  const [piste, fut] = [pisteDeColonne(rang), futDeColonne(rang)];
  const t = TRANCHES[piste];
  return {
    rang,
    piste,
    fut,
    scene,
    nom: (fut === null ? t?.nom : FUTS[fut]?.[0]) ?? '',
    teinte: (fut === null ? undefined : TEINTES_FUTS[fut]) ?? t?.teinte ?? 'rose',
  };
});
/** Celles du mode simple. */
export const HUIT = COLONNES.slice(0, 8);

/** Ce qui se lit sous son nom : le son de la piste, le modèle du fût. */
export function sousTitre(p: Projet, c: Colonne): string {
  if (c.fut === null) return nomDuSon(p, c.piste);
  const r = reglage('fut.modele');
  const modele = valeurParmi(p.pistes[BATTERIE]?.futs[c.fut]?.reglages ?? {}, r);
  return NOMS_MODELES[c.nom]?.[modele] ?? r.choix[modele] ?? '';
}

export const adresseDansLaScene = (c: Colonne, scene: number): Adresse => auMorceau(c.scene, scene);
export const joueDansLaScene = (p: Projet, c: Colonne, scene: number): boolean =>
  valeurDe(p, adresseDansLaScene(c, scene)) !== 0;
export const estCoupee = (p: Projet, c: Colonne): boolean => valeurDe(p, adresseDeColonne('muet', c.rang)) !== 0;

/** S'entend-elle ? Un fût se tait avec sa piste. « pistes », « futs » : atelier.entendues et atelier.futsEntendus. */
export const sEntend = (c: Colonne, pistes: readonly boolean[], futs: readonly boolean[]): boolean =>
  (pistes[c.piste] ?? true) && (c.fut === null || (futs[c.fut] ?? true));

/** Les durées qu'on propose pour une scène, en mesures : par quatre, car une scène ne fait pas repartir la boucle de
 * quatre mesures (S62). Une durée venue d'ailleurs s'y ajoute, à sa place. */
const DUREES = [4, 8, 12, 16, 20, 24, 28, 32, 40, 48, 56, 64];
export const dureesProposees = (actuelle: number): readonly number[] =>
  DUREES.includes(actuelle) ? DUREES : [...DUREES, actuelle].sort((a, b) => a - b);
