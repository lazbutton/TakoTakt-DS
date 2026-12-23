<script lang="ts">
  // Le vrai cadre et le vrai écran Importer, devant un faux moteur et une fausse carte, dans l'état que
  // montrent les maquettes : pour les comparer à Main.png et à Importer.png. La démo est la vraie (son
  // vidage, mac/contrats/vecteurs/import/) ; les maquettes nomment les sons de ses pistes, dont les
  // réglages ne sont ceux d'aucun préréglage : on les nomme donc ici comme elles.
  import vidage from '../../../../contrats/vecteurs/import/demo.json';
  import sds from '../../../../contrats/vecteurs/import/demo.sds?inline';
  import ecransDeLaDs from '../../../../contrats/vecteurs/apercu/pas.png?inline';
  import Cadre from '../cadre/Cadre.svelte';
  import { importerProjet } from '../../modele';
  import type { DossierSds } from '../../pont/api';
  import { atelier } from '../etat/atelier.svelte';
  import { FauxPont } from '../etat/faux';
  import { cleDe, imports } from '../etat/import.svelte';
  import { magasin } from '../etat/magasin.svelte';
  import { poserBatterie } from './batterie';
  import './etat.svelte';
  import { MACROS, PROJETS, TRANCHES_DEMO } from './donnees';
  import { poserEffets } from './effets';
  import { poserLePas, tenirLaCoupure } from './maquettePas';
  import { poserMixage } from './mixage';
  import { poserModulation } from './modulation';
  import { poserSon } from './son';
  import { poserSonotheque } from './sonotheque';

  let {
    maquette,
  }: {
    maquette: 'Main' | 'Importer' | 'Pas' | 'Motif' | 'Modulation' | 'Batterie' | 'Effets' | 'Mixage' | 'Sonotheque';
  } = $props();

  const octets = Uint8Array.from(atob(sds.slice(sds.indexOf(',') + 1)), (c) => c.charCodeAt(0));
  const SONS = ['Flûte', 'Reese', 'Chœur', 'Caisse'];
  const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const MOIS_DECEMBRE = 11;

  const pont = new FauxPont();
  window.galerie.dire = (lot) => pont.dire(lot);
  const carte: DossierSds = {
    nom: 'R4',
    chemin: '/faux',
    fichiers: PROJETS.map(([nom, , , jour], i) => ({
      nom,
      chemin: i === 0 ? '/faux/demo.sds' : `/faux/${i}.sds`,
      taille: 1,
      modifie: new Date(new Date().getFullYear(), MOIS_DECEMBRE, parseInt(jour), 12, 0, -i).getTime(),
    })),
  };
  pont.ds = {
    ...pont.ds,
    cartes: () => Promise.resolve([carte]),
    importer: (chemin) => {
      const i = carte.fichiers.findIndex((f) => f.chemin === chemin);
      const [nom = '', tempo = '', ton = ''] = PROJETS[i] ?? [];
      const [tonique = '', mode] = ton.split(' ');
      const projet = {
        ...vidage,
        nom,
        tempo: parseInt(tempo),
        tonique: NOTES.indexOf(tonique),
        mode: mode === 'mineur' ? 1 : 0,
        prereglages: SONS,
      };
      return Promise.resolve({ ok: true, projet, sds: octets });
    },
    apercu: () => Promise.resolve({ ok: true, image: ecransDeLaDs }),
  };

  /** Attend que ce qui est en route arrive : les envois du magasin, les réponses du pont. */
  const souffler = (): Promise<void> => new Promise((ok) => setTimeout(ok, 60));

  async function poser(): Promise<void> {
    atelier.brancher(pont);
    imports.brancher(pont);
    magasin.brancher(pont);
    pont.demarrer();
    await atelier.ouvrirImporte(importerProjet({ ...vidage, prereglages: SONS }, octets));
    MACROS.forEach(({ nom, valeur }, rang) => {
      atelier.faire({ op: 'nommer', cible: { quoi: 'macro', tranche: 0, rang }, nom });
      atelier.regler({ tranche: 0, rang, id: 'macro.valeur' }, valeur);
    });
    if (maquette === 'Importer') {
      atelier.aller('importer');
      await souffler();
      for (const f of carte.fichiers.slice(0, 3)) imports.coches.add(cleDe(f));
    } else if (maquette === 'Pas' || maquette === 'Motif') poserLePas(maquette === 'Pas' ? 64 : 16);
    else if (maquette === 'Main') for (const note of [59, 62, 66, 69]) atelier.jeu.jouer(0, note, 100);
    await souffler();
    // La mesure 3, son deuxième pas : l'accord Bm7, et ce que les maquettes montrent de la sortie.
    const db = (diodes: number): number => -48 + (48 * diodes) / 14 + 0.1;
    const niveaux = TRANCHES_DEMO.map(({ niveaux: [ici] }) => [ici, ici] as [number, number]);
    niveaux[5] = [-24, -24];
    niveaux[6] = [-28.8, -28.8];
    niveaux[7] = [db(11), db(10)];
    const place = { mesure: 2, temps: 0, pas: 1, pas_morceau: 33, accord: 1, scene: 0, scene_suivante: 255 };
    // Pas.png : presque au milieu du pas, dans le Refrain.
    if (maquette === 'Pas' || maquette === 'Motif') Object.assign(place, { pas_morceau: 33.45, scene: 2 });
    pont.dire([
      { type: 'position', lecture: 1, ...place, mesure_scene: 2, tempo: 124 },
      { type: 'voix', total: 9, pistes: [4, 1, 3, 1, 0] },
      { type: 'charge', part: 0.09, crete: 0.1, decrochages: 0 },
      {
        type: 'niveaux',
        tranches: niveaux.map(([g, d]) => ({ crete_g: g, crete_d: d, rms_g: g, rms_d: d })),
        futs: [],
        intensite: -200,
        intensite_morceau: -200,
        vraie_crete: -200,
      },
    ]);
    atelier.niveaux.crete = -0.8;
    await souffler();
    if (maquette === 'Pas') tenirLaCoupure();
    if (maquette === 'Modulation') await poserModulation(pont);
    if (maquette === 'Main') await poserSon(pont);
    if (maquette === 'Batterie') await poserBatterie(pont);
    if (maquette === 'Effets') await poserEffets(pont);
    if (maquette === 'Mixage') await poserMixage(pont);
    if (maquette === 'Sonotheque') await poserSonotheque();
    document.documentElement.dataset['posee'] = 'oui';
  }
  void poser();
</script>

<Cadre />
