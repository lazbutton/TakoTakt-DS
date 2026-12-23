// Les rôles des manettes : (ce qu'on retient, ce que l'app montre, les réglages, ce qui arrive) → (ce qu'on retient, ce
// que l'app doit faire). Ceux des planches grille/Duo, Apc, Minilab, ComposerDuo, JouerDuo et Manettes, et leurs mots.
//
// L'APC écrit, le MiniLab joue, et chacun garde son rôle, seul ou non. Rien ici ne lève : un message absurde ne fait rien.
import { deNorme, reglage, versNorme } from '../../gen/registre';
import { auMorceau, BATTERIE, ecrireCible, valeurDe, type Adresse } from '../projet';
import { ACCUEIL_APC, ADIEU_APC, commandeApc, lumieresApc, PADS, placesDesFaders, quitteSession, SESSION } from './apc';
import { noteDuPad, OCTAVE_MAX, ramener, tonaliteDe } from './gamme';
import {
  ACCUEIL_MINILAB,
  ADIEU_MINILAB,
  commandeMinilab,
  DOSE_AU_REPOS_DU_DOIGT,
  doseDeLaPression,
  lumieresMinilab,
  MILIEU,
  pressionDesPads,
  programmeAnnonce,
  programmeDe,
} from './minilab';
import { FADER_NEUF, pousser, tourner } from './prises';
import {
  EFFETS_DOSES,
  EFFETS_TENUS,
  type Action,
  type Banque,
  type Commande,
  type Etat,
  type EtatApc,
  type EtatMinilab,
  type Evenement,
  type Exclusif,
  type Image,
  type LieuMontre,
  type Lumieres,
  type Message,
  type NomAppareil,
  type Octets,
  type Reglages,
  type Tenu,
  type Touche,
} from './types';
import {
  adresseDeColonne,
  adresseDeFader,
  adresseDeMacro,
  adresseDeScene,
  caseDuPad,
  futDeColonne,
  lies,
  macroDe,
  nbScenes,
  noteDeLaCase,
  pagesDe,
  pisteDuMinilab,
  rangDuPas,
  verrouDe,
  vueApc,
  type VueApc,
} from './vues';

/** Ce que rend tout ce qui change quelque chose. */
export interface Suite {
  readonly etat: Etat;
  readonly actions: readonly Action[];
}

// --- Au repos, brancher, débrancher ---------------------------------------------------------------------

const APC_NEUVE: EtatApc = {
  branche: false,
  shift: false,
  notes: false,
  octave: 0,
  lieu: 'composer',
  page: 0,
  colonne: 0,
  faders: Array.from({ length: 9 }, () => FADER_NEUF),
  tenus: {},
};
const MINILAB_NEUF: EtatMinilab = {
  branche: false,
  shift: false,
  piste: 0,
  molettes: Array.from({ length: 8 }, () => null),
  faders: Array.from({ length: 4 }, () => FADER_NEUF),
  tenus: [],
  programme: null,
};
/** Aucun appareil. */
export const ETAT_NEUF: Etat = { apc: APC_NEUVE, minilab: MINILAB_NEUF, geste: 0, mene: '', taps: [] };

const ACCUEIL: Readonly<Record<NomAppareil, readonly Octets[]>> = { apc: ACCUEIL_APC, minilab: ACCUEIL_MINILAB };
/** Ce qu'il faut envoyer à un appareil avant de le laisser : quand l'app se ferme, ou qu'on cesse de l'utiliser. */
export const ADIEU: Readonly<Record<NomAppareil, readonly Octets[]>> = { apc: ADIEU_APC, minilab: ADIEU_MINILAB };

const envoyer = (appareil: NomAppareil, octets: readonly Octets[]): Action[] =>
  octets.map((o) => ({ faire: 'envoyer', appareil, octets: o }));

