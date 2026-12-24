// L'APC mini : la grille et les pistes (planche compo/CompoApc). « Chaque bouton fait ce qui est écrit dessous. Un
// bouton de droite tenu, une piste pressée : rien ne change de mode. »
import { deNorme, reglage, versNorme } from '../../../gen/registre';
import { PADS, SESSION } from '../apc';
import { noteDuPad, OCTAVE_MAX, ramener } from '../gamme';
import { pousser } from '../prises';
import type { Banque, Commande } from '../types';
import { demander, enApc, mener, neuf, remplacer, rester, RIEN } from './etat';
import { pasTenus, servirLesBoutons } from './pas';
import type { Action, BoutonTenu, CaseVisee, Etat, Image, Suite, Tenu } from './types';
import {
  caseDeScene,
  caseDuPad,
  DROITE,
  faderDe,
  futDuPad,
  noteDeLaCase,
  pageDe,
  pagesDe,
  pisteA,
  pisteChoisie,
  rangDuPas,
  roleDuBas,
  viser,
  vueDesPads,
  type PisteALaPlace,
} from './vues';

/** La force d'une note jouée d'un pad : les pads de l'APC ne la sentent pas. */
const FORCE = 100;

export function recevoirApc(e: Etat, i: Image, c: Commande, valeur: number): Suite {
  const appui = valeur > 0;
  switch (c.nom) {
    case 'shift':
      return rester(enApc(e, { shift: appui }));
    case 'fader':
      return bougerUnFader(e, i, c.n, valeur / 127);
    case 'pad':
    case 'note':
      return appui ? poserUnDoigt(e, i, c) : leverUnDoigt(e, i, `${c.nom} ${c.n}`);
    case 'bas':
      if (!appui) return rester(e);
      return e.apc.shift ? basAvecShift(e, i, c.n) : presserUnePlace(e, i, c.n + 1);
    case 'droite':
      return appui ? presserADroite(e, i, c.n) : lacherADroite(e, i, c.n);
    default:
      return rester(e);
  }
}

// --- À droite : ce qu'on leur fait ---------------------------------------------------------------------------

/** L'appareil a pu passer dans un mode à lui, où les pads ne sont plus à l'app : Shift et NOTE, Shift et DRUM. */
export const REPRENDRE_LES_PADS: readonly Action[] = [
  { faire: 'envoyer', appareil: 'apc', octets: SESSION },
  { faire: 'rallumer', appareil: 'apc' },
];

/** En Compo, ce qui est imprimé, sans Shift. En Live, la scène de sa rangée ; ce qui est imprimé passe sous Shift. */
function presserADroite(e: Etat, i: Image, bouton: number): Suite {
  const { shift } = e.apc;
  if (i.mode === 'live' && !shift) {
    return i.scenes[bouton] === undefined ? rester(e) : demander(e, { faire: 'lancer', scene: bouton });
  }
  switch (bouton) {
    case DROITE.effacer:
      if (!shift) return rester(tenirADroite(e, bouton));
      return i.aRefaire ? demander(e, { faire: 'refaire' }) : rester(e);
    case DROITE.seule:
      return rester(shift ? enApc(e, { garde: 'isoler' }) : tenirADroite(e, bouton));
    case DROITE.couper:
      return rester(shift ? enApc(e, { garde: 'couper' }) : tenirADroite(e, bouton));
    case DROITE.garder:
      return demander(e, { faire: 'garder' });
    case DROITE.choisir:
      return rester(enApc(tenirADroite(e, bouton), { garde: null }));
    case DROITE.pas:
    case DROITE.notes: {
      const etat = enApc(e, { notes: bouton === DROITE.notes });
      const aller: readonly Action[] = i.mode === 'live' ? [{ faire: 'aller', mode: 'compo' }] : RIEN;
      return demander(etat, ...aller, ...(shift ? REPRENDRE_LES_PADS : RIEN));
    }
    case DROITE.lire:
      return demander(e, { faire: i.lit ? 'arreter' : 'lire' });
    default:
      return rester(e);
  }
}

const sansBouton = (e: Etat, bouton: number): Etat =>
  enApc(e, { droite: e.apc.droite.filter((d) => d.bouton !== bouton) });
const tenirADroite = (e: Etat, bouton: number): Etat =>
  enApc(e, { droite: [...sansBouton(e, bouton).apc.droite, { bouton, servi: false }] });

