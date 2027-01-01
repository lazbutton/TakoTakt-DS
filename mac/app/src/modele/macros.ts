// Les huit molettes posées d'office, et ce qu'on change à une macro. Les huit macros d'une piste sont les huit molettes
// du MiniLab, les mêmes sur tous les sons (mac/PLAN-SIMPLE.md) : un son qui arrive sans macros (un morceau de la DS, une
// piste neuve, un son gardé avant d'en avoir) les reçoit, d'après ce qu'il a. Leurs noms : huit.ts. La règle, en tableau :
// LISEZMOI.md, « Les macros ». Des fonctions pures, sans hasard : le même son donne les mêmes macros.
//
// Au repos, une macro ne change rien : à 0, elle ajoute ; à 50, elle va des deux côtés ; à 100, elle retire. Une molette
// dont le son n'a pas l'organe l'allume : elle pose un effet, muet à son repos.
//
// La même règle fait les sons d'usine : poser_les_huit, dans moteur/src/outils/huit.cpp. Une ligne changée ici se reporte
// là ; un essai compare les deux sur les 57 sons de la DS.
import { reglage, reglageNomme, versNorme, type IdReglage } from '../gen/registre';
import { ouvertureDe, type Ouverture } from './filtres';
import { lesHuit } from './huit';
import { appliquer, ErreurOperation, placeDeFil, type Operation } from './operations';
import { aUnKit, connueDeLaDs, lesPistes, sorteDe, viseSurLaPiste } from './pistes';
import {
  ecrireCible,
  lireCible,
  NOMME_VIDE,
  parTranche,
  valeurDe,
  valeurParmi,
  VIDE,
  type Bus,
  type Effet,
  type Fil,
  type Json,
  type Nomme,
  type Piste,
  type Projet,
  type Reglages,
  type Son,
} from './projet';
import { sonDeLaPiste } from './sons';
import { agit, arrondi, FILTRES, lire, macroDuFil, modulesVivants, OSCILLATEURS, telQuel } from './varier.commun';
import { intensitePrevue } from './varier.niveau';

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

/** Un effet que la règle demande à la piste : un de plus, muet au repos, ou celui qui y est, réglé autrement. */
export interface EffetDemande {
  readonly emplacement: number;
  readonly effet: Effet;
}

/** Une macro de la règle : son nom, où elle se repose, ses fils, et ce qu'elle demande au son (la vitesse d'un LFO) et à
 * la chaîne. */
export interface MacroDOffice {
  readonly nom: string;
  readonly repos: number;
  readonly fils: readonly Fil[];
  readonly reglages: Reglages;
  readonly effets: readonly EffetDemande[];
}

type But = readonly [id: IdReglage, quantite: number, rang?: number, plus?: Reglages];
/** Une molette sans son nom : la place dit lequel. */
type Molette = Omit<MacroDOffice, 'nom'>;
type Demande = Partial<Pick<Molette, 'reglages' | 'effets'>>;

const [A_ZERO, AU_MILIEU, A_FOND] = [0, 50, 100];

function molette(repos: number, buts: readonly But[], demande: Demande = {}): Molette {
  const fils = buts.map(([id, quantite, rang = 0, plus]) => ({
    source: '',
    cible: ecrireCible(id, rang),
    reglages: { 'fil.quantite': arrondi(quantite), ...(plus ?? (repos === 0 ? {} : { 'fil.decalage': -repos })) },
  }));
  return { repos, fils, reglages: VIDE, effets: [], ...demande };
}

/** Ce que la règle lit d'une piste. */
export interface Vu {
  /** Là où se joue une piste de cette sorte : c'est là que se prévoit son niveau. */
  readonly note: number;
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
  /** Un effet de la règle, muet au repos (son mélange est à 0) : celui qu'une molette a déjà demandé, ou qui y est déjà ;
   * sinon un de plus, au bout de la chaîne. null : elle est pleine. */
  deplus(
    sorte: string,
    reglages: Readonly<Partial<Record<IdReglage, number>>>,
  ): { readonly emplacement: number; readonly effets: readonly EffetDemande[] } | null;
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
  let libre = piste.effets.findLastIndex((e) => e !== null) + 1;
  const demandes = new Map<string, EffetDemande>();
  return {
    note: sorteDe(p, tranche) === 'basse' ? 36 : 60,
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
    deplus: (sorte, reglages) => {
      const melange = reglageNomme(`${sorte}.melange`);
      const la = piste.effets.findIndex((e) => agit(e) && e.sorte === sorte && melange !== undefined && valeurParmi(e.reglages, melange) === 0); // prettier-ignore
      if (la >= 0) return { emplacement: la, effets: [] };
      const demande = demandes.get(sorte) ?? { emplacement: libre, effet: { sorte, reglages: { ...reglages, [`${sorte}.melange`]: 0 } } }; // prettier-ignore
      if (demande.emplacement >= piste.effets.length) return null;
      if (!demandes.has(sorte)) libre++;
      demandes.set(sorte, demande);
      return { emplacement: demande.emplacement, effets: [demande] };
    },
  };
}

