// Ce que la feuille Exporter dit d'avance, sans écran : la durée de chacun des trois choix, les fichiers qu'écrira
// « les pistes », et la façon de montrer un chemin. La durée du morceau est celle de Jouer (etat/live.svelte.ts).
import { TRANCHES } from '../../../gen/registre';
import {
  auMorceau,
  BATTERIE,
  estUnKit,
  lesPistes,
  longueurDuFut,
  nomDeLaPiste,
  reglageDeScene,
  valeurDe,
  type Projet,
} from '../../../modele';
import type { DemandeExport, NomDeFichier } from '../../../pont/api';
import { nomDeFichier } from '../../../pont/noms';
import { EXPORTER } from '../../textes/exporter';
import { dureeDuMorceau } from '../../etat/live.svelte';
import { futsSeuls, seule, unRetourSeul, uneSeule } from '../../etat/vues';

export type Choix = 'morceau' | 'boucle' | 'pistes';
export const CHOIX: readonly Choix[] = ['morceau', 'boucle', 'pistes'];

/** La boucle : quatre mesures, le champ « mesures » d'« exporter ». */
export const MESURES_DE_LA_BOUCLE = 4;

const tempo = (p: Projet): number => valeurDe(p, auMorceau('morceau.tempo'));
export const dureeDeLaBoucle = (p: Projet): number => (MESURES_DE_LA_BOUCLE * 240) / tempo(p);

// --- Les fichiers des pistes -------------------------------------------------------------------

const RETOURS = [
  { tranche: 5, envoi: 'tranche.envoi_echo', duFut: 'fut_couleur.echo' },
  { tranche: 6, envoi: 'tranche.envoi_reverbe', duFut: 'fut_couleur.reverbe' },
] as const;

const coche = (p: Projet, tranche: number, id: 'tranche.muet' | 'tranche.solo'): boolean =>
  valeurDe(p, { tranche, rang: 0, id }) !== 0;

const SCENES_DES_FUTS = [
  'scene.fut1',
  'scene.fut2',
  'scene.fut3',
  'scene.fut4',
  'scene.fut5',
  'scene.fut6',
  'scene.fut7',
  'scene.fut8',
] as const;

/** Les fûts qui sonnent dans la piste d'un kit : ceux qui ont une frappe et qu'une scène joue, s'ils ne sont pas coupés.
 * Un fût écouté seul joue quoi qu'en disent la scène et son muet, et fait taire les autres (S86). Une scène ne dit rien
 * des fûts d'un kit de plus : son muet les tient seul (S116). */
function futsQuiJouent(p: Projet, tranche: number, scenes: readonly number[]): number[] {
  const piste = p.pistes[tranche];
  if (piste === undefined) return [];
  const seuls = futsSeuls(p, tranche);
  return piste.futs.flatMap((fut, rang) => {
    // Ce qui est écrit après la fin de sa boucle dort.
    if (!fut.frappes.slice(0, longueurDuFut(piste, rang)).some((f) => (f.reglages['frappe.actif'] ?? 0) !== 0))
      return [];
    if (seuls.length > 0) return seuls.includes(rang) ? [rang] : [];
    if (valeurDe(p, { tranche, rang, id: 'fut_jeu.muet' }) !== 0) return [];
    if (tranche !== BATTERIE) return [rang];
    const id = SCENES_DES_FUTS[rang];
    return id !== undefined && scenes.some((s) => valeurDe(p, auMorceau(id, s)) !== 0) ? [rang] : [];
  });
}

/** Cette piste joue-t-elle quelque part dans le morceau ? Pendant le déroulé, une coupure du projet la tait d'un bout à
 * l'autre, une écoute seule la fait jouer dans toutes les scènes (S62). */
function sonne(p: Projet, t: number): boolean {
  const isolee = seule(p, t);
  if (uneSeule(p) ? !isolee : coche(p, t, 'tranche.muet')) return false;
  const scenes = Array.from({ length: valeurDe(p, auMorceau('morceau.nb_scenes')) }, (_, s) => s);
  const id = reglageDeScene(t);
  if (!isolee && (id === null || !scenes.some((s) => valeurDe(p, auMorceau(id, s)) !== 0))) return false;
  const piste = p.pistes[t];
  if (piste === undefined) return false;
  if (estUnKit(t, piste)) return futsQuiJouent(p, t, scenes).length > 0;
  return piste.pas.slice(0, valeurDe(p, { tranche: t, rang: 0, id: 'motif.longueur' })).some((pas) => {
    return (pas.reglages['pas.actif'] ?? 0) !== 0;
  });
}

/** Ce retour sonne-t-il ? Il reçoit l'envoi d'une piste qui joue, ou celui d'un de ses fûts. Un retour écouté seul fait
 * taire l'autre, et s'entend même coupé (S88). */
function retourSonne(p: Projet, retour: (typeof RETOURS)[number], pistes: readonly number[]): boolean {
  if (unRetourSeul(p) ? !coche(p, retour.tranche, 'tranche.solo') : coche(p, retour.tranche, 'tranche.muet'))
    return false;
  const scenes = Array.from({ length: valeurDe(p, auMorceau('morceau.nb_scenes')) }, (_, s) => s);
  return pistes.some((t) => {
    if (valeurDe(p, { tranche: t, rang: 0, id: retour.envoi }) > 0) return true;
    if (!estUnKit(t, p.pistes[t])) return false;
    return futsQuiJouent(p, t, scenes).some((rang) => valeurDe(p, { tranche: t, rang, id: retour.duFut }) > 0);
  });
}

