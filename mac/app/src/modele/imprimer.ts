// Un bras imprimé (PRINT, S642) : ce qu'il faut savoir d'un bras pour le rendre en son, et de ce son pour dire s'il est
// encore à jour. Le moteur rend (moteur/src/impression/), l'app range (l'opération « imprimer »), et ce qu'on entend se
// décide dans compiler.ts : le bras vivant là où ses plugins sont, son impression ailleurs.
//
// Un pas se compte depuis le début du morceau : ce que joue un instrument ne dépend que de sa variation et de sa place, aux
// boucles de son motif et de la suite d'accords près. Une boucle dure donc le plus petit commun multiple des deux. Un kit,
// lui, suit aussi sa scène (Energy, les fills) : il ne s'imprime pas.
import { reglage, reglageNomme, type IdReglage } from '../gen/registre';
import { CONDITIONS, conditionsDe, toursDe, type Conditionne } from './conditions';
import { ecrireEffet, ecrirePas, ecrireSon, reglages } from './ecrire';
import { joueLEntree } from './entree';
import { aUnKit, reglageDeScene, trancheEcoutee } from './pistes';
import {
  auMorceau,
  BATTERIE,
  ETATS_MAX,
  etages,
  lireCible,
  poidsDesEtats,
  poidsDesImpressions,
  poidsDesSamples,
  reglageVise,
  sansCle,
  SYNTHE,
  valeurDe,
  valeurParmi,
  VIDE,
  type Impression,
  type Json,
  type Pas,
  type Piste,
  type Projet,
  PAS_PAR_MOITIE,
  PAS_PAR_TOUR,
} from './projet';
import { accordsDeLaSuite, IMPULSIONS, impulsionsDUnPas, suiteDeLaScene, tempsDeLaSuite } from './suites';
import { tourDe, variationJouee } from './variations';

const NOIRE = IMPULSIONS.noire;

/** Ce que le moteur imprime au plus d'un trait (impression/boucle.h). */
const SECONDES_MAX = 120;
/** Au-delà, un bras dont des pas à condition allongent la boucle ne s'imprime pas (S721). */
const MESURES_MAX = 16;
/** Ce que pèse au plus une seconde d'une boucle, en base 64, relevé sur vingt bras ; d'ordinaire, 42 000. */
const OCTETS_PAR_SECONDE = { ordinaire: 42_000, plus: 54_000 } as const;

const plusGrandDiviseur = (a: number, b: number): number => (b === 0 ? a : plusGrandDiviseur(b, a % b));
const plusPetitMultiple = (a: number, b: number): number => (a / plusGrandDiviseur(a, b)) * b;

/** Les plugins que joue ce bras, son synthé et ceux de ses effets qui sont allumés. */
export const pluginsDuBras = (piste: Piste): readonly string[] =>
  etages(piste).flatMap((e) =>
    e?.plugin === undefined || valeurParmi(e.reglages, reglage('emplacement.actif')) === 0 ? [] : [e.plugin.id],
  );

/** Les scènes où il joue. */
function scenesDuBras(p: Projet, tranche: number): readonly number[] {
  const joue = reglageDeScene(tranche);
  return Array.from({ length: valeurDe(p, auMorceau('morceau.nb_scenes')) }, (_, k) => k).filter(
    (k) => joue === null || valeurDe(p, auMorceau(joue, k)) !== 0,
  );
}
/** Les variations qu'il joue : celles des scènes où il joue ; si aucune ne le fait jouer, la sienne. */
export function variationsDuBras(p: Projet, tranche: number): readonly number[] {
  const scenes = scenesDuBras(p, tranche);
  const la = scenes.length === 0 ? [null] : scenes;
  return [...new Set(la.map((k) => variationJouee(p, tranche, k)))].sort((a, b) => a - b);
}

/** Suit-il, quelque part, d'autres accords que ceux de la suite A ? Une boucle imprimée n'a que les siens : elle jouerait les
 * mauvais là où la section a sa suite. */
export function suitUneAutreSuite(p: Projet, tranche: number): boolean {
  const piste = p.pistes[tranche];
  if (piste === undefined || aUnKit(p, tranche) || valeurParmi(piste.motif, reglage('motif.suit')) === 0) return false;
  return scenesDuBras(p, tranche).some((k) => suiteDeLaScene(p, k) !== 0);
}

