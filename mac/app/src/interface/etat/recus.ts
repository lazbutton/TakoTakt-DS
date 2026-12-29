// Un fichier donné par macOS : un double-clic dans le Finder, un fichier glissé sur l'icône. L'app le garde et prévient ;
// d'ici, on le prend sans jamais dire lequel (principal/recus.ts). Un `.atelier` s'ouvre comme un récent, dans le lieu où
// on l'a laissé ; un `.sds` mène à Importer, sur lui. Un morceau que la DS envoie par le Wi-Fi y mène aussi.
import type { EtatWifi, Pont } from '../../pont/api';
import { COQUE } from '../textes/coque';
import { RECUS } from '../textes/recus';
import { WIFI } from '../textes/wifi';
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
    this.imports.auWifi = (etat, avant) => void this.duWifi(etat, avant);
    return () => {
      fin();
      this.imports.auWifi = () => undefined;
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
      this.imports.ecran?.ranger();
    }
  }

  /** Une DS envoie son morceau : on le dit, puis on le montre. Celui qui joue garde son écran : on lui dit où c'est. */
  private async duWifi({ arrive, fini }: EtatWifi, avant: EtatWifi): Promise<void> {
    const A = WIFI.annonces;
    const { atelier, imports, lieux } = this;
    const ouvert = imports.ecran?.ouvert() ?? lieux.feuille?.nom === 'importer';
    if (arrive !== null && avant.arrive === null && !(ouvert && imports.source === 'wifi')) {
      atelier.annoncer(A.arrive(arrive.morceau));
    }
    if (fini === null || fini.n === avant.fini?.n) return;
    if (fini.comment !== 'recu') {
      atelier.annoncer(A[fini.comment](fini.morceau), true);
      return;
    }
    await imports.regarderLesRecus(fini.chemin);
    if (atelier.joue && !ouvert) atelier.annoncer(A.recu(fini.morceau));
    else {
      atelier.annoncer('');
      this.montrerImporter();
    }
  }

  private montrerImporter(): void {
    const { atelier, imports, lieux } = this;
    atelier.finirEssai();
    if (imports.ecran !== null) return imports.ecran.montrer();
    // Venu du départ, on y revient en refermant, comme par son bouton.
    const f = lieux.feuille;
    const duDepart = f?.nom === 'depart' || (f?.nom === 'importer' && f.pour === 'depart');
    lieux.ouvrir('importer', duDepart ? 'depart' : null);
  }
}