const [CARRE, SINUS, BRUIT, METAL] = [1, 3, 4, 2];
/** Les passe-bas : Bas 12, Bas 24, DS bas. */
const PASSE_BAS: readonly number[] = [0, 1, 7];
/** Les passe-haut : Haut, DS haut. */
const PASSE_HAUT: readonly number[] = [2, 9];
/** En Hz : un passe-bas ouvert jusque-là ne peut que se fermer. */
const GRAND_OUVERT = 12_000;
/** Au-dessus, ajouter à une dose ne s'entend plus assez : une macro la retire, ou prend un autre chemin. */
const DEJA_HAUT = 60;
/** Ce que l'oreille n'entend pas saturer dans le filtre : ce qui y est déjà écrêté, un carré qu'un filtre arrondit. */
const [DEJA_SATURE, FILTRE_QUI_ARRONDIT] = [40, 5000];
/** En Hz : un sinus n'a rien où un filtre ouvert jusque-là résonne. */
const AU_DESSUS_D_UN_SINUS = 3000;
/** Le bruit d'un son : au-dessus, la molette va des deux côtés. */
const DEJA_DU_BRUIT = 30;
const HZ_DU_VIBRATO = 5.5;

type Filtre = (typeof FILTRES)[number];
type Oscillateur = (typeof OSCILLATEURS)[number];

/** Une dose de plus ; ou, si elle est déjà haute, de moins. */
const dose = (id: IdReglage, la: number, quantite: number, rang = 0): Molette =>
  la > DEJA_HAUT ? molette(A_FOND, [[id, la, rang]]) : molette(A_ZERO, [[id, quantite, rang]]);

/** Le premier LFO dont rien ne se sert, réglé d'usine (sa vitesse à part). */
function lfoLibre({ son }: Vu): 'lfo1' | 'lfo2' | 'lfo3' | 'lfo4' | null {
  const regles = Object.keys(son.reglages);
  return (
    (['lfo2', 'lfo3', 'lfo4', 'lfo1'] as const).find(
      (l) =>
        !son.fils.some((f) => f !== null && (f.source === l || f.cible.startsWith(`${l}.`))) &&
        !regles.some((id) => id.startsWith(`${l}.`) && id !== `${l}.vitesse`) &&
        son.dessins[l] === undefined,
    ) ?? null
  );
}

/** Le son fabrique-t-il deux côtés, avant cet emplacement ? D'après ses réglages. */
function aDeuxCotes(v: Vu, jusque: number): boolean {
  const ecartes = OSCILLATEURS.some((o) => v.vit(o) && v.de(`${o}.unisson`) > 1 && v.de(`${o}.stereo`) > 20 && v.de(`${o}.ecart`) > 0); // prettier-ignore
  if (ecartes || v.de('ampli.pano') !== 0 || v.son.fils.some((f) => f?.cible === 'ampli.pano')) return true;
  if (v.piste.futs.some((f) => lire(f.reglages, 'fut_couleur.pano') !== 0 || lire(f.reglages, 'fut_bruit.stereo') > 0))
    return true;
  return v.piste.effets.slice(0, jusque).some((e, rang) => {
    if (!agit(e)) return false;
    const deux = (dose_: IdReglage, cote: IdReglage): boolean => v.regle(dose_, rang) > 0 && v.regle(cote, rang) > 0;
    switch (e.sorte) {
      case 'chorus':
        return deux('chorus.melange', 'chorus.stereo');
      case 'flanger':
        return deux('flanger.melange', 'flanger.stereo');
      case 'phaser':
        return deux('phaser.melange', 'phaser.stereo');
      case 'rotatif':
        return deux('rotatif.melange', 'rotatif.ecart');
      case 'tremolo':
        return deux('tremolo.profondeur', 'tremolo.stereo');
      case 'hachoir':
        return deux('hachoir.profondeur', 'hachoir.stereo');
      case 'vibrato':
        return deux('vibrato.profondeur', 'vibrato.stereo');
      case 'grains':
        return v.regle('grains.melange', rang) > 0;
      case 'largeur':
        return deux('largeur.decalage', 'largeur.largeur');
      // Une pièce loin derrière ne fait pas deux côtés : la molette n'aurait presque rien à écarter.
      case 'reverbe':
        return v.regle('reverbe.melange', rang) >= 15;
      case 'echo':
        return v.regle('echo.melange', rang) >= 15;
      default:
        return false;
    }
  });
}

// Les huit places. Pour chacune, le premier chemin qui convient (null : il ne convient pas).
type Chemin = (v: Vu) => Molette | null;

