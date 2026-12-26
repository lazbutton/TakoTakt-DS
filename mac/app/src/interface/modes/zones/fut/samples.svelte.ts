// Des fichiers de son aux fûts, sans écran (S322) : lâchés du Finder sur une ligne (zones/futs/lignes/Depot.svelte), ou
// choisis dans une boîte. Le premier va au fût visé, les suivants aux lignes d'après ; tout ce qui se lit se pose d'une
// annulation, ce qui ne se lit pas se dit et ne change rien.
import { aUnKit, poserUnSample, type Echantillon, type Operation } from '../../../../modele';
import type { SonLu } from '../../../../pont/api';
import { nouveauGeste } from '../../../composants/grille';
import { SampleRefuse, sampleDuFichier, SON_MAX } from '../../../ecrans/batterie/sample';
import { atelier } from '../../../etat/atelier.svelte';
import { futs } from '../../../etat/futs.svelte';
import { FUTS } from '../../../textes/futs';
import { FUTS_SAMPLE as T } from '../../../textes/futs-sample';

const NB = 8;

class Samples {
  /** La ligne où l'on tient des fichiers, et combien ; null : aucune. */
  vise = $state.raw<{ readonly fut: number; readonly nombre: number } | null>(null);
  /** On en décode : un second lâcher attend son tour. */
  private file: Promise<void> = Promise.resolve();

  /** Ces fichiers, à partir de ce fût. */
  poser(fichiers: readonly (File | SonLu)[], depuis: number): Promise<void> {
    const { piste } = atelier;
    return (this.file = this.file.then(() => this.lire(fichiers, depuis, piste)));
  }

  private async lire(fichiers: readonly (File | SonLu)[], depuis: number, tranche: number): Promise<void> {
    const lus: { fut: number; echantillon: Echantillon }[] = [];
    const mots: string[] = [];
    let faute = false;
    for (const [i, f] of fichiers.slice(0, NB - depuis).entries()) {
      const nom = f instanceof File ? f.name : f.nom;
      try {
        // Un fichier énorme ne se lit pas : sa taille suffit à le dire.
        if (f instanceof File && f.size > SON_MAX) throw new SampleRefuse('lourd');
        const octets = f instanceof File ? await f.arrayBuffer() : f.octets.slice().buffer;
        const { echantillon, coupe } = await sampleDuFichier(nom, octets);
        lus.push({ fut: depuis + i, echantillon });
        if (coupe) mots.push(T.coupe(echantillon.nom));
      } catch (e) {
        faute = true;
        mots.push(e instanceof SampleRefuse ? T.refuses[e.raison](nom) : T.nonLu);
      }
    }
    if (fichiers.length > NB - depuis) mots.push(T.deTrop(fichiers.length - NB + depuis));
    const { projet } = atelier;
    // La piste a pu s'en aller pendant qu'on décodait.
    const [premier] = lus;
    if (premier !== undefined && aUnKit(projet, tranche)) {
      const operations = lus.map((x): Operation => poserUnSample(projet, tranche, x.fut, x.echantillon));
      atelier.faire({ op: 'ensemble', nom: 'sample', operations }, nouveauGeste());
      if (atelier.projet !== projet) {
        mots.unshift(lus.length === 1 ? T.joue(FUTS.nom(premier.fut), premier.echantillon.nom) : T.jouent(lus.length));
        if (atelier.piste === tranche) futs.toucher(premier.fut, { entendre: !atelier.joue });
      } else return; // trop lourd : c'est déjà dit
    }
    if (mots.length > 0) atelier.annoncer(mots.join(' '), faute);
  }

  /** « Load a sample… » : une boîte de dialogue, pour le fût choisi et les suivants. */
  async choisir(): Promise<void> {
    const depuis = futs.choisi;
    const r = await atelier.choisirSons();
    if (r === null) return;
    if (r.ok) await this.poser(r.sons, depuis);
    else if (r.raison !== 'annule') atelier.annoncer(r.raison === 'trop_grand' ? T.tropGros : T.nonLu, true);
  }
}

export const samples = new Samples();