/** Lâché sans avoir servi, CLIP STOP annule, et SELECT oublie les pas choisis. */
function lacherADroite(e: Etat, i: Image, bouton: number): Suite {
  const tenu = e.apc.droite.find((d) => d.bouton === bouton);
  if (tenu === undefined) return rester(e);
  const etat = sansBouton(e, bouton);
  if (tenu.servi) return rester(etat);
  if (bouton === DROITE.effacer && i.aAnnuler) return demander(etat, { faire: 'annuler' });
  const p = pisteChoisie(i);
  if (bouton === DROITE.choisir && p !== null && i.choisis.length > 0) {
    return demander(etat, { faire: 'choisir_pas', ...viser(p), pas: [] });
  }
  return rester(etat);
}

// --- En bas : les pistes ----------------------------------------------------------------------------------------

function presserUnePlace(e0: Etat, i: Image, place: number): Suite {
  const { role } = roleDuBas(e0, i.mode);
  const e = servirLesBoutons(e0);
  const p = pisteA(i, place);
  if (p === null) return role === 'choisir' && i.mode === 'compo' ? demanderUnePiste(e, i, place) : rester(e);
  const etat = neuf(e);
  const { geste } = etat;
  switch (role) {
    case 'choisir':
      return choisirLaPiste(e, i, p);
    case 'couper':
      return demander(etat, { faire: 'couper', ...viser(p), coupee: !p.coupee, geste });
    case 'isoler':
      return demander(etat, { faire: 'isoler', ...viser(p), seule: !p.seule, geste });
    case 'effacer':
      return demander(etat, { faire: p.vide ? 'retirer_piste' : 'vider', ...viser(p), geste });
  }
}

/** Choisir une piste renonce à celle qu'on demandait. */
export function choisirLaPiste(e: Etat, i: Image, p: PisteALaPlace): Suite {
  const renoncer: readonly Action[] = i.nouvelle === null ? RIEN : [{ faire: 'demander', place: null }];
  return demander(e, ...renoncer, { faire: 'choisir', ...viser(p) });
}
/** « Une place libre : une piste de plus. » La represser y renonce. */
const demanderUnePiste = (e: Etat, i: Image, place: number): Suite =>
  demander(e, { faire: 'demander', place: i.nouvelle?.place === place ? null : place });

/** Shift tenu, en bas : Volumes, Panos, Envois, Macros, Oct. +, Oct. −, Page −, Page +. */
function basAvecShift(e: Etat, i: Image, k: number): Suite {
  // Un seul bouton pour deux envois : l'Écho d'abord, la Réverbe si on y est déjà.
  const banques: readonly Banque[] = ['volumes', 'panos', i.banque === 'echo' ? 'reverbe' : 'echo', 'macros'];
  const banque = banques[k];
  if (banque !== undefined) return demander(e, { faire: 'banque', banque });
  const p = pisteChoisie(i);
  const vue = vueDesPads(e, i);
  if (k >= 6) return p === null || vue !== 'pas' ? rester(e) : tournerLaPage(e, i, p, k === 7 ? 1 : -1);
  const sens = k === 4 ? 1 : -1;
  if (vue === 'notes') {
    return rester(enApc(e, { octave: Math.min(Math.max(e.apc.octave + sens, -OCTAVE_MAX), OCTAVE_MAX) }));
  }
  return p === null || vue !== 'pas' ? rester(e) : demander(e, { faire: 'octave', ...viser(p), sens });
}

/** Les pas d'un motif : ce que le projet en garde au plus. */
const PAS_MAX = 64;

/** « La page de huit pas. Au bout du motif : le doubler », et l'on voit la copie. */
function tournerLaPage(e: Etat, i: Image, p: PisteALaPlace, sens: 1 | -1): Suite {
  const longueur = i.grille?.longueur ?? 0;
  const pages = pagesDe(longueur);
  // Une page d'après la fin du motif : on part de la dernière, sans quoi ◄ le doublerait.
  const ici = Math.min(pageDe(i), Math.max(pages - 1, 0));
  const page = ici + sens;
  if (page < 0) return rester(e);
  if (page < pages) return demander(e, { faire: 'page', page });
  if (longueur < 1 || 2 * longueur > PAS_MAX) return rester(e);
  const etat = neuf(e);
  const doubler: Action = { faire: 'doubler', ...viser(p), geste: etat.geste };
  return page < pagesDe(2 * longueur) ? demander(etat, doubler, { faire: 'page', page }) : demander(etat, doubler);
}

