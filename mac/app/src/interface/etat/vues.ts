// Ce que montrent d'un projet le cadre et l'écran Importer : le motif d'une piste en miniature, le nom de
// son son, sa tonalité, son écho. Des fonctions pures, essayées dans essais/unitaires/vues.test.ts.
import {
  ecrire,
  ecrireEnLigne,
  FINE,
  FUTS,
  NOMBRES,
  NOMS_MODELES,
  reglage,
  TRANCHES,
  type IdReglage,
} from '../../gen/registre';
import {
  aUnePiste,
  auMorceau,
  BATTERIE,
  boutDuMotif,
  estUnKit,
  joueLEntree,
  joueUneMachine,
  joueUnSample,
  lesPistes,
  longueurDuFut,
  longueurDuMotif,
  sonProche,
  valeurDe,
  valeurParmi,
  type Pas,
  type Piste,
  type Projet,
} from '../../modele';
import { ENTREE } from '../textes/bras-entree';
import { CADRE } from '../textes/cadre';
import { SONS } from '../textes/sons';
import { MACHINE } from '../textes/machine';

/** Les pas d'une page du motif en miniature. */
export const PAGE = 16;
/** Ce que dure un pas de chaque division (motif.division), en doubles croches. */
const DIVISIONS = [4, 2, 4 / 3, 1, 0.5];
/** Les fûts qu'a la DS : les autres sont à l'Atelier. */
export const FUTS_DS = 3;

export interface Miniature {
  /** La vélocité de chaque pas de la page ; 0 : il ne joue pas ; null : après la fin du motif. */
  velocites: (number | null)[];
  /** Le pas où passe la lecture, dans la page ; −1 : ailleurs, ou à l'arrêt. */
  tete: number;
}

const joues = (pas: readonly Pas[], actif: IdReglage, velocite: IdReglage): number[] =>
  pas.map((p) => (valeurParmi(p.reglages, reglage(actif)) === 0 ? 0 : valeurParmi(p.reglages, reglage(velocite))));

/** La vélocité du pas « k », compté depuis le début du morceau ; pour un kit, la plus forte des fûts qu'on n'a pas
 * coupés, chacun à son pas à lui. */
function velocites(p: Piste): (k: number) => number {
  if (p.futs.length === 0) {
    const l = joues(p.pas, 'pas.actif', 'pas.velocite');
    return (k) => l[k % longueurDuMotif(p)] ?? 0;
  }
  const futs = p.futs.flatMap((f, rang) =>
    valeurParmi(f.reglages, reglage('fut_jeu.muet')) === 0
      ? [{ l: joues(f.frappes, 'frappe.actif', 'frappe.velocite'), n: longueurDuFut(p, rang) }]
      : [],
  );
  return (k) => Math.max(0, ...futs.map(({ l, n }) => l[k % n] ?? 0));
}

/** Le motif d'une piste : la page de seize pas où passe la lecture (« pas » : la double croche du morceau). */
export function miniature(p: Piste | undefined, pas: number | null): Miniature {
  if (p === undefined) return { velocites: [], tete: -1 };
  const longueur = boutDuMotif(p);
  const division = DIVISIONS[valeurParmi(p.motif, reglage('motif.division'))] ?? 1;
  const k = pas === null ? 0 : Math.floor(Math.max(pas, 0) / division);
  const ici = k % longueur;
  const page = Math.floor(ici / PAGE) * PAGE;
  const v = velocites(p);
  return {
    velocites: Array.from({ length: PAGE }, (_, i) => (page + i < longueur ? v(k - ici + page + i) : null)),
    tete: pas === null ? -1 : ici - page,
  };
}

/** Le nom du modèle de chacun des trois fûts de la DS : « Rond », « Claire », « 808 » ; ou de son sample. */
export function modelesDesFuts(p: Projet): string[] {
  const modele = reglage('fut.modele');
  return FUTS.slice(0, FUTS_DS).map(([fut], f) => {
    const ici = p.pistes[BATTERIE]?.futs[f];
    if (ici?.echantillon !== undefined && joueUnSample(ici.reglages)) return ici.echantillon.nom;
    const m = valeurParmi(ici?.reglages ?? {}, modele);
    return NOMS_MODELES[fut]?.[m] ?? modele.choix[m] ?? '';
  });
}

/** Le nom du son d'une piste. Un son de la DS qu'on y a réglé prend celui du son d'usine d'où il vient, s'il en est
 * encore proche. */
