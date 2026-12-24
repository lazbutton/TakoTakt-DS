// Les macros posées d'office, et ce qu'on change à une macro. Les huit macros d'une piste sont les huit molettes du
// MiniLab : un son qui arrive sans macros (un morceau de la DS, une piste neuve, un son gardé avant d'en avoir) en
// reçoit huit, d'après ce qu'il joue. La règle, en tableau : LISEZMOI.md, « Les macros ». Des fonctions pures, sans hasard : le
// même son donne les mêmes macros.
//
// Au repos, une macro ne change rien : à 0 elle n'ajoute rien ; à 50, un décalage de −50 % ramène son fil à zéro, et
// elle va des deux côtés. Ses premières lignes sont celles des sons d'usine tirés de la DS (poser_les_macros, dans
// moteur/src/outils/fabriquer_sons.cpp) : le même son importé d'un morceau ou pris dans la sonothèque a les mêmes.
import { FUTS, reglage, versNorme, type IdReglage } from '../gen/registre';
import { appliquer, ErreurOperation, placeDeFil, type Operation } from './operations';
import { aUnKit, connueDeLaDs, lesPistes, viseSurLaPiste } from './pistes';
import {
  ecrireCible,
  lireCible,
  NOMME_VIDE,
  parTranche,
  valeurDe,
  valeurParmi,
  VIDE,
  type Bus,
  type Fil,
  type Json,
  type Nomme,
  type Piste,
  type Projet,
  type Reglages,
  type Son,
} from './projet';
import { sonDeLaPiste } from './sons';
import { agit, arrondi, macroDuFil, modulesVivants, telQuel } from './varier.commun';

const NB = 8;
const VALEUR: IdReglage = 'macro.valeur';
const COTE: IdReglage = 'piste.cote';

// --- Lire une macro ---------------------------------------------------------------------------------

/** Les places, dans la table des fils, de ceux que cette macro (0 à 7) mène ou dose (« via »). */
export const filsDeMacro = (son: Son, rang: number): readonly number[] =>
  son.fils.flatMap((f, i) => (f !== null && macroDuFil(f) === rang + 1 ? [i] : []));

/** Une macro qui n'a ni nom ni fil : la tourner ne fait rien. */
export const macroVide = (son: Son, rang: number): boolean =>
  (son.macros[rang]?.nom ?? '') === '' && filsDeMacro(son, rang).length === 0;

/** Aucune des huit n'est câblée ni nommée. */
export const sansMacro = (son: Son): boolean => Array.from({ length: NB }, (_, r) => r).every((r) => macroVide(son, r));

// --- La règle ---------------------------------------------------------------------------------------

/** Une macro de la règle : son nom, où elle se repose, ses fils, et ce qu'elle demande au son (la vitesse d'un LFO). */
export interface MacroDOffice {
  readonly nom: string;
  readonly repos: number;
  readonly fils: readonly Fil[];
  readonly reglages: Reglages;
}

type But = readonly [id: IdReglage, quantite: number, rang?: number];

function macro(nom: string, repos: number, buts: readonly But[], reglages: Reglages = VIDE): MacroDOffice {
  const fils = buts.map(([id, quantite, rang = 0]) => ({
    source: '',
    cible: ecrireCible(id, rang),
    reglages: { 'fil.quantite': quantite, ...(repos === 0 ? {} : { 'fil.decalage': -repos }) },
  }));
  return { nom, repos, fils, reglages };
}
/** À 0, elle n'ajoute rien. */
const monter = (nom: string, ...buts: readonly But[]): MacroDOffice => macro(nom, 0, buts);
/** À 50, elle ne change rien : elle va des deux côtés. */
const balancer = (nom: string, ...buts: readonly But[]): MacroDOffice => macro(nom, 50, buts);
/** À 100, elle ne change rien : elle retire. */
const retirer = (nom: string, ...buts: readonly But[]): MacroDOffice => macro(nom, 100, buts);