/**
 * Le nom de chaque fichier que « les pistes » peut écrire, par tranche : les pistes, numérotées d'après leur place et
 * sous le nom que leur donne le projet, puis l'Écho et la Réverbe à la suite. Le moteur, lui, nomme d'après la tranche
 * (« 9 Track 6 ») : l'app les renomme quand il a fini.
 */
export function nomsDesFichiers(p: Projet): NomDeFichier[] {
  const pistes = lesPistes(p).map(({ tranche }) => ({ tranche, nom: nomDeLaPiste(p, tranche) }));
  const retours = RETOURS.map(({ tranche }) => ({ tranche, nom: TRANCHES[tranche]?.nom ?? '' }));
  return [...pistes, ...retours].map(({ tranche, nom }, k) => ({
    tranche,
    nom: `${k + 1} ${nomDeFichier(nom) || (TRANCHES[tranche]?.nom ?? '')}`,
  }));
}

/**
 * Les fichiers qu'écrira « les pistes », par leur nom (nomsDesFichiers). Une piste qui ne joue jamais n'a pas le sien ;
 * un retour en a un dès qu'il sonne. Ce qui s'éteint à la fin du morceau et un volume tout en bas ne changent pas le
 * compte d'avance : c'est le moteur qui écrit, et l'essai compare les deux.
 */
export function fichiersDesPistes(p: Projet): string[] {
  const pistes = lesPistes(p)
    .map(({ tranche }) => tranche)
    .filter((t) => sonne(p, t));
  const retours = RETOURS.filter((r) => retourSonne(p, r, pistes)).map((r) => r.tranche);
  // Sous un retour écouté seul, les pistes l'alimentent sans s'entendre : pas de fichier, sauf d'une piste seule aussi.
  const directes = unRetourSeul(p) && !uneSeule(p) ? [] : pistes;
  const ecrites = new Set<number>([...directes, ...retours]);
  return nomsDesFichiers(p)
    .filter((f) => ecrites.has(f.tranche))
    .map((f) => f.nom);
}

// --- Ce qu'on demande au moteur ----------------------------------------------------------------

export interface Reglage {
  readonly choix: Choix;
  /** Le code du format (textes/exporter.ts). */
  readonly format: number;
  readonly frequence: number;
}

/** Ce qui part au moteur : « morceau » et « pistes » déroulent le morceau (exporter_deroule), la boucle prend ses quatre
 * mesures (exporter). « quoi » de l'atelier : un fichier, ou un par piste dans un dossier. « noms » : ceux que prendront
 * les fichiers des pistes, que l'app pose elle-même. */
export function demandeDe(
  r: Reglage,
  nom: string,
  chemin: string,
  noms: readonly NomDeFichier[] = [],
): { quoi: 'morceau' | 'pistes'; choix: Partial<DemandeExport> } {
  const commun = {
    nom,
    format: r.format,
    frequence: r.frequence,
    chemin,
    ...(r.choix === 'pistes' && noms.length > 0 ? { noms } : {}),
  };
  if (r.choix === 'boucle') return { quoi: 'morceau', choix: { ...commun, mesures: MESURES_DE_LA_BOUCLE } };
  return { quoi: r.choix === 'pistes' ? 'pistes' : 'morceau', choix: { ...commun, deroule: true } };
}

/** Le nom proposé pour le fichier (ou le dossier des pistes) de ce choix. */
export const nomPropose = (choix: Choix, titre: string): string =>
  choix === 'boucle' ? EXPORTER.nomDeLaBoucle(titre) : titre;

/** La durée dite d'avance : « 2 min 19 », « 7,7 s », « 5 × 2 min 19 ». */
export function dureeDite(p: Projet, choix: Choix): string {
  if (choix === 'boucle') return EXPORTER.duree(dureeDeLaBoucle(p));
  const morceau = EXPORTER.duree(dureeDuMorceau(p));
  return choix === 'morceau' ? morceau : EXPORTER.fois(fichiersDesPistes(p).length, morceau);
}

// --- Le chemin montré --------------------------------------------------------------------------

/** « /Users/x/Music/TakoTakt/Démo.wav » → « Musique › TakoTakt › Démo.wav » : sans le dossier personnel, les dossiers de
 * macOS en français, le milieu tu s'il est long. */
export function montrer(chemin: string): string {
  const parties = chemin.split('/').filter((x) => x !== '');
  if (parties[0] === 'Users' && parties.length > 2) parties.splice(0, 2);
  else if (parties[0] === 'Volumes' && parties.length > 1) parties.splice(0, 1);
  const premiere = parties[0];
  if (premiere !== undefined) parties[0] = EXPORTER.dossiers[premiere] ?? premiere;
  const dites = parties.length > 4 ? [parties[0] ?? '', EXPORTER.tus, ...parties.slice(-2)] : parties;
  return dites.join(EXPORTER.puis);
}