export function nomDuSon(p: Projet, tranche: number): string {
  const nom = p.pistes[tranche]?.son.nom ?? '';
  if (nom !== '') return nom;
  if (estUnKit(tranche, p.pistes[tranche]))
    // Un kit de plus ne vient jamais du .sds.
    return p.origine === null || tranche !== BATTERIE ? CADRE.pistes.kit : modelesDesFuts(p).join(' · ');
  // Une piste ajoutée à un projet de la DS n'en vient pas.
  if (p.origine === null || Object.keys(p.pistes[tranche]?.ds ?? {}).length === 0) return CADRE.pistes.son;
  const proche = sonProche(p, tranche);
  if (proche === null) return CADRE.pistes.sonDs;
  return proche.leMeme ? proche.nom : SONS.dApres(proche.nom);
}

/** Ce qu'on entend d'elle, à dire sous son nom : la machine qu'elle joue, l'entrée qu'elle écoute, ou son son. */
export function sonEntendu(p: Projet, tranche: number): string {
  if (joueUneMachine(p, tranche)) return MACHINE.mot;
  return joueLEntree(p, tranche) ? ENTREE.etape : nomDuSon(p, tranche);
}

/** Le nom que le contrat donne à cette tranche. Celui que porte la piste du projet : atelier.nomDe. */
export const nomDePiste = (tranche: number): string => TRANCHES[tranche]?.nom ?? '';

/** « B major ». */
export function tonalite(p: Projet): string {
  const [tonique, mode] = [reglage('morceau.tonique'), reglage('morceau.mode')];
  const texte = (id: 'morceau.tonique' | 'morceau.mode', r: typeof mode): string =>
    ecrire(r, valeurDe(p, auMorceau(id))).texte;
  return `${texte('morceau.tonique', tonique)} ${texte('morceau.mode', mode).toLowerCase()}`;
}

/** « 124.0 ». */
export const tempo = (p: Projet): string =>
  ecrire(reglage('morceau.tempo'), valeurDe(p, auMorceau('morceau.tempo'))).texte;

/** Ce que le .sds dit de l'écho ; null : le projet ne vient pas de la DS. */
export function echoDs(p: Projet): { temps: number; retour: number } | null {
  const o = p.origine?.autres;
  const [temps, retour] = [o?.['echo_temps'], o?.['echo_retour']];
  return typeof temps === 'number' && typeof retour === 'number' ? { temps, retour } : null;
}

/** Ce que porte un retour, en deux mots : le temps de l'écho, le lieu de la réverbe. */
export function nomDuRetour(p: Projet, retour: 0 | 1): string {
  const effet = p.retours[retour]?.effets.find((e) => e?.sorte === (retour === 0 ? 'echo' : 'reverbe'));
  if (effet) {
    const cale = valeurParmi(effet.reglages, reglage('echo.synchro')) !== 0;
    const id = retour === 1 ? 'reverbe.lieu' : cale ? 'echo.temps_pas' : 'echo.temps';
    return ecrireEnLigne(reglage(id), valeurParmi(effet.reglages, reglage(id)));
  }
  const ds = retour === 0 ? echoDs(p) : null;
  return ds === null ? CADRE.pistes.vide : `${ds.temps}/16`;
}

const coche = (p: Projet, id: 'tranche.muet' | 'tranche.solo', t: number): boolean =>
  valeurDe(p, { tranche: t, rang: 0, id }) !== 0;

const TOUS_LES_FUTS = Array.from({ length: NOMBRES.futs }, (_, f) => f);
export const futSeul = (p: Projet, tranche: number, rang: number): boolean =>
  valeurDe(p, { tranche, rang, id: 'fut_jeu.solo' }) !== 0;
/** Les fûts de cette piste qu'on écoute seuls ; aucun, si elle n'est pas un kit. */
export const futsSeuls = (p: Projet, tranche: number): readonly number[] =>
  estUnKit(tranche, p.pistes[tranche]) ? TOUS_LES_FUTS.filter((f) => futSeul(p, tranche, f)) : [];
/** Une piste écoutée seule ; un kit l'est aussi par un de ses fûts. */
export const seule = (p: Projet, t: number): boolean => coche(p, 'tranche.solo', t) || futsSeuls(p, t).length > 0;
export const uneSeule = (p: Projet): boolean => p.pistes.some((_, t) => seule(p, t));
/** Un retour écouté seul, l'Écho ou la Réverbe (S88) : le son direct des pistes se tait, elles l'alimentent toujours. */
export const unRetourSeul = (p: Projet): boolean => [5, 6].some((t) => coche(p, 'tranche.solo', t));

