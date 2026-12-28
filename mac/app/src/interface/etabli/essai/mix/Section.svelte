<!-- MIX, à l'essai (S410) : quatre places, pour juger la page. Une série (TRACKS 1-4, 5-8), un écran seul (SPACE,
     ALL TRACKS), une place partagée (MASTER, ECHO, REVERB). S440 pose la vraie section, et retire ce dossier. -->
<script lang="ts">
  import type { IdReglage } from '../../../../gen/registre';
  import type { Adresse } from '../../../../modele';
  import { atelier } from '../../../etat/atelier.svelte';
  import { pageDe, pageDesPistes, pageDuVolume } from '../../../pupitre/pages';
  import { ETABLI_ESSAI as T } from '../../../textes/etabli';
  import Brique, { type Molette } from '../../Brique.svelte';
  import Lieu from '../../Lieu.svelte';
  import type { Place } from '../../places';

  const ECHO = 5;
  const REVERBE = 6;
  const GENERAL = 7;
  const PLACES: readonly Place[] = [
    { ecrans: [{ id: 'bougies', noms: T.pistes }] },
    { ecrans: [{ id: 'phare', noms: [T.espace] }] },
    { ecrans: [{ id: 'bras-pistes', noms: [T.toutes] }] },
    {
      ecrans: [
        { id: 'plafond', noms: [T.general] },
        { id: 'echo-retour', noms: [T.echo] },
        { id: 'reverbe-retour', noms: [T.reverbe] },
      ],
    },
  ];

  const p = $derived(atelier.projet);
  const tranche = $derived(atelier.piste);
  const a = (id: IdReglage, de = tranche): Adresse => ({ tranche: de, rang: 0, id });

  /** Les quatre pistes d'une page de bougies : leurs volumes. */
  const quatre = (quel: number): readonly (Adresse | null)[] =>
    [0, 1, 2, 3].map((i) => {
      const t = atelier.places[4 * quel + i];
      return t === undefined ? null : a('tranche.volume', t);
    });
  /** La première molette d'ALL TRACKS choisit la piste. */
  const choisir: Molette = {
    choix: true,
    tourner(crans) {
      const l = atelier.places;
      const t = l[Math.min(Math.max(l.indexOf(tranche) + crans, 0), l.length - 1)];
      if (t !== undefined && t !== tranche) atelier.choisirPiste(t);
    },
  };
</script>

<Lieu page="essai:mix" places={PLACES}>
  {#snippet ecran(e, pose)}
    {#if e.id === 'bougies'}
      {const premiere = $derived(atelier.places[4 * pose.quel])}
      <Brique
        id="bougies"
        page={premiere === undefined ? null : pageDuVolume(p, premiere)}
        molettes={quatre(pose.quel)}
        largeur={pose.largeur}
        ou={pose.ou}
      />
    {:else if e.id === 'phare'}
      <Brique
        id="phare"
        page={pageDe(p, a('tranche.pano'))}
        molettes={[a('tranche.pano'), a('tranche.largeur'), a('tranche.envoi_echo'), a('tranche.envoi_reverbe')]}
        largeur={pose.largeur}
        ou={pose.ou}
      />
    {:else if e.id === 'bras-pistes'}
      <Brique
        id="bras-pistes"
        page={pageDesPistes(tranche, -1)}
        molettes={[choisir, a('tranche.volume'), a('tranche.solo'), null]}
        largeur={pose.largeur}
        ou={pose.ou}
      />
    {:else if e.id === 'plafond'}
      <Brique
        id="plafond"
        page={pageDuVolume(p, GENERAL)}
        molettes={[
          a('tranche.volume', GENERAL),
          a('general.plafond', GENERAL),
          a('tranche.volume', ECHO),
          a('tranche.volume', REVERBE),
        ]}
        largeur={pose.largeur}
        ou={pose.ou}
      />
    {:else if e.id === 'echo-retour'}
      <Brique
        id="echo-retour"
        page={pageDe(p, { tranche: ECHO, rang: 0, id: 'echo.temps' })}
        largeur={pose.largeur}
        ou={pose.ou}
      />
    {:else if e.id === 'reverbe-retour'}
      <Brique
        id="reverbe-retour"
        page={pageDe(p, { tranche: REVERBE, rang: 0, id: 'reverbe.taille' })}
        largeur={pose.largeur}
        ou={pose.ou}
      />
    {/if}
  {/snippet}
</Lieu>
