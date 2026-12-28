// Ce qu'un pas peut verrouiller : les réglages du son, de la tranche, des macros et des effets posés de sa
// piste, rangés par module, avec les noms que l'écran leur donne.
import { MODULES, NOMBRES, REGLAGES, type Reglage } from '../../../gen/registre';
import {
  ecrireCible,
  placeDuReglage,
  pluginDe,
  valeurDe,
  viseSurLaPiste,
  type Pas,
  type Projet,
} from '../../../modele';
import { CADRE } from '../../textes/cadre';

export interface Cible {
  /** « filtre1.coupure », « saturation.gain@2 ». */
  texte: string;
  r: Reglage;
  rang: number;
  /** Court, pour une voie : « Coupure ». */
  nom: string;
  /** Avec son module, pour une liste : « Filtre 1, Coupure ». */
  long: string;
}

/** Les deux voies d'une piste où rien n'est encore verrouillé, et ce qu'on verrouille le plus. */
export const VOIES_DU_DEPART = ['filtre1.coupure', 'tranche.envoi_echo'] as const;
const USUELS = ['filtre1.coupure', 'filtre1.reso', 'tranche.envoi_echo', 'tranche.envoi_reverbe', 'ampli.volume'];

const nomDuModule = (r: Reglage): string =>
  MODULES.find((m) => m.module === r.module)?.instances.find((i) => i.prefixe === r.prefixe)?.nom ?? r.module;

/** Cette cible, si un pas de la piste peut la verrouiller et si quelque chose la porte. */
export function cibleDe(p: Projet, tranche: number, texte: string): Cible | null {
  const c = viseSurLaPiste(p, tranche, texte, 'verrou');
  if (c === null) return null;
  const { r, rang } = c;
  if (r.portee === 'effet' && p.pistes[tranche]?.effets[rang]?.sorte !== r.module) return null;
  if (r.portee === 'macro') {
    const nom = p.pistes[tranche]?.son.macros[rang]?.nom || CADRE.dock.macro(rang + 1);
    return { texte, r, rang, nom, long: nom };
  }
  // Une place d'un plugin (S640) : ce qu'elle tient, sous le nom du plugin ; rien, si elle est libre.
  const place = placeDuReglage(r.id);
  if (place !== null) {
    const plugin = pluginDe(p, tranche, rang);
    const tenu = plugin?.boutons?.[place];
    return tenu ? { texte, r, rang, nom: tenu.nom || r.nom, long: `${plugin?.nom}, ${tenu.nom || r.nom}` } : null;
  }
  return { texte, r, rang, nom: r.nom, long: `${nomDuModule(r)}, ${r.nomLong}` };
}

/** Ce que vaut la cible hors de tout verrou. */
export const valeurDeBase = (p: Projet, tranche: number, c: Cible): number =>
  valeurDe(p, { tranche, rang: c.rang, id: c.r.id });

const nombre = (v: unknown): number | null => (typeof v === 'number' ? v : null);
export const verrouDe = (p: Pas, cible: string): number | null =>
  nombre(Object.hasOwn(p.verrous, cible) ? p.verrous[cible] : null);

export function sansVerrou(p: Pas, cibles: readonly string[]): Pas {
  if (!cibles.some((c) => Object.hasOwn(p.verrous, c))) return p;
  return { ...p, verrous: Object.fromEntries(Object.entries(p.verrous).filter(([c]) => !cibles.includes(c))) };
}

/** Les verrous d'un pas venu d'une autre piste : ceux d'un effet que celle-ci n'a pas restent en chemin. */
export const pourLaPiste = (p: Projet, tranche: number, pas: Pas): Pas =>
  sansVerrou(
    pas,
    Object.keys(pas.verrous).filter(
      (c) => viseSurLaPiste(p, tranche, c, 'verrou') !== null && cibleDe(p, tranche, c) === null,
    ),
  );

export interface Groupe {
  nom: string;
  cibles: Cible[];
}

/** Tout ce que la piste peut verrouiller, module par module. */
export function groupes(p: Projet, tranche: number): Groupe[] {
  const l = new Map<string, Groupe>();
  const ajouter = (cle: string, nom: string, c: Cible | null): void => {
    if (c === null) return;
    const g = l.get(cle);
    if (g === undefined) l.set(cle, { nom, cibles: [c] });
    else g.cibles.push(c);
  };
  for (const r of REGLAGES) {
    if (r.portee === 'son' || r.portee === 'tranche') ajouter(r.prefixe, nomDuModule(r), cibleDe(p, tranche, r.id));
    else if (r.portee === 'macro')
      for (let i = 0; i < NOMBRES.macros; i++)
        ajouter(r.prefixe, nomDuModule(r), cibleDe(p, tranche, ecrireCible(r.id, i)));
    else if (r.portee === 'effet')
      p.pistes[tranche]?.effets.forEach((e, i) => {
        if (e?.sorte === r.module)
          ajouter(`${r.prefixe}@${i}`, `${i + 1}. ${nomDuModule(r)}`, cibleDe(p, tranche, ecrireCible(r.id, i)));
      });
  }
  return [...l.values()];
}

/** Ce que des pas du motif verrouillent déjà, puis ce qu'on verrouille le plus. */
export function proposees(p: Projet, tranche: number): Cible[] {
  const pris = (p.pistes[tranche]?.pas ?? []).flatMap((x) => Object.keys(x.verrous));
  return [...new Set([...pris, ...USUELS])].flatMap((t) => cibleDe(p, tranche, t) ?? []);
}
