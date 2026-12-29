// SHARE : ce que le pont d'une coque sait faire d'un morceau. Le fichier lui-même, pour le Mac ; un WAV de toutes ses scènes,
// l'une après l'autre ; un WAV par piste, au nom de chacune. Le moteur écrit dans le dossier de l'app, puis la feuille de
// partage du téléphone s'ouvre d'elle-même : refermée, le fichier reste dans le dossier.
import { atelier } from '../../etat/atelier.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { etagere } from '../../etabli/sections/song/etagere.svelte';
import { prendLaConsole } from '../../etabli/sections/song/lois';
import { briques } from '../../etabli/briques.svelte';
import { nomsDesFichiers } from '../../feuilles/exporter/plan';
import { court } from '../../pupitre/ecrans/lettres.js';
import { SONG as T } from '../../textes/bras-song';
import { ICI } from '../ecran.svelte';

export type Quoi = 'morceau' | 'pistes';
class Partage {
  /** Ce qui est en route ; null : rien. */
  private quoi = $state<Quoi | null>(null);
  /** Ce qui en est fait, de 0 à 1 : un morceau repris de la DS se rend à peine plus vite qu'il ne se joue. */
  fait = $state(0);
  get enRoute(): Quoi | null {
    return atelier.exporte ? this.quoi : null;
  }

  leMorceau(): void {
    void etagere.envoyer();
  }
  async leSon(quoi: Quoi): Promise<void> {
    if (atelier.exporte) return;
    // Un morceau qui joue encore des sons de la console la prend pour lui : la musique se tait le temps du rendu.
    const seTait = atelier.joue && etagere.pont() !== null && prendLaConsole(atelier.projet);
    this.quoi = quoi;
    this.fait = 0;
    const finEcoute = magasin.entendre((m) => {
      if (m.type === 'export_avance') this.fait = m.part;
    });
    const parti = await atelier.exporter(quoi, {
      deroule: true,
      ...(quoi === 'pistes' ? { noms: nomsDesFichiers(atelier.projet) } : {}),
    });
    if (!parti) {
      finEcoute();
      return oups();
    }
    if (seTait) briques.passer('pieuvre-chut', { piste: T.musique }, 1.7, ICI);
    else briques.passer('bouteille', { nom: court(atelier.titre) }, 1.9, ICI);
    while (atelier.exporte) await new Promise((ok) => setTimeout(ok, 100));
    finEcoute();
    if (atelier.annonce?.erreur === true) oups();
    else briques.passer('annonce-bravo', { quoi: T.export }, 1.8, ICI);
  }
}
const oups = (): void => void briques.passer('annonce-oups', { quoi: T.rate.exporter }, 1.8, ICI);
export const partage = new Partage();
