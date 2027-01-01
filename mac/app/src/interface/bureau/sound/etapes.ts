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
  joueLEntree,
  joueTelQuel,
  joueUneMachine,
  sampleDeLaPiste,
  SYNTHE,
  valeurDe,
  VIDE,
  type Operation,
  type Projet,
} from '../../../modele';
import { reglageDuNiveau } from '../../../modele/futs/niveau';
import { casesDeLaVoix, casesDeLOsc, casesDuFiltre, lesHuitCases } from '../../bras/sound/instrument';
import { casesDuGrondement, casesDuJeu } from '../../bras/sound/kit';
import { leCanal, lesControles } from '../../bras/sound/machine';
import { casesDeLaCouche, COUCHES_DU_FUT, type CoucheDuFut } from '../../bras/sound/couches';
import {
  AVANT_LES_GRAINS,
  casesDesCoupes,
  casesDuSample,
  futJoueUnSample,
  PAGES_DU_SAMPLE,
} from '../../bras/sound/sample';
import { casesDeLEntree } from '../../bras/sound/entree';
import { dessinDe, montrer, surLaMolette, type Montre } from '../../bras/sound/montre';
import { casesDuLfo, casesDuMod } from '../../bras/sound/mouvement';
import { effetDe, nomDe, PLACES } from '../../etabli/pieces/chaine/loi';
import { EFFETS_COURTS } from '../../textes/bras-sound';
import { MIX } from '../../textes/bureau-mix';
import { SOUND as T } from '../../textes/bureau-sound';
import { laBoucleEntiere } from '../boucle/tranches';
import { deLaTranche, estUnBus, leVolume } from '../mix/reglages';
import type { Case, Groupe } from '../panneaux/reglage/groupe';
import { lesHuitDuFut, lesHuitDuSon } from '../panneaux/son/huit';
import { casesDeLEffet, pagesDeLEffet } from './effets';
import { lesGreffons } from './greffons';

type DuSon = keyof typeof T.etapes;
/** « bus » : ce qui entre dans l'écho, la réverbe ou ALL, avant leurs effets. */
export type Etape = DuSon | 'bus' | `fx${number}`;

/** L'emplacement de l'effet que nomme cette étape ; null : ce n'est pas un effet. */
export const emplacementDe = (e: Etape): number | null => (e.startsWith('fx') ? Number(e.slice(2)) : null);
export const etapeDe = (emplacement: number): Etape => `fx${emplacement}`;
/** Les emplacements pris, dans l'ordre. */
export const pris = (p: Projet, tranche: number): readonly number[] =>
  Array.from({ length: PLACES }, (_, i) => i).filter((i) => effetDe(p, tranche, i) !== null);

const D_UN_INSTRUMENT: readonly DuSon[] = ['osc', 'filtre', 'env', 'lfo'];
/** Un synthé en plugin joue à la place de nos voix : il ne reste d'elles que ce qui bouge tout seul. */
const D_UN_SYNTHE: readonly DuSon[] = ['synthe', 'lfo'];
/** Une machine branchée aussi ; elle passe encore par leurs filtres, que ses pas relancent. */
const D_UNE_ENTREE: readonly DuSon[] = ['entree', 'filtre', 'env', 'lfo'];
/** Une machine joue, au bout d'un câble MIDI : il ne reste ici que ce qu'on lui envoie, et les effets de ce qui en revient. */
const D_UNE_MACHINE: readonly DuSon[] = ['machine'];
export function etapesDe(p: Projet, tranche: number): readonly Etape[] {
  if (estUnBus(tranche)) return ['bus', ...pris(p, tranche).map(etapeDe)];
  const piste = p.pistes[tranche];
  if (piste === undefined) return [];
  // Ses notes partent, ou son son vient du dehors, ou les deux : elles d'abord, puis ce qui en revient.
  const dehors: readonly DuSon[] = [
    ...(joueUneMachine(p, tranche) ? D_UNE_MACHINE : []),
    ...(joueLEntree(p, tranche) ? D_UNE_ENTREE : []),
  ];
  const debut: readonly DuSon[] =
    dehors.length > 0
      ? dehors
      : estUneBoucle(p, tranche)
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
  if (e === 'bus') return nomDuBus(tranche);
  return e === 'synthe' ? (p.pistes[tranche]?.synthe?.plugin?.nom ?? T.etapes.synthe) : T.etapes[e as DuSon];
}
/** ECHO, REVERB, ALL : les mots de MIX. */
export const nomDuBus = (tranche: number): string => (tranche === 5 || tranche === 6 ? MIX.retours[tranche] : MIX.tout);
/** Le nom d'un effet, celui de l'iPhone : le même mot partout ; celui d'un plugin est le sien. */
export function nomDeLEffet(p: Projet, tranche: number, emplacement: number): string {
  const e = effetDe(p, tranche, emplacement);
  return e === null ? '' : (EFFETS_COURTS[e.sorte]?.[0] ?? nomDe(e));
}

