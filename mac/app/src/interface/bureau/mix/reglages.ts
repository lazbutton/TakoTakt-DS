// Ce qui se règle d'une tranche dans MIX, en groupes que la ligne, le dessin et la souris savent déjà mener
// (../panneaux/reglage/). Un bras : PAN, WIDTH, ECHO, REVERB, VOLUME, LOW CUT, PUMP ; un retour : son effet, puis VOLUME,
// PAN, WIDTH ; ALL : l'égaliseur, GLUE, WIDTH, PUSH, CEILING.
import { NOMBRES, reglage, versNorme, type IdReglage } from '../../../gen/registre';
import { valeurDe, type Operation, type Projet, type Reglages } from '../../../modele';
import { casesDeLEffet } from '../../bras/sound/chaine';
import { sansCadre } from '../../bras/sound/epure';
import { montrer, type Dessin } from '../../bras/sound/montre';
import { pageDuRetour, rangDuRetour } from '../../etabli/sections/mix/retours';
import { pageDe, pageDeLEffet, type Page } from '../../pupitre/pages';
import { MIX as T } from '../../textes/bureau-mix';
import type { Case, Groupe, Montre } from '../panneaux/reglage/groupe';
import {
  avec,
  chaineDe,
  estLaSource,
  GENERAL,
  laColle,
  lire,
  pompeNeuve,
  quantiteDeColle,
  rangDe,
  sourceDeLaPompe,
  versCetteChaine,
  type Qui,
} from './chaine';

export type Retour = 5 | 6;
export const RETOURS = [5, 6] as const;
export const estUnRetour = (t: number): t is Retour => t === 5 || t === 6;
/** L'écho, la réverbe, ou ce qui sort : une tranche qui n'est pas un bras. */
export const estUnBus = (t: number): boolean => estUnRetour(t) || t === GENERAL;
const nombre = (v: number): string => String(Math.round(v * 10) / 10 || 0);
const signe = (v: number): string => (v > 0 ? `+${nombre(v)}` : nombre(v));

/** Un dessin du Pupitre où l'on écrit ces valeurs-là : l'effet n'est pas toujours posé. */
const avecCesValeurs = (page: Page, molette: number, cle: string, v: (p: Projet) => readonly number[]): Dessin => ({
  page: { ...page, molette, cle, etat: (p, d) => ({ ...page.etat(p, d), v: [...v(p)] }) },
  dessin: sansCadre(page.ecran),
});

// --- Un effet qui vient quand on le touche ----------------------------------------------------------------------------

interface Dose {
  readonly qui: Qui;
  readonly id: string;
  readonly nom: string;
  readonly place: number;
  /** Où il se repose : l'effet s'en va. */
  readonly repos: number;
  readonly dit: string;
  readonly dessin: Dessin;
  readonly vain?: boolean;
  readonly neuf: Reglages;
  /** Ce qu'il écrit à cette place, dans le morceau tel qu'il était au début du geste ; et s'il ne fait plus rien. */
  readonly dose: (place: number, avant: Projet) => { readonly reglages: Reglages; readonly repos: boolean };
}
function dosee(p: Projet, tranche: number, x: Dose): Montre {
  const rang = rangDe(p, tranche, x.qui);
  const pleine = rang === null && !chaineDe(p, tranche).includes(null);
  return {
    id: x.id,
    nom: x.nom,
    adresse: { tranche, rang: rang ?? 0, id: 'emplacement.actif' },
    choix: null,
    place: x.place,
    centre: x.repos,
    dit: x.dit,
    vain: x.vain === true || pleine,
    dessin: x.dessin,
    projet: p,
    ecrire(vers, depart) {
      const avant = depart?.projet ?? p;
      const l = chaineDe(avant, tranche);
      if (vers === depart?.place) return versCetteChaine(p, tranche, l);
      const { reglages, repos } = x.dose(vers, avant);
      const voulue = avec(l, x.qui, x.neuf, reglages, repos);
      return voulue === null ? null : versCetteChaine(p, tranche, voulue);
    },
  };
}
/** Le double clic : au repos pour un effet de MIX, la valeur de départ du registre pour le reste. */
const remettre = (p: Projet, m: Montre): Operation | null => {
  if (m.adresse.id === 'emplacement.actif') return m.ecrire(m.centre);
  return valeurDe(p, m.adresse) === reglage(m.adresse.id).defaut
    ? null
    : { op: 'regler', adresse: m.adresse, valeur: null };
};

// --- Un bras --------------------------------------------------------------------------------------------------------

/** Du côté DS, seuls couper et écouter seule atteignent la console. */
export const estALaConsole = (p: Projet, tranche: number): boolean =>
  tranche < NOMBRES.pistes_ds && valeurDe(p, { tranche, rang: 0, id: 'piste.cote' }) === 0;