/** Ce que la règle lit d'une piste. */
interface Vu {
  readonly son: Son;
  readonly piste: Piste;
  /** Les retours ont-ils leur effet ? Sans lui, un envoi ne fait que remettre du son direct. */
  readonly echo: boolean;
  readonly reverbe: boolean;
  de(id: IdReglage): number;
  vit(module: string): boolean;
  /** L'emplacement du premier effet allumé de cette sorte ; null : aucun. */
  effet(sorte: string): number | null;
  regle(id: IdReglage, rang: number): number;
}

const FICHE = { nom: '', famille: '', caracteres: [], description: '', auteur: '', note: 60, ds: '', pousseDe: '' };

function regarder(p: Projet, tranche: number, piste: Piste): Vu {
  // Sans ses macros : la règle ne dépend pas de ce qui y est déjà.
  const fils = piste.son.fils.map((f) => (f !== null && macroDuFil(f) > 0 ? null : f));
  const son = { ...piste.son, fils };
  const nue = { ...piste, son };
  const vivants = modulesVivants(sonDeLaPiste({ ...p, pistes: parTranche([[tranche, nue]]) }, tranche, FICHE));
  const aSonEffet = (retour: Bus | undefined, sorte: string): boolean =>
    retour?.effets.some((e) => agit(e) && e.sorte === sorte) ?? false;
  const regle = (id: IdReglage, rang: number): number => valeurParmi(piste.effets[rang]?.reglages ?? VIDE, reglage(id));
  return {
    son,
    piste: nue,
    echo: aSonEffet(p.retours[0], 'echo'),
    reverbe: aSonEffet(p.retours[1], 'reverbe'),
    de: (id) => valeurParmi(son.reglages, reglage(id)),
    vit: (module) => vivants.has(module),
    effet: (sorte) => {
      const i = piste.effets.findIndex((e) => agit(e) && e.sorte === sorte);
      return i < 0 ? null : i;
    },
    regle,
  };
}

const [SINUS, BRUIT] = [3, 4];
const FM = 2;
const FORMANT = 6;
/** Les types de filtre de la DS sont les derniers du registre. */
const FILTRES_DS = 7;
/** En Hz : plus haut que ne va la coupure de la DS (16 744 Hz). */
const GRAND_OUVERT = 17_000;
/** Au-dessus, ajouter à une dose ne s'entend plus assez : une macro la retire. */
const DEJA_HAUT = 60;

/** Le premier LFO dont rien ne se sert, réglé d'usine (sa vitesse à part). */
function lfoLibre(v: Vu): 'lfo1' | 'lfo2' | 'lfo3' | 'lfo4' | null {
  const regles = Object.keys(v.son.reglages);
  return (
    (['lfo2', 'lfo3', 'lfo4', 'lfo1'] as const).find(
      (l) =>
        !v.son.fils.some((f) => f?.source === l) &&
        !regles.some((id) => id.startsWith(`${l}.`) && id !== `${l}.vitesse`) &&
        v.son.dessins[l] === undefined,
    ) ?? null
  );
}

/** Une macro qui dose ce que mène un LFO : le fil passe « via » elle (son numéro se pose avec elle). */
function duLfo(nom: string, v: Vu, hz: number, buts: readonly But[], decalage = 0): MacroDOffice | null {
  const lfo = lfoLibre(v);
  if (lfo === null) return null;
  const fils = buts.map(([id, quantite]) => ({
    source: lfo,
    cible: id,
    reglages: { 'fil.quantite': quantite, ...(decalage === 0 ? { 'fil.sens': 1 } : { 'fil.decalage': decalage }) },
  }));
  return { nom, repos: 0, fils, reglages: { [`${lfo}.vitesse`]: hz } };
}

/** Une macro qui dose l'enveloppe de modulation, « via » elle. Libre, l'enveloppe est faite pour elle : elle retombe. */
const parEnveloppe = (v: Vu, nom: string, buts: readonly But[]): MacroDOffice => ({
  nom,
  repos: 0,
  fils: buts.map(([id, quantite]) => ({ source: 'env_mod', cible: id, reglages: { 'fil.quantite': quantite } })),
  reglages: v.son.fils.some((f) => f?.source === 'env_mod') ? VIDE : { 'env_mod.maintien': 0 },
});

