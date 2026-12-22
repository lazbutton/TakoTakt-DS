<script lang="ts">
  // Les trois enveloppes, une à la fois : celle qu'on règle devant, les deux autres derrière.
  import { MODULES, type IdReglage } from '../../../gen/registre';
  import { Cellule, Choix, Module, Rang } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { SON as T } from '../../textes/son';
  import Enveloppe from './Enveloppe.svelte';
  import { ENVELOPPE_MONTREE } from './faces';
  import { balayage } from './modulations';
  import { changer, enveloppeDe, ENVELOPPES, lire, ouEnSont } from './piste';

  interface Props {
    hauteur: number;
    tenu: boolean;
  }
  let { hauteur, tenu }: Props = $props();

  const NOMS = MODULES.find((m) => m.module === 'enveloppe')?.instances.map((i) => i.nom) ?? [...ENVELOPPES];
  const RANGEES = [
    ['delai', 'attaque', 'palier', 'declin'],
    ['maintien', 'relache', 'courbe', 'boucle'],
  ];

  const choisie = $derived(ENVELOPPE_MONTREE.v);
  const prefixe = $derived(ENVELOPPES[choisie] ?? 'env_ampli');
  const id = (court: string): IdReglage => `${prefixe}.${court}` as IdReglage;
  const fils = $derived(atelier.projet.pistes[atelier.piste]?.son.fils ?? []);
  const valeurs = $derived(enveloppeDe(prefixe));
  const derriere = $derived(
    ENVELOPPES.filter((p) => p !== prefixe).map((p) => ({ valeurs: enveloppeDe(p), module: p === 'env_mod' })),
  );

  const ou = $derived(ouEnSont());
</script>

<Module titre={T.enveloppes.titre} {hauteur} {tenu}>
  {#snippet ecran()}
    <Enveloppe {prefixe} {valeurs} {derriere} />
  {/snippet}
  {#snippet outils()}
    <Choix
      forme="ecran"
      noms={NOMS}
      choisi={choisie}
      choisir={(i) => (ENVELOPPE_MONTREE.v = i)}
      etiquette={T.enveloppes.choisir}
    />
  {/snippet}

  {#each RANGEES as rangee, r (r)}
    <Rang>
      {#each rangee as court, i (court)}
        <Cellule
          id={id(court)}
          valeur={lire(id(court))}
          changer={changer(id(court))}
          modulation={balayage(fils, id(court), lire(id(court)), ou)}
          premiere={i === 0}
        />
      {/each}
    </Rang>
  {/each}
</Module>