/** « fut » : celui qu'on a choisi, pour un kit. */
export function pagesDe(p: Projet, tranche: number, e: Etape, fut = 0): readonly string[] {
  const i = emplacementDe(e);
  if (i !== null) return pagesDeLEffet(effetDe(p, tranche, i));
  // Un fichier à la place du premier oscillateur : une page de plus, comment il se lit (S751).
  if (e === 'osc' && sampleDeLaPiste(p, tranche) !== undefined) return [...T.pages.osc, T.grains];
  if (e === 'fut') return futJoueUnSample(p, tranche, fut) ? [...T.pages.fut, T.fichier] : T.pages.fut;
  // Celle du volume n'y ferait rien.
  if (e === 'env' && joueLEntree(p, tranche)) return T.pages.env.slice(1);
  return e === 'osc' || e === 'filtre' || e === 'env' || e === 'lfo' || e === 'machine' ? T.pages[e] : [];
}

// --- Les réglages d'une page --------------------------------------------------------------------------

const ENVELOPPES = ['env_ampli', 'env_filtre', 'env_mod'] as const;
/** Les quatre temps que montre le dessin, puis ce qui les précède et ce qui les courbe. */
const TEMPS = ['attaque', 'declin', 'maintien', 'relache', 'delai', 'palier', 'courbe_attaque', 'courbe', 'boucle'] as const; // prettier-ignore

function casesDeLEnveloppe(p: Projet, tranche: number, page: number): readonly Case[] {
  const module = ENVELOPPES[page] ?? 'env_ampli';
  const mod = module === 'env_mod';
  return [
    ...TEMPS.map((nom) => montrer(p, { tranche, rang: 0, id: `${module}.${nom}` as IdReglage })),
    ...(mod ? casesDuMod(p, tranche) : []),
  ];
}

/** Ce que l'iPhone laisse de côté (LAISSES, ../../bras/sound/groupes.ts) et que cette page a la place de montrer, sous le dessin
 * d'un de ses voisins : aucun ne les montre. */
const enPlus = (
  p: Projet,
  tranche: number,
  sous: IdReglage,
  ids: readonly (readonly [id: IdReglage, nom?: string | undefined, vain?: boolean])[],
) => {
  const dessin = surLaMolette(dessinDe(p, { tranche, rang: 0, id: sous }), -1);
  return ids.map(([id, nom, vain = false]) =>
    montrer(p, { tranche, rang: 0, id }, { dessin, vain, ...(nom === undefined ? {} : { nom }) }),
  );
};
const vaut = (p: Projet, tranche: number, id: IdReglage): number => valeurDe(p, { tranche, rang: 0, id });
/** Les pages de SAMPLE de l'iPhone, l'une sous l'autre, de celle-ci à celle d'avant l'autre. */
const pagesDuSample = (p: Projet, tranche: number, de: number, a: number): readonly Case[] =>
  Array.from({ length: a - de }, (_, i) => casesDuSample(p, tranche, de + i)).flat();