/** Un appareil arrive, ou revient : le saluer, puis tout allumer. */
export function brancher(e: Etat, appareil: NomAppareil): Suite {
  const sans = debrancher(e, appareil);
  const etat: Etat =
    appareil === 'apc'
      ? { ...sans.etat, apc: { ...APC_NEUVE, branche: true } }
      : { ...sans.etat, minilab: { ...MINILAB_NEUF, branche: true } };
  const salut: Action[] = [...envoyer(appareil, ACCUEIL[appareil]), { faire: 'rallumer', appareil }];
  return { etat, actions: [...sans.actions, ...salut] };
}

/** Un appareil s'en va, au besoin en plein geste : ce qu'il tenait se rend. */
export function debrancher(e: Etat, appareil: NomAppareil): Suite {
  if (appareil === 'minilab') {
    return { etat: { ...e, minilab: MINILAB_NEUF }, actions: e.minilab.tenus.flatMap((k) => tenir(k, 0)) };
  }
  const etat = { ...e, apc: APC_NEUVE };
  const reste = Object.values(e.apc.tenus);
  return { etat, actions: reste.flatMap((t, k) => taire(t, reste.slice(k + 1))) };
}

/** Ce qu'un appareil détaché garde pour lui suit l'app tant qu'il ne l'est pas : à appeler chaque fois que l'app ou les
 * réglages changent. Le même état revient si rien n'a bougé. */
export function suivre(e: Etat, i: Image, r: Reglages): Etat {
  const v = vueApc(e, i, r);
  const lieu = r.padsSuivent ? i.lieu : e.apc.lieu;
  const piste = pisteDuMinilab(e, i, r);
  const memeApc = lieu === e.apc.lieu && v.page === e.apc.page && v.colonne === e.apc.colonne;
  if (memeApc && piste === e.minilab.piste) return e;
  return {
    ...e,
    apc: { ...e.apc, lieu, page: v.page, colonne: v.colonne },
    minilab: { ...e.minilab, piste },
  };
}

/** Les lumières et l'écran que l'app veut voir. Elles ne dépendent que de l'état : le même donne les mêmes octets. */
export function lumieres(e: Etat, i: Image, r: Reglages): Lumieres {
  return {
    apc: e.apc.branche ? lumieresApc(e, i, r) : [],
    minilab: e.minilab.branche ? lumieresMinilab(e, i, r) : [],
  };
}

/** Ce qui a changé depuis le dernier envoi, à envoyer dans l'ordre. avant undefined : tout. */
export function ecartDesLumieres(avant: Lumieres[NomAppareil] | undefined, apres: Lumieres[NomAppareil]): Octets[] {
  const deja = new Map(avant?.map((l) => [l.cle, l.octets]));
  const pareil = (a: Octets | undefined, b: Octets): boolean =>
    a !== undefined && a.length === b.length && a.every((x, k) => x === b[k]);
  return apres.filter((l) => !pareil(deja.get(l.cle), l.octets)).map((l) => l.octets);
}

// --- Recevoir ----------------------------------------------------------------------------------------------

const RIEN: readonly Action[] = [];
const octet = (v: number): boolean => Number.isInteger(v) && v >= 0 && v <= 127;

/** Le bouton, le pad ou la molette d'où vient ce message : ce qu'on a appris d'abord, le profil ensuite. */
export function commandeDe(m: Message, r: Reglages): Commande | null {
  const appris = r.appris.find(
    (a) => a.appareil === m.appareil && a.sorte === m.sorte && a.canal === m.canal && a.numero === m.numero,
  );
  if (appris !== undefined) return appris.commande;
  return m.appareil === 'apc' ? commandeApc(m) : commandeMinilab(m);
}

