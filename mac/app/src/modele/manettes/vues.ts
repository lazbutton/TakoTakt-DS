// Ce que montre chaque appareil, d'après l'app, les réglages et ce qu'il retient. Les rôles et les lumières lisent la
// même vue : un pad allumé est donc toujours le pad qui agit.
import { reglage, type IdReglage } from '../../gen/registre';
import { auMorceau, BATTERIE, valeurDe, valeurParmi, type Adresse, type Projet } from '../projet';
import type { Banque, Etat, Image, LieuMontre, NoteDeGrille, Reglages } from './types';

const MELODIE = 3;
const PAS = 64;
export const GENERAL = 7;

const entre = (v: number, bas: number, haut: number): number => Math.min(Math.max(Math.trunc(v) || 0, bas), haut);

// --- Les colonnes, les rangées ----------------------------------------------------------------------

/** La piste d'une colonne : Kick, Caisse et Charley sont à la Batterie. */
export const pisteDeColonne = (colonne: number): number => Math.min(colonne, BATTERIE);
/** Le fût d'une colonne ; null : une piste entière. */
export const futDeColonne = (colonne: number): number | null => (colonne > BATTERIE ? colonne - BATTERIE - 1 : null);
/** Le fût d'une rangée de la grille : le Kick est en haut. */
export const futDeRangee = (rangee: number): number => 7 - rangee;

type Quoi = 'volume' | 'pano' | 'echo' | 'reverbe' | 'muet';
const D_UNE_PISTE: Readonly<Record<Quoi, IdReglage>> = {
  volume: 'tranche.volume',
  pano: 'tranche.pano',
  echo: 'tranche.envoi_echo',
  reverbe: 'tranche.envoi_reverbe',
  muet: 'tranche.muet',
};
const D_UN_FUT: Readonly<Record<Quoi, IdReglage>> = {
  volume: 'fut_couleur.volume',
  pano: 'fut_couleur.pano',
  echo: 'fut_couleur.echo',
  reverbe: 'fut_couleur.reverbe',
  muet: 'fut_jeu.muet',
};

/** Où vit ce réglage d'une colonne : dans sa tranche, ou dans son fût. */
export function adresseDeColonne(quoi: Quoi, colonne: number): Adresse {
  const fut = futDeColonne(colonne);
  return fut === null
    ? { tranche: colonne, rang: 0, id: D_UNE_PISTE[quoi] }
    : { tranche: BATTERIE, rang: fut, id: D_UN_FUT[quoi] };
}

export const adresseDeMacro = (piste: number, macro: number): Adresse => ({
  tranche: piste,
  rang: macro,
  id: 'macro.valeur',
});

const PAR_BANQUE = { volumes: 'volume', panos: 'pano', echo: 'echo', reverbe: 'reverbe' } as const;

/** Ce que règle un fader de l'APC. Le neuvième est toujours le volume du général. */
export function adresseDeFader(k: number, banque: Banque, piste: number): Adresse {
  if (k >= 8) return { tranche: GENERAL, rang: 0, id: 'tranche.volume' };
  return banque === 'macros' ? adresseDeMacro(piste, k) : adresseDeColonne(PAR_BANQUE[banque], k);
}

// --- Les scènes ----------------------------------------------------------------------------------------

const JOUENT: readonly IdReglage[] = [
  'scene.accords',
  'scene.basse',
  'scene.arpege',
  'scene.melodie',
  'scene.batterie',
  'scene.fut1',
  'scene.fut2',
  'scene.fut3',
];

/** Cette colonne joue-t-elle dans cette scène : le réglage qui le dit. */
export const adresseDeScene = (scene: number, colonne: number): Adresse =>
  auMorceau(JOUENT[colonne] ?? 'scene.accords', scene);

export const nbScenes = (p: Projet): number => valeurDe(p, auMorceau('morceau.nb_scenes'));

// --- Qui tient quelle piste ---------------------------------------------------------------------------

/** Les deux appareils partagent-ils la piste choisie ? Seul, un appareil suit toujours l'app. */
export const lies = (e: Etat, r: Reglages): boolean => r.lies || !(e.apc.branche && e.minilab.branche);