/** Ce que ses effets et ses fils écoutent d'autres pistes : la Pompe, le suiveur. */
function ecoutees(piste: Piste): readonly number[] {
  const pompes = piste.effets.flatMap((e) =>
    e?.sorte === 'pompe' ? [trancheEcoutee(valeurParmi(e.reglages, reglage('pompe.source')))] : [],
  );
  const suit = piste.son.fils.some((f) => f?.source === 'suiveur');
  return [...pompes, ...(suit ? [trancheEcoutee(valeurParmi(piste.son.reglages, reglage('suiveur.source')))] : [])];
}

/** Ce que dure la boucle du motif d'une piste, en impulsions ; d'un kit, celle où tous ses fûts se retrouvent. Des pas qui
 * ne jouent qu'un tour sur tant l'allongent d'autant (S721). */
function tourDuMotif(piste: Piste, kit: boolean, variations: readonly number[], conditions: boolean): number {
  const pas = impulsionsDUnPas(piste);
  const longueur = valeurParmi(piste.motif, reglage('motif.longueur'));
  const tours = (l: readonly Pas[], quoi: Conditionne, n: number, fut?: number): number =>
    variations
      .flatMap((v) => (conditions ? conditionsDe(l, quoi, v, n, tourDe(piste, fut)).map(toursDe) : []))
      .reduce(plusPetitMultiple, 1);
  const futs = kit
    ? piste.futs.map((f, rang) => {
        const sienne = valeurParmi(f.reglages, reglage('fut_jeu.longueur')) || longueur;
        return sienne * tours(f.frappes, 'frappe.condition', sienne, rang);
      })
    : [longueur * tours(piste.pas, 'pas.condition', longueur)];
  return pas * futs.reduce(plusPetitMultiple, 1);
}

/** Ce que dure une de ses boucles, en impulsions : là où son motif, la suite d'accords et ce qu'il écoute se retrouvent. */
export function impulsionsDuBras(p: Projet, tranche: number, conditions = true): number {
  const piste = p.pistes[tranche];
  if (piste === undefined) return 0;
  const accords = tempsDeLaSuite(p, 0);
  const autres = ecoutees(piste).flatMap((t) => {
    const x = p.pistes[t];
    return x === undefined || t === tranche ? [] : [tourDuMotif(x, aUnKit(p, t), variationsDuBras(p, t), conditions)];
  });
  return [Math.max(accords, 1) * NOIRE, ...autres].reduce(
    plusPetitMultiple,
    tourDuMotif(piste, false, variationsDuBras(p, tranche), conditions),
  );
}
export const secondesDuBras = (p: Projet, tranche: number): number =>
  (impulsionsDuBras(p, tranche) * 60) / (NOIRE * valeurDe(p, auMorceau('morceau.tempo')));

/** Ce que pèsera son impression, à peu près, dans les 16 Mo du morceau : à montrer avant d'imprimer. */
export const poidsPrevu = (p: Projet, tranche: number): number =>
  Math.round(secondesDuBras(p, tranche) * variationsDuBras(p, tranche).length * OCTETS_PAR_SECONDE.ordinaire);
/** Ce que pèse celle-ci, vraiment. */
export const poidsDUneImpression = (i: Impression): number => i.boucles.reduce((n, b) => n + b.octets.length, 0);
/** Ce qu'il reste au morceau pour elle : celle qu'elle remplacerait s'en va. */
export const placePourImprimer = (p: Projet, tranche: number): number =>
  ETATS_MAX -
  poidsDesEtats(p) -
  poidsDesSamples(p) -
  poidsDesImpressions(p) +
  poidsDUneImpression(p.pistes[tranche]?.imprime ?? { cle: '', ecrit: '', boucles: [] });

/** Pourquoi ce bras ne s'imprime pas ; null : il s'imprime. « kit » : un kit suit ses scènes ; « ds » : la console le joue
 * déjà ; « suite » : une de ses sections a ses accords à elle, et il les suit ; « entree » : son son vient du dehors, que le rendu n'entend pas ; « long » : plus de deux minutes, ou plus
 * de seize mesures quand ce sont des pas à condition qui l'allongent ; « lourd » : même légère, elle ne tiendrait pas dans le morceau. */
export function pourquoiPasImprimer(
  p: Projet,
  tranche: number,
): 'kit' | 'ds' | 'entree' | 'suite' | 'long' | 'lourd' | null {
  if (p.pistes[tranche] === undefined || aUnKit(p, tranche)) return 'kit';
  if (joueLEntree(p, tranche)) return 'entree';
  if (valeurDe(p, { tranche, rang: 0, id: 'piste.cote' }) === 0) return 'ds';
  if (suitUneAutreSuite(p, tranche)) return 'suite';
  if (secondesDuBras(p, tranche) > SECONDES_MAX) return 'long';
  const n = impulsionsDuBras(p, tranche);
  if (n > MESURES_MAX * 4 * NOIRE && n > impulsionsDuBras(p, tranche, false)) return 'long';
  // (Un bras presque vide pèse moins : c'est le poids vrai qui tranche, à la fin, avant d'entrer au morceau.)
  return poidsPrevu(p, tranche) * 0.4 > placePourImprimer(p, tranche) ? 'lourd' : null;
}