/** Un événement arrive. « i » est ce que l'app montre à cet instant : la refaire après chaque action. */
export function recevoir(e0: Etat, i: Image, r: Reglages, ev: Evenement): Suite {
  const e = suivre(e0, i, r);
  if (ev.sorte === 'touche') return e.minilab.branche ? toucher(e, ev) : { etat: e, actions: RIEN };
  if (ev.sorte === 'exclusif') return e[ev.appareil].branche ? ecouter(e, ev) : { etat: e, actions: RIEN };
  if (!e[ev.appareil].branche || !octet(ev.numero) || !octet(ev.valeur)) return { etat: e, actions: RIEN };
  const c = commandeDe(ev, r);
  if (ev.appareil === 'apc') return c === null ? { etat: e, actions: RIEN } : recevoirApc(e, i, r, c, ev.valeur);
  if (pressionDesPads(ev)) return { etat: e, actions: e.minilab.tenus.flatMap((k) => presser(k, ev.valeur)) };
  return c === null ? { etat: e, actions: RIEN } : recevoirMinilab(e, i, r, c, ev);
}

/** Ce qu'un appareil dit de lui-même. L'app marche sans : elle en sait seulement plus tôt. */
function ecouter(e: Etat, { appareil, octets }: Exclusif): Suite {
  if (appareil === 'minilab') {
    const programme = programmeAnnonce(octets);
    return { etat: programme === null ? e : enMinilab(e, { programme }), actions: RIEN };
  }
  if (quitteSession(octets)) return { etat: e, actions: reprendreLesPads };
  const places = placesDesFaders(octets);
  if (places === null || !places.every(octet)) return { etat: e, actions: RIEN };
  // Où est chaque fader : le premier geste sait déjà s'il est passé sur la valeur.
  const faders = e.apc.faders.map((f, k) => ({ ...f, place: (places[k] ?? 0) / 127 }));
  return { etat: enApc(e, { faders }), actions: RIEN };
}

/** Un appui : un geste à lui seul. */
const neuf = (e: Etat): Etat => ({ ...e, geste: e.geste + 1, mene: '' });
/** Une commande qui continue : le même geste, tant qu'aucune autre ne s'en mêle. */
const mener = (e: Etat, qui: string): Etat => (e.mene === qui ? e : { ...e, geste: e.geste + 1, mene: qui });

const enApc = (e: Etat, change: Partial<EtatApc>): Etat => ({ ...e, apc: { ...e.apc, ...change } });
const enMinilab = (e: Etat, change: Partial<EtatMinilab>): Etat => ({ ...e, minilab: { ...e.minilab, ...change } });
const remplacer = <T>(l: readonly T[], k: number, v: T): readonly T[] => l.map((x, j) => (j === k ? v : x));

function inverser(e: Etat, i: Image, adresse: Adresse): Suite {
  const etat = neuf(e);
  const valeur = valeurDe(i.projet, adresse) === 0 ? 1 : 0;
  return { etat, actions: [{ faire: 'regler', adresse, valeur, geste: etat.geste }] };
}
const lancer = (i: Image, scene: number): readonly Action[] =>
  scene < nbScenes(i.projet) ? [{ faire: 'lancer', scene }] : RIEN;

// --- L'APC mini : la grille -----------------------------------------------------------------------------------

/** La force d'une note jouée d'un pad : les pads de l'APC ne la sentent pas. */
const FORCE = 100;

function recevoirApc(e: Etat, i: Image, r: Reglages, c: Commande, valeur: number): Suite {
  const v = vueApc(e, i, r);
  switch (c.nom) {
    case 'shift':
      return { etat: enApc(e, { shift: valeur > 0 }), actions: RIEN };
    case 'fader':
      return faderApc(e, i, v, c.n, valeur / 127);
    case 'pad':
    case 'note':
      return valeur > 0 ? poserUnDoigt(e, i, v, c) : leverUnDoigt(e, v, `${c.nom} ${c.n}`);
    case 'bas':
      if (valeur === 0) return { etat: e, actions: RIEN };
      return e.apc.shift ? basAvecShift(e, i, r, v, c.n) : choisirColonne(e, r, c.n);
    case 'droite':
      if (valeur === 0) return { etat: e, actions: RIEN };
      return e.apc.shift ? droiteAvecShift(e, i, r, v, c.n) : droite(e, i, r, v, c.n);
    default:
      return { etat: e, actions: RIEN };
  }
}

