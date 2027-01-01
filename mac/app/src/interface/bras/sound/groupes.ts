// Ce que montre SOUND, sans écran : d'une piste vers ses groupes, d'un groupe vers ses cases. Un groupe tient sur huit
// cases, deux rangées de quatre ; celui qui en a davantage a plusieurs pages (trois oscillateurs et la voix, deux filtres,
// quatre LFO), et toucher son mot une seconde fois passe à la suivante.
import { aUnKit, joueLEntree, joueUneMachine, sampleDeLaPiste, type Projet } from '../../../modele';
import { casesDeLEffet, dessinDeLaPlace } from './chaine';
import { casesDeLEntree } from './entree';
import { casesDeLaVoix, casesDeLEnveloppe, casesDeLOsc, casesDuFiltre, lesHuitCases, type Case } from './instrument';
import { casesDuFut, casesDuGrondement, casesDuJeu, casesDuKit } from './kit';
import { laDecoupe } from './decoupe.svelte';
import type { Dessin, Montre } from './montre';
import { casesDeLaMachine, PAGES_DE_LA_MACHINE } from './machine';
import { casesDuLfo } from './mouvement';
import { casesDeLaCouche, COUCHES_DU_FUT, type CoucheDuFut } from './couches';
import { casesDesCoupes, casesDuSample, futJoueUnSample, PAGES_DU_SAMPLE } from './sample';
import { SAMPLE } from '../../textes/bras-sample';
import { GROUPES_DU_SON } from '../../textes/bras-sound';

export type IdGroupe = keyof typeof GROUPES_DU_SON;
export interface Groupe {
  readonly id: IdGroupe;
  readonly nom: string;
  /** Combien de pages. */
  readonly pages: number;
  /** La case que règle le dessin tant qu'on n'en a pas choisi. */
  readonly phare: number;
}
const groupe = (id: IdGroupe, pages = 1, phare = 0): Groupe => ({ id, nom: GROUPES_DU_SON[id], pages, phare });

const D_UN_INSTRUMENT: readonly Groupe[] = [
  groupe('main'),
  groupe('osc', 4),
  // CUTOFF avant TYPE, RATE avant SHAPE : ce qu'un doigt cherche.
  groupe('filtre', 2, 1),
  groupe('env', 2),
  groupe('lfo', 4, 1),
  groupe('fx'),
];
/** Une machine branchée joue à la place de ses voix : il n'en reste que ce par où elle passe, et ce qui le fait bouger. */
const D_UNE_ENTREE: readonly Groupe[] = [
  groupe('entree'),
  ...D_UN_INSTRUMENT.filter((g) => g.id !== 'main' && g.id !== 'osc'),
];
/** D'un fût : ses huit molettes, ce qu'il a dans le jeu du kit, ses quatre couches, puis les coupes de son fichier, s'il en
 * joue un. */
const PREMIERE_COUCHE = 2;
export const PAGE_DES_COUPES = PREMIERE_COUCHE + COUCHES_DU_FUT.length;
const D_UN_KIT: readonly Groupe[] = [groupe('kit'), groupe('tout', 2), groupe('fut', PAGE_DES_COUPES), groupe('fx')];
/** La couche d'un fût que montre cet endroit ; null : ce n'en est pas une. */
export const laCouche = (l: Pick<Lieu, 'groupe' | 'page'>): CoucheDuFut | null =>
  (l.groupe === 'fut' ? COUCHES_DU_FUT[l.page - PREMIERE_COUCHE] : undefined) ?? null;

/** Un fichier prend la place du premier oscillateur : le groupe prend son nom, et ses quatre pages à lui. Un fût qui en joue un
 * a une page de plus, ses coupes. */
const D_UN_SAMPLE: readonly Groupe[] = D_UN_INSTRUMENT.map((g) =>
  g.id === 'osc' ? { ...g, nom: SAMPLE.groupe, pages: g.pages - 1 + PAGES_DU_SAMPLE } : g,
);
const D_UN_FUT_A_SOI: readonly Groupe[] = D_UN_KIT.map((g) =>
  g.id === 'fut' ? { ...g, pages: PAGE_DES_COUPES + 1 } : g,
);

/** Un bras qui joue une machine : où partent ses notes, ses huit molettes, et ses effets, pour ce qui revient d'elle. */
const D_UNE_MACHINE: readonly Groupe[] = [groupe('machine', PAGES_DE_LA_MACHINE), groupe('main'), groupe('fx')];
const D_UN_KIT_DEHORS: readonly Groupe[] = [groupe('machine', PAGES_DE_LA_MACHINE), groupe('tout'), groupe('fx')];
/** Les deux à la fois : où partent ses notes, puis par où revient son son. Six mots au plus sur une rangée : les huit molettes,
 * qui vont à la machine, sont la dernière page de la sienne. */