/** Ce qui ouvre ce filtre : sa coupure, ou la voyelle d'un Formant, la bouche d'un AOU. */
const ouverture = (v: Vu, f: Filtre): Ouverture => ouvertureDe(v.de(`${f}.type`));
/** Le filtre qui a une coupure ; null : aucun ne joue. */
const quiCoupe = (v: Vu): Filtre | null => FILTRES.find((f) => v.vit(f) && ouverture(v, f) === 'coupure') ?? null;
const unFiltre = (v: Vu): Filtre | null => quiCoupe(v) ?? FILTRES.find((f) => v.vit(f)) ?? null;
const grandOuvert = (v: Vu, f: Filtre): boolean =>
  PASSE_BAS.includes(v.de(`${f}.type`)) && v.de(`${f}.coupure`) >= GRAND_OUVERT;

const coupure: Chemin = (v) => {
  const f = quiCoupe(v);
  if (f === null) return null;
  return grandOuvert(v, f) ? molette(A_FOND, [[`${f}.coupure`, 60]]) : molette(AU_MILIEU, [[`${f}.coupure`, 50]]);
};
/** Un Formant ou un AOU seul : sa voyelle est sa coupure. */
const voyelle: Chemin = (v) => {
  const f = unFiltre(v);
  return f && molette(AU_MILIEU, [[`${f}.${ouverture(v, f)}`, 60]]);
};
/** Aucun filtre : le premier s'allume, muet, et la molette le fait entendre en le fermant. */
const unFiltreDePlus: Chemin = () =>
  molette(A_FOND, [['filtre1.melange', -100], ['filtre1.coupure', 60]], {
    reglages: { 'filtre1.actif': 1, 'filtre1.type': 0, 'filtre1.coupure': 20_000, 'filtre1.melange': 0 },
  }); // prettier-ignore

/** Grand ouvert, un filtre résonne là où il n'y a rien : il descend de trois octaves en même temps, de quatre s'il filtre
 * un sinus. Un sinus veut qu'il descende dès qu'il est à moitié ouvert. */
function descente(v: Vu, f: Filtre): number {
  if (f !== quiCoupe(v) || !PASSE_BAS.includes(v.de(`${f}.type`))) return 0;
  const sinus = v.de('osc1.onde') === SINUS;
  if (grandOuvert(v, f)) return sinus ? -40 : -30;
  return sinus && v.de(`${f}.coupure`) >= AU_DESSUS_D_UN_SINUS ? -25 : 0;
}
const resonance: Chemin = (v) => {
  const f = unFiltre(v);
  if (f === null) return null;
  const versLeBas = descente(v, f);
  return versLeBas === 0
    ? dose(`${f}.reso`, v.de(`${f}.reso`), 60)
    : molette(A_ZERO, [[`${f}.reso`, 60], [`${f}.coupure`, versLeBas]]); // prettier-ignore
};
const resonanceDUnFiltreDePlus: Chemin = () =>
  molette(A_ZERO, [['filtre1.melange', 100], ['filtre1.reso', 60], ['filtre1.coupure', -40]]); // prettier-ignore

/** La Saturation ou la Distorsion posée : sa dose et son gain ; son gain seul, si elle prend déjà presque tout. */
const parLEffet = (sorte: string, melange: IdReglage, gain: IdReglage, part: number): Chemin => (v) => {
    const rang = v.effet(sorte);
    if (rang === null) return null;
    return v.regle(melange, rang) > DEJA_HAUT
      ? molette(A_ZERO, [[gain, 1.5 * part, rang]])
      : molette(A_ZERO, [[melange, 60, rang], [gain, part, rang]]); // prettier-ignore
  }; // prettier-ignore
const saturationPosee = parLEffet('saturation', 'saturation.melange', 'saturation.gain', 30);
const distorsionPosee = parLEffet('distorsion', 'distorsion.melange', 'distorsion.gain', 20);
const saturationDuFiltre: Chemin = (v) => {
  const f = unFiltre(v);
  // Un bruit écrêté reste un bruit, un carré reste un carré : c'est après le filtre que la saturation leur fait un timbre.
  if (f === null || duBruit(v) > DEJA_DU_BRUIT || v.de(`${f}.saturation`) > DEJA_SATURE) return null;
  if (surtoutCarre(v) && v.de(`${f}.coupure`) < FILTRE_QUI_ARRONDIT) return null;
  return molette(A_ZERO, [[`${f}.saturation`, 70]]);
};
/** Une molette qui dose un effet de plus : à son repos, il ne fait rien. */
const unDePlus =
  (sorte: string, buts: readonly But[], reglages: Readonly<Partial<Record<IdReglage, number>>>): Chemin =>
  (v) => {
    const e = v.deplus(sorte, reglages);
    return e && molette(A_ZERO, buts.map(([id, quantite]) => [id, quantite, e.emplacement] as const), { effets: e.effets }); // prettier-ignore
  };
const saturationDePlus = unDePlus('saturation', [['saturation.melange', 100]], { 'saturation.gain': 24, 'saturation.sortie': -20 }); // prettier-ignore

const enBruit = (v: Vu, o: Oscillateur): boolean => v.vit(o) && v.de(`${o}.onde`) === BRUIT && v.de(`melange.${o}`) > 0;
const niveauDe = (v: Vu, lesquels: readonly Oscillateur[]): number =>
  lesquels.reduce((somme, o) => somme + v.de(`melange.${o}`), 0);