/** « En bas : choisir une des huit colonnes. » */
function choisirColonne(e: Etat, r: Reglages, colonne: number): Suite {
  if (r.padsSuivent || lies(e, r)) return { etat: e, actions: [{ faire: 'choisir', colonne }] };
  return { etat: enApc(e, { colonne }), actions: RIEN };
}

/** « À droite : la page de huit pas. En Jouer : lancer la scène. » En vue Notes, rien. */
function droite(e: Etat, i: Image, r: Reglages, v: VueApc, k: number): Suite {
  if (v.quoi === 'scenes') return { etat: e, actions: lancer(i, k) };
  return v.quoi === 'pas' ? tournerLaPage(e, i, r, v, k) : { etat: e, actions: RIEN };
}

function tournerLaPage(e: Etat, i: Image, r: Reglages, v: VueApc, page: number): Suite {
  if (page < 0 || page === v.page || page >= pagesDe(i.projet, v.piste)) return { etat: e, actions: RIEN };
  return r.padsSuivent ? { etat: e, actions: [{ faire: 'page', page }] } : { etat: enApc(e, { page }), actions: RIEN };
}

/** Les pads montrent les scènes, ou les pas : l'écran y va avec eux, sauf s'ils ne le suivent pas. */
function montrer(e: Etat, i: Image, r: Reglages, lieu: LieuMontre): Suite {
  const etat = enApc(e, { notes: false });
  if (!r.padsSuivent) return { etat: enApc(etat, { lieu }), actions: RIEN };
  return { etat, actions: i.lieu === lieu ? RIEN : [{ faire: 'aller', lieu }] };
}

/** Shift et DRUM, ou NOTE : l'appareil a pu passer dans un mode à lui, où les pads ne sont plus à l'app. */
const reprendreLesPads: readonly Action[] = [...envoyer('apc', [SESSION]), { faire: 'rallumer', appareil: 'apc' }];

/** Shift tenu, à droite : Scènes, Isoler, Couper, Garder ●, libre, Pas, Notes, Lire et arrêter. */
function droiteAvecShift(e: Etat, i: Image, r: Reglages, v: VueApc, k: number): Suite {
  const fut = futDeColonne(v.colonne);
  switch (k) {
    case 0:
      return montrer(e, i, r, 'jouer');
    case 1:
      return fut === null
        ? inverser(e, i, { tranche: v.piste, rang: 0, id: 'tranche.solo' })
        : { etat: e, actions: [{ faire: 'isoler_fut', fut }] };
    case 2:
      return inverser(e, i, adresseDeColonne('muet', v.colonne));
    case 3:
      return { etat: e, actions: [{ faire: 'garder' }] };
    case 5: {
      const s = montrer(e, i, r, 'composer');
      return { etat: s.etat, actions: [...s.actions, ...reprendreLesPads] };
    }
    case 6:
      return { etat: enApc(e, { notes: true }), actions: reprendreLesPads };
    case 7:
      return { etat: e, actions: [{ faire: i.lit ? 'arreter' : 'lire' }] };
    default:
      return { etat: e, actions: RIEN };
  }
}

