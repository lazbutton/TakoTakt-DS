<script lang="ts">
  // La fenêtre devant un faux moteur, avec le morceau des planches de la grille (morceau.ts), dans l'état que déclare
  // une vue (vue.ts) : pour comparer une feuille à sa planche. Le frère de compo/EnVraiCompo.svelte.
  import { auMorceau } from '../../../modele';
  import type { MessageDuMoteur } from '../../../pont/api';
  import { lireUsine } from '../../ecrans/sonotheque/sources';
  import { atelier } from '../../etat/atelier.svelte';
  import { FauxPont } from '../../etat/faux';
  import { futs } from '../../etat/futs.svelte';
  import { imports } from '../../etat/import.svelte';
  import { lieux } from '../../etat/lieux.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import { modes } from '../../etat/modes.svelte';
  import Fenetre from '../../modes/Fenetre.svelte';
  import type { VueGrille } from './types';
  import '../etat.svelte';
  import { morceauDesMaquettes, SONS_DU_MORCEAU, type SonsDuMorceau } from './morceau';

  let { vue }: { vue: VueGrille } = $props();

  const pont = new FauxPont();
  window.galerie.dire = (lot) => pont.dire(lot);
  // Comme la galerie de Compo : un essai y mène la fenêtre (« Expert », une feuille ouverte d'une autre façon).
  window.compo = { atelier, futs, modes, lieux, pont };
  /** Attend que ce qui est en route arrive : les envois du magasin, les réponses du pont. */
  const souffler = (): Promise<void> => new Promise((ok) => setTimeout(ok, 60));

  /** La lecture à ce pas du morceau, comme la dit le moteur. */
  function position(pas: number): MessageDuMoteur {
    const p = Math.floor(pas);
    return {
      type: 'position',
      lecture: 1,
      mesure: Math.floor(p / 16) % 4,
      temps: Math.floor((p % 16) / 4),
      pas: p % 4,
      pas_morceau: pas,
      accord: 0,
      scene: 0,
      scene_suivante: 255,
      mesure_scene: Math.floor(p / 16),
      tempo: 124,
    };
  }

  async function poser(): Promise<void> {
    atelier.brancher(pont);
    imports.brancher(pont);
    magasin.brancher(pont);
    pont.demarrer();
    const lus = await Promise.all(SONS_DU_MORCEAU.map(async (id) => [id, await lireUsine(id)] as const));
    await atelier.ouvrirImporte(morceauDesMaquettes(Object.fromEntries(lus) as SonsDuMorceau));
    // Le dernier geste des planches : le swing du morceau à 51 %. Il y a donc de quoi annuler, et rien à refaire.
    atelier.regler(auMorceau('morceau.swing'), 51);

    const { etat = {}, poser: finir } = vue;
    // D'une vue à l'autre la page reste : Expert revient à ce que dit celle-ci, avant ce qu'il laisserait s'ouvrir.
    modes.mettreExpert(etat.expert ?? false);
    lieux.fermer();
    if (etat.piste !== undefined) lieux.choisirPiste(etat.piste);
    if (etat.accord !== undefined) lieux.choisirAccord(etat.accord);
    lieux.regarder(etat.mesure ?? 0);
    lieux.pasTenu = etat.pasTenu ?? null;
    lieux.manettes = { apc: false, minilab: false, bcr: false, reperes: false, ...etat.manettes };
    if (etat.tiroir !== undefined) modes.ouvrirTiroir(etat.tiroir);
    if (etat.feuille !== undefined) lieux.ouvrir(etat.feuille);
    await souffler();
    const lecture = etat.lecture === undefined ? 8 : etat.lecture;
    if (lecture !== null) pont.dire([position(lecture)]);
    await finir?.({ atelier, lieux, magasin, pont, dire: (lot) => pont.dire(lot), souffler });
    await souffler();
    document.documentElement.dataset['posee'] = 'oui';
  }
  void poser();
</script>

<Fenetre />
