// Les étapes d'un bras, sans écran : ce qui le fait sonner, dans l'ordre où le son les traverse. Un instrument : OSC,
// FILTER, ENV, LFO ; un kit : le kit entier, puis un fût ; une boucle : elle-même ; puis les effets, huit au plus, chacun
// nommé par son emplacement (« fx3 »). La chaîne du modèle a des trous, l'écran n'en montre pas.
//
// Chaque étape a des pages, chaque page huit réglages : ceux de l'iPhone (../../bras/sound/), leurs courses et leurs noms
// du registre.
import { reglage, type IdReglage } from '../../../gen/registre';
import {
  aUnKit,
  estUneBoucle,
  joueTelQuel,
  SYNTHE,
  valeurDe,
  VIDE,
  type Operation,
  type Projet,
} from '../../../modele';
import { reglageDuNiveau } from '../../../modele/futs/niveau';
import { casesDeLaVoix, casesDeLOsc, casesDuFiltre, lesHuitCases } from '../../bras/sound/instrument';
import { dessinDe, montrer, type Montre } from '../../bras/sound/montre';
import { casesDuLfo, casesDuMod } from '../../bras/sound/mouvement';
import { effetDe, nomDe, PLACES } from '../../etabli/pieces/chaine/loi';
import { EFFETS_COURTS } from '../../textes/bras-sound';
import { SOUND as T } from '../../textes/bureau-sound';
import { laBoucleEntiere } from '../boucle/tranches';
import type { Case, Groupe } from '../panneaux/reglage/groupe';
import { lesHuitDuFut, lesHuitDuSon } from '../panneaux/son/huit';
import { casesDeLEffet, pagesDeLEffet } from './effets';
import { lesGreffons } from './greffons';

type DuSon = keyof typeof T.etapes;
export type Etape = DuSon | `fx${number}`;

/** L'emplacement de l'effet que nomme cette étape ; null : ce n'est pas un effet. */
export const emplacementDe = (e: Etape): number | null => (e.startsWith('fx') ? Number(e.slice(2)) : null);
export const etapeDe = (emplacement: number): Etape => `fx${emplacement}`;
/** Les emplacements pris, dans l'ordre. */
export const pris = (p: Projet, tranche: number): readonly number[] =>
  Array.from({ length: PLACES }, (_, i) => i).filter((i) => effetDe(p, tranche, i) !== null);

const D_UN_INSTRUMENT: readonly DuSon[] = ['osc', 'filtre', 'env', 'lfo'];
/** Un synthé en plugin joue à la place de nos voix : il ne reste d'elles que ce qui bouge tout seul. */
const D_UN_SYNTHE: readonly DuSon[] = ['synthe', 'lfo'];
export function etapesDe(p: Projet, tranche: number): readonly Etape[] {
  const piste = p.pistes[tranche];
  if (piste === undefined) return [];
  const debut: readonly DuSon[] = estUneBoucle(p, tranche)
    ? ['boucle']
    : aUnKit(p, tranche)
      ? ['kit', 'fut']
      : piste.synthe !== undefined
        ? D_UN_SYNTHE
        : D_UN_INSTRUMENT;
  return [...debut, ...pris(p, tranche).map(etapeDe)];
}
/** Où l'on arrive : un kit, sur un fût. */
export const premiereEtape = (etapes: readonly Etape[]): Etape => etapes.find((e) => e === 'fut') ?? etapes[0] ?? 'osc';

export function nomDeLEtape(p: Projet, tranche: number, e: Etape): string {
  const i = emplacementDe(e);
  if (i !== null) return nomDeLEffet(p, tranche, i);
  return e === 'synthe' ? (p.pistes[tranche]?.synthe?.plugin?.nom ?? T.etapes.synthe) : T.etapes[e as DuSon];
}
/** Le nom d'un effet, celui de l'iPhone : le même mot partout ; celui d'un plugin est le sien. */
export function nomDeLEffet(p: Projet, tranche: number, emplacement: number): string {
  const e = effetDe(p, tranche, emplacement);
  return e === null ? '' : (EFFETS_COURTS[e.sorte]?.[0] ?? nomDe(e));
}

export function pagesDe(p: Projet, tranche: number, e: Etape): readonly string[] {
  const i = emplacementDe(e);
  if (i !== null) return pagesDeLEffet(effetDe(p, tranche, i));
  return e === 'osc' || e === 'filtre' || e === 'env' || e === 'lfo' ? T.pages[e] : [];
}

// --- Les réglages d'une page --------------------------------------------------------------------------