/** Shift tenu, en bas : Volumes, Panos, Envois, Macros, Oct. +, Oct. −, Page −, Page +. */
function basAvecShift(e: Etat, i: Image, r: Reglages, v: VueApc, k: number): Suite {
  // Un seul bouton pour deux envois : l'Écho d'abord, la Réverbe si on y est déjà.
  const banques: readonly Banque[] = ['volumes', 'panos', i.banque === 'echo' ? 'reverbe' : 'echo', 'macros'];
  const banque = banques[k];
  if (banque !== undefined) return { etat: e, actions: [{ faire: 'banque', banque }] };
  if (k >= 6)
    return v.quoi === 'pas' ? tournerLaPage(e, i, r, v, v.page + (k === 7 ? 1 : -1)) : { etat: e, actions: RIEN };
  const sens = k === 4 ? 1 : -1;
  if (v.quoi === 'pas') return { etat: e, actions: [{ faire: 'octave', piste: v.piste, sens }] };
  if (v.quoi === 'scenes') return { etat: e, actions: RIEN };
  const octave = Math.min(Math.max(e.apc.octave + sens, -OCTAVE_MAX), OCTAVE_MAX);
  return { etat: enApc(e, { octave }), actions: RIEN };
}

/** « Les neuf faders : les volumes des huit colonnes, puis le général. » Ou ce que dit la banque. */
function faderApc(e: Etat, i: Image, v: VueApc, k: number, place: number): Suite {
  const avant = e.apc.faders[k];
  if (avant === undefined) return { etat: e, actions: RIEN };
  const adresse = adresseDeFader(k, i.banque, v.piste);
  const regle = reglage(adresse.id);
  const cible = `${adresse.id} ${adresse.tranche} ${adresse.rang}`;
  const { fader, pris } = pousser(avant, cible, place, versNorme(regle, valeurDe(i.projet, adresse)));
  const apres = enApc(e, { faders: remplacer(e.apc.faders, k, fader) });
  if (!pris) return { etat: apres, actions: RIEN };
  const etat = mener(apres, `fader ${cible}`);
  return { etat, actions: [{ faire: 'regler', adresse, valeur: deNorme(regle, place), geste: etat.geste }] };
}

const nomDeLaVue = (v: VueApc): string => `${v.quoi} ${v.piste} ${v.page}`;

function poserUnDoigt(e: Etat, i: Image, v: VueApc, c: Commande): Suite {
  const cle = `${c.nom} ${c.n}`;
  // Deux appuis sans relâcher : le premier s'est perdu, il se finit d'abord.
  const perdu = e.apc.tenus[cle];
  if (perdu !== undefined) {
    const sans = sansTenu(e, cle);
    const s = poserUnDoigt(sans, i, v, c);
    return { etat: s.etat, actions: [...taire(perdu, Object.values(sans.apc.tenus)), ...s.actions] };
  }
  const tenu = (etat: Etat, t: Tenu, actions: readonly Action[]): Suite => ({
    etat: enApc(etat, { tenus: { ...etat.apc.tenus, [cle]: t } }),
    actions,
  });

  if (c.nom === 'note' || v.quoi === 'notes') {
    const t = tonaliteDe(i.projet);
    if (v.piste === BATTERIE) {
      const fut = c.n % 8;
      return tenu(e, { quoi: 'note', piste: BATTERIE, note: fut }, [{ faire: 'fut', fut, velocite: FORCE }]);
    }
    const note = c.nom === 'note' ? ramener(c.n, t) : noteDuPad(c.n, t, e.apc.octave);
    if (note === null) return { etat: e, actions: RIEN };
    const jouer: Action = { faire: 'note', piste: v.piste, note, velocite: FORCE };
    return tenu(e, { quoi: 'note', piste: v.piste, note }, [jouer]);
  }
  if (c.n >= PADS) return { etat: e, actions: RIEN };
  if (v.quoi === 'scenes') {
    const scene = 7 - Math.floor(c.n / 8);
    if (scene >= nbScenes(i.projet)) return { etat: e, actions: RIEN };
    return inverser(e, i, adresseDeScene(scene, c.n % 8));
  }

  const ou = caseDuPad(c.n, v, i);
  if (ou === null) return { etat: e, actions: RIEN };
  const note = noteDeLaCase(i, v.piste, ou.pas, ou.rangee);
  const etat = neuf(e);
  // Une tenue est à la note qui la précède : la toucher, c'est toucher cette note.
  const vise = { piste: v.piste, pas: note?.pas ?? ou.pas, rangee: ou.rangee };
  // Un second doigt sur un pas déjà tenu (deux voix d'un accord) ne le retirera pas en se levant.
  const rang = rangDuPas(vise.piste, vise.pas, vise.rangee);
  const deja = pasTenus(e, v.piste).some((t) => rangDuPas(t.piste, t.pas, t.rangee) === rang);
  const t: Tenu = {
    quoi: 'pas',
    vue: nomDeLaVue(v),
    neuf: note === undefined || deja,
    servi: false,
    geste: etat.geste,
    ...vise,
  };
  return tenu(etat, t, note === undefined ? [{ faire: 'poser', ...vise, geste: etat.geste }] : RIEN);
}