const duBruit = (v: Vu): number => v.de('melange.bruit') + niveauDe(v, OSCILLATEURS.filter((o) => enBruit(v, o))); // prettier-ignore
/** Sa part de carré, dans ce qui a une hauteur. */
function surtoutCarre(v: Vu): boolean {
  const tons = OSCILLATEURS.filter((o) => v.vit(o) && v.de(`${o}.onde`) !== BRUIT);
  const carre = niveauDe(v, tons.filter((o) => v.de(`${o}.onde`) === CARRE)); // prettier-ignore
  return carre > 0 && carre >= 0.5 * (v.de('melange.sub') + niveauDe(v, tons));
}
/** Rien d'autre que du bruit : pas de note à faire trembler, ni à laisser quand le bruit s'en va. */
const toutBruit = (v: Vu): boolean =>
  duBruit(v) > 0 &&
  v.de('melange.sub') + niveauDe(v, OSCILLATEURS.filter((o) => v.vit(o) && v.de(`${o}.onde`) !== BRUIT)) < 0.1 * duBruit(v); // prettier-ignore

const bruit: Chemin = (v) => {
  const [melange, bruyants] = [v.de('melange.bruit'), OSCILLATEURS.filter((o) => enBruit(v, o))];
  const buts = (quantite: (la: number) => number): But[] => [
    ...(melange > 0 ? [['melange.bruit', quantite(melange)] as const] : []),
    ...bruyants.map((o) => [`melange.${o}`, quantite(v.de(`melange.${o}`))] as const),
  ];
  if (toutBruit(v)) {
    // Elle part à fond : baissée, une note prend la place du bruit.
    const prise = v.de('osc3.actif') === 0 || v.vit('osc3');
    if (prise) return molette(A_FOND, [...buts((la) => la), ['melange.sub', -100]]);
    // Un passe-haut ne laisserait rien d'une note grave.
    const f = quiCoupe(v);
    const haut = f !== null && PASSE_HAUT.includes(v.de(`${f}.type`)) ? { 'osc3.demi_tons': 24 } : {};
    return molette(A_FOND, [...buts((la) => la), ['melange.osc3', -100]], {
      reglages: { 'osc3.onde': CARRE, ...haut },
    });
  }
  return duBruit(v) <= DEJA_DU_BRUIT ? molette(A_ZERO, [['melange.bruit', 45]]) : molette(AU_MILIEU, buts(() => 100)); // prettier-ignore
};

/** L'effet posé ; sinon un LFO libre, qui passe « via » la macro (son numéro se pose avec elle). */
const vibratoPose: Chemin = (v) => {
  const rang = v.effet('vibrato');
  if (rang === null || v.regle('vibrato.melange', rang) === 0) return null;
  return dose('vibrato.profondeur', 0.5 * v.regle('vibrato.profondeur', rang), 40, rang);
};
const vibrato: Chemin = (v) => {
  const [lfo, f] = [lfoLibre(v), quiCoupe(v)];
  // Un bruit n'a pas de hauteur : c'est la coupure de son filtre qui tremble.
  const sansHauteur = toutBruit(v);
  if (lfo === null || (sansHauteur && f === null)) return null;
  const buts: readonly But[] = sansHauteur ? [[`${f ?? 'filtre1'}.coupure`, 8]] : OSCILLATEURS.filter((o) => v.vit(o)).map((o) => [`${o}.fin`, 1] as const); // prettier-ignore
  // Aucun oscillateur ne joue : pas de hauteur à mener par là.
  if (buts.length === 0) return null;
  const fils = buts.map(([id, quantite]) => ({ source: lfo, cible: id, reglages: { 'fil.quantite': quantite, 'fil.sens': 1 } })); // prettier-ignore
  return { ...molette(A_ZERO, [], { reglages: { [`${lfo}.vitesse`]: HZ_DU_VIBRATO } }), fils };
};
const vibratoDePlus: Chemin = (v) =>
  toutBruit(v) ? null : unDePlus('vibrato', [['vibrato.melange', 100], ['vibrato.profondeur', 20]], { 'vibrato.vitesse': HZ_DU_VIBRATO })(v); // prettier-ignore
const tremoloDePlus = unDePlus('tremolo', [['tremolo.melange', 100]], { 'tremolo.vitesse': HZ_DU_VIBRATO, 'tremolo.profondeur': 60 }); // prettier-ignore

/** Un Résonateur sonne après la voix : sa durée la suit, de ×0,25 à ×4 elle aussi, sinon c'est lui qu'on entend finir. */
const longueur: Chemin = (v) => {
  const rang = v.effet('resonateur');
  return molette(AU_MILIEU, [['ampli.longueur', 100], ...(rang === null ? [] : [['resonateur.duree', 36.5, rang] as const])]); // prettier-ignore
};

