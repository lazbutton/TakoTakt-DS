// Un fichier donné par macOS : un double-clic dans le Finder, un fichier glissé sur l'icône. L'app le garde et prévient ;
// d'ici, on le prend sans jamais dire lequel (principal/recus.ts). Un `.atelier` s'ouvre comme un récent, dans le lieu où
// on l'a laissé ; un `.sds` mène à Importer, sur lui. Les deux interfaces obéissent.
import type { Pont } from '../../pont/api';
import { COQUE } from '../textes/coque';
import { RECUS } from '../textes/recus';
import type { Atelier } from './atelier.svelte';
import type { Import } from './import.svelte';
import type { Lieux } from './lieux.svelte';

export class Reception {
  private pont: Pont | null = null;
  private enCours = false;
  private encore = false;

  constructor(
    private readonly atelier: Atelier,
    private readonly imports: Import,
    private readonly lieux: Lieux,
  ) {}

  /** Après l'atelier. Le fichier qui a lancé l'app attend déjà : on le demande sans être prévenu. */
  brancher(pont: Pont): () => void {
    this.pont = pont;
    const fin = pont.fichiers.suivreRecus(() => void this.recevoir());
    void this.recevoir();
    return () => {
      fin();
      this.pont = null;
    };
  }

  /** Un fichier à la fois : celui qui arrive pendant qu'on demande quoi faire du projet ouvert attend la réponse. */
  async recevoir(): Promise<void> {
    this.encore = true;
    if (this.enCours) return;
    this.enCours = true;
    try {
      while (this.encore) {
        this.encore = false;
        await this.unFichier();
      }
    } finally {
      this.enCours = false;
    }
  }

  private async unFichier(): Promise<void> {
    const f = this.pont?.fichiers;
    const sorte = (await f?.prendreRecu()) ?? null;
    if (f === undefined || sorte === null) return;
    // Un .sds ne prend la place de rien : c'est la reprise qui demandera.
    if (sorte === 'autre') this.atelier.annoncer(RECUS.autre, true);
    else if (sorte === 'sds' || (await this.atelier.peutPartir())) await this.lire(f);
  }

  private async lire(f: Pont['fichiers']): Promise<void> {
    const recu = await f.lireRecu();
    if (!recu.ok) {
      console.warn(`${recu.raison} : ${recu.detail}`);
      this.atelier.annoncer(recu.raison === 'refuse' ? RECUS.autre : COQUE.fichiers[recu.raison], true);
    } else if (recu.sorte === 'sds') {
      this.imports.recevoir(recu.dossier);
      this.montrerImporter();
    } else if (this.atelier.ouvrirLe(recu)) {
      // Ce qui était posé par-dessus le projet d'avant cacherait celui-ci.
      while (this.lieux.feuille !== null) this.lieux.fermer();
    }
  }

  private montrerImporter(): void {
    const { atelier, lieux } = this;
    if (lieux.interface === 'ancienne') return atelier.aller('importer');
    atelier.finirEssai();
    // Venu du départ, on y revient en refermant, comme par son bouton.
    const f = lieux.feuille;
    const duDepart = f?.nom === 'depart' || (f?.nom === 'importer' && f.pour === 'depart');
    lieux.ouvrir('importer', duDepart ? 'depart' : null);
  }
}