function leverUnDoigt(e: Etat, v: VueApc, cle: string): Suite {
  const t = e.apc.tenus[cle];
  if (t === undefined) return { etat: e, actions: RIEN };
  const etat = sansTenu(e, cle);
  if (t.quoi === 'note') return { etat, actions: taire(t, Object.values(etat.apc.tenus)) };
  // Un pas déjà posé se retire quand on le lâche, s'il n'a servi à rien d'autre et si les pads le montrent encore.
  if (t.neuf || t.servi || t.vue !== nomDeLaVue(v)) return { etat, actions: RIEN };
  return { etat, actions: [{ faire: 'retirer', piste: t.piste, pas: t.pas, rangee: t.rangee, geste: t.geste }] };
}

const sansTenu = (e: Etat, cle: string): Etat =>
  enApc(e, { tenus: Object.fromEntries(Object.entries(e.apc.tenus).filter(([k]) => k !== cle)) });

/** Relâcher la note que tient ce pad, sauf si un autre la tient aussi : la tonique d'une rangée est la dernière note de
 * celle du dessous. Un fût se frappe, il ne se relâche pas. */
function taire(t: Tenu, autres: readonly Tenu[]): readonly Action[] {
  if (t.quoi !== 'note' || t.piste === BATTERIE) return RIEN;
  if (autres.some((x) => x.quoi === 'note' && x.piste === t.piste && x.note === t.note)) return RIEN;
  return [{ faire: 'note', piste: t.piste, note: t.note, velocite: 0 }];
}

// --- Ensemble : tenir un pas sur l'APC ------------------------------------------------------------------------

type PasTenu = Extract<Tenu, { quoi: 'pas' }>;

/** Les pas de cette piste qu'un doigt tient, chacun une fois : un accord tient sur plusieurs rangées. */
function pasTenus(e: Etat, piste: number): readonly PasTenu[] {
  const vus = new Map<number, PasTenu>();
  for (const t of Object.values(e.apc.tenus)) {
    if (t.quoi !== 'pas' || t.piste !== piste) continue;
    const rang = rangDuPas(piste, t.pas, t.rangee);
    if (!vus.has(rang)) vus.set(rang, t);
  }
  return [...vus.values()];
}

/** Ces pas ont servi : les lâcher ne les retirera pas. */
const servir = (e: Etat, piste: number): Etat =>
  enApc(e, {
    tenus: Object.fromEntries(
      Object.entries(e.apc.tenus).map(([k, t]) => [
        k,
        t.quoi === 'pas' && t.piste === piste ? { ...t, servi: true } : t,
      ]),
    ),
  });

/** « Tenir un pas, jouer une note : le pas prend la note, et sa force. » */
function toucher(e: Etat, t: Touche): Suite {
  if (!octet(t.note) || !octet(t.velocite) || t.velocite === 0) return { etat: e, actions: RIEN };
  const tenus = pasTenus(e, t.piste);
  if (tenus.length === 0) return { etat: e, actions: RIEN };
  return {
    etat: servir(e, t.piste),
    actions: tenus.map(({ piste, pas, rangee, geste }) => ({
      faire: 'poser_note',
      piste,
      pas,
      rangee,
      note: t.note,
      velocite: t.velocite,
      geste,
    })),
  };
}