const largeurPosee: Chemin = (v) => {
  const rang = v.effet('largeur');
  if (rang === null) return null;
  if (v.regle('largeur.melange', rang) === 0) return molette(A_ZERO, [['largeur.melange', 100, rang]]);
  if (aDeuxCotes(v, rang + 1)) return molette(AU_MILIEU, [['largeur.largeur', 60, rang]]);
  // Un son en mono, dont la Largeur ne porte que le niveau : elle lui fabrique un côté, muet au repos.
  const reglages = { ...v.piste.effets[rang]?.reglages, 'largeur.decalage': 12, 'largeur.largeur': 0 };
  return molette(A_ZERO, [['largeur.largeur', 60, rang]], { effets: [{ emplacement: rang, effet: { sorte: 'largeur', reglages } }] }); // prettier-ignore
};
const largeurDeLaTranche: Chemin = (v) =>
  aDeuxCotes(v, v.piste.effets.length) ? molette(AU_MILIEU, [['tranche.largeur', 80]]) : null;
const largeurDePlus = unDePlus('largeur', [['largeur.melange', 100]], { 'largeur.decalage': 12, 'largeur.largeur': 80, 'largeur.graves': 1, 'largeur.sous': 80 }); // prettier-ignore
// La chaîne est pleine, et le son n'a pas l'organe : ce qui reste à mener.
const pano: Chemin = () => molette(AU_MILIEU, [['tranche.pano', 80]]);
const coteDeLaVoix: Chemin = () => molette(AU_MILIEU, [['ampli.pano', 80]]);
const sousOctave: Chemin = () => molette(A_ZERO, [['melange.sub', 60]]);

const espacePose: Chemin = (v) => {
  const [r, e] = [v.effet('reverbe'), v.effet('echo')];
  const [la, ici] = [r === null ? 0 : v.regle('reverbe.melange', r), e === null ? 0 : v.regle('echo.melange', e)];
  if (r !== null && e !== null && la <= DEJA_HAUT && ici <= DEJA_HAUT)
    return molette(A_ZERO, [['reverbe.melange', 40, r], ['echo.melange', 30, e]]); // prettier-ignore
  if (r !== null) return dose('reverbe.melange', la, 50, r);
  return e === null ? null : dose('echo.melange', ici, 40, e);
};
/** Vers les retours qui ont leur effet ; aucun ne l'a : l'envoi attend la Réverbe d'un morceau d'avant. Jamais un effet
 * de plus : les emplacements de la piste sont à l'utilisateur. */
const envois: Chemin = (v) =>
  molette(A_ZERO, [
    ...(v.reverbe || !v.echo ? [['tranche.envoi_reverbe', 60] as const] : []),
    ...(v.echo ? [['tranche.envoi_echo', v.reverbe ? 30 : 60] as const] : []),
  ]);

const D_UN_INSTRUMENT: readonly (readonly Chemin[])[] = [
  [coupure, voyelle, unFiltreDePlus],
  [resonance, resonanceDUnFiltreDePlus],
  [saturationPosee, distorsionPosee, saturationDuFiltre, saturationDePlus, sousOctave],
  [bruit],
  [vibratoPose, vibrato, vibratoDePlus, tremoloDePlus, coteDeLaVoix],
  [longueur],
  [largeurPosee, largeurDeLaTranche, largeurDePlus, pano],
  [espacePose, envois],
];

// Un kit : ses fûts en couches.

/** Un but par fût qui a cet organe ; null : aucun ne l'a. */
const auxFuts =
  (repos: number, buts: (fut: Reglages, rang: number) => readonly But[]): Chemin =>
  (v) => {
    const tous = v.piste.futs.flatMap((f, rang) => (telQuel(f.reglages) ? [] : buts(f.reglages, rang)));
    return tous.length === 0 ? null : molette(repos, tous);
  };
const allume = (fut: Reglages, couche: 'corps' | 'bruit' | 'claque' | 'couleur'): boolean =>
  lire(fut, `fut_${couche}.actif`) !== 0;
const joue = (fut: Reglages, couche: 'corps' | 'bruit' | 'claque'): boolean =>
  allume(fut, couche) && lire(fut, `fut_${couche}.niveau`) > 0;
const si = (oui: boolean, id: IdReglage, quantite: number, rang: number): readonly But[] =>
  oui ? [[id, quantite, rang]] : [];

const accordDesFuts = auxFuts(AU_MILIEU, (f, rang) => [
  ...si(joue(f, 'corps'), 'fut_corps.accord', 12, rang),
  ...si(joue(f, 'bruit') && lire(f, 'fut_bruit.sorte') === METAL, 'fut_bruit.accord', 20, rang),
]);
const clarteDesFuts = auxFuts(AU_MILIEU, (f, rang) => si(joue(f, 'bruit'), 'fut_bruit.coupure', 22, rang));
const saturationDesFuts = auxFuts(A_ZERO, (f, rang) => si(allume(f, 'couleur'), 'fut_couleur.saturation', 50, rang));
const bruitDesFuts = auxFuts(A_ZERO, (f, rang) => si(allume(f, 'bruit'), 'fut_bruit.niveau', 16, rang));
const claqueDesFuts = auxFuts(A_ZERO, (f, rang) => si(allume(f, 'claque'), 'fut_claque.niveau', 55, rang));