const D_UNE_MACHINE_ENTENDUE: readonly Groupe[] = [groupe('machine', PAGES_DE_LA_MACHINE + 1), ...D_UNE_ENTREE];

/** Ce que joue ce bras, ou son fût choisi, vient-il d'un fichier (ou du Lab) ? */
export const deSonFichier = (p: Projet, tranche: number, fut: number): boolean =>
  aUnKit(p, tranche)
    ? futJoueUnSample(p, tranche, fut)
    : !joueLEntree(p, tranche) && sampleDeLaPiste(p, tranche) !== undefined;
/** « machine » : ses notes partent (joueUneMachine) ; « entree » : son son vient du dehors (joueLEntree). Un bras peut faire
 * les deux : il joue une machine, et c'est elle qu'on entend dans ses effets. */
export const groupesDe = (kit: boolean, fichier = false, machine = false, entree = false): readonly Groupe[] => {
  if (kit) return machine ? D_UN_KIT_DEHORS : fichier ? D_UN_FUT_A_SOI : D_UN_KIT;
  if (entree) return machine ? D_UNE_MACHINE_ENTENDUE : D_UNE_ENTREE;
  return machine ? D_UNE_MACHINE : fichier ? D_UN_SAMPLE : D_UN_INSTRUMENT;
};
/** Le groupe de ce nom, ou le premier : une piste changée de type n'a plus les mêmes. */
export const groupeDe = (kit: boolean, id: IdGroupe, fichier = false, machine = false, entree = false): Groupe => {
  const l = groupesDe(kit, fichier, machine, entree);
  return l.find((g) => g.id === id) ?? (l[0] as Groupe);
};

/** Où l'on est dans SOUND. */
export interface Lieu {
  readonly tranche: number;
  readonly groupe: IdGroupe;
  /** La page du groupe, de 0. */
  readonly page: number;
  /** Le fût choisi d'un kit, et la place choisie de la chaîne. */
  readonly fut: number;
  readonly place: number;
}
/** Les cases de ce lieu : huit, ou quatre sous les kits et sous la chaîne ; null : une case vide. */
export function casesDe(p: Projet, l: Lieu): readonly Case[] {
  const { tranche } = l;
  const kit = aUnKit(p, tranche);
  const entree = joueLEntree(p, tranche);
  switch (groupeDe(kit, l.groupe, false, joueUneMachine(p, tranche), entree).id) {
    case 'machine':
      return entree && l.page === PAGES_DE_LA_MACHINE
        ? lesHuitCases(p, tranche, kit)
        : casesDeLaMachine(p, tranche, kit, l.page);
    case 'entree':
      return casesDeLEntree(p, tranche);
    case 'tout':
      return l.page === 1 ? casesDuGrondement(p, tranche) : lesHuitCases(p, tranche, kit);
    case 'main':
      return lesHuitCases(p, tranche, kit);
    case 'osc': {
      const plus = sampleDeLaPiste(p, tranche) === undefined ? 0 : PAGES_DU_SAMPLE - 1;
      if (plus > 0 && l.page <= plus) return casesDuSample(p, tranche, l.page);
      const page = l.page - plus;
      return page >= 3 ? casesDeLaVoix(p, tranche) : casesDeLOsc(p, tranche, ([1, 2, 3] as const)[page] ?? 1);
    }
    case 'filtre':
      return casesDuFiltre(p, tranche, l.page === 1 ? 2 : 1);
    case 'env':
      // Celle du volume ne ferait rien : c'est la machine qui tient ses notes.
      return entree && l.page === 0
        ? [...casesDeLEnveloppe(p, tranche, 0).slice(4), null, null, null, null]
        : casesDeLEnveloppe(p, tranche, l.page);
    case 'lfo':
      return casesDuLfo(p, tranche, l.page);
    case 'fx':
      return casesDeLEffet(p, tranche, l.place);
    case 'kit':
      return casesDuKit(p, tranche);
    case 'fut': {
      const couche = laCouche(l);
      if (couche !== null) return casesDeLaCouche(p, tranche, l.fut, couche);
      if (l.page === PAGE_DES_COUPES && futJoueUnSample(p, tranche, l.fut)) return casesDesCoupes(p, tranche, l.fut);
      if (l.page === 1) return casesDuJeu(p, tranche, l.fut);
      return casesDuFut(p, tranche, l.fut);
    }
  }
}

/** Le réglage que mène un doigt sur le dessin : celui qu'on a choisi, sinon le premier du groupe qui fasse quelque chose ;
 * null : aucun. */