/** La dose d'un effet posé : on l'ajoute, ou on la retire s'il en a déjà beaucoup. */
function dose(v: Vu, nom: string, sorte: string, id: IdReglage, quantite: number): MacroDOffice | null {
  const rang = v.effet(sorte);
  if (rang === null) return null;
  const place = 100 * versNorme(reglage(id), v.regle(id, rang));
  return place > DEJA_HAUT
    ? retirer(nom, [id, Math.min(100, Math.round(place)), rang])
    : monter(nom, [id, quantite, rang]);
}

/** Ce qui s'entend le mieux de chaque effet, et le nom de sa macro. L'écho, la réverbe, la largeur, l'exciteur et la
 * saturation ont leur place dans la règle ; ils reviennent ici quand elle a pris autre chose. */
const EFFETS: Readonly<Record<string, readonly [nom: string, id: IdReglage, quantite: number]>> = {
  saturation: ['Chaleur', 'saturation.melange', 60],
  distorsion: ['Distorsion', 'distorsion.melange', 60],
  pli: ['Pli', 'pli.melange', 60],
  bits: ['Pixels', 'bits.melange', 60],
  exciteur: ['Air', 'exciteur.quantite', 60],
  fx_filtre: ['Couleur', 'fx_filtre.melange', 60],
  anneau: ['Anneau', 'anneau.melange', 50],
  resonateur: ['Caisse', 'resonateur.melange', 50],
  chorus: ['Chorus', 'chorus.melange', 50],
  flanger: ['Flanger', 'flanger.melange', 50],
  phaser: ['Phaser', 'phaser.melange', 50],
  rotatif: ['Rotatif', 'rotatif.melange', 60],
  tremolo: ['Tremblé', 'tremolo.profondeur', 60],
  vibrato: ['Ondule', 'vibrato.profondeur', 40],
  hachoir: ['Hachoir', 'hachoir.profondeur', 60],
  grains: ['Grains', 'grains.melange', 50],
  gel: ['Gel', 'gel.melange', 50],
  pompe: ['Pompe', 'pompe.quantite', 50],
  echo: ['Écho', 'echo.melange', 40],
  reverbe: ['Salle', 'reverbe.melange', 50],
};

type Candidate = MacroDOffice | null;

/** Espace et Écho : l'effet de la piste, sinon l'envoi vers un retour qui a le sien. */
function espace(v: Vu): Candidate {
  const [r, e] = [v.effet('reverbe'), v.effet('echo')];
  if (r !== null && v.regle('reverbe.melange', r) <= DEJA_HAUT) {
    if (e !== null && v.regle('echo.melange', e) <= DEJA_HAUT)
      return monter('Espace', ['reverbe.melange', 40, r], ['echo.melange', 30, e]);
    return monter('Espace', ['reverbe.melange', 50, r]);
  }
  return v.reverbe ? monter('Espace', ['tranche.envoi_reverbe', 60]) : null;
}
const echo = (v: Vu): Candidate =>
  v.echo ? monter('Écho', ['tranche.envoi_echo', 60]) : dose(v, 'Écho', 'echo', 'echo.melange', 40);