/** Une piste joue-t-elle ? Par tranche ; faux où il n'y a pas de piste. Comme sur la DS, l'écoute seule l'emporte sur le
 * muet. « jouent » : ce que le moteur dit jouer (0 : coupée), scène comprise ; une scène peut contredire le muet du
 * projet. */
export function quiJouent(p: Projet, jouent: readonly number[] = []): boolean[] {
  const une = uneSeule(p);
  return Array.from({ length: Math.max(BATTERIE + 1, p.pistes.length) }, (_, t) => {
    if (!aUnePiste(p, t)) return false;
    if (une) return seule(p, t);
    const dit = jouent[t];
    return dit === undefined ? !coche(p, 'tranche.muet', t) : dit !== 0;
  });
}

/** Et s'entend-elle ? Celles qui jouent, sauf sous un retour écouté seul : on n'entend plus d'elles que ce qu'elles lui
 * envoient. Une piste écoutée seule avec lui s'entend. */
export const sEntendent = (p: Projet, jouent: readonly number[] = []): boolean[] =>
  unRetourSeul(p) && !uneSeule(p) ? quiJouent(p).map(() => false) : quiJouent(p, jouent);

/** De même pour les fûts de la batterie, sa piste mise à part : ceux que disent le moteur et les scènes. Ceux d'un autre
 * kit ne se lisent que dans le projet (fut_jeu). */
export function futsQuiSEntendent(p: Projet, jouent: readonly number[] = []): boolean[] {
  const un = TOUS_LES_FUTS.some((f) => futSeul(p, BATTERIE, f));
  return TOUS_LES_FUTS.map((rang) =>
    un
      ? futSeul(p, BATTERIE, rang)
      : (jouent[rang] ?? (valeurDe(p, { tranche: BATTERIE, rang, id: 'fut_jeu.muet' }) !== 0 ? 0 : 1)) !== 0,
  );
}

/** Ce que la scène fait d'une piste contre son muet : elle la coupe, ou la fait jouer ; null : ils sont d'accord,
 * ou une écoute seule l'emporte. */
export function parLaScene(p: Projet, jouent: readonly number[], t: number): 'joue' | 'coupe' | null {
  const dit = uneSeule(p) ? undefined : jouent[t];
  if (dit === undefined || (dit !== 0) === !coche(p, 'tranche.muet', t)) return null;
  return dit !== 0 ? 'joue' : 'coupe';
}

/** Sur combien de voix se compte ce total. La console de la DS et l'Atelier en ont chacun 32 : un morceau joué des deux
 * côtés en a 64. Un kit n'en prend pas. Après un changement de côté, les notes de l'autre finissent encore : plus
 * de voix qu'un côté n'en a, ce sont les deux. */
export function voixAuPlus(p: Projet, prises: number): number {
  const cotes = lesPistes(p)
    .filter((x) => !estUnKit(x.tranche, x.piste))
    .map(({ tranche }) => valeurDe(p, { tranche, rang: 0, id: 'piste.cote' }));
  const desDeux = prises > NOMBRES.voix || cotes.some((c) => c !== cotes[0]);
  return desDeux ? 2 * NOMBRES.voix : NOMBRES.voix;
}

/** « 3.1.2 » : la mesure, le temps, le pas, comptés à partir de 1. */
export function position(m: { mesure: number; temps: number; pas: number } | null): [string, string] {
  return [String((m?.mesure ?? 0) + 1), `.${(m?.temps ?? 0) + 1}.${(m?.pas ?? 0) + 1}`];
}

const DB = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** « −0.8 dB » ; rien, pour un silence. */
export const enDb = (db: number): string =>
  db <= -90 ? '' : `${DB.format(Math.round(db * 10) / 10 || 0).replace('-', '−')}${FINE}dB`;

const JOUR = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short' });
const JOUR_ET_AN = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' });

/** « Dec 21 », « Dec 1 » ; l'année, si ce n'est pas celle de « maintenant » : « Dec 21, 2025 ». */
export function jour(ms: number, maintenant = Date.now()): string {
  const [d, ici] = [new Date(ms), new Date(maintenant)];
  return (d.getFullYear() === ici.getFullYear() ? JOUR : JOUR_ET_AN).format(d);
}
