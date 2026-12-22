// « Exporter les pistes » : un WAV par piste, dans un dossier que l'app demande. La fenêtre n'envoie jamais
// « exporter » au moteur (mac/app/src/pont/api.ts) : la demande passe par fichiers.exporter, et la suite
// revient à l'atelier, qui annonce la fin. L'atelier n'offre que l'export du morceau, d'où ce fichier.
import { atelier } from '../../etat/atelier.svelte';
import { COQUE } from '../../textes/coque';

export async function exporterLesPistes(): Promise<void> {
  if (!atelier.magasin.pret || atelier.exporte) return;
  atelier.finirEcoute();
  atelier.exporte = true;
  const r = await window.atelier.fichiers.exporter({
    nom: atelier.titre,
    quoi: 1,
    format: 0,
    frequence: 48_000,
    mesures: 0,
  });
  if (r.ok) return;
  atelier.exporte = false;
  if (r.raison !== 'annule') atelier.annoncer(COQUE.fichiers[r.raison], true);
}