/** Les huit places d'un instrument : pour chacune, ce qui se prend d'abord, puis ce qui le remplace. */
function dUnInstrument(v: Vu): { places: readonly (readonly Candidate[])[]; reserve: readonly Candidate[] } {
  const f = v.vit('filtre1') ? 'filtre1' : v.vit('filtre2') ? 'filtre2' : null;
  const halo = v.de('melange.osc3') > 0 && v.vit('osc3');
  const bruit = v.vit('osc1') && v.de('osc1.onde') === BRUIT && v.de('melange.osc1') > 0;
  const deux = v.vit('osc2') && (v.de('melange.osc2') > 0 || v.de('melange.mode') !== 0);
  const largeur = v.effet('largeur');
  const [saturation, exciteur] = [v.effet('saturation'), v.effet('exciteur')];
  const notes: readonly But[] = [['osc1.fin', 1], ['osc2.fin', 1], ...(halo ? [['osc3.fin', 1] as const] : [])];
  const vivants = (['osc1', 'osc2', 'osc3'] as const).filter((o) => v.vit(o));
  /** Toutes les hauteurs qui s'entendent. */
  const hauteurs = (quantite: number): But[] =>
    (vivants.length === 0 ? (['osc1'] as const) : vivants).map((o) => [`${o}.fin`, quantite]);

  // Un filtre grand ouvert ne peut que se fermer : la molette part à fond.
  const ouvert = f !== null && v.de(`${f}.coupure`) > GRAND_OUVERT;
  const couleur = f === null ? null : v.de(`${f}.type`) === FORMANT ? balancer('Voyelle', [`${f}.voyelle`, 60]) : ouvert ? retirer('Brillance', [`${f}.coupure`, 60]) : balancer('Brillance', [`${f}.coupure`, 50]); // prettier-ignore
  const grave = monter('Grave', ['melange.sub', 60]);
  const plein = v.de('melange.bruit') > 80;
  const souffle = plein ? retirer('Souffle', ['melange.bruit', 60]) : monter('Souffle', ['melange.bruit', 35]);
  // Les filtres de la DS gardent le niveau quand on les pousse ; les autres montent, et l'ampli le rattrape.
  const grainDuFiltre = f === null ? null : v.de(`${f}.type`) >= FILTRES_DS ? monter('Grain', [`${f}.saturation`, 70]) : monter('Grain', [`${f}.saturation`, 60], ['ampli.volume', arrondi(-0.35 * v.de('ampli.volume'))]); // prettier-ignore
  const places: Candidate[][] = [
    [couleur],
    [
      v.de('melange.mode') === FM && v.vit('osc2') ? monter('Métal', ['melange.fm', 25]) : null,
      f === null ? null : monter('Mordant', [`${f}.reso`, 60]),
    ],
    [
      saturation !== null && v.regle('saturation.melange', saturation) <= DEJA_HAUT
        ? monter('Grain', ['saturation.melange', 60, saturation])
        : null,
      grainDuFiltre,
    ],
    [
      halo && v.de('melange.osc3') <= DEJA_HAUT ? monter('Halo', ['melange.osc3', 40]) : null,
      bruit ? monter('Corps', ['melange.sub', 60]) : null,
      souffle,
    ],
    [
      bruit
        ? duLfo('Trémolo', v, 4, [['ampli.volume', arrondi(0.8 * v.de('ampli.volume'))]], -100)
        : duLfo('Vibrato', v, 5.5, notes),
    ],
    [
      exciteur !== null && v.regle('exciteur.quantite', exciteur) <= DEJA_HAUT
        ? monter('Air', ['exciteur.quantite', 60, exciteur])
        : null,
      deux && !bruit ? monter('Battement', ['osc2.fin', 0.5]) : null,
      // Une note sous le bruit : le troisième oscillateur, muet jusque-là.
      bruit && !halo && v.de('osc3.actif') !== 0
        ? { ...monter('Note', ['melange.osc3', 50]), reglages: { 'osc3.onde': SINUS } }
        : null,
      grave,
    ],
    [
      largeur === null ? null : balancer('Largeur', ['largeur.largeur', 60, largeur]),
      f === null ? null : balancer('Ouverture', [`${f}.env`, 40]),
    ],
    [espace(v), echo(v)],
  ];
  const reserve: Candidate[] = [
    ...desEffets(v),
    echo(v),
    grave,
    souffle,
    !halo && !bruit && v.de('osc3.actif') !== 0 ? monter('Halo', ['melange.osc3', 40]) : null,
    ...duMixage('ampli.volume'),
    // Le début de chaque note, par une enveloppe : un claquement de bruit, une chute de hauteur.
    parEnveloppe(v, 'Frappe', [['melange.bruit', 60]]),
    parEnveloppe(v, 'Zap', hauteurs(25)),
    balancer('Hauteur', ...hauteurs(4)),
    monter('Octave', ...hauteurs(25)),
  ];
  return { places, reserve };
}

/** Les effets posés, dans l'ordre de la chaîne. */
const desEffets = (v: Vu): Candidate[] =>
  v.piste.effets.map((e) => {
    const quoi = agit(e) && Object.hasOwn(EFFETS, e.sorte) ? EFFETS[e.sorte] : undefined;
    return e === null || quoi === undefined ? null : dose(v, quoi[0], e.sorte, quoi[1], quoi[2]);
  });