// --- Les neuf faders --------------------------------------------------------------------------------------------

/** « Les volumes des huit pistes, puis le général. Un fader se reprend au passage. » */
function bougerUnFader(e: Etat, i: Image, k: number, place: number): Suite {
  const avant = e.apc.faders[k];
  if (avant === undefined) return rester(e);
  const mene = faderDe(i, k);
  // Une place libre : retenir où il est, il saura s'il passe sur la valeur quand une piste y viendra.
  if (mene === null) {
    return rester(enApc(e, { faders: remplacer(e.apc.faders, k, { place, cible: '', pose: null }) }));
  }
  const { adresse, valeur } = mene;
  const regle = reglage(adresse.id);
  const cible = `${adresse.id} ${adresse.tranche} ${adresse.rang}`;
  const { fader, pris } = pousser(avant, cible, place, versNorme(regle, valeur));
  const apres = enApc(e, { faders: remplacer(e.apc.faders, k, fader) });
  if (!pris) return rester(apres);
  const etat = mener(apres, `fader ${cible}`);
  return demander(etat, { faire: 'regler', adresse, valeur: deNorme(regle, place), geste: etat.geste });
}

// --- Les pads ------------------------------------------------------------------------------------------------------

/** La vue d'un pad posé : quand elle a changé, le lever ne retire plus rien. */
const nomDeLaVue = (e: Etat, i: Image): string =>
  [vueDesPads(e, i), pisteChoisie(i)?.tranche, pageDe(i), i.grille?.premiere].join(' ');

const sansTenu = (e: Etat, cle: string): Etat =>
  enApc(e, { tenus: Object.fromEntries(Object.entries(e.apc.tenus).filter(([k]) => k !== cle)) });
const tenirUnPad = (e: Etat, cle: string, t: Tenu): Etat => enApc(e, { tenus: { ...e.apc.tenus, [cle]: t } });

/** Relâcher la note que tient ce pad, sauf si un autre la tient aussi : la tonique d'une rangée est la dernière note de
 * celle du dessous. */
export function taire(t: Tenu, autres: readonly Tenu[]): readonly Action[] {
  if (t.quoi !== 'note') return RIEN;
  if (autres.some((x) => x.quoi === 'note' && x.tranche === t.tranche && x.note === t.note)) return RIEN;
  return [{ faire: 'note', tranche: t.tranche, note: t.note, velocite: 0 }];
}

function poserUnDoigt(e0: Etat, i: Image, c: Commande): Suite {
  const cle = `${c.nom} ${c.n}`;
  // Deux appuis sans relâcher : le premier s'est perdu, il se finit d'abord.
  const perdu = e0.apc.tenus[cle];
  if (perdu !== undefined) {
    const sans = sansTenu(e0, cle);
    const s = poserUnDoigt(sans, i, c);
    return demander(s.etat, ...taire(perdu, Object.values(sans.apc.tenus)), ...s.actions);
  }
  if (c.nom === 'pad' && c.n >= PADS) return rester(e0);
  const [bouton, e] = [e0.apc.droite.at(-1), servirLesBoutons(e0)];
  const vue = c.nom === 'note' ? 'notes' : vueDesPads(e, i);
  if (vue === 'scenes') return basculerDansLaScene(e, i, c.n);
  const p = pisteChoisie(i);
  if (p === null) return rester(e);
  if (bouton !== undefined) {
    // En mode Note, l'appareil dit des notes, pas des pads : on ne sait pas lequel.
    return c.nom === 'note' ? rester(e) : padEtBouton(e, i, p, c.n, bouton);
  }
  return vue === 'notes' ? jouerUnPad(e, i, p, c, cle) : prendreUnPas(e, i, p, c.n, cle);
}

/** « Une rangée par scène, une colonne par place. » Un pad : la piste joue dans la scène, ou non. */
function basculerDansLaScene(e: Etat, i: Image, pad: number): Suite {
  const c = caseDeScene(pad, i);
  if (c === null) return rester(e);
  const etat = neuf(e);
  const { scene, piste, joue } = c;
  return demander(etat, { faire: 'scene', scene, ...viser(piste), joue: !joue, geste: etat.geste });
}