/** Ce que les pads de l'APC montrent. */
export interface VueApc {
  readonly quoi: 'pas' | 'scenes' | 'notes';
  readonly colonne: number;
  readonly piste: number;
  readonly page: number;
}

export function vueApc(e: Etat, i: Image, r: Reglages): VueApc {
  const lieu: LieuMontre = r.padsSuivent ? i.lieu : e.apc.lieu;
  const colonne = entre(r.padsSuivent || lies(e, r) ? i.colonne : e.apc.colonne, 0, 7);
  return {
    quoi: e.apc.notes ? 'notes' : lieu === 'jouer' ? 'scenes' : 'pas',
    colonne,
    piste: pisteDeColonne(colonne),
    page: entre(r.padsSuivent ? i.page : e.apc.page, 0, 7),
  };
}

/** La piste du MiniLab : ses molettes, sa molette centrale, son écran. */
export const pisteDuMinilab = (e: Etat, i: Image, r: Reglages): number =>
  lies(e, r) ? pisteDeColonne(entre(i.colonne, 0, 7)) : e.minilab.piste;

/** Ce que joue le clavier du MiniLab, et si ses notes sont ramenées dans la gamme : à redire au moteur quand cela
 * change. */
export function clavier(e: Etat, i: Image, r: Reglages): { readonly piste: number; readonly ramene: boolean } {
  return { piste: r.clavier === 'melodie' ? MELODIE : pisteDuMinilab(e, i, r), ramene: r.ramene };
}

// --- La grille des pas -----------------------------------------------------------------------------------

export const longueurDe = (p: Projet, piste: number): number =>
  valeurDe(p, { tranche: piste, rang: 0, id: 'motif.longueur' });
/** Les pages de huit pas du motif. */
export const pagesDe = (p: Projet, piste: number): number => Math.ceil(longueurDe(p, piste) / 8);

/** Le pas et la rangée d'un pad de l'APC en vue Pas ; null : il ne sert à rien (hors du motif, ou au-dessus des
 * rangées). Quatre rangées (les Accords) en prennent deux chacune, comme à l'écran. */
export function caseDuPad(pad: number, v: VueApc, i: Image): { readonly pas: number; readonly rangee: number } | null {
  const rangees = i.grilles[v.piste]?.rangees ?? 0;
  const haut = rangees > 0 && rangees <= 4 ? Math.floor(8 / rangees) : 1;
  const [pas, rangee] = [v.page * 8 + (pad % 8), Math.floor(Math.floor(pad / 8) / haut)];
  return rangee < rangees && pas < longueurDe(i.projet, v.piste) ? { pas, rangee } : null;
}

/** La note que montre cette case : celle qui y commence, sinon celle qui s'y tient encore. */
export function noteDeLaCase(i: Image, piste: number, pas: number, rangee: number): NoteDeGrille | undefined {
  const ici = (i.grilles[piste]?.notes ?? []).filter(
    (n) => n.rangee === rangee && n.pas <= pas && pas < n.pas + Math.max(n.duree, 1),
  );
  return ici.find((n) => n.pas === pas) ?? ici.at(-1);
}

/** Le rang d'un pas dans sa piste, comme dans le projet : fût × 64 + pas pour la batterie. */
export const rangDuPas = (piste: number, pas: number, rangee: number): number =>
  piste === BATTERIE ? futDeRangee(rangee) * PAS + pas : pas;

/** Ce que ce pas verrouille déjà de cette cible ; undefined : rien. */
export function verrouDe(p: Projet, piste: number, rang: number, cible: string): number | undefined {
  const q = p.pistes[piste];
  const pas = piste === BATTERIE ? q?.futs[Math.floor(rang / PAS)]?.frappes[rang % PAS] : q?.pas[rang];
  const v = pas?.verrous[cible];
  return typeof v === 'number' ? v : undefined;
}

/** La valeur d'une macro. */
export const macroDe = (p: Projet, piste: number, macro: number): number =>
  valeurParmi(p.pistes[piste]?.son.macros[macro]?.reglages ?? {}, reglage('macro.valeur'));
