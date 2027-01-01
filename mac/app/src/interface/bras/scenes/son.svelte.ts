// Le son d'un bras dans une scène (S732) : ce que la scène retient, ce qu'on y entend, et ce qu'y écrit un doigt. Une
// scène ne retient que ce qui se verrouille (l'opération « retenir ») ; le reste vient du bras. La feuille « scene-son »
// (feuilles/scene-son/) le montre.
import { reglage } from '../../../gen/registre';
import {
  appliquer,
  aUnKit,
  ecrireCible,
  joueLEntree,
  joueUneMachine,
  lireCible,
  valeurDe,
  type Adresse,
  type Operation,
  type Projet,
} from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { futs } from '../../etat/futs.svelte';
import { SCENES as T } from '../../textes/bras-scenes';
import { placesDe } from '../sound/chaine';
import type { DessinDuHaut } from '../page';
import { casesDe, deSonFichier, groupesDe, type IdGroupe, type Lieu } from '../sound/groupes';
import { enHaut } from '../sound/haut';
import { montrer, type Montre } from '../sound/montre';
import { ecrite } from './ecrire.svelte';

/** Ce que cette scène retient de cette piste : la cible, sa valeur. */
export const retenusDe = (p: Projet, scene: number, tranche: number): Readonly<Record<string, number>> =>
  (p.morceau.scenes[scene]?.sons?.[tranche] ?? {}) as Readonly<Record<string, number>>;
export const retient = (p: Projet, scene: number, tranche: number): boolean =>
  Object.keys(retenusDe(p, scene, tranche)).length > 0;

let faits: { readonly de: Projet; readonly cle: string; readonly vers: Projet } | null = null;
/** Le morceau où le son de cette piste est celui qu'on entend dans cette scène. À regarder, jamais à écrire. */
export function entenduEnScene(p: Projet, scene: number, tranche: number): Projet {
  const cle = `${scene} ${tranche}`;
  if (faits?.de === p && faits.cle === cle) return faits.vers;
  const operations = Object.entries(retenusDe(p, scene, tranche)).map(([cible, valeur]): Operation => {
    const { id, rang } = lireCible(cible);
    return { op: 'regler', adresse: { tranche, rang, id: id as Adresse['id'] }, valeur };
  });
  let vers = p;
  try {
    if (operations.length > 0) vers = appliquer(p, { op: 'ensemble', nom: 'scene', operations }).projet;
  } catch {
    // Une cible qui ne vise plus rien (un effet parti) : le son du bras, tel quel.
  }
  faits = { de: p, cle, vers };
  return vers;
}

/** Le dessin du haut d'une case, tel que la scène entend le bras : ceux de la feuille, ou « k » et « t ». */
export function dessinEnScene(m: Montre, k = ecrite.scene, t = atelier.piste): DessinDuHaut {
  const q = (p: Projet): Projet => entenduEnScene(p, k, t);
  const page = enHaut(m.dessin);
  const { noms, dits } = page;
  return {
    ...page,
    cle: `${page.cle} scene ${k}`,
    etat: (p, d) => page.etat(q(p), d),
    ...(noms === undefined ? {} : { noms: (p: Projet) => noms(q(p)) }),
    ...(dits === undefined ? {} : { dits: (p: Projet) => dits(q(p)) }),
  };
}

/** Ce qu'une case écrirait au bras, écrit dans la scène. Revenu à la valeur du bras, un réglage qu'elle n'avait pas
 * encore ne s'y écrit pas. « avant » : le morceau tel qu'il était quand le doigt s'est posé. */
function enRetenirs(o: Operation, scene: number, tranche: number, avant: Projet): Operation[] {
  if (o.op === 'ensemble') return o.operations.flatMap((x) => enRetenirs(x, scene, tranche, avant));
  if (o.op !== 'regler' || !reglage(o.adresse.id).seVerrouille) return [];
  const cible = ecrireCible(o.adresse.id, o.adresse.rang);
  const deja = cible in retenusDe(avant, scene, tranche);
  const valeur = o.valeur ?? reglage(o.adresse.id).defaut;
  const rendu = !deja && valeur === valeurDe(avant, o.adresse);
  return [{ op: 'retenir', scene, tranche, cible, valeur: rendu ? null : valeur }];
}