/** Ce que toute piste a : son côté, son niveau. Il n'y a rien de mieux quand la règle arrive là. */
const duMixage = (volume: IdReglage): Candidate[] => [
  balancer('Côté', ['tranche.pano', 80]),
  retirer('Niveau', [volume, volume === 'ampli.volume' ? 85 : 25]),
];

const [KICK, CAISSE, CHARLEY, OUVERT, CLAP, TOM] = [0, 1, 2, 3, 4, 5];

/** Celles d'un kit. Un fût de la DS tel quel ne prend de sa couleur que le pano et les envois : rien d'autre ne le
 * mène. Les fûts en couches ont tout le reste. */
function dUnKit(v: Vu): { places: readonly (readonly Candidate[])[]; reserve: readonly Candidate[] } {
  const futs = v.piste.futs.map((f, rang) => {
    const de = (id: IdReglage): number => valeurParmi(f.reglages, reglage(id));
    const enCouches = !telQuel(f.reglages);
    const joue = (module: 'corps' | 'bruit' | 'claque'): boolean =>
      enCouches && de(`fut_${module}.actif`) !== 0 && de(`fut_${module}.niveau`) > 0;
    return { rang, enCouches, corps: joue('corps'), bruit: joue('bruit'), de };
  });
  const vers = (id: IdReglage, quantite: number, ceux: (f: (typeof futs)[number]) => boolean): But[] =>
    futs.filter(ceux).map((f) => [id, quantite, f.rang]);
  const s = (
    faire: (nom: string, ...b: readonly But[]) => MacroDOffice,
    nom: string,
    buts: readonly But[],
  ): Candidate => (buts.length === 0 ? null : faire(nom, ...buts));
  const couleur = (f: (typeof futs)[number]): boolean => f.enCouches && f.de('fut_couleur.actif') !== 0;
  const largeur = v.effet('largeur');
  // L'envoi d'un fût vers un retour, quand ce retour a son effet.
  const envoi = (nom: string, rang: number): Candidate =>
    v.echo || v.reverbe ? monter(nom, [v.echo ? 'fut_couleur.echo' : 'fut_couleur.reverbe', 70, rang]) : null;
  const places: Candidate[][] = [
    [
      s(
        balancer,
        'Accord',
        vers('fut_corps.accord', 12, (f) => f.corps),
      ),
    ],
    [
      s(
        balancer,
        'Clarté',
        vers('fut_bruit.coupure', 22, (f) => f.bruit),
      ),
    ],
    [
      s(
        monter,
        'Claque',
        vers('fut_claque.niveau', 55, (f) => f.enCouches && f.de('fut_claque.actif') !== 0),
      ),
    ],
    [
      s(
        monter,
        'Souffle',
        vers('fut_bruit.niveau', 16, (f) => f.enCouches && f.de('fut_bruit.actif') !== 0),
      ),
    ],
    [s(monter, 'Grain', vers('fut_couleur.saturation', 50, couleur))],
    [s(monter, 'Écrase', vers('fut_couleur.ecrase', 50, couleur))],
    [largeur === null ? null : balancer('Largeur', ['largeur.largeur', 60, largeur])],
    [espace(v), echo(v)],
  ];
  const reserve: Candidate[] = [
    ...desEffets(v),
    echo(v),
    envoi('Kick loin', KICK),
    envoi('Caisse loin', CAISSE),
    envoi('Charley loin', CHARLEY),
    // La caisse d'un côté, le charley de l'autre.
    balancer('Écart', ['fut_couleur.pano', -90, CAISSE], ['fut_couleur.pano', 90, CHARLEY]),
    ...duMixage('tranche.volume'),
    v.echo ? monter('Lointain', ['tranche.volume', -8], ['tranche.envoi_echo', 90]) : null,
    ...[KICK, CAISSE, CHARLEY, CLAP, TOM, OUVERT].map((rang) =>
      balancer(`${FUTS[rang]?.[0] ?? rang} côté`, ['fut_couleur.pano', 80, rang]),
    ),
  ];
  return { places, reserve };
}

