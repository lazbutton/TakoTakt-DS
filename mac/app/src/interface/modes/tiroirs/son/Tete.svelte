<script lang="ts">
  // La tête du tiroir : la piste, son son (précédent, suivant, le choisir, Garder), et « Sculpter » qui le replie. Les
  // pistes n'y sont pas : on les choisit dans la bande, qui reste dessous. Le panneau du son, lui, est sous le tiroir.
  // « Expert » (S213) y ajoute Varier à huit, Croiser, le volet des macros, et DS | ATELIER pour un son de la DS.
  import { aUnSonDs } from '../../../../modele';
  import { Bouton, Segments, nouveauGeste } from '../../../composants/grille';
  import { sonotheque } from '../../../ecrans/sonotheque/sonotheque.svelte';
  import { atelier } from '../../../etat/atelier.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { nomDuSon } from '../../../etat/vues';
  import { CADRE } from '../../../textes/cadre';
  import { COMPO_MACROS } from '../../../textes/compo-macros';
  import { COMPO_SON } from '../../../textes/compo-son';
  import { COMPO_SON_EN_GRAND as T } from '../../../textes/compo-son-en-grand';
  import { SCULPTER } from '../../../textes/sculpter';

  import { macros } from '../../zones/son/macros.svelte';

  let { laPiste }: { laPiste: boolean } = $props();

  const tranche = $derived(atelier.piste);
  const ecoute = $derived(sonotheque.ecoute);
  const nom = $derived(ecoute?.nom ?? nomDuSon(atelier.projet, tranche));
  const vides = $derived(atelier.kit && sonotheque.liste.length === 0);
  /** DS | ATELIER n'a de sens que pour un son que la console sait jouer. */
  const deLaDs = $derived(modes.expert && aUnSonDs(atelier.projet, tranche));
  const cote = $derived(atelier.valeur({ tranche, rang: 0, id: 'piste.cote' }));
  /** Sans le fil du son, c'est ici qu'on apprend que la DS joue la piste. */
  const ditLaDs = $derived(!modes.expert && cote < 0.5);

  // Le son d'origine se lit à part, pour dire si on s'en est écarté.
  const origine = $derived(atelier.projet.pistes[tranche]?.son.origine ?? '');
  $effect(() => {
    if (origine !== '') void sonotheque.fichier(origine);
  });
  const modifie = $derived(laPiste && ecoute === null && sonotheque.modifie(atelier.projet, tranche));

  function ouvrir(pour: 'varier' | 'croiser'): void {
    sonotheque.rendre();
    if (pour === 'varier') sonotheque.encore();
    lieux.ouvrir('sons-complet', pour);
  }
</script>

<div class="tete">
  {#if laPiste}
    <span class="qui"><i aria-hidden="true"></i>{atelier.nomDe(tranche)}</span>
    <Bouton
      icone="gauche"
      etiquette={CADRE.onglets.precedent}
      disabled={vides}
      onclick={() => void sonotheque.voisin(-1)}
    />
    <button
      type="button"
      class="choisi"
      aria-label={SCULPTER.tete.son(nom)}
      title={modifie ? `${nom}, ${SCULPTER.tete.modifie}` : nom}
      onclick={() => lieux.ouvrir('sons')}
    >
      {nom}
    </button>
    <Bouton
      icone="droite"
      etiquette={CADRE.onglets.suivant}
      disabled={vides}
      onclick={() => void sonotheque.voisin(1)}
    />
    {#if modes.expert}
      <Bouton icone="de" onclick={() => ouvrir('varier')}>{CADRE.onglets.varier}</Bouton>
      <Bouton icone="lien" onclick={() => ouvrir('croiser')}>{SCULPTER.tete.croiser}</Bouton>
    {/if}
    <Bouton icone="entrer" onclick={() => sonotheque.garder()}>{CADRE.onglets.garder}</Bouton>
    {#if modes.expert}
      <Bouton
        icone="reglages"
        etiquette={COMPO_MACROS.ouvrirToutes}
        enfonce={macros.montree !== null}
        onclick={() => (macros.montree === null ? macros.ouvrir(0) : macros.fermer())}
      >
        {COMPO_MACROS.titre}
      </Bouton>
    {/if}
    {#if ditLaDs}<span class="ds">{SCULPTER.fil.coteDs}</span>{/if}
  {/if}
  <span class="ressort"></span>
  {#if laPiste && deLaDs}
    <Segments
      forme="pastilles"
      hauteur={30}
      noms={CADRE.onglets.cotes}
      choisi={cote}
      choisir={(i) => atelier.regler({ tranche, rang: 0, id: 'piste.cote' }, i, nouveauGeste())}
      etiquette={CADRE.onglets.cote}
    />
  {/if}
  <Bouton icone="reglages" enfonce etiquette={T.replier} onclick={() => modes.fermerTiroir()}>
    {COMPO_SON.sculpter}
  </Bouton>
</div>

<style>
  .tete {
    flex: none;
    height: 32px;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 14px;
  }
  .qui {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    margin-right: 8px;
    font-size: 14px;
    font-weight: 700;
    white-space: nowrap;
    color: var(--blanc);
  }
  .qui i {
    flex: none;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--piste);
  }
  .choisi {
    width: 150px;
    height: 32px;
    box-sizing: border-box;
    padding: 0 13px;
    border-radius: 9px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-align: left;
    font-size: 13px;
    font-weight: 620;
    background: var(--releve);
    box-shadow: inset 0 1px 0 var(--bord);
    color: var(--texte);
  }
  .choisi:hover {
    background: var(--survol);
  }
  .ds {
    min-width: 0;
    margin-left: 8px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
    font-weight: 600;
    color: var(--citron);
  }
  .ressort {
    flex: 1;
  }
</style>