/** Le volume tel qu'il s'écrit au-dessus de son fader. */
const VOLUME = reglage('tranche.volume');
export const enDb = (v: number): string => (v <= VOLUME.min ? T.silence : nombre(v));
const volume = (p: Projet, tranche: number): Montre => {
  const m = montrer(p, { tranche, rang: 0, id: 'tranche.volume' }, { nom: T.cases.volume });
  return { ...m, id: 'tranche.volume', dit: enDb(valeurDe(p, m.adresse)) };
};
/** Le volume de n'importe quelle tranche, seul : ce que mène un fader. */
export const leVolume = (tranche: number): Groupe => ({ lire: (p) => [volume(p, tranche)], remettre });
/** Où est 0 dB sur sa course. */
export const placeDuVolume = (db: number): number => versNorme(VOLUME, db);
export const ZERO = placeDuVolume(0);
/** « dessin » : pour une tranche dont le registre n'en a pas (un retour, ce qui sort). */
const simple = (p: Projet, tranche: number, id: IdReglage, nom: string, dessin?: Dessin): Montre => {
  const m = montrer(p, { tranche, rang: 0, id }, { nom, ...(dessin === undefined ? {} : { dessin }) });
  return { ...m, id, dit: id === 'tranche.pano' && m.place === 0.5 ? T.milieu : m.dit };
};

/** LOW CUT : éteint tout en bas, puis de 30 à 400 Hz, en octaves. */
const [COUPE_MIN, COUPE_MAX] = [30, 400] as const;
const coupeA = (place: number): number => Math.round(COUPE_MIN * (COUPE_MAX / COUPE_MIN) ** place);
const placeDeLaCoupe = (hz: number): number =>
  hz < COUPE_MIN ? 0 : Math.min(Math.log(hz / COUPE_MIN) / Math.log(COUPE_MAX / COUPE_MIN), 1);
/** Sous cette place, elle s'éteint. */
const ETEINTE = 0.015;

export const duBras = (tranche: number): Groupe => ({
  lire(p) {
    if (p.pistes[tranche] === undefined) return [];
    const phare = pageDe(p, { tranche, rang: 0, id: 'tranche.pano' });
    const hz = lire(p, tranche, 'coupe', 'egaliseur.coupe_bas', 0);
    const pompe = lire(p, tranche, 'pompe', 'pompe.quantite', 0);
    const accordeon = pageDeLEffet(tranche, rangDe(p, tranche, 'pompe') ?? 0, 'pompe');
    const l: readonly Case[] = [
      simple(p, tranche, 'tranche.pano', T.cases.pano),
      simple(p, tranche, 'tranche.largeur', T.cases.largeur),
      simple(p, tranche, 'tranche.envoi_echo', T.cases.echo),
      simple(p, tranche, 'tranche.envoi_reverbe', T.cases.reverbe),
      volume(p, tranche),
      phare === null
        ? null
        : dosee(p, tranche, {
            qui: 'coupe',
            id: 'mix.coupe',
            nom: T.cases.coupe,
            place: placeDeLaCoupe(hz),
            repos: 0,
            dit: hz < COUPE_MIN ? T.eteint : String(Math.round(hz)),
            dessin: { page: { ...phare, molette: -1 }, dessin: sansCadre(phare.ecran) },
            neuf: {},
            dose: (place) => {
              const repos = place < ETEINTE;
              return { reglages: { 'egaliseur.coupe_bas': repos ? 20 : coupeA(place) }, repos };
            },
          }),
      accordeon === null
        ? null
        : dosee(p, tranche, {
            qui: 'pompe',
            id: 'mix.pompe',
            nom: T.cases.pompe,
            place: pompe / 100,
            repos: 0,
            dit: pompe <= 0 ? T.eteint : String(Math.round(pompe)),
            dessin: avecCesValeurs(accordeon, 1, `pompe ${tranche}`, (q) => [
              0,
              Math.round(lire(q, tranche, 'pompe', 'pompe.quantite', 0)),
              0,
              110,
            ]),
            vain: sourceDeLaPompe(p) === null || estLaSource(p, tranche),
            neuf: pompeNeuve(p),
            dose: (place) => {
              const q = Math.round(place * 100);
              return { reglages: { 'pompe.quantite': q }, repos: q === 0 };
            },
          }),
    ];
    return estALaConsole(p, tranche) ? l.map((m) => m && { ...m, vain: true }) : l;
  },
  remettre,
});

// --- Un retour -----------------------------------------------------------------------------------------------------

const nomDuRetour = { 5: 'echo', 6: 'reverbe' } as const;
export const duRetour = (tranche: Retour): Groupe => ({
  lire(p) {
    const r = nomDuRetour[tranche];
    const rang = rangDuRetour(p, r);
    const sien = pageDuRetour(p, r);
    const dessin: Dessin | undefined = sien === null ? undefined : { page: { ...sien, molette: -1 } };
    return [
      ...(rang === null ? [] : casesDeLEffet(p, tranche, rang)),
      volume(p, tranche),
      simple(p, tranche, 'tranche.pano', T.cases.pano, dessin),
      simple(p, tranche, 'tranche.largeur', T.cases.largeur, dessin),
    ];
  },
  remettre,
});

