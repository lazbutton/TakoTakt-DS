// La chaîne d'effets d'une piste sur un téléphone debout. Le moteur a huit places, la maquette en montrait deux : les huit
// tiennent sur une rangée, chacune large comme un bras, son effet en quatre lettres ; le dessin du haut dit le nom entier.
// Dessous, les quatre molettes de l'effet choisi. Les lois (ce qu'est une place, un effet neuf) sont celles de l'établi.
import { reglage, reglageNomme, type IdReglage } from '../../../gen/registre';
import { valeurDe, type Adresse, type Operation, type Projet } from '../../../modele';
import { deplacer, effetDe, estAllume, estUnPlugin, neuf, PLACES, poser } from '../../etabli/pieces/chaine/loi';
import { pageDeLaPlace, pageDesLampions } from '../../etabli/pieces/chaine/pages';
import { EFFETS_DESSINES } from '../../pupitre/effets';
import { ECRANS, type Molette } from '../../pupitre/ecrans/tous.js';
import type { Direct } from '../../pupitre/pages';
import { EFFETS_COURTS, SOUND as T } from '../../textes/bras-sound';
import { sansCadre } from './epure';
import type { Case } from './instrument';
import { choixDe, motDuChoix, montrer, surLaMolette, type Dessin } from './montre';

export { PLACES };
/** Les vingt-six, dans l'ordre de la liste. */
export const EFFETS: readonly string[] = Object.keys(EFFETS_COURTS);

export interface Place {
  /** La sorte de son effet ; null : elle est vide. */
  readonly sorte: string | null;
  readonly nom: string;
  /** En quatre lettres. */
  readonly bref: string;
  /** Éteint, il laisse passer le son : son nom se barre. */
  readonly allume: boolean;
  /** Posé sur le Mac : il se montre, et ne se règle ni ne se change ici. */
  readonly plugin: boolean;
}
export function placesDe(p: Projet, tranche: number): readonly Place[] {
  return Array.from({ length: PLACES }, (_, i): Place => {
    const e = effetDe(p, tranche, i);
    if (e === null) return { sorte: null, nom: '', bref: '', allume: true, plugin: false };
    const plugin = estUnPlugin(e);
    const [nom, bref] = plugin
      ? [e.plugin?.nom ?? T.plugin, T.pluginBref]
      : (EFFETS_COURTS[e.sorte] ?? [e.sorte, e.sorte.slice(0, 4)]);
    return { sorte: e.sorte, nom, bref, allume: estAllume(p, tranche, i) && !plugin, plugin };
  });
}
/** La première libre, où un + propose d'en poser un ; −1 : la chaîne est pleine. */
export const libreDe = (places: readonly Place[]): number => places.findIndex((x) => x.sorte === null);

// --- Changer la chaîne --------------------------------------------------------------------------------

/** Pose cet effet à cette place, ou la vide ; null : rien ne change, ou c'est un plugin, qui ne se change que sur le Mac. */
export function prendre(p: Projet, tranche: number, place: number, sorte: string | null): Operation | null {
  const e = effetDe(p, tranche, place);
  if (estUnPlugin(e) || sorte === (e?.sorte ?? null)) return null;
  return poser(tranche, place, sorte === null ? null : neuf(tranche, sorte));
}
export function eteindre(p: Projet, tranche: number, place: number): Operation | null {
  const e = effetDe(p, tranche, place);
  if (e === null || estUnPlugin(e)) return null;
  const adresse: Adresse = { tranche, rang: place, id: 'emplacement.actif' };
  return { op: 'regler', adresse, valeur: estAllume(p, tranche, place) ? 0 : 1 };
}
export const emmener = (tranche: number, de: number, vers: number): Operation | null =>
  de === vers || Math.min(de, vers) < 0 || Math.max(de, vers) >= PLACES ? null : deplacer(tranche, de, vers);

// --- Les quatre molettes d'un effet -------------------------------------------------------------------

