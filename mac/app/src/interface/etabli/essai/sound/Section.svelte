<!-- SOUND, à l'essai (S410) : TONE pour un instrument (l'iris de FILTER 1 et 2, le diapason de BODY), HIT pour un kit
     (la goutte et les ronds du Kick). Le fil des étapes n'a que ses noms : S420 pose le vrai, et retire ce dossier. -->
<script lang="ts">
  import type { IdReglage } from '../../../../gen/registre';
  import type { Adresse } from '../../../../modele';
  import { atelier } from '../../../etat/atelier.svelte';
  import { nomDuSon } from '../../../etat/vues';
  import { pageDe, pageDUnFut } from '../../../pupitre/pages';
  import { ETABLI_ESSAI as T } from '../../../textes/etabli';
  import Brique from '../../Brique.svelte';
  import Lieu from '../../Lieu.svelte';
  import Mot from '../../Mot.svelte';
  import { mesure } from '../../mesure.svelte';
  import type { Place } from '../../places';

  const D_UN_INSTRUMENT: readonly Place[] = [
    { ecrans: [{ id: 'iris', noms: T.filtres }] },
    { ecrans: [{ id: 'diapason', noms: [T.corps] }] },
  ];
  const D_UN_KIT: readonly Place[] = [
    { ecrans: [{ id: 'goutte', noms: [T.frappe] }] },
    { ecrans: [{ id: 'ronds', noms: [T.queue] }] },
  ];
  /** Les huit molettes d'un fût, dans l'ordre des deux dessins. */
  const HUIT = ['accord', 'couleur', 'saturation', 'bruit', 'claque', 'declin', 'largeur', 'espace'] as const;
  const KICK = 0;

  const kit = $derived(atelier.kit);
  const tranche = $derived(atelier.piste);
  const p = $derived(atelier.projet);
  const etapes = $derived(kit ? T.kit : T.instrument);
  const ici = $derived(kit ? T.ici.kit : T.ici.instrument);
  const t = $derived(mesure.pour({ etapes: etapes.length }));
  const court = $derived(t.facon === 'court');

  const a = (id: IdReglage, rang = 0): Adresse => ({ tranche, rang, id });
  const filtre = (quel: number): readonly Adresse[] => {
    const f = quel === 0 ? 'filtre1' : 'filtre2';
    return [a(`${f}.coupure`), a(`${f}.reso`), a(`${f}.saturation`), a('melange.bruit')];
  };
  const corps = $derived([4, 5, 6, 7].map((rang) => a('macro.valeur', rang)));
  const fut = (de: number): readonly Adresse[] => HUIT.slice(de, de + 4).map((n) => a(`fut_huit.${n}`, KICK));
</script>

<Lieu page={kit ? 'essai:hit' : 'essai:tone'} places={kit ? D_UN_KIT : D_UN_INSTRUMENT} etapes={etapes.length}>
  {#snippet gauche()}
    <span class="nom"><Mot texte={nomDuSon(p, tranche)} r={3} k={court ? 1.6 : 2.3 * t.z} /></span>
  {/snippet}
  {#snippet onglets(taille)}
    {#each etapes as nom (nom)}
      <span
        class="onglet"
        role="tab"
        aria-selected={nom === ici}
        style:width="{taille.largeur}px"
        style:height="{taille.hauteur}px"
      >
        <Mot
          texte={nom}
          k={court ? Math.min(1.55, (taille.largeur - 3) / 31) : Math.min(2.4 * t.z, (taille.largeur - 10) / 32)}
          gris={nom === ici ? 15 : 9}
        />
      </span>
    {/each}
  {/snippet}
  {#snippet ecran(e, pose)}
    {#if e.id === 'iris'}
      {const m = $derived(filtre(pose.quel))}
      <Brique
        id="iris"
        page={m[0] === undefined ? null : pageDe(p, m[0])}
        molettes={m}
        largeur={pose.largeur}
        ou={pose.ou}
        plus={{ piste: '' }}
      />
    {:else if e.id === 'diapason'}
      <Brique
        id="diapason"
        page={corps[0] === undefined ? null : pageDe(p, corps[0])}
        molettes={corps}
        largeur={pose.largeur}
        ou={pose.ou}
        plus={{ piste: '' }}
      />
    {:else if e.id === 'goutte'}
      <Brique id="goutte" page={pageDUnFut(tranche, KICK, 0)} molettes={fut(0)} largeur={pose.largeur} ou={pose.ou} />
    {:else if e.id === 'ronds'}
      <Brique id="ronds" page={pageDUnFut(tranche, KICK, 4)} molettes={fut(4)} largeur={pose.largeur} ou={pose.ou} />
    {/if}
  {/snippet}
</Lieu>

<style>
  .nom {
    display: grid;
    place-items: center;
    padding: 0 6px;
  }
  .onglet {
    display: grid;
    place-items: end center;
    box-sizing: border-box;
    padding-bottom: 6px;
    border-radius: var(--etabli-coin);
  }
  .onglet[aria-selected='true'] {
    box-shadow: 0 0 0 2px var(--etabli-vif);
  }
</style>