const lesButs = (m: MacroDOffice): string => m.fils.map((f) => `${f.source}>${f.cible}`).join();

/**
 * Les huit macros d'office d'une piste, d'après son son, ses effets et les retours. Toujours huit, chacune menant autre
 * chose ; celles que le son a déjà n'y changent rien. Une place dont rien ne s'entend prend la première de la réserve
 * qui n'est pas prise.
 */
export function macrosDOffice(p: Projet, tranche: number): readonly MacroDOffice[] {
  const piste = p.pistes[tranche];
  if (piste === undefined) throw new ErreurOperation(`pas de piste à la tranche ${tranche}`);
  const v = regarder(p, tranche, piste);
  const { places, reserve } = aUnKit(p, tranche) ? dUnKit(v) : dUnInstrument(v);
  const choisies = places.map((c) => c.find((x) => x !== null) ?? null);
  const prises = choisies.filter((x) => x !== null);
  const libre = (m: Candidate): m is MacroDOffice =>
    m !== null && !prises.some((x) => x.nom === m.nom || lesButs(x) === lesButs(m));
  return choisies.map((m) => {
    if (m !== null) return m;
    const autre = reserve.find(libre);
    if (autre === undefined) throw new ErreurOperation('la règle des macros n’en a pas huit');
    prises.push(autre);
    return autre;
  });
}

// --- La poser ---------------------------------------------------------------------------------------

/** Le fil d'une macro d'office, une fois qu'elle a sa place (0 à 7) : sa source, ou le « via » d'un LFO. */
const filPose = (f: Fil, rang: number): Fil =>
  f.source === '' ? { ...f, source: `macro${rang + 1}` } : { ...f, reglages: { ...f.reglages, 'fil.via': rang + 1 } };

const nomme = (nom: string, valeur: number): Nomme => ({ nom, reglages: valeur === 0 ? VIDE : { [VALEUR]: valeur } });

/** Le son où cette macro devient celle-là : ses anciens fils s'en vont. null : la table des fils n'a plus la place. */
function avecMacro(son: Son, rang: number, m: MacroDOffice): Son | null {
  const partis = filsDeMacro(son, rang);
  const fils = son.fils.map((f, i) => (partis.includes(i) ? null : f));
  for (const f of m.fils) {
    const place = fils.indexOf(null);
    if (place < 0) return null;
    fils[place] = filPose(f, rang);
  }
  return {
    ...son,
    reglages: { ...son.reglages, ...m.reglages },
    fils,
    macros: son.macros.map((n, i) => (i === rang ? { ...n, ...nomme(m.nom, m.repos) } : n)),
  };
}

const poserLeSon = (tranche: number, son: Son): Operation => ({ op: 'poser_son', tranche, son });

/** Pose les huit macros d'office d'une piste qui n'en a aucune ; null : elle en a déjà, ou il n'y a pas de piste. */
export function poserLesMacros(p: Projet, tranche: number): Operation | null {
  const son = p.pistes[tranche]?.son;
  if (son === undefined || !sansMacro(son)) return null;
  let s: Son | null = son;
  for (const [rang, m] of macrosDOffice(p, tranche).entries()) s = s && avecMacro(s, rang, m);
  return s && poserLeSon(tranche, s);
}

/** Le même projet, dont chaque piste sans macros a les siennes : un morceau repris de la DS, un projet neuf. */
export const avecLesMacrosDOffice = (p: Projet): Projet =>
  lesPistes(p).reduce((q, { tranche }) => {
    const o = poserLesMacros(q, tranche);
    return o === null ? q : appliquer(q, o).projet;
  }, p);

// --- Une macro --------------------------------------------------------------------------------------

function sonDe(p: Projet, tranche: number, rang: number): Son {
  const son = p.pistes[tranche]?.son;
  if (son?.macros[rang] === undefined) throw new ErreurOperation(`pas de macro ${rang} à la tranche ${tranche}`);
  return son;
}