/** Le déclin de chaque couche, de ×0,25 à ×4 comme un instrument : la course d'un temps, sur sa jauge, est
 * 100 % × ln 16 / ln(max / plancher). */
const declinDesFuts = auxFuts(AU_MILIEU, (f, rang) => [
  ...si(joue(f, 'corps'), 'fut_corps.declin', 30.1, rang),
  ...si(joue(f, 'bruit'), 'fut_bruit.declin', 30.1, rang),
  ...si(joue(f, 'claque'), 'fut_claque.duree', 44.6, rang),
]);

// Un kit dont aucun fût n'est en couches : les sons de la DS tels quels ne prennent de leur couleur que le pano et les
// envois (moteur/src/batterie/LISEZMOI.md). Trois effets leur donnent le reste, chacun pour plusieurs molettes, muets
// tant qu'aucune n'est tournée : il en reste cinq à l'utilisateur.

/** Autour du milieu, d'un côté comme de l'autre. Chaque fil n'en prend qu'un : une borne juste sous 100 % l'y tient. */
const desDeuxCotes = (id: IdReglage, quantite: number, rang: number, courbe = 0): readonly But[] => {
  const bas = 100 * versNorme(reglage(id), reglage(id).module === 'egaliseur' && id !== 'egaliseur.melange' ? 0 : reglage(id).min); // prettier-ignore
  const plus = { 'fil.sens': 1, 'fil.maximum': 99.9, ...(bas === 0 ? {} : { 'fil.minimum': bas }), ...(courbe === 0 ? {} : { 'fil.courbe': courbe }) }; // prettier-ignore
  return [[id, quantite, rang, plus], [id, -quantite, rang, plus]]; // prettier-ignore
};
const LOG = 2;
const EGALISEUR = { 'egaliseur.bande2_frequence': 120, 'egaliseur.bande3_frequence': 3500 } as const;
const avecLEgaliseur = (repos: number, buts: (rang: number) => readonly But[]): Chemin => (v) => {
    const e = v.deplus('egaliseur', EGALISEUR);
    return e && molette(repos, buts(e.emplacement), { effets: e.effets });
  }; // prettier-ignore
/** Le corps des fûts, plus grave ou plus aigu : une bosse qui se déplace. Le son de la DS lui-même ne se mène pas. */
const corpsDuKit = avecLEgaliseur(AU_MILIEU, (rang) => [
  ...desDeuxCotes('egaliseur.melange', 100, rang, LOG),
  ...desDeuxCotes('egaliseur.bande2_gain', 30, rang),
  ['egaliseur.bande2_frequence', 35, rang],
]);
/** Les aigus contre les graves. */
const penteDuKit = avecLEgaliseur(AU_MILIEU, (rang) => [
  ...desDeuxCotes('egaliseur.melange', 100, rang, LOG),
  ['egaliseur.bande1_gain', -40, rang],
  ['egaliseur.bande4_gain', 60, rang],
]);
/** Le claquant de la frappe. */
const presenceDuKit = avecLEgaliseur(A_ZERO, (rang) => [
  ['egaliseur.melange', 100, rang],
  ['egaliseur.bande3_gain', 20, rang],
]);
const BITS = { 'bits.sortie': -20 } as const;
/** Un convertisseur qu'on pousse : il écrête. */
const pousseeDuKit = unDePlus('bits', [['bits.melange', 100], ['bits.gain', 100]], BITS); // prettier-ignore
/** Le même, à qui il manque des bits. */
const grainDuKit = unDePlus('bits', [['bits.melange', 60], ['bits.bits', -65], ['bits.frequence', -20], ['bits.gain', 95]], BITS); // prettier-ignore
/** Elle part à fond : baissée, la porte coupe la queue des frappes. */
const porteDuKit: Chemin = (v) => {
  const e = v.deplus('porte', { 'porte.seuil': -26, 'porte.attaque': 0.1, 'porte.tient': 10, 'porte.relache': 20 });
  return e && molette(A_FOND, [['porte.melange', -100, e.emplacement]], { effets: e.effets });
};
/** Les fûts s'écartent, sauf le kick : de combien, chacun, de la gauche (−) à la droite. */
const ECARTS: readonly number[] = [0, -30, 40, 40, -35, -25, 30, -45];
const futsEcartes: Chemin = () => molette(A_ZERO, ECARTS.flatMap((q, rang) => si(q !== 0, 'fut_couleur.pano', q, rang))); // prettier-ignore
/** La chaîne est pleine : il reste le pano d'un fût. */
const panoDuFut =
  (rang: number): Chemin =>
  () =>
    molette(AU_MILIEU, [['fut_couleur.pano', 80, rang]]);