const APRES: ReadonlySet<string> = new Set(['tranche']);
/** Ce réglage est-il après le point où l'on imprime ? Le fader, la place et les envois : ils restent vivants. */
const estApres = (cible: string, tranche: number): boolean => {
  const r = reglageVise(cible, tranche, 'fil', false)?.r ?? reglageVise(cible, tranche, 'verrou', false)?.r;
  return r !== undefined && APRES.has(r.module);
};
const trier = (pas: readonly Pas[], tranche: number, apres: boolean): readonly Pas[] =>
  pas.map((x) => {
    const gardes = Object.entries(x.verrous).filter(([c]) => estApres(c, tranche) === apres);
    return gardes.length === Object.keys(x.verrous).length ? x : { ...x, verrous: Object.fromEntries(gardes) };
  });
/** Ce bras, avec seulement ce qui mène le fader et les envois, ou seulement le reste. */
function moitie(piste: Piste, tranche: number, apres: boolean): Piste {
  const fils = piste.son.fils.map((f) => (f !== null && estApres(f.cible, tranche) !== apres ? null : f));
  return { ...piste, pas: trier(piste.pas, tranche, apres), son: { ...piste.son, fils } };
}

/** Le bras tel que le joue qui n'a pas ses plugins : ses boucles, puis son fader et ses envois. Le reste est là aussi, sans ces
 * plugins ni ce qui les mène : ses voix et ses effets jouent ce que les boucles n'ont pas, une variation qu'on lance et qui n'est
 * pas imprimée, un clavier. */
export function brasImprime(piste: Piste, manque: (plugin: string) => boolean): Piste {
  const partis = new Set(etages(piste).flatMap((e, rang) => (e?.plugin !== undefined && manque(e.plugin.id) ? [rang] : []))); // prettier-ignore
  const reste = (cible: string): boolean => {
    const { id, rang } = lireCible(cible);
    return reglageNomme(id)?.portee !== 'effet' || !partis.has(rang);
  };
  const pas = piste.pas.map((x) => {
    const gardes = Object.entries(x.verrous).filter(([c]) => reste(c));
    return gardes.length === Object.keys(x.verrous).length ? x : { ...x, verrous: Object.fromEntries(gardes) };
  });
  return {
    ...(partis.has(SYNTHE) ? sansCle(piste, 'synthe') : piste),
    effets: piste.effets.map((e, rang) => (partis.has(rang) ? null : e)),
    son: { ...piste.son, fils: piste.son.fils.map((f) => (f !== null && !reste(f.cible) ? null : f)) },
    pas,
    reglages: { ...piste.reglages, 'piste.imprime': 1 },
  };
}

const aDesFills = (p: Projet, tranche: number): boolean =>
  (p.pistes[tranche]?.pas ?? []).some((x) => {
    const c = valeurParmi(x.reglages, reglage('pas.condition'));
    return c === CONDITIONS.fill || c === CONDITIONS.horsFill;
  });

/** Le morceau à rendre pour imprimer ce bras : son fader à zéro, ses envois fermés, rien qui l'isole ni le coupe. Des pas
 * « Fill » ou « No fill » s'y figent hors du fill : la batterie n'en joue pas d'elle-même. */
export function projetAImprimer(p: Projet, tranche: number): Projet {
  const sansFill = aDesFills(p, tranche);
  const pistes = p.pistes.map((x, t): Piste => {
    if (t === tranche) return { ...sansCle(moitie(x, tranche, false), 'imprime'), tranche: VIDE };
    return {
      ...sansCle(x, 'imprime'),
      motif: sansFill && t === BATTERIE ? sansCle(x.motif, 'motif.relance') : x.motif,
      tranche: sansCle(x.tranche, 'tranche.solo'),
      futs: x.futs.map((f) => ({ ...f, reglages: sansCle(f.reglages, 'fut_jeu.solo') })),
    };
  });
  return { ...p, pistes };
}

