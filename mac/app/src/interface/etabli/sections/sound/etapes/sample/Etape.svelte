<!-- SAMPLE (S426) : les ciseaux pour couper le sample du fût choisi, et LOAD pour lui en donner un. Pas de micro : le
     moteur n'a pas d'entrée son. Un fût qui n'en joue pas montre un ruban vide, qui ne se règle pas. -->
<script lang="ts" module>
  import { atelier } from '../../../../../etat/atelier.svelte';
  import { etabli } from '../../../../../etat/etabli.svelte';
  import { futs } from '../../../../../etat/futs.svelte';
  import type { Projet } from '../../../../../../modele';
  import { pageDe, type Page } from '../../../../../pupitre/pages';
  import { ETABLI_KIT as T } from '../../../../../textes/etabli-kit';
  import type { PageDeSection } from '../../../../plan/pages';

  /** Du papier, sans onde : jamais celle de la fiche du dessin, qui n'est d'aucun fût. */
  const VIDE = Array<number>(56).fill(0);
  /** Le ruban du fût choisi : l'onglet, le plan et l'écran montrent le même. */
  export function image(p: Projet, tranche: number): Page | null {
    const page = pageDe(p, { tranche, rang: futs.choisi, id: 'fut_echantillon.debut' });
    return page && { ...page, etat: (q, d) => ({ forme: VIDE, ...page.etat(q, d) }) };
  }
  const leRuban = (p: Projet): Page | null => image(p, atelier.piste);
  const aller = (): void => etabli.passerA('sample');
  export const auPlan: readonly PageDeSection[] = [
    { nom: T.sample, pour: 'kit', rang: 20, aller, brique: leRuban },
    { nom: T.charger, pour: 'kit', rang: 21, aller },
  ];
</script>

<script lang="ts">
  import { dureeDuSample } from '../../../../../ecrans/batterie/sample';
  import Brique from '../../../../Brique.svelte';
  import { margeDe } from '../../../../brique';
  import { court } from '../../../../lettres';
  import Lieu from '../../../../Lieu.svelte';
  import Mot from '../../../../Mot.svelte';
  import type { Place } from '../../../../places';
  import type { Fil } from '../../etapes';
  import { tinter } from '../kit/gestes.svelte';
  import { charger, LES_QUATRE, leSample, type Refus } from './gestes.svelte';

  const fil: Fil = $props();

  const PLACES: readonly Place[] = [
    { ecrans: [{ id: 'ciseaux', noms: [T.couper] }] },
    { ecrans: [{ id: 'charge', noms: [T.charger] }] },
  ];
  /** Le temps qu'elle tire le son à elle, sur l'écran de LOAD : son mot attend. */
  const ELLE = 1300;
  tinter();

  const page = $derived(leRuban(atelier.projet));
  const sample = $derived(leSample());
  const entendu = $derived.by(() => {
    if (sample === null) return '';
    const v = (id: 'debut' | 'fin'): number =>
      atelier.valeur({ tranche: atelier.piste, rang: futs.choisi, id: `fut_echantillon.${id}` });
    return T.joue(court(sample.nom, 12), (dureeDuSample(sample) * (v('fin') - v('debut'))) / 100);
  });

  /** Le refus du dernier fichier, tant qu'on reste sur ce fût. */
  let refus = $state.raw<{ readonly fut: number; readonly quoi: Exclude<Refus, null> } | null>(null);
  let passe = $state(false);
  let fini: ReturnType<typeof setTimeout> | undefined;
  $effect(() => () => clearTimeout(fini));
  const dessous = $derived(refus?.fut === futs.choisi ? T[refus.quoi] : entendu);

  async function prendre(): Promise<void> {
    const [fut, avant] = [futs.choisi, atelier.projet];
    refus = null;
    const quoi = await charger('charge');
    if (quoi !== null) refus = { fut, quoi };
    if (atelier.projet === avant) return;
    passe = true;
    clearTimeout(fini);
    fini = setTimeout(() => (passe = false), ELLE);
  }
</script>

<Lieu page="kit:sample" places={PLACES} {...fil}>
  {#snippet ecran(e, pose)}
    {#if e.id === 'ciseaux'}
      <Brique
        id="ciseaux"
        {page}
        molettes={sample === null ? [] : LES_QUATRE}
        largeur={pose.largeur}
        ou={pose.ou}
        lueur={sample === null ? 0.45 : 1}
      />
    {:else}
      {const k = $derived((pose.largeur - 2 * margeDe(pose.largeur)) / 128)}
      <button type="button" class="charge" aria-label={T.chargerUn} onclick={() => void prendre()}>
        <Brique id="charge" page={null} largeur={pose.largeur} ou={pose.ou} />
        {#if !passe}
          <span class="mot">
            <Mot texte={T.chargerUn} {k} gris={14} cadre />
            <span class="dessous" style:height="{8 * k}px">
              {#if dessous !== ''}<Mot texte={dessous} {k} gris={8} />{/if}
            </span>
          </span>
        {/if}
      </button>
    {/if}
  {/snippet}
</Lieu>

<style>
  .charge {
    position: relative;
    display: block;
    padding: 0;
    cursor: pointer;
  }
  /* Le mot est au milieu de l'écran, ce qu'il en dit juste dessous. */
  .mot {
    position: absolute;
    inset: 0;
    display: grid;
    align-content: center;
    justify-items: center;
    pointer-events: none;
  }
  .dessous {
    position: absolute;
    top: 64%;
  }
</style>