/** « Tenir un pas, tourner une molette : le réglage ne vaut que pour ce pas. » */
function verrouiller(
  e: Etat,
  i: Image,
  tenus: readonly PasTenu[],
  macro: number,
  avant: number | null,
  a: number,
): Suite {
  const regle = reglage('macro.valeur');
  const cible = ecrireCible(regle.id, macro);
  const actions = tenus.flatMap((t): readonly Action[] => {
    const pas = rangDuPas(t.piste, t.pas, t.rangee);
    const v = versNorme(regle, verrouDe(i.projet, t.piste, pas, cible) ?? macroDe(i.projet, t.piste, macro));
    const w = tourner(avant, a, v);
    if (w === v) return RIEN;
    return [{ faire: 'verrouiller', piste: t.piste, pas, cible, valeur: deNorme(regle, w), geste: t.geste }];
  });
  return { etat: tenus[0] === undefined || actions.length === 0 ? e : servir(e, tenus[0].piste), actions };
}

// --- Le MiniLab 3 : l'instrument -----------------------------------------------------------------------------------

function recevoirMinilab(e0: Etat, i: Image, r: Reglages, c: Commande, m: Message): Suite {
  const programme = programmeDe(m) ?? e0.minilab.programme;
  const e = programme === e0.minilab.programme ? e0 : enMinilab(e0, { programme });
  const [v, piste] = [m.valeur, pisteDuMinilab(e, i, r)];
  switch (c.nom) {
    case 'shift':
      return { etat: enMinilab(e, { shift: v > 0 }), actions: RIEN };
    case 'molette':
      return tournerUneMacro(e, i, piste, c.n, v);
    case 'fader':
      return doser(e, i, c.n, v / 127);
    case 'pad':
      return c.n < 8
        ? padDuLive(e, c.n, m)
        : { etat: e, actions: m.sorte === 'note' && v > 0 ? lancer(i, c.n - 8) : RIEN };
    case 'centrale': {
      if (v === MILIEU) return { etat: e, actions: RIEN };
      const sens = v > MILIEU ? 1 : -1;
      return c.n === 0 ? { etat: e, actions: [{ faire: 'son', piste, sens }] } : changerDePiste(e, r, piste + sens);
    }
    case 'pousser':
      return { etat: e, actions: v > 0 && c.n === 0 ? [{ faire: 'garder_son', piste }] : RIEN };
    case 'shift_pad':
      return v > 0 ? shiftEtUnPad(e, i, c.n, m.heure) : { etat: e, actions: RIEN };
    default:
      return { etat: e, actions: RIEN };
  }
}

/** « Les huit molettes : les huit macros du son. » Aucune valeur ne saute quand on change de piste. */
function tournerUneMacro(e: Etat, i: Image, piste: number, k: number, a: number): Suite {
  const avant = e.minilab.molettes[k] ?? null;
  const apres = enMinilab(e, { molettes: remplacer(e.minilab.molettes, k, a) });
  const tenus = pasTenus(e, piste);
  if (tenus.length > 0) return verrouiller(apres, i, tenus, k, avant, a);
  const regle = reglage('macro.valeur');
  const v = versNorme(regle, macroDe(i.projet, piste, k));
  const w = tourner(avant, a, v);
  if (w === v) return { etat: apres, actions: RIEN };
  const etat = mener(apres, `molette ${piste} ${k}`);
  const adresse = adresseDeMacro(piste, k);
  return { etat, actions: [{ faire: 'regler', adresse, valeur: deNorme(regle, w), geste: etat.geste }] };
}