/** Rien ne joue : de quoi lire ce qu'écrit un dessin, sans le moteur. */
const ARRET: Direct = {
  montre: 0,
  pas: 0,
  niveaux: [],
  baisses: [],
  entendues: [],
  scene: 0,
  suivante: null,
  faites: 0,
  reste: 0,
  doses: {} as Direct['doses'],
  energie: 0,
};
/** Un nombre comme une case l'écrit : celui du dessin, les milliers en K. */
const nombre = (v: number): string =>
  Math.abs(v) >= 1000 ? `${Number((v / 1000).toFixed(1))}K` : String(Number(v.toPrecision(4)));

const LAMPIONS = sansCadre('lampions');
/** Le dessin de cette place : son effet ; vide, la guirlande des huit lampions. */
export function dessinDeLaPlace(p: Projet, tranche: number, place: number): Dessin {
  const page = pageDeLaPlace(p, tranche, place);
  return page === null ? { page: pageDesLampions(tranche, place), dessin: LAMPIONS } : { page };
}
/** Les quatre de l'effet, dans l'ordre et sous les noms de son dessin, avec ce qu'il écrit : la case et lui disent la même
 * chose. Une vitesse, un temps calés sur le morceau se tournent par divisions. Aucune : la place est vide, ou un plugin. */
export function casesDeLEffet(p: Projet, tranche: number, place: number): readonly Case[] {
  const e = effetDe(p, tranche, place);
  const dessine = e === null || estUnPlugin(e) ? undefined : EFFETS_DESSINES[e.sorte];
  if (e === null || dessine === undefined) return [];
  const dessin = dessinDeLaPlace(p, tranche, place);
  const molettes: readonly Molette[] = ECRANS[dessine.ecran]?.FICHE.molettes ?? [];
  const etat = dessin.page.etat(p, ARRET);
  const { v } = etat;
  // Ce que le dessin écrit, quand ce n'est pas la hauteur de ce qu'il trace.
  const nombres = etat['nombres'] as readonly (number | undefined)[] | undefined;
  // Un temps calé, l'écho le dit en fraction de ronde : 3/8.
  const fraction = typeof etat['mot'] === 'string' && etat['mot'] !== '' ? etat['mot'] : undefined;
  const dits = dessin.page.dits?.(p);
  const noms = dessin.page.noms?.(p);
  const nomme = (court: string): IdReglage | null => reglageNomme(`${e.sorte}.${court}`)?.id ?? null;
  const synchro = nomme('synchro');
  const calee = synchro !== null && valeurDe(p, { tranche, rang: place, id: synchro }) === 1;
  return dessine.molettes.map((m, i): Case => {
    const court = typeof m === 'string' ? m : m?.[0];
    if (court === undefined) return null;
    const id = nomme((calee ? { vitesse: 'division', temps: 'temps_pas' }[court] : undefined) ?? court);
    if (id === null) return null;
    const choix = molettes[i]?.choix;
    // Le dessin a moins de noms que le registre, parfois : celui du registre passe d'abord.
    const mot =
      (id === 'echo.temps_pas' ? fraction : undefined) ??
      dits?.[i] ??
      (choixDe(reglage(id)) === null ? undefined : choix?.[v[i] ?? -1]);
    const montre = montrer(
      p,
      { tranche, rang: place, id },
      {
        nom: noms?.[i] ?? molettes[i]?.nom ?? '',
        dessin: surLaMolette(dessin, i),
        // Le hachoir libre montre sa division : la tourner, c'est le caler.
        ...(court === 'division' && synchro !== null ? { avec: { id: synchro, vaut: 1 } } : {}),
      },
    );
    return {
      ...montre,
      dit:
        mot === undefined
          ? calee && id !== nomme(court)
            ? montre.dit
            : nombre(nombres?.[i] ?? v[i] ?? 0)
          : motDuChoix(mot),
    };
  });
}
