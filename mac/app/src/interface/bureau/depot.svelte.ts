// Un fichier de son lâché depuis le Finder sur une ligne de la colonne : le bras le prend en SAMPLE, d'un seul « défaire ».
// Un instrument le joue à la place de son premier oscillateur, à l'octave du bras ; une boucle redevient une mélodie ; un kit
// le donne à son fût choisi (les suivants aux fûts d'après). Ce qu'un fichier devient est à l'iPhone (../bras/fichiers/loi.ts),
// comme pour FILES ; celui-ci n'est dans aucun de ses dossiers, et le morceau l'emporte.
import {
  aUnePiste,
  aUnKit,
  appliquer,
  estUneBoucle,
  sorteDe,
  trancheEnSorte,
  type FichierSon,
  type Operation,
  type Projet,
} from '../../modele';
import { SON_OCTETS_MAX } from '../../pont/api';
import { sortirDeLaBoucle } from '../bras/boucle/loi';
import { fichiers } from '../bras/fichiers/fichiers.svelte';
import { origineDe, SECONDES, sonDuFichier } from '../bras/fichiers/loi';
import { decoder, nomDuSample, SampleRefuse } from '../ecrans/batterie/sample';
import { operationCharger } from '../ecrans/sonotheque/charger';
import { briques } from '../etabli/briques.svelte';
import { avant } from '../etabli/sections/sound/garde.svelte';
import { atelier } from '../etat/atelier.svelte';
import { futs } from '../etat/futs.svelte';
import { serrerLeSon } from '../etat/serre.svelte';
import { samples } from '../modes/zones/futs/samples.svelte';
import { FICHIERS as T } from '../textes/bras-fichiers';
import { ICI } from './dessin';
import { bureau } from './etat.svelte';

export const lireUnFichier = async (x: File): Promise<Uint8Array<ArrayBuffer>> => {
  // Trop gros, il ne se lit même pas.
  if (x.size > SON_OCTETS_MAX) throw new SampleRefuse('trop_gros');
  return new Uint8Array(await x.arrayBuffer());
};
export const estUnVraiKit = (p: Projet, t: number): boolean => aUnKit(p, t) && !estUneBoucle(p, t);

/** Ce que fait ce son sur ce bras, et la tranche où il sera ; null : plus de place pour en refaire un instrument. */
export function prendreEnSample(
  p: Projet,
  t: number,
  son: FichierSon,
): { readonly operation: Operation; readonly vers: number } | null {
  const id = origineDe(`Finder/${son.nom}`);
  if (!estUneBoucle(p, t)) return { operation: operationCharger(p, t, id, son).operation, vers: t };
  const vers = trancheEnSorte(p, t, 'melodie');
  if (vers === null) return null;
  const change = sortirDeLaBoucle(p, t, { op: 'changer_sorte', tranche: t, sorte: 'melodie', son: { id, fichier: son } }); // prettier-ignore
  // Le modèle a pu lui rendre un son d'avant : c'est celui-ci qu'on veut.
  const operations = [change, operationCharger(appliquer(p, change).projet, vers, id, son).operation];
  return { operation: { op: 'ensemble', nom: 'changer_sorte', operations }, vers };
}

class Depot {
  /** Le bras qu'on survole avec un fichier. */
  vise = $state<number | null>(null);
  /** Un fichier se lit : un autre lâché ensuite passe devant. */
  private tour = 0;

  viser(tranche: number | null): void {
    if (this.vise !== tranche) this.vise = tranche;
  }
  async poser(tranche: number, recus: readonly File[]): Promise<void> {
    const [premier] = recus;
    if (premier === undefined || !aUnePiste(atelier.projet, tranche)) return;
    const moi = ++this.tour;
    bureau.choisir(tranche);
    if (estUnVraiKit(atelier.projet, tranche))
      return samples.poser(futs.choisi, recus.map((x) => ({ nom: x.name, lire: () => lireUnFichier(x) }))); // prettier-ignore
    try {
      const sons = await decoder(await lireUnFichier(premier));
      const sorte = sorteDe(atelier.projet, tranche);
      const nom = nomDuSample(premier.name) || 'Sample';
      const lu = sonDuFichier(sons, nom, sorte === null || sorte === 'batterie' ? 'melodie' : sorte);
      const son = await serrerLeSon(lu.son);
      let vers = null as number | null;
      await atelier.enSourdine(tranche, () => {
        // Le temps de le lire, le bras a pu s'en aller, ou changer de type.
        const p = atelier.projet;
        if (moi !== this.tour || !aUnePiste(p, tranche) || sorteDe(p, tranche) !== sorte) return;
        const fait = prendreEnSample(p, tranche, son);
        if (fait === null) return void briques.passer('annonce-oups', { quoi: T.rate.pistes }, 1.8, ICI);
        atelier.faire(fait.operation);
        ({ vers } = fait);
      });
      if (vers === null) return;
      avant.noter(vers);
      if (lu.coupe) briques.passer('annonce-tampon', { quoi: T.coupe(SECONDES) }, 1.4, ICI);
      if (atelier.piste !== tranche && atelier.piste !== vers) return;
      if (vers !== atelier.piste) bureau.choisir(vers);
      if (!atelier.joue) avant.entendre(vers, son.note);
    } catch (e) {
      if (moi === this.tour) fichiers.refuser(e);
    }
  }
}
export const depot = new Depot();