/** « Les quatre faders : Filtre, Écho, Réverbe, Distorsion, sur tout le morceau. En bas, ils ne font rien. » */
function doser(e: Etat, i: Image, k: number, place: number): Suite {
  const [avant, effet] = [e.minilab.faders[k], EFFETS_DOSES[k]];
  if (avant === undefined || effet === undefined) return { etat: e, actions: RIEN };
  const { fader, pris } = pousser(avant, effet, place, i.doses[k] ?? 0);
  const etat = enMinilab(e, { faders: remplacer(e.minilab.faders, k, fader) });
  return { etat, actions: pris ? [{ faire: 'doser', effet, dose: place }] : RIEN };
}

const tenir = (k: number, dose: number): readonly Action[] => {
  const effet = EFFETS_TENUS[k];
  return effet === undefined ? RIEN : [{ faire: 'tenir', effet, dose }];
};
const presser = (k: number, pression: number): readonly Action[] => tenir(k, doseDeLaPression(pression));

/** « Banque A : huit effets, tant qu'on tient ; plus on appuie, plus c'est fort. » */
function padDuLive(e: Etat, k: number, m: Message): Suite {
  const tenu = e.minilab.tenus.includes(k);
  if (m.sorte === 'pression') return { etat: e, actions: tenu ? presser(k, m.valeur) : RIEN };
  if (m.sorte !== 'note' || m.valeur > 0 === tenu) return { etat: e, actions: RIEN };
  const tenus = tenu ? e.minilab.tenus.filter((x) => x !== k) : [...e.minilab.tenus, k];
  return { etat: enMinilab(e, { tenus }), actions: tenir(k, tenu ? 0 : DOSE_AU_REPOS_DU_DOIGT) };
}

/** « Avec Shift : changer de piste. » D'un bout à l'autre des cinq, sans faire le tour. */
function changerDePiste(e: Etat, r: Reglages, piste: number): Suite {
  if (piste < 0 || piste > BATTERIE) return { etat: e, actions: RIEN };
  if (lies(e, r)) return { etat: e, actions: [{ faire: 'choisir', colonne: piste }] };
  return { etat: enMinilab(e, { piste }), actions: RIEN };
}

/** Au-delà, un tap commence un autre compte (ms). */
const TAP_OUBLIE = 2000;
/** Il en faut quatre pour un tempo, qui suit ensuite les quatre derniers : comme sur le MiniLab. */
const TAPS = 4;

/** « Shift + un pad : ce qui est écrit dessous. » Arp, Pads et Programme sont à l'appareil, qui n'en dit rien. */
function shiftEtUnPad(e: Etat, i: Image, k: number, heure: number | undefined): Suite {
  switch (k) {
    case 3:
      return { etat: e, actions: [{ faire: 'aller', lieu: i.lieu === 'composer' ? 'jouer' : 'composer' }] };
    case 4:
      return { etat: e, actions: [{ faire: 'arreter' }] };
    case 5:
      return { etat: e, actions: i.lit ? RIEN : [{ faire: 'lire' }] };
    case 6:
      return { etat: e, actions: [{ faire: 'garder' }] };
    case 7:
      return heure === undefined || !Number.isFinite(heure) ? { etat: e, actions: RIEN } : taper(e, heure);
    default:
      return { etat: e, actions: RIEN };
  }
}

function taper(e: Etat, heure: number): Suite {
  const dernier = e.taps.at(-1);
  const suite = dernier !== undefined && heure > dernier && heure - dernier < TAP_OUBLIE;
  const taps = suite ? [...e.taps, heure].slice(-TAPS) : [heure];
  const [premier, compte] = [taps[0] ?? heure, taps.length];
  if (compte < TAPS) return { etat: { ...e, taps }, actions: RIEN };
  const adresse = auMorceau('morceau.tempo');
  const { min, max } = reglage(adresse.id);
  const bpm = Math.round((60_000 * 10 * (compte - 1)) / (heure - premier)) / 10;
  const etat = mener({ ...e, taps }, 'tap');
  const valeur = Math.min(Math.max(bpm, min), max);
  return { etat, actions: [{ faire: 'regler', adresse, valeur, geste: etat.geste }] };
}
