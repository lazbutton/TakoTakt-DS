// Ce que dit la ligne d'un son : sa forme et sa durée. Celles des sons de l'app sont dans l'index ; celles des siens se
// mesurent quand on les garde, ou la première fois qu'on les écoute, et restent dans le stockage de l'app.
//
// C'est le moteur qui rend la note, à part (../../etat/rendre.ts) : rien n'en va au morceau, et ce qui joue continue. Il n'a
// qu'un rendu à la fois : on mesure un son après l'autre.
import type { FichierSon } from '../../../modele';
import type { Entree } from '../../ecrans/sonotheque/catalogue';
import { stockage, type Rangement } from '../../ecrans/sonotheque/miens';
import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
import { rendreUnBras } from '../../etat/rendre';
import { BRAS, COLONNES_DE_LA_FORME, laNote, mesurer, type Mesure } from './mesurer';

export const CLE_MESURES = 'banque.mesures';
type Faites = Readonly<Record<string, Mesure>>;

const estUneMesure = (v: unknown): v is Mesure =>
  typeof v === 'object' &&
  v !== null &&
  'duree' in v &&
  typeof v.duree === 'number' &&
  'forme' in v &&
  Array.isArray(v.forme) &&
  v.forme.length === COLONNES_DE_LA_FORME &&
  v.forme.every((x) => typeof x === 'number');

/** La note de ce son, rendue par le moteur ; null : il est occupé, il n'est pas là, ou rien ne sonne. */
async function rendreLaNote(son: FichierSon): Promise<Mesure | null> {
  const x = await rendreUnBras(laNote(son), BRAS);
  return x === null ? null : mesurer(x);
}

export class Mesures {
  private faites = $state.raw<Faites>({});
  private file: Promise<void> = Promise.resolve();
  private demandes: readonly string[] = [];

  constructor(
    private readonly rangement: Rangement = stockage(),
    private readonly rendre: (son: FichierSon) => Promise<Mesure | null> = rendreLaNote,
  ) {
    try {
      const v: unknown = JSON.parse(rangement.getItem(CLE_MESURES) ?? '{}');
      if (typeof v === 'object' && v !== null)
        this.faites = Object.fromEntries(Object.entries(v).filter((x): x is [string, Mesure] => estUneMesure(x[1])));
    } catch {
      // Illisible : elles se refont.
    }
  }

  /** Ce que dit la ligne ; null : un son à soi, pas encore mesuré. */
  de(e: Entree, pousse = false): Mesure | null {
    const s = pousse && e.pousse !== null ? e.pousse : e.son;
    return s.mesures === null ? (this.faites[s.id] ?? null) : { duree: s.mesures.duree, forme: s.forme };
  }
  /** Mesure ce son à soi, s'il ne l'est pas : rien d'autre ne l'attend. Un kit n'a pas de ligne. */
  demander(e: Entree): Promise<void> {
    const { id } = e.son;
    if (this.de(e) !== null || e.son.famille === 'kits' || this.demandes.includes(id)) return this.file;
    this.demandes = [...this.demandes, id];
    this.file = this.file.then(async () => {
      try {
        const son = await sonotheque.fichier(id);
        const m = son === null ? null : await this.rendre(son);
        if (m !== null) this.noter({ ...this.faites, [id]: m });
      } catch (erreur) {
        console.warn(`${id} : ${String(erreur)}`);
      } finally {
        this.demandes = this.demandes.filter((x) => x !== id);
      }
    });
    return this.file;
  }
  /** Celles des sons qu'on a effacés s'en vont. */
  ranger(miens: readonly string[]): void {
    const reste = Object.entries(this.faites).filter(([id]) => miens.includes(id));
    if (reste.length < Object.keys(this.faites).length) this.noter(Object.fromEntries(reste));
  }

  private noter(faites: Faites): void {
    this.faites = faites;
    try {
      this.rangement.setItem(CLE_MESURES, JSON.stringify(faites));
    } catch (e) {
      console.warn(`${CLE_MESURES} : ${String(e)}`);
    }
  }
}
export const mesures = new Mesures();
