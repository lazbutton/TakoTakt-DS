// Le tri des sons à l'oreille : ceux qu'on garde, ceux qu'on jette, et où l'on s'est arrêté. Il est à l'app, pas au
// morceau : dans son stockage, à côté de « Mes sons » (miens.ts). Il ne s'annule pas : « oublier » défait.
//
// Une ligne de la liste est un seul son : sa version poussée a l'état de sa ligne, quel que soit celui des deux qu'on
// nomme. Un son que cette version de l'app n'a pas garde son état, sans compter.
import { atelier } from '../../etat/atelier.svelte';
import { SIMPLE_SONOTHEQUE as T } from '../../textes/simple-sonotheque';
import { entreeDe, type Entree, type EtatDuTri } from './catalogue';
import type { Rangement } from './miens';

export const CLE_TRI = 'tri-des-sons';

type Etats = Readonly<Record<string, EtatDuTri>>;

export interface ComptesDuTri {
  readonly gardes: number;
  readonly jetes: number;
  /** Ni l'un ni l'autre : ceux qu'il reste à entendre. */
  readonly reste: number;
}

const estUnEtat = (v: unknown): v is EtatDuTri => v === 'garde' || v === 'jete';

function lire(r: Rangement): { etats: Etats; ici: string | null } {
  let v: unknown;
  try {
    v = JSON.parse(r.getItem(CLE_TRI) ?? 'null');
  } catch {
    v = null;
  }
  if (typeof v !== 'object' || v === null) return { etats: {}, ici: null };
  const sons: unknown = 'sons' in v ? v.sons : null;
  const etats = typeof sons === 'object' && sons !== null ? Object.entries(sons) : [];
  return {
    etats: Object.fromEntries(etats.filter((x): x is [string, EtatDuTri] => estUnEtat(x[1]))),
    ici: 'ici' in v && typeof v.ici === 'string' ? v.ici : null,
  };
}

export class Tri {
  private etats = $state.raw<Etats>({});
  private arret = $state<string | null>(null);

  constructor(
    private readonly rangement: Rangement,
    private readonly entrees: () => readonly Entree[],
  ) {
    this.relire();
  }

  /** Relit ce qui est rangé : au lancement, et quand un essai en pose. */
  relire(): void {
    const { etats, ici } = lire(this.rangement);
    this.etats = etats;
    this.arret = ici;
  }

  /** L'état d'un son : une ligne de la liste, ou un identifiant (celui de la version poussée vaut celui de sa ligne). */
  etat(son: Entree | string): EtatDuTri | null {
    return this.etats[typeof son === 'string' ? this.ligne(son) : son.son.id] ?? null;
  }
  garder(id: string): void {
    this.mettre(id, 'garde');
  }
  jeter(id: string): void {
    this.mettre(id, 'jete');
  }
  /** Ni gardé ni jeté : il reste à entendre. */
  oublier(id: string): void {
    this.mettre(id, null);
  }

  /** Les comptes de ces sons ; sans rien : de tous, kits compris. Une ligne vaut un son. */
  comptes(sons: readonly Entree[] = this.entrees()): ComptesDuTri {
    const combien = (etat: EtatDuTri | null): number => sons.filter((e) => this.etat(e) === etat).length;
    return { gardes: combien('garde'), jetes: combien('jete'), reste: combien(null) };
  }

  /** Le son où l'on s'est arrêté ; null : on n'a pas commencé. */
  get ici(): string | null {
    return this.arret;
  }
  /** On en est à ce son. */
  noterIci(id: string | null): void {
    this.arret = id === null ? null : this.ligne(id);
    this.ecrire();
  }
  /**
   * Le son par où reprendre dans cette liste : celui où l'on s'est arrêté ; s'il est déjà gardé ou jeté, le suivant qui
   * ne l'est pas, en revenant au début après la fin. null : tout est trié.
   */
  reprise(sons: readonly Entree[]): Entree | null {
    const ici = Math.max(
      0,
      sons.findIndex((e) => e.son.id === this.arret),
    );
    return [...sons.slice(ici), ...sons.slice(0, ici)].find((e) => this.etat(e) === null) ?? null;
  }

  private ligne(id: string): string {
    return entreeDe(this.entrees(), id)?.son.id ?? id;
  }
  private mettre(id: string, etat: EtatDuTri | null): void {
    const ligne = this.ligne(id);
    if ((this.etats[ligne] ?? null) === etat) return;
    const autres = Object.entries(this.etats).filter(([x]) => x !== ligne);
    this.etats = Object.fromEntries(etat === null ? autres : [...autres, [ligne, etat]]);
    this.ecrire();
  }
  private ecrire(): void {
    try {
      this.rangement.setItem(CLE_TRI, JSON.stringify({ sons: this.etats, ici: this.arret }));
    } catch (e) {
      console.warn(`${CLE_TRI} : ${String(e)}`);
      atelier.annoncer(T.annonces.triPlein, true);
    }
  }
}
