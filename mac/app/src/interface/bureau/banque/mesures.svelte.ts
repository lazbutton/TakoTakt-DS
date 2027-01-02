// Ce que dit la ligne d'un son : sa forme et sa durée. Celles des sons de l'app sont dans l'index ; celles des siens se
// mesurent quand on les garde, ou la première fois qu'on les écoute, et restent dans le stockage de l'app.
//
// C'est le moteur qui rend la note, dans un processus à part, comme une impression (PRINT) : rien n'en va au morceau, et ce
// qui joue continue. Il n'a qu'un rendu à la fois, export compris : on mesure donc un son après l'autre, et jamais pendant
// qu'un bras s'imprime.
import { deBase64, type BoucleImprimee, type FichierSon } from '../../../modele';
import type { Entree } from '../../ecrans/sonotheque/catalogue';
import { stockage, type Rangement } from '../../ecrans/sonotheque/miens';
import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { Impressions } from '../../etat/impressions.svelte';
import { magasin } from '../../etat/magasin.svelte';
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

/** Loin de ceux d'etat/serre.svelte.ts, qui pose la même question au moteur. */
let jeton = 0x8090_0000;
/** Cette boucle, décodée par le moteur ; null : il n'est pas là. */
function deplier({ trames, tete, octets }: BoucleImprimee): Promise<Int16Array | null> {
  const mien = jeton++;
  return new Promise((rendre) => {
    const finir = (x: Int16Array | null): void => {
      finEcoute();
      finGuet();
      rendre(x);
    };
    const finEcoute = magasin.entendre((r) => {
      if (r.type === 'sample_deplie' && r.jeton === mien) finir(new Int16Array(r.octets.slice().buffer));
    });
    const finGuet = magasin.auChangement(() => finir(null));
    const demande = { type: 'sample_deplier', jeton: mien, canaux: 2, trames, tete, octets: deBase64(octets) } as const;
    if (!magasin.envoyer(demande)) finir(null);
  });
}

/** La note de ce son, rendue par le moteur ; null : il est occupé, il n'est pas là, ou rien ne sonne. */
async function rendreLaNote(son: FichierSon): Promise<Mesure | null> {
  if (!magasin.pret || atelier.impressions.enCours !== null) return null;
  const projet = laNote(son);
  const boucles: BoucleImprimee[] = [];
  const presse = new Impressions({
    projet: () => projet,
    leNotre: () => true,
    envoyer: (m) => magasin.envoyer(m),
    relire: () => null,
    muets: () => [],
    operer: (o) => void (o.op === 'imprimer' && boucles.push(...(o.imprime?.boucles ?? []))),
    jouerSur: () => undefined,
  });
  const fins = [magasin.entendre(presse.prendre), magasin.auChangement(() => presse.moteurNeuf())];
  try {
    const fin = await presse.imprimer(BRAS);
    const boucle = boucles[0];
    if (!fin.ok || boucle === undefined) return null;
    const x = await deplier(boucle);
    return x === null ? null : mesurer(x);
  } finally {
    for (const f of fins) f();
  }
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
