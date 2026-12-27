<script lang="ts">
  // La quatrième rangée : une enveloppe (Mod, filtre, volume) ou le suiveur, au choix du menu de son écran. La
  // planche ne dessine pas la courbe de l'attaque : elle est en glissière sur l'écran, au survol ou au clavier.
  import type { IdReglage } from '../../../../../../../gen/registre';
  import { Bouton, Glissiere, Menu } from '../../../../../../composants/grille';
  import { choixDEcoute } from '../../../../../../ecrans/modulation/ecoute';
  import { atelier } from '../../../../../../etat/atelier.svelte';
  import { MOUVEMENT as T } from '../../../../../../textes/sculpter-mouvement';
  import Enveloppe from '../../dessins/Enveloppe.svelte';
  import Rangee from '../../Rangee.svelte';
  import type { UnReglage } from '../../reglages';
  import EcranSuiveur from './EcranSuiveur.svelte';
  import { MONTREES, placesDe, type Montree } from './mouvement';

  interface Props {
    montree: Montree;
    /** Un kit n'a que le suiveur : rien à choisir. */
    choisir?: ((m: Montree) => void) | undefined;
  }
  let { montree, choisir }: Props = $props();

  let menu = $state<HTMLElement | null>(null);

  const tranche = $derived(atelier.piste);
  const fils = $derived(atelier.projet.pistes[tranche]?.son.fils ?? []);
  const id = (court: string): IdReglage => `${montree}.${court}` as IdReglage;

  const COURTS: Readonly<Record<Montree, readonly string[]>> = {
    env_mod: ['delai', 'attaque', 'palier', 'declin', 'maintien', 'relache', 'courbe', 'boucle'],
    env_filtre: ['delai', 'attaque', 'palier', 'declin', 'maintien', 'relache', 'courbe', 'boucle'],
    env_ampli: ['delai', 'attaque', 'palier', 'declin', 'maintien', 'relache', 'courbe', 'boucle'],
    suiveur: ['source', 'attaque', 'tient', 'relache', 'seuil'],
  };
  // La planche écrit « Maintien » en entier ; le registre l'abrège.
  const reglages = $derived<UnReglage[]>(
    COURTS[montree].map((c) => ({
      id: id(c),
      ...(c === 'maintien' ? { nom: T.enveloppe.maintien } : {}),
      ...(c === 'source'
        ? choixDEcoute(atelier.projet, atelier.valeur({ tranche, rang: 0, id: 'suiveur.source' }))
        : {}),
    })),
  );

  // Le voyant : ce qui sert. L'enveloppe du volume sert toujours ; celle du filtre aussi quand son « Env. » pousse.
  const sert = $derived(
    montree === 'env_ampli' ||
      placesDe(fils, montree).length > 0 ||
      (montree === 'env_filtre' && atelier.valeur({ tranche, rang: 0, id: 'filtre1.env' }) !== 0),
  );
  const courbeAttaque = $derived(montree === 'suiveur' ? null : id('courbe_attaque'));
</script>

<Rangee
  nom={T.enveloppe.noms[montree]}
  note={T.enveloppe.notes[montree]}
  {reglages}
  large={172}
  tete={84}
  cellule={87}
  allume={sert}
  source={montree}
>
  {#snippet ecran(l: number, h: number)}
    <div class="ecran">
      {#if montree === 'suiveur'}
        <EcranSuiveur {l} {h} />
      {:else}
        <Enveloppe {l} {h} prefixe={montree} teinte="citron" />
      {/if}
      {#if choisir}
        <span class="autre">
          <Bouton
            hauteur={22}
            corps={10}
            etiquette={T.enveloppe.autre}
            aria-haspopup="listbox"
            onclick={(e) => (menu = e.currentTarget as HTMLElement)}
          >
            {T.enveloppe.noms[montree]}
          </Bouton>
        </span>
      {/if}
      {#if courbeAttaque}
        <span class="attaque">
          <span class="legende">{T.enveloppe.courbeAttaque}</span>
          <Glissiere
            id={courbeAttaque}
            valeur={atelier.valeur({ tranche, rang: 0, id: courbeAttaque })}
            changer={(v, g) => atelier.regler({ tranche, rang: 0, id: courbeAttaque }, v, g)}
            largeur={56}
            hauteur={16}
            centre
          />
        </span>
      {/if}
    </div>
  {/snippet}
</Rangee>

{#if menu && choisir}
  <Menu
    etiquette={T.enveloppe.autre}
    options={T.enveloppe.menu}
    choisi={MONTREES.indexOf(montree)}
    ancre={menu}
    choisir={(i) => choisir(MONTREES[i] ?? 'env_mod')}
    fermer={(rendre) => {
      if (rendre) menu?.focus();
      menu = null;
    }}
  />
{/if}

<style>
  .ecran {
    position: absolute;
    inset: 0;
  }
  .autre {
    position: absolute;
    z-index: 2;
    top: 3px;
    right: 3px;
    opacity: 0.85;
  }
  .attaque {
    position: absolute;
    top: 30px;
    right: 4px;
    display: flex;
    align-items: center;
    gap: 4px;
    opacity: 0;
    font-size: 9px;
    color: var(--discret);
  }
  .ecran:hover .attaque,
  .attaque:focus-within {
    opacity: 1;
  }
  /* L'écran bas, la glissière tombe sur les points « Maintien » et « Relâche » : ils passent devant, et elle
     s'efface quand on en tient un. Le choix de l'enveloppe, lui, reste devant tout. */
  .ecran :global([role='group'] > [role='slider']) {
    z-index: 1;
  }
  .ecran:has(:global([role='group'] > [role='slider']:is(:hover, :active))) .attaque {
    opacity: 0;
  }
</style>