export function mene(p: Projet, l: Lieu, choisi: string | null): Montre | null {
  const cases = casesDe(p, l);
  const phare = groupeDe(
    aUnKit(p, l.tranche),
    l.groupe,
    false,
    joueUneMachine(p, l.tranche),
    joueLEntree(p, l.tranche),
  ).phare;
  const ici = cases[phare];
  const vif = ici && !ici.vain ? ici : cases.find((c) => c !== null && !c.vain);
  return cases.find((c) => c?.id === choisi) ?? vif ?? ici ?? cases.find((c) => c !== null) ?? null;
}
/** Le dessin du haut : celui du réglage choisi ; tant qu'on n'en a pas choisi, celui du groupe, sans rien d'allumé. */
export function dessinDuHaut(p: Projet, l: Lieu, choisi: string | null, dePres: string | null = null): Dessin {
  const m = mene(p, l, choisi);
  if (m === null) return dessinDeLaPlace(p, l.tranche, l.place);
  if (m.id === dePres && m.enGrand !== undefined) return m.enGrand;
  return m.id === choisi ? m.dessin : { ...m.dessin, page: { ...m.dessin.page, molette: -1 } };
}
/** Montre-t-on le ruban d'un fichier ? On y prend alors les coupes elles-mêmes. */
export const surUnRuban = (p: Projet, l: Lieu): boolean =>
  deSonFichier(p, l.tranche, l.fut) &&
  ((l.groupe === 'osc' && l.page < PAGES_DU_SAMPLE) || (l.groupe === 'fut' && l.page === PAGE_DES_COUPES));
/** Montre-t-on les coupes d'un son découpé ? */
export const surUneDecoupe = (p: Projet, l: Lieu): boolean =>
  l.groupe === 'osc' && l.page < PAGES_DU_SAMPLE && laDecoupe(p, l.tranche) !== null;
/** La coupe la plus proche de cette place du ruban, de 0 à 1 : START, END, FROM quand il tourne. */
export function laCoupeA(cases: readonly Case[], part: number): Montre | null {
  let mieux: Montre | null = null;
  for (const c of cases) {
    if (c?.enGrand === undefined || c.vain) continue;
    const [d, avant] = [Math.abs(c.place - part), mieux === null ? Infinity : Math.abs(mieux.place - part)];
    // L'une sur l'autre : à droite, celle qui a encore où aller.
    if (d < avant - 0.02 || (d < avant + 0.02 && part > c.place && c.place >= (mieux?.place ?? 0))) mieux = c;
  }
  return mieux;
}
/** La case qu'on touche sur le dessin, d'après la molette sous le doigt (de 0 à 3) ; null : il n'en porte pas. */
export function sousLeDessin(cases: readonly Case[], dessin: Dessin, molette: number): Montre | null {
  return cases.find((c) => c?.dessin.page.cle === dessin.page.cle && c.dessin.page.molette === molette) ?? null;
}

// --- Ce que SOUND laisse de côté -----------------------------------------------------------------------

/** Les réglages d'un son que le téléphone debout ne montre pas, et pourquoi. Ils restent dans le son, intacts. Un essai
 * refuse un réglage du registre qui ne serait ni montré, ni ici. */
export const LAISSES: readonly (readonly [motif: RegExp, pourquoi: string])[] = [
  [/^nuage\.suivi_tempo$/, 'une boucle du Lab qui sait son tempo : l’import la dit, rien ici ne la fait'],
  [/^osc\d\.phase$/, 'le départ de l’onde : se règle à l’œil sur un grand écran'],
  [/^osc\d\.stereo$/, 'WIDTH, dans MAIN, mène déjà la largeur du son'],
  [
    /^melange\.(bruit_sorte|bruit_frequence|sub_octave|sub_onde)$/,
    'le grain du bruit et du sub : aucun dessin ne les montre',
  ],
  [/^melange\.(unisson|glisse_loi)$/, 'des lois de la console, posées à l’import d’un son de la DS'],
  [/^ampli\.volume$/, 'le volume de la piste est dans TRACKS'],
  [/^ampli\.pano$/, 'le pano de la piste est au mixage'],
  [/^ampli\.longueur$/, 'c’est DECAY, dans MAIN'],
  [/^filtre\d\.melange$/, 'aucun dessin ne le montre ; un son d’usine le garde'],
  [/^filtres\.routage$/, 'l’un après l’autre, ou de front : aucun dessin ne le montre'],
  [/^env_\w+\.(delai|palier|boucle|courbe|courbe_attaque)$/, 'quatre temps par enveloppe, ceux des montagnes russes'],
  [/^lfo\d\.phase$/, 'START dit déjà d’où il part'],
  [/^lfo\d\.stereo$/, 'sans effet au moteur'],
];
