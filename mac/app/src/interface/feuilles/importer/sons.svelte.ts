// Comment les sons arrivent à l'import, et l'import lui-même quand ils arrivent poussés. Le choix est à l'app, pas au
// projet : il se garde dans son stockage.
import type { Projet } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { imports } from '../../etat/import.svelte';
import { stockage } from '../../ecrans/sonotheque/miens';
import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
import { aPousser, pousser } from './pousses';

export const TELS_QUELS = 0;
export const POUSSES = 1;
const CLE = 'importer.sons';

class SonsDeLImport {
  private readonly rangement = stockage();
  private leChoix = $state(this.rangement.getItem(CLE) === String(POUSSES) ? POUSSES : TELS_QUELS);
  /** Un import à la fois : un second clic pendant qu'on lit les sons ne fait rien. */
  private enCours = false;

  get choix(): number {
    return this.leChoix;
  }
  choisir(rang: number): void {
    this.leChoix = rang === POUSSES ? POUSSES : TELS_QUELS;
    this.rangement.setItem(CLE, String(this.leChoix));
  }

  /** La piste arrivera-t-elle poussée ? */
  seraPousse(p: Projet, tranche: number): boolean {
    return this.choix === POUSSES && aPousser(p, sonotheque.index).some((a) => a.tranche === tranche);
  }

  private preparer(p: Projet): Promise<Projet> {
    return this.choix === POUSSES ? pousser(p, sonotheque.index, (id) => sonotheque.fichier(id)) : Promise.resolve(p);
  }

  /** Ceux qu'on a cochés, sinon celui qu'on regarde. */
  async importer(): Promise<void> {
    await this.seul(async () => {
      const projets = await Promise.all(imports.cibles.map((p) => this.preparer(p)));
      if (await atelier.ouvrirImportes(projets)) imports.coches.clear();
    });
  }
  /** Un double clic : celui-là seul. */
  async importerLe(rang: number): Promise<void> {
    const lu = imports.lireUn(imports.fichiers[rang] ?? null);
    if (lu.etat !== 'lu') return;
    await this.seul(async () => void (await atelier.ouvrirImporte(await this.preparer(lu.projet))));
  }

  private async seul(faire: () => Promise<void>): Promise<void> {
    if (this.enCours) return;
    this.enCours = true;
    try {
      await faire();
    } finally {
      this.enCours = false;
    }
  }
}

export const sonsDeLImport = new SonsDeLImport();