/** « Sans clavier : la gamme, une octave par rangée. » La batterie : une colonne par fût. */
function jouerUnPad(e: Etat, i: Image, p: PisteALaPlace, c: Commande, cle: string): Suite {
  const { tranche } = p;
  if (p.sorte === 'batterie') {
    return demander(tenirUnPad(e, cle, { quoi: 'fut' }), { faire: 'fut', tranche, fut: c.n % 8, velocite: FORCE });
  }
  const note = c.nom === 'note' ? ramener(c.n, i.tonalite) : noteDuPad(c.n, i.tonalite, e.apc.octave);
  if (note === null) return rester(e);
  return demander(tenirUnPad(e, cle, { quoi: 'note', tranche, note }), {
    faire: 'note',
    tranche,
    note,
    velocite: FORCE,
  });
}

/** « Poser, retirer un pas. » Un pas vide se pose à l'appui ; un pas qui joue se prend, et se retire au lever. */
function prendreUnPas(e: Etat, i: Image, p: PisteALaPlace, pad: number, cle: string): Suite {
  const ou = caseDuPad(pad, i);
  if (ou === null) return rester(e);
  const note = noteDeLaCase(i, ou);
  const etat = neuf(e);
  const { geste } = etat;
  // Une tenue est à la note qui la précède : la toucher, c'est toucher cette note.
  const vise: CaseVisee = { pas: note?.pas ?? ou.pas, rangee: ou.rangee };
  // Un second doigt sur un pas déjà tenu (deux voix d'un accord) ne le retirera pas en se levant.
  const rang = rangDuPas(p.sorte, vise);
  const deja = pasTenus(e, p).some((t) => rangDuPas(p.sorte, t) === rang);
  const tenu = tenirUnPad(etat, cle, {
    quoi: 'pas',
    tranche: p.tranche,
    vue: nomDeLaVue(e, i),
    neuf: note === undefined || deja,
    servi: false,
    geste,
    ...vise,
  });
  return note === undefined ? demander(tenu, { faire: 'poser', ...viser(p), ...vise, geste }) : rester(tenu);
}

function leverUnDoigt(e: Etat, i: Image, cle: string): Suite {
  const t = e.apc.tenus[cle];
  if (t === undefined) return rester(e);
  const etat = sansTenu(e, cle);
  if (t.quoi !== 'pas') return demander(etat, ...taire(t, Object.values(etat.apc.tenus)));
  // Un pas déjà posé se retire quand on le lâche, s'il n'a servi à rien d'autre et si les pads le montrent encore.
  const p = pisteChoisie(i);
  if (p === null || t.neuf || t.servi || t.vue !== nomDeLaVue(e, i)) return rester(etat);
  return demander(etat, { faire: 'retirer', ...viser(p), pas: t.pas, rangee: t.rangee, geste: t.geste });
}

/** Un bouton de droite tenu, et un pad : le dernier bouton pressé décide. Aucun pas ne se pose. */
function padEtBouton(e: Etat, i: Image, p: PisteALaPlace, pad: number, { bouton, servi }: BoutonTenu): Suite {
  const etat = neuf(e);
  const { geste } = etat;
  if (bouton === DROITE.couper) {
    const fut = futDuPad(pad, e, i);
    if (fut === null) return rester(e);
    return demander(etat, { faire: 'couper_fut', ...viser(p), fut, coupe: i.futsCoupes[fut] !== true, geste });
  }
  const ou = vueDesPads(e, i) === 'pas' ? caseDuPad(pad, i) : null;
  if (ou === null) return rester(e);
  const note = noteDeLaCase(i, ou);
  const vise: CaseVisee = { pas: note?.pas ?? ou.pas, rangee: ou.rangee };
  const rang = rangDuPas(p.sorte, vise);
  if (bouton === DROITE.effacer) {
    // Un pas qui ne joue plus peut garder des verrous : ils partent aussi.
    const porte = note !== undefined || Object.keys(i.grille?.verrous[rang] ?? {}).length > 0;
    return porte ? demander(etat, { faire: 'retirer', ...viser(p), ...vise, geste }) : rester(e);
  }
  if (bouton !== DROITE.choisir) return rester(e);
  // Le premier pad d'un SELECT commence un autre choix ; les suivants y entrent, ou en sortent.
  const deja = servi ? i.choisis : [];
  const autres = deja.filter((c) => rangDuPas(p.sorte, c) !== rang);
  const pas = note === undefined ? deja : autres.length < deja.length ? autres : [...deja, vise];
  return pas.length === i.choisis.length && note === undefined
    ? rester(e)
    : demander(e, { faire: 'choisir_pas', ...viser(p), pas });
}