/** Écrit dans cette scène ce que veut une case, d'après la photo « depart ». */
export function ecrireEnScene(o: Operation, depart: Montre, numero?: number): void {
  const operations = enRetenirs(o, ecrite.scene, atelier.piste, depart.projet);
  // Le projet de la photo portait la scène : ce qu'elle retenait alors s'y lit déjà.
  if (operations.length > 0) atelier.faire({ op: 'ensemble', nom: 'scene', operations }, numero);
}

export interface GroupeDeScene {
  readonly id: IdGroupe | 'mix';
  readonly nom: string;
  readonly pages: number;
}
const MIX = ['tranche.volume', 'tranche.pano', 'tranche.envoi_echo', 'tranche.envoi_reverbe'] as const;
const effets = (p: Projet, tranche: number): readonly number[] =>
  placesDe(p, tranche).flatMap((q, i) => (q.sorte !== null && !q.plugin ? [i] : []));
/** Ce qu'une scène peut changer de ce bras : les groupes de SOUND, et son niveau. */
export function groupesDeScene(p: Projet, tranche: number): readonly GroupeDeScene[] {
  const fichier = deSonFichier(p, tranche, futs.choisi);
  const fx = effets(p, tranche).length;
  const siens = groupesDe(aUnKit(p, tranche), fichier, joueUneMachine(p, tranche), joueLEntree(p, tranche)).flatMap(
    (g): GroupeDeScene[] => {
      if (g.id === 'kit' || g.id === 'machine') return [];
      if (g.id === 'fx') return fx === 0 ? [] : [{ id: g.id, nom: g.nom, pages: fx }];
      return [{ id: g.id, nom: g.nom, pages: g.pages }];
    },
  );
  return [...siens, { id: 'mix', nom: T.niveau, pages: 1 }];
}

class SonDeScene {
  private choisi = $state.raw<GroupeDeScene['id']>('mix');
  private pages = $state.raw<Readonly<Record<string, number>>>({});

  groupe(p: Projet, tranche: number): GroupeDeScene {
    const l = groupesDeScene(p, tranche);
    return l.find((g) => g.id === this.choisi) ?? l[0] ?? { id: 'mix', nom: T.niveau, pages: 1 };
  }
  page(g: GroupeDeScene): number {
    return Math.min(this.pages[g.id] ?? 0, g.pages - 1);
  }
  /** Va à ce groupe ; on y est déjà : sa page suivante. */
  aller(g: GroupeDeScene, ici: boolean): void {
    if (ici) this.pages = { ...this.pages, [g.id]: (this.page(g) + 1) % g.pages };
    this.choisi = g.id;
  }
  /** Les cases qu'on règle, sur le morceau tel que la scène l'entend. Ce qu'une scène ne peut pas tenir est éteint. */
  cases(p: Projet, tranche: number): readonly (Montre | null)[] {
    const q = entenduEnScene(p, ecrite.scene, tranche);
    const g = this.groupe(q, tranche);
    const l: readonly (Montre | null)[] =
      g.id === 'mix' ? MIX.map((id) => montrer(q, { tranche, rang: 0, id })) : casesDe(q, this.lieu(q, tranche, g));
    return l.map((c) => (c === null || reglage(c.adresse.id).seVerrouille ? c : { ...c, vain: true }));
  }
  private lieu(p: Projet, tranche: number, g: GroupeDeScene): Lieu {
    const place = g.id === 'fx' ? (effets(p, tranche)[this.page(g)] ?? 0) : 0;
    return { tranche, groupe: g.id as IdGroupe, page: g.id === 'fx' ? 0 : this.page(g), fut: futs.choisi, place };
  }
}
export const sonDeScene = new SonDeScene();