const D_UN_KIT: readonly (readonly Chemin[])[] = [
  [accordDesFuts, corpsDuKit, panoDuFut(0)],
  [clarteDesFuts, penteDuKit, panoDuFut(1)],
  [saturationDesFuts, pousseeDuKit, panoDuFut(2)],
  [bruitDesFuts, grainDuKit, panoDuFut(3)],
  [claqueDesFuts, presenceDuKit, panoDuFut(4)],
  [declinDesFuts, porteDuKit, panoDuFut(5)],
  [largeurPosee, largeurDeLaTranche, futsEcartes],
  [espacePose, envois],
];

// Le volume rattrape ce qu'une molette ôte ou ajoute. Les sons d'usine le mesurent (equilibrer, dans huit.cpp) ; ici, il se
// prévoit, par la voix réduite de Varier : une vingtaine de millisecondes par bout de course.

/** Les molettes qui changent assez le niveau pour qu'on le prévoie ; et le bruit, quand une note prend sa place. */
const aRattraper = (nom: string, { repos }: Molette): boolean =>
  nom === 'Cutoff' || nom === 'Reso' || nom === 'Drive' || (nom === 'Noise' && repos === A_FOND);
/** En LU : en deçà, l'écart reste ; le rattraper ne s'entendrait pas. */
const SENSIBLE = 1;
/** Ce que la prévision peut demander de plus au volume, en dB : au-delà, le son n'est plus là, et elle se trompe. */
const AU_PLUS = 12;
/** En LU. Une molette qui rend le son plus fort lui en laisse un peu : ce que chacune retire du volume s'additionne quand
 * on en tourne plusieurs. */
const PLUS_FORT = 2;
/** Ce que les huit peuvent retirer du volume ensemble, en part de lui : au-delà, le son se tairait. */
const BUDGET = 0.75;

/** Un fil vers le volume, et ce qu'il en retire au bout de la course (0 : il en ajoute). */
type Rattrapage = { readonly fil: Fil; readonly retire: number };

/** Les fils vers le volume qui gardent son niveau au son quand cette molette va d'un bout à l'autre. Chacun ne vaut que
 * de son côté du repos : il est borné au volume du son. */
function rattrapages(v: Vu, nom: string, m: Molette): readonly Rattrapage[] {
  if (!aRattraper(nom, m)) return [];
  const volume = v.de('ampli.volume');
  const prevue = (valeur: number): number => {
    const son = avecMacro({ ...v.son, macros: v.son.macros.map(() => NOMME_VIDE) }, 0, { nom, ...m, repos: valeur });
    return (
      (son && intensitePrevue({ ...FICHE, note: v.note, son, futs: null, effets: v.piste.effets, tranche: VIDE })) ?? 0
    );
  };
  const ici = prevue(m.repos);
  return [A_ZERO, A_FOND].flatMap((bout) => {
    if (bout === m.repos) return [];
    const ecart = entreBornes(ici - prevue(bout), -AU_PLUS, AU_PLUS);
    const manque = ecart < 0 ? Math.min(0, ecart + PLUS_FORT) : ecart;
    if (ecart > 0 ? manque <= SENSIBLE : manque === 0) return [];
    const voulu = entreBornes(volume * 10 ** (manque / 20), 0, 100);
    // D'un seul côté du repos, un fil ne mène que la moitié de la course du volume.
    const quantite = entreBornes(arrondi(Math.round((1e5 * (voulu - volume)) / (bout - m.repos)) / 1000), -100, 100);
    // Le volume est déjà au bout de sa course : rien à ajouter.
    if (quantite === 0) return [];
    const decalage = m.repos === 0 ? {} : { 'fil.decalage': -m.repos };
    const borne = m.repos !== AU_MILIEU ? {} : voulu > volume ? { 'fil.minimum': volume } : { 'fil.maximum': volume };
    const fil = { source: '', cible: 'ampli.volume', reglages: { 'fil.quantite': quantite, ...decalage, ...borne } };
    return [{ fil, retire: Math.max(0, volume - voulu) }];
  });
}
const entreBornes = (x: number, bas: number, haut: number): number => Math.min(haut, Math.max(bas, x));

/** La règle seule, sans le volume qui la rattrape : elle se lit tout de suite, rien ne se prévoit. */
export const laRegle = (p: Projet, tranche: number): readonly MacroDOffice[] => lireLaRegle(p, tranche).huit;

function lireLaRegle(p: Projet, tranche: number): { readonly v: Vu; readonly huit: readonly MacroDOffice[] } {
  const piste = p.pistes[tranche];
  if (piste === undefined) throw new ErreurOperation(`pas de piste à la tranche ${tranche}`);
  const v = regarder(p, tranche, piste);
  const kit = aUnKit(p, tranche);
  const places = kit ? D_UN_KIT : D_UN_INSTRUMENT;
  const huit = lesHuit(kit).map((nom, rang) => {
    for (const chemin of places[rang] ?? []) {
      const m = chemin(v);
      if (m !== null) return { nom, ...m };
    }
    throw new ErreurOperation(`la règle n’a rien pour « ${nom} »`);
  });
  return { v, huit };
}

