<!--
  SOUND : le fil des étapes, dans l'ordre où le son les traverse, et l'étape où l'on est. Une étape se pose seule
  (etapes/<nom>/Etape.svelte) ; elle reçoit le fil (le nom du son et ses flèches, les onglets, COMPARE, KEEP, VARY) et le
  passe tel quel à son lieu. Celle qui manque dit son nom. Le mode d'emploi : LISEZMOI.md.
-->
<script lang="ts">
  import { atelier } from '../../../etat/atelier.svelte';
  import { etabli } from '../../../etat/etabli.svelte';
  import { ETABLI_SOUND as T, ETAPES_DU_SON } from '../../../textes/etabli-sound';
  import { largeurFin } from '../../lettres';
  import Lieu from '../../Lieu.svelte';
  import { mesure } from '../../mesure.svelte';
  import Mot from '../../Mot.svelte';
  import { tailleDuMot } from '../../toile';
  import { nomCourt } from './ciel';
  import { ETAPES, etapeDe, imageDe, moduleDe, type Fil } from './etapes';
  import { avant } from './garde.svelte';
  import Onglet from './Onglet.svelte';

  const tranche = $derived(atelier.piste);
  /** Ce qu'on entend : le morceau, ou le son qu'on essaie (une étoile sous le doigt, COMPARE tenu). */
  const p = $derived(atelier.essai ?? atelier.projet);
  const etapes = $derived(ETAPES[etabli.sorte]);
  const ici = $derived(etapeDe(etabli.sorte, etabli.etape));
  const Etape = $derived(moduleDe(ici)?.default ?? null);
  const change = $derived(avant.change(tranche));

  const t = $derived(mesure.pour({ etapes: etapes.length }));
  const court = $derived(t.facon === 'court');

  // --- Le nom du son ----------------------------------------------------------------------------------

  /** Une flèche ou un mot : sa cible au moins ; et l'écart entre deux pièces de la ligne. */
  const FLECHE = 44;
  const ECART = 6;
  /** Sur un téléphone, le nom ne prend jamais plus, en points du dessin ; et garde toujours de quoi se reconnaître. */
  const PLACE_DU_NOM = 84;
  const TROIS_LETTRES = 20;
  const k = $derived(court ? 1.6 : 2.3 * t.z);
  /** Ce que laissent au nom, en points du dessin, les trois mots, qu'ils soient là ou non, et sur un téléphone les onglets
   * à 44 points, ailleurs les deux flèches. */
  const place = $derived.by(() => {
    const kDesMots = court ? 1.6 : 2.6 * t.z;
    const mots = [T.comparer, T.garder, T.varier].map((m) => tailleDuMot(m, { k: kDesMots, cadre: true })[0]);
    const ecart = court ? ECART : 2 * ECART;
    const pris = mots.reduce((l, m) => l + Math.max(FLECHE, m) + ecart, 0);
    const autres = court ? etapes.length * (FLECHE + ECART) + 2 * ECART : 2 * (FLECHE + ecart) + 2 * ecart;
    // En fenêtre réduite, les mots passent sous le nom : toute la ligne est à lui.
    const libre = (t.largeur - (t.etroit ? 2 * (FLECHE + ecart) : pris + autres) - 2 * ECART) / k - 2;
    return Math.max(court ? Math.min(libre, PLACE_DU_NOM) : libre, TROIS_LETTRES);
  });
  const nom = $derived.by(() => {
    let n = nomCourt(p, tranche);
    while (n.length > 3 && largeurFin(n, 3) > place) n = n.slice(0, -1).trimEnd();
    return n;
  });
  /** Ce que prend le nom avec ses deux flèches : le lieu en déduit s'il faut les ôter. */
  const pleine = $derived(Math.max(FLECHE, (largeurFin(nom, 3) + 2) * k + 2 * ECART) + 2 * (FLECHE + ECART));

  /** Le nom du son mène à tous les noms ; un kit a les siens à sa première étape. */
  function tous(): void {
    etabli.passerA(etapes[0] ?? 'pick');
    if (!atelier.kit) etabli.ouvrir('sons');
  }

  // --- COMPARE se tient -----------------------------------------------------------------------------------

  function tenir(e: PointerEvent): void {
    if (e.button !== 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    avant.comparer(true);
  }
  const lacher = (): void => avant.comparer(false);
</script>

{#snippet gauche({ serre }: { serre: boolean })}
  <div class={['nom-du-son', { court }]}>
    {#if !serre}
      <button type="button" class="fleche" aria-label={T.dire.avant} onclick={() => void avant.voisin(-1)}>
        <Mot texte="<" r={2} k={court ? 1.7 : 2.2 * t.z} gris={8} />
      </button>
    {/if}
    <button type="button" class="nom" aria-label={T.dire.tous(nom)} data-son={nom} onclick={tous}>
      <Mot texte={nom} r={3} {k} />
    </button>
    {#if !serre}
      <button type="button" class="fleche" aria-label={T.dire.apres} onclick={() => void avant.voisin(1)}>
        <Mot texte=">" r={2} k={court ? 1.7 : 2.2 * t.z} gris={8} />
      </button>
    {/if}
  </div>
{/snippet}

{#snippet onglets({ largeur, hauteur }: { largeur: number; hauteur: number })}
  {#each etapes as e (e)}
    {const touche = $derived(!avant.compare && avant.touche(e, tranche))}
    <Onglet
      nom={ETAPES_DU_SON[e]}
      dire={touche ? T.dire.touche(ETAPES_DU_SON[e]) : ETAPES_DU_SON[e]}
      etape={e}
      page={imageDe(e, p, tranche)}
      projet={p}
      ici={e === ici}
      {touche}
      {largeur}
      {hauteur}
      k={court ? Math.min(1.55, (largeur - 3) / 31) : Math.min(2.4 * t.z, (largeur - 10) / 32)}
      z={t.z}
      choisir={() => etabli.passerA(e)}
    />
  {/each}
{/snippet}

{#snippet droite()}
  <div class={['mots', { court }]}>
    {#if change}
      <button
        type="button"
        aria-label={T.dire.comparer}
        aria-pressed={avant.compare}
        onpointerdown={tenir}
        onpointerup={lacher}
        onpointercancel={lacher}
        onlostpointercapture={lacher}
      >
        <Mot texte={T.comparer} k={court ? 1.6 : 2.6 * t.z} gris={avant.compare ? 15 : 10} cadre />
      </button>
      <button type="button" aria-label={T.dire.garder} onclick={() => avant.garder()}>
        <Mot texte={T.garder} k={court ? 1.6 : 2.6 * t.z} cadre />
      </button>
    {/if}
    <button type="button" aria-label={T.dire.varier} onclick={() => void avant.varier()}>
      <Mot texte={T.varier} k={court ? 1.6 : 2.6 * t.z} gris={12} cadre propose />
    </button>
  </div>
{/snippet}

{const fil: Fil = $derived({ gauche, onglets, droite, etapes: etapes.length, pleine })}
{#if atelier.places.length === 0}
  <Lieu page="sound" places={[]} manque={T.sansPiste} />
{:else if Etape !== null}
  <Etape {...fil} />
{:else}
  <Lieu page="{etabli.sorte}:{ici}" places={[]} manque={ETAPES_DU_SON[ici]} {...fil} />
{/if}

<style>
  .nom-du-son,
  .mots {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .court {
    gap: 6px;
  }
  button {
    flex: none;
    display: grid;
    place-items: center;
    min-width: 44px;
    height: 44px;
  }
  .nom {
    padding: 0 6px;
  }
  .fleche:hover,
  .nom:hover,
  .mots button:hover {
    filter: brightness(1.5);
  }
  /* COMPARE se tient : le doigt ne fait rien d'autre. */
  .mots button {
    touch-action: none;
  }
</style>