/** Un fichier, ou un son du Lab, joue à la place du premier oscillateur : c'est lui qu'on règle là. */
function deLOsc(p: Projet, tranche: number, n: 1 | 2 | 3): readonly Case[] {
  if (n === 1 && sampleDeLaPiste(p, tranche) !== undefined) return pagesDuSample(p, tranche, 0, AVANT_LES_GRAINS);
  const seul = vaut(p, tranche, `osc${n}.unisson`) <= 1;
  return [
    ...casesDeLOsc(p, tranche, n),
    ...enPlus(p, tranche, `osc${n}.onde`, [[`osc${n}.stereo`, T.largeur, seul], [`osc${n}.phase`]]),
  ];
}
/** Le corps du son, puis le grain du sub et du bruit. */
function duCorps(p: Projet, tranche: number): readonly Case[] {
  const [sub, bruit] = [vaut(p, tranche, 'melange.sub') > 0, vaut(p, tranche, 'melange.bruit') > 0];
  const bande = reglage('melange.bruit_sorte').choix[vaut(p, tranche, 'melange.bruit_sorte')] === 'Band';
  return [
    ...casesDeLaVoix(p, tranche),
    ...enPlus(p, tranche, 'melange.sub', [
      ['melange.sub_onde', T.sub.onde, !sub],
      ['melange.sub_octave', T.sub.octave, !sub],
      ['melange.bruit_sorte', T.bruit.sorte, !bruit],
      ['melange.bruit_frequence', T.bruit.bande, !bruit || !bande],
    ]),
  ];
}
/** Un filtre, sa part de son filtré ; sur le second, l'un après l'autre ou de front. */
function duFiltre(p: Projet, tranche: number, n: 1 | 2): readonly Case[] {
  const eteint = vaut(p, tranche, `filtre${n}.actif`) === 0;
  return [
    ...casesDuFiltre(p, tranche, n),
    ...enPlus(p, tranche, `filtre${n}.coupure`, [
      [`filtre${n}.melange`, undefined, eteint],
      ...(n === 2 ? ([['filtres.routage', undefined, eteint]] as const) : []),
    ]),
  ];
}
/** Son volume, sa place, sa largeur, son plafond : ce que la tranche a d'elle-même. Ce qui passe par un effet (l'égaliseur
 * de ALL, GLUE, le temps de l'écho) est plus loin dans la chaîne. */
const duBus = (p: Projet, tranche: number): readonly Case[] => [
  ...leVolume(tranche).lire(p),
  ...deLaTranche(tranche)
    .lire(p)
    .filter((m) => m !== null && m.id !== 'tranche.volume' && /^(tranche|general)\./.test(m.adresse.id)),
];
/** Les huit du kit, et la traîne de son kick dans une grande pièce. */
const duKit = (p: Projet, tranche: number): readonly Case[] => [
  ...lesHuitCases(p, tranche, true),
  ...casesDuGrondement(p, tranche),
];

/** Les huit d'un fût, puis son niveau et sa place dans le kit, le tour qu'il fait à lui, son retard, les fûts qui le
 * coupent. */