/** Deux tours de FNV-1a sur 32 bits, mêlés autrement : un état de plugin pèse trois mégaoctets, et l'écran redemande souvent. */
function hacher(texte: string): string {
  let [a, b] = [0x811c9dc5, 0x9747b28c];
  for (let i = 0; i < texte.length; i++) {
    const c = texte.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ (c + (b >>> 13)), 0x5bd1e995);
  }
  return [a ^ (b >>> 16), b ^ (a >>> 15)].map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}

/** La dernière empreinte de chaque piste, et de quoi elle dépendait. */
const empreintes = new WeakMap<Piste, { readonly de: readonly unknown[]; readonly cle: string }>();
/** L'empreinte de ce qui fait le son de ce bras jusqu'à son fader : le même bras a la même, d'une app à l'autre. Ni son nom,
 * ni sa teinte, ni sa place, ni son mixage n'y comptent. */
export function empreinteDuBras(p: Projet, tranche: number): string {
  const x = p.pistes[tranche];
  if (x === undefined) return '';
  const de = [p.morceau, tranche, ...ecoutees(x).map((t) => p.pistes[t])];
  const la = empreintes.get(x);
  if (la?.de.length === de.length && la.de.every((d, i) => d === de[i])) return la.cle;
  const cle = calculer(p, tranche, x);
  empreintes.set(x, { de, cle });
  return cle;
}
function calculer(p: Projet, tranche: number, x: Piste): string {
  const piste = moitie(x, tranche, false);
  const effet = (e: (typeof piste.effets)[number]): Json => {
    if (e?.plugin === undefined) return ecrireEffet(e);
    return ecrireEffet({ ...e, plugin: { ...e.plugin, nom: '', editeur: '' } });
  };
  const vaut = (id: IdReglage, rang = 0): number => valeurDe(p, auMorceau(id, rang));
  const { fils, macros, reglages: siens, dessins, sample } = piste.son;
  const dit: Json = [
    vaut('morceau.tempo'),
    vaut('morceau.swing'),
    lesAccordsLus(p),
    variationsDuBras(p, tranche),
    ecrireSon({ nom: '', origine: '', fils, macros: macros.map((m) => ({ ...m, nom: '' })), reglages: siens, dessins, ...(sample && { sample }) }), // prettier-ignore
    etages(piste).map(effet),
    reglages(piste.motif),
    lesPasLus(piste.pas),
    ecoutees(piste).map((t) => {
      const autre = p.pistes[t];
      if (autre === undefined || t === tranche) return null;
      return [reglages(autre.motif), lesPasLus(autre.pas), autre.futs.map((f) => [reglages(f.reglages), lesPasLus(f.frappes)]), ecrireSon({ ...autre.son, nom: '', origine: '' })]; // prettier-ignore
    }),
  ];
  return hacher(JSON.stringify(dit));
}
/** (Tous ses pas : une variation qu'on ne joue pas encore se jouera peut-être.) Ceux d'après le soixante-quatrième n'y sont que
 * s'il y en a un d'écrit, et de même après le cent vingt-huitième : les empreintes d'avant eux restent les mêmes. */
function lesPasLus(pas: readonly Pas[]): Json[] {
  const dits = pas.map(ecrirePas);
  const rien = (de: number): boolean => dits.slice(de).every((x) => Object.keys(x as object).length === 0);
  const fin = [PAS_PAR_MOITIE, PAS_PAR_TOUR].find(rien);
  return fin === undefined ? dits : dits.slice(0, fin);
}

const ecrits = new WeakMap<readonly Pas[], { readonly de: readonly unknown[]; readonly cle: string }>();
/** L'empreinte de ce qu'il joue, sans son son ni son tempo : son motif, ses pas, le swing, et les accords s'il les suit. */
export function ecritDuBras(p: Projet, tranche: number): string {
  const x = p.pistes[tranche];
  if (x === undefined) return '';
  const de = [p.morceau, x.motif, tranche];
  const la = ecrits.get(x.pas);
  if (la !== undefined && la.de.every((d, i) => d === de[i])) return la.cle;
  const vaut = (id: IdReglage, rang = 0): number => valeurDe(p, auMorceau(id, rang));
  const suit = valeurParmi(x.motif, reglage('motif.suit')) !== 0;
  const cle = hacher(
    JSON.stringify([
      vaut('morceau.swing'),
      suit ? lesAccordsLus(p) : null,
      reglages(x.motif),
      lesPasLus(trier(x.pas, tranche, false)),
    ]),
  );
  ecrits.set(x.pas, { de, cle });
  return cle;
}
const ACCORD = ['accord.fondamentale', 'accord.qualite', 'accord.renversement', 'accord.voicing', 'accord.octave', 'accord.duree'] as const; // prettier-ignore
/** Ceux qu'une boucle imprimée porte : la suite A. */
const lesAccordsLus = (p: Projet): number[][] =>
  accordsDeLaSuite(p, 0).map((a) => ACCORD.map((id) => valeurParmi(a, reglage(id))));