/** Remet cette macro comme d'office ; null : la table des fils est pleine. */
export function remettreLaMacro(p: Projet, tranche: number, rang: number): Operation | null {
  const son = sonDe(p, tranche, rang);
  const m = macrosDOffice(p, tranche)[rang];
  // Un LFO que mène une autre macro n'est pas libre pour celle-ci : le sien le serait, une fois les huit retirées.
  const s = m === undefined ? null : avecMacro(son, rang, m);
  return s && poserLeSon(tranche, s);
}

/** Elle ne mène plus rien, et n'a plus de nom. */
export function viderLaMacro(p: Projet, tranche: number, rang: number): Operation {
  const son = sonDe(p, tranche, rang);
  const partis = filsDeMacro(son, rang);
  return poserLeSon(tranche, {
    ...son,
    fils: son.fils.map((f, i) => (partis.includes(i) ? null : f)),
    macros: son.macros.map((n, i) => (i === rang ? NOMME_VIDE : n)),
  });
}

/** Ce que mène une macro qu'on assigne à ce réglage : la moitié de sa course, vers là où il y a de la place. Une
 * hauteur va à plusieurs octaves à 100 % : un demi-ton. */
function courseDe(p: Projet, tranche: number, cible: string): number | null {
  const but = viseSurLaPiste(p, tranche, cible, 'fil');
  if (but === null) return null;
  const { r, rang } = but;
  if ((r.etendueMod ?? 0) > 100) return 2;
  const place = versNorme(r, valeurDe(p, { tranche, rang, id: r.id }));
  return place > 0.6 ? -50 : 50;
}

/**
 * Assigne cette macro à un réglage (« filtre1.coupure », « saturation.gain@2 ») : en plus de ce qu'elle mène, ou à la
 * place. À la place, elle prend ce nom et repart de 0, d'où le son ne change pas ; en plus, elle garde le sien si elle
 * en a un, et sa valeur. null : ce réglage ne se module pas ici, elle le mène déjà, ou la table des fils est pleine.
 */
export function assignerLaMacro(
  p: Projet,
  tranche: number,
  rang: number,
  cible: string,
  comment: { readonly aLaPlace: boolean; readonly nom: string },
): Operation | null {
  const son = sonDe(p, tranche, rang);
  const quantite = courseDe(p, tranche, cible);
  if (quantite === null) return null;
  const siens = filsDeMacro(son, rang);
  const seule = comment.aLaPlace || siens.length === 0;
  if (!seule && meneDeja(son, rang, cible)) return null;
  const source = `macro${rang + 1}`;
  if (seule) {
    const but = lireCible(cible);
    const s = avecMacro(son, rang, macro(comment.nom, 0, [[but.id as IdReglage, quantite, but.rang]]));
    return s && poserLeSon(tranche, s);
  }
  const place = placeDeFil(p, tranche);
  if (place === null) return null;
  // Le même repos que ses autres fils : là où elle ne change rien, elle n'y change toujours rien.
  const decalage = siens.map((i) => son.fils[i]).find((f) => f?.source === source)?.reglages['fil.decalage'];
  const reglages: Record<string, Json> = { 'fil.quantite': quantite };
  if (typeof decalage === 'number') reglages['fil.decalage'] = decalage;
  const operations: Operation[] = [{ op: 'poser_fil', tranche, rang: place, fil: { source, cible, reglages } }];
  if ((son.macros[rang]?.nom ?? '') === '')
    operations.push({ op: 'nommer', cible: { quoi: 'macro', tranche, rang }, nom: comment.nom });
  return { op: 'ensemble', nom: 'assigner', operations };
}

/** Cette macro mène-t-elle déjà ce réglage ? */
export const meneDeja = (son: Son, rang: number, cible: string): boolean =>
  filsDeMacro(son, rang).some((i) => son.fils[i]?.cible === cible && son.fils[i].source === `macro${rang + 1}`);