function duFut(tranche: number, fut: number): Groupe {
  const huit = lesHuitDuFut(tranche, fut);
  const sien = (id: string): boolean =>
    /^fut(_couleur|_jeu)?\.(ds_volume|volume|pano|groupe|longueur|decalage)@/.test(id);
  return {
    ...huit,
    // Sous les huit : son niveau, sa place, son tour, son retard, ceux qui le coupent.
    cinq: 2,
    lire(p) {
      const r = p.pistes[tranche]?.futs[fut]?.reglages ?? VIDE;
      const dessin = dessinDe(p, { tranche, rang: fut, id: 'fut_couleur.volume' });
      return [
        ...huit.lire(p),
        montrer(p, { tranche, rang: fut, id: reglageDuNiveau(r) }, { nom: T.niveau, dessin }),
        // Un son de la DS joué tel quel n'a pas de côté.
        montrer(p, { tranche, rang: fut, id: 'fut_couleur.pano' }, { nom: T.pano, vain: joueTelQuel(r) }),
        ...casesDuJeu(p, tranche, fut, dessin),
      ];
    },
    remettre: (p, m) => (sien(m.id) ? auDepart(m) : huit.remettre === undefined ? auDepart(m) : huit.remettre(p, m)),
  };
}
/** Le fichier que joue un fût : le début, la fin, le sens et le niveau de ce qu'il en garde (GAIN : LEVEL est dans MAIN). */
const duFichier = (tranche: number, fut: number): Groupe => ({
  ...lesHuitDuFut(tranche, fut),
  lire: (p) =>
    casesDesCoupes(p, tranche, fut).map((m) => (m.adresse.id === 'fut_echantillon.niveau' ? { ...m, nom: T.gain } : m)),
  remettre: (_, m) => auDepart(m),
});
/** Une couche d'un fût : celles du téléphone, puis le reste. Un double clic rend ce qu'avait le son quand on l'a pris. */
const deLaCouche = (tranche: number, fut: number, couche: CoucheDuFut): Groupe => {
  const lire = (p: Projet): readonly Montre[] => casesDeLaCouche(p, tranche, fut, couche, true);
  return {
    ...lesHuitDuFut(tranche, fut),
    // Le bruit en a quatorze, sur trois rangs ; le corps laisse deux places à TUNE TO KEY au bout du sien.
    ...(couche === 'bruit' || couche === 'corps' ? { cinq: 1 } : {}),
    lire,
    remettre(_, m, repere = null) {
      const la = repere === null ? undefined : lire(repere).find((x) => x.id === m.id);
      if (la === undefined) return auDepart(m);
      return la.place === m.place ? null : m.ecrire(la.place);
    },
  };
};
const auDepart = (m: Montre): Operation | null => {
  const { adresse } = m;
  return valeurDe(m.projet, adresse) === reglage(adresse.id).defaut ? null : { op: 'regler', adresse, valeur: null };
};

/** Ses huit molettes et son canal ; puis, à leurs noms, le contrôle qu'envoie chacune. */
function deLaMachine(p: Projet, tranche: number, page: number): readonly Case[] {
  const kit = aUnKit(p, tranche);
  return page === 1 ? lesControles(p, tranche, kit) : [...lesHuitCases(p, tranche, kit), leCanal(p, tranche)];
}

/** Le rang de GRAINS, après BODY. */
const GRAINS = 4;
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
    case 'bus':
      return { lire: (q) => duBus(q, tranche) };
    case 'machine':
      return {
        ...lesHuitDuSon(tranche),
        lire: (q) => deLaMachine(q, tranche, page),
        remettre: (q, m) =>
          m.adresse.id.startsWith('piste.') ? auDepart(m) : (lesHuitDuSon(tranche).remettre?.(q, m) ?? null),
      };
    case 'filtre':
      return { lire: (q) => duFiltre(q, tranche, page === 1 ? 2 : 1) };
    case 'env':
      return { lire: (q) => casesDeLEnveloppe(q, tranche, joueLEntree(q, tranche) ? page + 1 : page) };
    case 'lfo':
      return { lire: (q) => casesDuLfo(q, tranche, page) };
    case 'kit':
      return {
        ...lesHuitDuSon(tranche),
        lire: (q) => duKit(q, tranche),
        // Ceux de RUMBLE ne sont pas des macros : leur départ est celui du registre.
        remettre: (q, m) =>
          m.adresse.id.startsWith('grondement.') ? auDepart(m) : (lesHuitDuSon(tranche).remettre?.(q, m) ?? null),
      };
    case 'fut': {
      if (page === 0) return duFut(tranche, fut);
      const couche = COUCHES_DU_FUT[page - 1];
      return couche === undefined ? duFichier(tranche, fut) : deLaCouche(tranche, fut, couche);
    }
    case 'entree':
      return { lire: (q) => casesDeLEntree(q, tranche).slice(0, 2) };
    case 'boucle':
      return laBoucleEntiere(tranche);
    default:
      return {
        lire: (q) =>
          page === 3
            ? duCorps(q, tranche)
            : page === GRAINS
              ? pagesDuSample(q, tranche, AVANT_LES_GRAINS, PAGES_DU_SAMPLE)
              : deLOsc(q, tranche, ([1, 2, 3] as const)[page] ?? 1),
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