/** Ses notes ne sont plus celles de son impression, ou pas partout : une section où il la joue a ses accords à elle. (Une
 * impression qui ne dit pas les siennes passe pour à jour.) */
const autresNotes = (p: Projet, tranche: number): boolean => {
  if (suitUneAutreSuite(p, tranche)) return true;
  const ecrit = p.pistes[tranche]?.imprime?.ecrit ?? '';
  return ecrit !== '' && ecrit !== ecritDuBras(p, tranche);
};

/** Où en est l'impression d'un bras. « perime » : il a changé depuis. « autresNotes » : ce qu'il joue a changé aussi, et qui n'a
 * pas ses plugins entend ses voix, plus ses boucles. « manque » : les variations qu'il joue et qu'elle n'a
 * pas, ou qui étaient vides. */
export interface EtatDImpression {
  readonly perime: boolean;
  readonly autresNotes: boolean;
  readonly manque: readonly number[];
  /** Ce qu'elle pèse dans le morceau, en base 64. */
  readonly poids: number;
}
export function etatDImpression(p: Projet, tranche: number): EtatDImpression | null {
  const i = p.pistes[tranche]?.imprime;
  if (i === undefined) return null;
  return {
    perime: i.cle !== empreinteDuBras(p, tranche) || suitUneAutreSuite(p, tranche),
    autresNotes: autresNotes(p, tranche),
    manque: variationsDuBras(p, tranche).filter((v) => !i.boucles.some((b) => b.variation === v)),
    poids: poidsDUneImpression(i),
  };
}

/** Ce que joue une machine : les plugins qu'elle n'a pas, et les bras dont on veut entendre l'impression quand même. */
export interface Machine {
  readonly manque: (plugin: string) => boolean;
  readonly imprimes?: readonly number[];
}
/** Elle a tout, ou l'on n'en sait rien de moins. */
export const RIEN_NE_MANQUE: Machine = { manque: () => false };
/** Un téléphone : aucun plugin. */
export const SANS_PLUGIN: Machine = { manque: () => true };

const vues = new WeakMap<Piste, { readonly machine: Machine; readonly joue: boolean; readonly vue: Piste }>();
/** Ce bras, tel que cette machine le joue. Le même bras rend le même objet : compiler ne redit que ce qui change.
 *
 * Ses boucles, s'il lui manque un plugin, tant que leurs notes sont celles qu'on voit. Ses pas ou les accords changés, il joue
 * ses voix : on entend ce qu'on écrit, et l'impression reste au morceau, prête à revenir. Son son changé, elle joue encore : c'est
 * elle qui en est le plus près. Demandée (machine.imprimes), elle joue quoi qu'il en soit. */
export function brasVu(p: Projet, tranche: number, machine: Machine): Piste {
  const piste = p.pistes[tranche];
  if (piste === undefined) throw new RangeError(`no track on channel ${tranche}`);
  // (Un fichier fait à la main peut le demander sans boucles à jouer : le bras se tairait.)
  if (piste.imprime === undefined && piste.reglages['piste.imprime'] === undefined) return piste;
  const joue = joueSonImpression(p, tranche, machine);
  const la = vues.get(piste);
  if (la?.joue === joue && la.machine === machine) return la.vue;
  const vue = joue
    ? brasImprime(piste, machine.manque)
    : { ...sansCle(piste, 'imprime'), reglages: sansCle(piste.reglages, 'piste.imprime') };
  vues.set(piste, { machine, joue, vue });
  return vue;
}
/** Entend-on ses boucles, sur cette machine ? */
export function joueSonImpression(p: Projet, tranche: number, machine: Machine): boolean {
  const piste = p.pistes[tranche];
  if (piste?.imprime === undefined || valeurParmi(piste.reglages, reglage('piste.cote')) === 0) return false;
  // Branché à l'entrée, c'est la machine qu'on entend.
  if (joueLEntree(p, tranche)) return false;
  // Même demandée : elle n'a pas les accords de toutes ses sections.
  if (suitUneAutreSuite(p, tranche)) return false;
  if (machine.imprimes?.includes(tranche) === true) return true;
  return pluginsDuBras(piste).some(machine.manque) && !autresNotes(p, tranche);
}
