// FROM THE DS : des morceaux de la DS, choisis dans le sélecteur du téléphone (un ou plusieurs .sds, et les .son du Lab
// qu'ils nomment, choisis avec eux). Le moteur les relit ; un seul s'ouvre et s'enregistrera tout seul, plusieurs vont chacun
// dans le dossier, et le premier s'ouvre.
import { ErreurProjet, importerProjet, type Projet } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { briques } from '../../etabli/briques.svelte';
import { COQUE } from '../../textes/coque';
import { SONG as T } from '../../textes/bras-song';
import { ICI } from '../ecran.svelte';

const oups = (dit: string): false => {
  atelier.annoncer(dit, true);
  briques.passer('annonce-oups', { quoi: T.rate.ouvrir }, 1.8, ICI);
  return false;
};
let enCours = false;
/** Vrai : un morceau de la DS est ouvert. */
export async function reprendreDeLaDs(): Promise<boolean> {
  if (enCours) return false;
  enCours = true;
  try {
    const { ds } = window.atelier;
    const r = await ds.choisirDossier();
    if (!r.ok) return r.raison === 'annule' ? false : oups(COQUE.fichiers[r.raison]);
    if (r.dossier.fichiers.length === 0) return oups(COQUE.fichiers.illisible);
    const projets: Projet[] = [];
    let pourquoi: string = COQUE.fichiers.illisible;
    for (const f of r.dossier.fichiers) {
      const lu = await ds.importer(f.chemin);
      try {
        if (lu.ok) projets.push(importerProjet(lu.projet, lu.sds, lu.sons));
        else pourquoi = COQUE.fichiers[lu.raison];
      } catch (e) {
        if (!(e instanceof ErreurProjet)) throw e;
        console.warn(`${f.nom} : ${e.message}`);
      }
    }
    // Un seul de travers n'empêche pas les autres.
    if (projets.length === 0) return oups(pourquoi);
    return await atelier.ouvrirImportes(projets);
  } finally {
    enCours = false;
  }
}
