// Les étoiles et les derniers sons pris : à l'app, pas au morceau, dans son stockage, à côté de « Mes sons ». Ce n'est pas le
// tri à l'oreille (../../ecrans/sonotheque/tri.svelte.ts) : lui change ce que prennent ‹ et ›, une étoile non.
//
// Une ligne de la liste est un seul son : elle se nomme par son identifiant (entree.son.id), version poussée comprise.
import { stockage, type Rangement } from '../../ecrans/sonotheque/miens';

export const [CLE_FAVORIS, CLE_RECENTS] = ['banque.favoris', 'banque.recents'] as const;
/** Combien de sons pris on retient. */
export const RECENTS_MAX = 24;
/** Ce qui nomme un son à soi : effacé, son identifiant peut aller à un autre (miens.ts). */
export const A_MOI = 'miens/';

const sansDoublon = (l: readonly string[]): readonly string[] => [...new Set(l)];

export class Gardes {
  favoris = $state.raw<readonly string[]>([]);
  /** Le dernier pris d'abord. */
  recents = $state.raw<readonly string[]>([]);

  constructor(private readonly rangement: Rangement = stockage()) {
    this.relire();
  }
  relire(): void {
    this.favoris = this.lire(CLE_FAVORIS);
    this.recents = this.lire(CLE_RECENTS).slice(0, RECENTS_MAX);
  }

  estFavori(id: string): boolean {
    return this.favoris.includes(id);
  }
  /** L'étoile s'allume, ou s'éteint. */
  basculer(id: string): void {
    this.favoris = this.estFavori(id) ? this.favoris.filter((x) => x !== id) : [...this.favoris, id];
    this.ecrire(CLE_FAVORIS, this.favoris);
  }
  /** Un son vient d'être pris. */
  noter(id: string): void {
    if (this.recents[0] === id) return;
    this.recents = sansDoublon([id, ...this.recents]).slice(0, RECENTS_MAX);
    this.ecrire(CLE_RECENTS, this.recents);
  }
  /** Les sons à soi qui ne sont plus là s'oublient : le suivant qui prendra leur identifiant n'en hérite pas. */
  ranger(miens: readonly string[]): void {
    const reste = (l: readonly string[]): readonly string[] =>
      l.filter((id) => !id.startsWith(A_MOI) || miens.includes(id));
    const [f, r] = [reste(this.favoris), reste(this.recents)];
    if (f.length < this.favoris.length) this.ecrire(CLE_FAVORIS, (this.favoris = f));
    if (r.length < this.recents.length) this.ecrire(CLE_RECENTS, (this.recents = r));
  }

  private lire(cle: string): readonly string[] {
    try {
      const v: unknown = JSON.parse(this.rangement.getItem(cle) ?? '[]');
      return Array.isArray(v) ? sansDoublon(v.filter((x): x is string => typeof x === 'string')) : [];
    } catch {
      return [];
    }
  }
  private ecrire(cle: string, l: readonly string[]): void {
    try {
      this.rangement.setItem(cle, JSON.stringify(l));
    } catch (e) {
      // Le stockage est plein : elles tiennent jusqu'à la fermeture.
      console.warn(`${cle} : ${String(e)}`);
    }
  }
}
export const gardes = new Gardes();