// --- Ce qui sort ----------------------------------------------------------------------------------------------------

const GAINS = ['egaliseur.bande1_gain', 'egaliseur.bande2_gain', 'egaliseur.bande3_gain', 'egaliseur.bande4_gain'] as const; // prettier-ignore
/** En dB : de part et d'autre du milieu ; ce que PUSH pousse au plus. Au demi-dB près. */
const [GAIN, POUSSEE] = [12, 18] as const;
const auDemi = (v: number): number => Math.round(v * 2) / 2 || 0;
const lesGains = (p: Projet): readonly number[] => GAINS.map((id) => lire(p, GENERAL, 'egaliseur', id, 0));
const laPoussee = (p: Projet): number => lire(p, GENERAL, 'poussee', 'egaliseur.sortie', 0);
const lePlafond = (p: Projet): number => valeurDe(p, { tranche: GENERAL, rang: 0, id: 'general.plafond' });
const laQuantite = (p: Projet): number => quantiteDeColle(lire(p, GENERAL, 'colle', 'compresseur.taux', 1));
const uneDecimale = (v: number): number => Math.round(v * 10) / 10;

const page = (p: Projet, sorte: string, qui: Qui | null): Page => {
  const x = pageDeLEffet(GENERAL, (qui === null ? null : rangDe(p, GENERAL, qui)) ?? 0, sorte);
  if (x === null) throw new Error(`pas de dessin pour « ${sorte} »`);
  return x;
};

export const DU_GENERAL: Groupe = {
  lire(p) {
    const gains = lesGains(p);
    const colle = laQuantite(p);
    const poussee = laPoussee(p);
    const girafe = (molette: number): Dessin =>
      avecCesValeurs(page(p, 'limiteur', null), molette, 'girafe', (q) => [laPoussee(q), uneDecimale(lePlafond(q)), 100, 50]); // prettier-ignore
    const rideau = avecCesValeurs(page(p, 'largeur', null), 0, 'rideau', (q) => [
      Math.round(valeurDe(q, { tranche: GENERAL, rang: 0, id: 'tranche.largeur' })),
      0,
      20,
      0,
    ]);
    return [
      ...gains.map((v, i) =>
        dosee(p, GENERAL, {
          qui: 'egaliseur',
          id: `mix.bande${i + 1}`,
          nom: T.cases.bandes[i] ?? '',
          place: (v + GAIN) / (2 * GAIN),
          repos: 0.5,
          dit: signe(v),
          dessin: avecCesValeurs(page(p, 'egaliseur', 'egaliseur'), i, 'arbres', lesGains),
          neuf: {},
          dose: (place, avant) => {
            const l = lesGains(avant).with(i, auDemi((2 * place - 1) * GAIN));
            return {
              reglages: Object.fromEntries(GAINS.map((id, k) => [id, l[k] ?? 0])),
              repos: l.every((x) => x === 0),
            };
          },
        }),
      ),
      dosee(p, GENERAL, {
        qui: 'colle',
        id: 'mix.colle',
        nom: T.cases.colle,
        place: colle / 100,
        repos: 0,
        dit: colle === 0 ? T.eteint : String(colle),
        dessin: avecCesValeurs(page(p, 'compresseur', 'colle'), -1, 'diable', (q) => {
          const r = laColle(laQuantite(q));
          return [Math.round(r['compresseur.seuil'] ?? 0), uneDecimale(r['compresseur.taux'] ?? 1), 12, uneDecimale(r['compresseur.gain'] ?? 0)]; // prettier-ignore
        }),
        neuf: laColle(0),
        dose: (place) => {
          const q = Math.round(place * 100);
          return { reglages: laColle(q), repos: q === 0 };
        },
      }),
      simple(p, GENERAL, 'tranche.largeur', T.cases.largeur, rideau),
      dosee(p, GENERAL, {
        qui: 'poussee',
        id: 'mix.poussee',
        nom: T.cases.poussee,
        place: Math.min(Math.max(poussee / POUSSEE, 0), 1),
        repos: 0,
        dit: signe(poussee),
        dessin: girafe(0),
        neuf: {},
        dose: (place) => {
          const v = auDemi(place * POUSSEE);
          return { reglages: { 'egaliseur.sortie': v }, repos: v === 0 };
        },
      }),
      simple(p, GENERAL, 'general.plafond', T.cases.plafond, girafe(1)),
    ];
  },
  remettre,
};
/** Le ballon sous son plafond : ce qui sort, tant qu'on n'y règle rien. */
export const leBallon = (p: Projet): Page | null => {
  const x = pageDe(p, { tranche: GENERAL, rang: 0, id: 'general.plafond' });
  return x && { ...x, molette: -1 };
};
export const deLaTranche = (tranche: number): Groupe =>
  tranche === GENERAL ? DU_GENERAL : estUnRetour(tranche) ? duRetour(tranche) : duBras(tranche);