/** Ce qu'on propose d'abord à une macro, sans ouvrir le son en grand : ce qui s'entend de cette piste, dans l'ordre. */
export function ciblesUsuelles(p: Projet, tranche: number): readonly string[] {
  const piste = p.pistes[tranche];
  if (piste === undefined) return [];
  const v = regarder(p, tranche, piste);
  const duFiltre = (['filtre1', 'filtre2'] as const).flatMap((f) =>
    v.vit(f) ? [v.de(`${f}.type`) === FORMANT ? `${f}.voyelle` : `${f}.coupure`, `${f}.reso`, `${f}.env`] : [],
  );
  const effets = piste.effets.flatMap((e, rang) => {
    const id = agit(e) && Object.hasOwn(EFFETS, e.sorte) ? EFFETS[e.sorte]?.[1] : undefined;
    return id === undefined ? [] : [ecrireCible(id, rang)];
  });
  const communes = ['tranche.volume', 'tranche.pano', 'tranche.envoi_echo', 'tranche.envoi_reverbe'];
  const [filtres, melange] = aUnKit(p, tranche) ? [[], []] : [duFiltre, ['melange.sub', 'melange.bruit']];
  return [...filtres, ...communes, ...effets, ...melange].filter((c) => viseSurLaPiste(p, tranche, c, 'fil') !== null);
}

// --- Avec ce qu'on fait au projet -------------------------------------------------------------------

/** Les tranches dont cette opération remplace le son, ou qu'elle ajoute. */
function sonsNeufs(avant: Projet, apres: Projet, o: Operation): readonly number[] {
  switch (o.op) {
    case 'poser_son':
      return [o.tranche];
    case 'ajouter_piste':
      return apres.places.filter((t) => !avant.places.includes(t));
    case 'ensemble':
      return o.operations.flatMap((x) => sonsNeufs(avant, apres, x));
    default:
      return [];
  }
}
const peutAmenerUnSon = (o: Operation): boolean =>
  o.op === 'poser_son' || o.op === 'ajouter_piste' || (o.op === 'ensemble' && o.operations.some(peutAmenerUnSon));

/** La piste que joue la console DS, et dont cette opération tourne ou verrouille une macro ; null : autre chose. */
function macroDUnePisteDs(p: Projet, o: Operation): number | null {
  const [tranche, rang] =
    o.op === 'regler' && o.adresse.id === VALEUR
      ? [o.adresse.tranche, o.adresse.rang]
      : o.op === 'verrouiller' && o.valeur !== null && lireCible(o.cible).id === VALEUR
        ? [o.tranche, lireCible(o.cible).rang]
        : [-1, 0];
  const son = p.pistes[tranche]?.son;
  if (son === undefined || !connueDeLaDs(tranche) || valeurDe(p, { tranche, rang: 0, id: COTE }) !== 0) return null;
  return filsDeMacro(son, rang).length === 0 ? null : tranche;
}

const suivieDe = (o: Operation, nom: string, suite: readonly Operation[]): Operation =>
  o.op === 'ensemble'
    ? { ...o, operations: [...o.operations, ...suite] }
    : { op: 'ensemble', nom, operations: [o, ...suite] };

/**
 * Cette opération, et avec elle ce que demandent les macros, d'une seule annulation :
 * - un son qui arrive sans aucune macro (charger, ajouter une piste) reçoit les siennes ;
 * - une piste que joue la console DS passe à l'Atelier dès qu'on tourne une macro qui mène quelque chose : la console
 *   joue son propre son, où rien d'ici n'a prise.
 */
export function avecLesMacros(p: Projet, o: Operation): Operation {
  const ds = macroDUnePisteDs(p, o);
  if (ds !== null)
    return {
      op: 'ensemble',
      nom: 'macro',
      operations: [{ op: 'regler', adresse: { tranche: ds, rang: 0, id: COTE }, valeur: 1 }, o],
    };
  if (!peutAmenerUnSon(o)) return o;
  const apres = appliquer(p, o).projet;
  const suite = [...new Set(sonsNeufs(p, apres, o))].flatMap((t) => poserLesMacros(apres, t) ?? []);
  return suite.length === 0 ? o : suivieDe(o, o.op, suite);
}

/** Entre ces deux projets, cette piste a-t-elle quitté la console DS pour l'Atelier ? */
export const quitteLaConsole = (avant: Projet, apres: Projet, tranche: number): boolean =>
  valeurDe(avant, { tranche, rang: 0, id: COTE }) === 0 && valeurDe(apres, { tranche, rang: 0, id: COTE }) !== 0;