/** Les huit macros d'office d'une piste, d'après son son, ses effets et les retours ; celles que le son a déjà n'y
 * changent rien. Une trentaine de millisecondes : le niveau d'un instrument se prévoit aux bouts de trois molettes. */
export function macrosDOffice(p: Projet, tranche: number): readonly MacroDOffice[] {
  const { v, huit } = lireLaRegle(p, tranche);
  if (aUnKit(p, tranche)) return huit;
  const tous = huit.map((m) => rattrapages(v, m.nom, m));
  const tout = tous.reduce((t, l) => t + Math.max(0, ...l.map((x) => x.retire)), 0);
  const part = Math.min(1, (BUDGET * v.de('ampli.volume')) / Math.max(tout, 1e-9));
  const dose = ({ fil, retire }: Rattrapage): Fil => {
    if (retire === 0 || part === 1) return fil;
    const quantite = arrondi((fil.reglages['fil.quantite'] as number) * part);
    return { ...fil, reglages: { ...fil.reglages, 'fil.quantite': quantite } };
  };
  return huit.map((m, k) => ({ ...m, fils: [...m.fils, ...(tous[k] ?? []).map(dose)] }));
}

// --- La poser ---------------------------------------------------------------------------------------

/** Le fil d'une macro d'office, une fois qu'elle a sa place (0 à 7) : sa source, ou le « via » d'un LFO. */
const filPose = (f: Fil, rang: number): Fil =>
  f.source === '' ? { ...f, source: `macro${rang + 1}` } : { ...f, reglages: { ...f.reglages, 'fil.via': rang + 1 } };

const nomme = (nom: string, valeur: number): Nomme => ({ nom, reglages: valeur === 0 ? VIDE : { [VALEUR]: valeur } });

/** Le son où cette macro devient celle-là : ses anciens fils s'en vont. null : la table des fils n'a plus la place. */
function avecMacro(son: Son, rang: number, m: Molette & { readonly nom: string }): Son | null {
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

/** Le son, et les effets que demandent ses molettes, d'une annulation. Les effets d'abord : un fil vise ce qui y est. */
const poserAvecLesEffets = (tranche: number, son: Son, macros: readonly MacroDOffice[]): Operation => {
  const effets = macros.flatMap((m) => m.effets);
  return effets.length === 0
    ? poserLeSon(tranche, son)
    : {
        op: 'ensemble',
        nom: 'macros',
        operations: [...effets.map((e) => ({ op: 'poser_effet', tranche, ...e }) as const), poserLeSon(tranche, son)],
      };
};

/** Pose les huit macros d'office d'une piste qui n'en a aucune ; null : elle en a déjà, ou il n'y a pas de piste. */
export function poserLesMacros(p: Projet, tranche: number): Operation | null {
  const son = p.pistes[tranche]?.son;
  if (son === undefined || !sansMacro(son)) return null;
  let s: Son | null = son;
  const huit = macrosDOffice(p, tranche);
  for (const [rang, m] of huit.entries()) s = s && avecMacro(s, rang, m);
  return s && poserAvecLesEffets(tranche, s, huit);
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
  return s && m ? poserAvecLesEffets(tranche, s, [m]) : null;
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
    const s = avecMacro(son, rang, { nom: comment.nom, ...molette(A_ZERO, [[but.id as IdReglage, quantite, but.rang]]) }); // prettier-ignore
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

/** Ce qui s'entend le mieux de chaque effet : ce qu'on propose d'abord à une macro. */
const DOSES: Readonly<Record<string, IdReglage>> = {
  saturation: 'saturation.melange',
  distorsion: 'distorsion.melange',
  pli: 'pli.melange',
  bits: 'bits.melange',
  exciteur: 'exciteur.quantite',
  fx_filtre: 'fx_filtre.melange',
  anneau: 'anneau.melange',
  resonateur: 'resonateur.melange',
  chorus: 'chorus.melange',
  flanger: 'flanger.melange',
  phaser: 'phaser.melange',
  rotatif: 'rotatif.melange',
  tremolo: 'tremolo.profondeur',
  vibrato: 'vibrato.profondeur',
  hachoir: 'hachoir.profondeur',
  grains: 'grains.melange',
  gel: 'gel.melange',
  pompe: 'pompe.quantite',
  multibande: 'multibande.quantite',
  echo: 'echo.melange',
  reverbe: 'reverbe.melange',
};

/** Ce qu'on propose d'abord à une macro, sans ouvrir le son en grand : ce qui s'entend de cette piste, dans l'ordre. */
export function ciblesUsuelles(p: Projet, tranche: number): readonly string[] {
  const piste = p.pistes[tranche];
  if (piste === undefined) return [];
  const v = regarder(p, tranche, piste);
  const duFiltre = (['filtre1', 'filtre2'] as const).flatMap((f) =>
    v.vit(f) ? [`${f}.${ouverture(v, f)}`, `${f}.reso`, `${f}.env`] : [],
  );
  const effets = piste.effets.flatMap((e, rang) => {
    const id = agit(e) && Object.hasOwn(DOSES, e.sorte) ? DOSES[e.sorte] : undefined;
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