const ENVELOPPES = ['env_ampli', 'env_filtre', 'env_mod'] as const;
/** Les quatre temps que montre le dessin, puis ce qui les précède et ce qui les courbe. */
const TEMPS = ['attaque', 'declin', 'maintien', 'relache', 'delai', 'palier', 'courbe', 'boucle'] as const;
/** MOD mène quelque chose : TO et AMOUNT prennent la place de deux d'entre eux. */
const TEMPS_DE_MOD = ['attaque', 'declin', 'maintien', 'relache', 'delai', 'courbe'] as const;
function casesDeLEnveloppe(p: Projet, tranche: number, page: number): readonly Case[] {
  const module = ENVELOPPES[page] ?? 'env_ampli';
  const mod = module === 'env_mod';
  return [
    ...(mod ? TEMPS_DE_MOD : TEMPS).map((nom) => montrer(p, { tranche, rang: 0, id: `${module}.${nom}` as IdReglage })),
    ...(mod ? casesDuMod(p, tranche) : []),
  ];
}

/** Les huit d'un fût, puis son niveau et sa place dans le kit. */
function duFut(tranche: number, fut: number): Groupe {
  const huit = lesHuitDuFut(tranche, fut);
  const sien = (id: string): boolean => /^fut(_couleur)?\.(ds_volume|volume|pano)@/.test(id);
  return {
    ...huit,
    lire(p) {
      const r = p.pistes[tranche]?.futs[fut]?.reglages ?? VIDE;
      const dessin = dessinDe(p, { tranche, rang: fut, id: 'fut_couleur.volume' });
      return [
        ...huit.lire(p),
        montrer(p, { tranche, rang: fut, id: reglageDuNiveau(r) }, { nom: T.niveau, dessin }),
        // Un son de la DS joué tel quel n'a pas de côté.
        montrer(p, { tranche, rang: fut, id: 'fut_couleur.pano' }, { nom: T.pano, vain: joueTelQuel(r) }),
      ];
    },
    remettre: (p, m) => (sien(m.id) ? auDepart(m) : huit.remettre === undefined ? auDepart(m) : huit.remettre(p, m)),
  };
}
const auDepart = (m: Montre): Operation | null => {
  const { adresse } = m;
  return valeurDe(m.projet, adresse) === reglage(adresse.id).defaut ? null : { op: 'regler', adresse, valeur: null };
};

/** Où l'on est dans SOUND. */
export interface Ici {
  readonly tranche: number;
  readonly etape: Etape;
  readonly page: number;
  /** Le fût choisi d'un kit. */
  readonly fut: number;
}
export function groupeDe({ tranche, etape, page, fut }: Ici, p: Projet): Groupe {
  const i = emplacementDe(etape) ?? (etape === 'synthe' ? SYNTHE : null);
  if (i !== null) {
    if (etape === 'synthe' || effetDe(p, tranche, i)?.plugin !== undefined)
      return lesGreffons()?.groupe(tranche, i) ?? { lire: () => [] };
    return { lire: (q) => casesDeLEffet(q, tranche, i, page) };
  }
  switch (etape) {
    case 'filtre':
      return { lire: (q) => casesDuFiltre(q, tranche, page === 1 ? 2 : 1) };
    case 'env':
      return { lire: (q) => casesDeLEnveloppe(q, tranche, page) };
    case 'lfo':
      return { lire: (q) => casesDuLfo(q, tranche, page) };
    case 'kit':
      return { ...lesHuitDuSon(tranche), lire: (q) => lesHuitCases(q, tranche, true) };
    case 'fut':
      return duFut(tranche, fut);
    case 'boucle':
      return laBoucleEntiere(tranche);
    default:
      return {
        lire: (q) =>
          page === 3 ? casesDeLaVoix(q, tranche) : casesDeLOsc(q, tranche, ([1, 2, 3] as const)[page] ?? 1),
      };
  }
}
/** Celui qu'on trouve choisi en arrivant : ce qu'on tourne le plus. CUTOFF avant TYPE, RATE avant SHAPE. */
export function phareDe(etape: Etape, cases: readonly Case[]): Montre | null {
  // D'un effet : le premier de son dessin qui se tourne.
  if (emplacementDe(etape) !== null) {
    const m = cases.find((c) => c !== null && c.choix === null && !c.vain && c.dessin.page.molette >= 0);
    if (m) return m;
  }
  const rang = etape === 'filtre' || etape === 'lfo' ? 1 : 0;
  const m = cases[rang];
  return m && !m.vain ? m : (cases.find((c) => c !== null && !c.vain) ?? cases.find((c) => c !== null) ?? null);
}
