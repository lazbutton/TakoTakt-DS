// Poser des fichiers de son sur les fûts d'un kit (S322) : lâchés sur une ligne, ou choisis par « Load a sample… ». Le
// premier va au fût visé, les suivants aux lignes d'après, dans l'ordre ; une seule annulation. Le fichier se lit et se
// taille dans ecrans/batterie/sample.ts, et rien n'en reste que sa première minute et son nom.
//
// Un fût qui prend un sample garde son niveau, son pano, ses envois, sa note, sa boucle ; ses huit molettes reviennent au
// repos, et ni claque ni bruit ne s'y ajoutent.
import { NOMBRES } from '../../../../gen/registre';
import {
  aUnKit,
  niveauDuFut,
  placeDuFut,
  prendreUnFut,
  valeurDuNiveau,
  VIDE,
  type Echantillon,
  type Operation,
  type Projet,
  type Reglages,
} from '../../../../modele';
import { decoder, nomDuSample, SampleRefuse, tailler, type Decodeur } from '../../../ecrans/batterie/sample';
import { atelier } from '../../../etat/atelier.svelte';
import { futs } from '../../../etat/futs.svelte';
import { serrerLeFut } from '../../../etat/serre.svelte';
import { FUTS_SAMPLE as T } from '../../../textes/futs-sample';

/** Un fichier à poser : son nom, et de quoi le lire. */
export interface APoser {
  readonly nom: string;
  readonly lire: () => Promise<Uint8Array<ArrayBuffer>>;
}

/** Un fût qui ne joue que son sample. « fut.couches » : ce n'est plus un son de la DS joué tel quel. */
const SAMPLE_SEUL: Reglages = { 'fut.couches': 1, 'fut_echantillon.actif': 1 };

/** Ce fût joue ce sample. Son niveau reste où il est, sauf s'il était tout en bas : on ne l'entendrait pas. */
export function prendreUnSample(p: Projet, tranche: number, f: number, echantillon: Echantillon): Operation {
  const db = niveauDuFut(p.pistes[tranche]?.futs[f]?.reglages ?? VIDE);
  const volume = valeurDuNiveau(SAMPLE_SEUL, Number.isFinite(db) ? db : 0);
  return prendreUnFut(p, tranche, f, {
    nom: echantillon.nom,
    sorte: 'sample',
    de: '',
    ...placeDuFut(p, tranche, f),
    reglages: { ...SAMPLE_SEUL, 'fut_couleur.volume': volume },
    echantillon,
  });
}

export class Samples {
  /** La première ligne que vise ce qu'on tient au-dessus, et combien de fichiers ; null : rien au-dessus. */
  vise = $state.raw<{ readonly fut: number; readonly nombre: number } | null>(null);
  /** On en lit. */
  occupe = $state(false);

  constructor(private readonly decodeur?: Decodeur) {}

  viser(fut: number | null, nombre = 1): void {
    if (fut === null) this.vise = null;
    else if (this.vise?.fut !== fut || this.vise.nombre !== nombre) this.vise = { fut, nombre };
  }

  /** « Load a sample… » : des fichiers du Mac, pour ce fût et les suivants. */
  async charger(fut: number): Promise<void> {
    const lus = await atelier.demanderDesSons();
    if (lus === null) return;
    const fichiers = lus.sons.map(({ nom, octets }) => ({ nom, lire: () => Promise.resolve(octets) }));
    await this.poser(fut, fichiers, lus.laisses);
  }

  /** Pose ces fichiers à partir de ce fût. Celui qui ne se lit pas ne change rien, et le dit ; les autres se posent.
   * « laisses » : ceux qu'on avait choisis en plus. */
  async poser(fut: number, fichiers: readonly APoser[], laisses = 0): Promise<void> {
    const tranche = atelier.piste;
    if (this.occupe || !aUnKit(atelier.projet, tranche)) return;
    const pris = fichiers.slice(0, NOMBRES.futs - fut);
    const mots: { readonly texte: string; readonly erreur: boolean }[] = [];
    const poses: { readonly fut: number; readonly echantillon: Echantillon }[] = [];
    this.occupe = true;
    try {
      for (const [i, fichier] of pris.entries()) {
        const nom = nomDuSample(fichier.nom) || 'Sample';
        try {
          const { son, coupe } = tailler(await decoder(await fichier.lire(), this.decodeur));
          poses.push({ fut: fut + i, echantillon: await serrerLeFut({ nom, ...son }) });
          if (coupe) mots.push({ texte: T.coupe(nom), erreur: false });
        } catch (e) {
          const raison = e instanceof SampleRefuse ? e.raison : 'pas_du_son';
          mots.push({
            texte: { pas_du_son: T.pasDuSon, vide: T.vide, trop_gros: T.tropGros }[raison](nom),
            erreur: true,
          });
        }
      }
    } finally {
      this.occupe = false;
    }
    const deTrop = fichiers.length - pris.length + laisses;
    if (deTrop > 0) mots.push({ texte: T.deTrop(deTrop), erreur: true });
    // Le temps de les lire, la piste a pu s'en aller.
    const avant = atelier.projet;
    if (poses.length > 0 && aUnKit(avant, tranche)) {
      const operations = poses.map((x) => prendreUnSample(avant, tranche, x.fut, x.echantillon));
      atelier.faire({ op: 'ensemble', nom: 'sample', operations });
    }
    for (const m of mots) atelier.annoncer(m.texte, m.erreur);
    const [premier] = poses;
    if (premier === undefined || atelier.projet === avant || atelier.piste !== tranche) return;
    // À l'arrêt, le premier se fait entendre ; en lecture, la boucle les joue.
    futs.toucher(premier.fut, { entendre: !atelier.joue });
  }
}

export const samples = new Samples();
