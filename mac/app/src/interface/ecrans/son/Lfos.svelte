<script lang="ts">
  // Les quatre LFO, un à la fois : sa forme (le dessin de l'écran Modulation) et ses réglages principaux. Le
  // reste, les fils compris, est dans l'onglet Modulation : la cellule « Vers » y mène.
  import { MODULES, reglage, type IdReglage } from '../../../gen/registre';
  import { LFOS, type IdLfo } from '../../../modele';
  import { Cellule, CelluleLibre, Choix, Module, Rang } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import { SON as T } from '../../textes/son';
  import Dessin from '../modulation/Dessin.svelte';
  import { dessiner, pointsDe } from '../modulation/fils';
  import { colonnesDe, type TempsLfo } from '../modulation/lois';
  import { teteDuLfo } from '../modulation/sources';
  import { LFO_MONTRE } from './faces';
  import { balayage, versDuLfo } from './modulations';
  import { changer, lire, ouEnSont } from './piste';

  interface Props {
    hauteur: number;
    tenu: boolean;
  }
  let { hauteur, tenu }: Props = $props();

  const choisi = $derived(LFO_MONTRE.v);
  const lfo = $derived<IdLfo>(LFOS[choisi] ?? 'lfo1');
  const titre = $derived(MODULES.find((m) => m.module === 'lfo')?.instances[choisi]?.nom ?? lfo);
  const id = (court: string): IdReglage => `${lfo}.${court}` as IdReglage;
  const tranche = $derived(atelier.piste);
  const fils = $derived(atelier.projet.pistes[tranche]?.son.fils ?? []);

  const synchro = $derived(lire(id('synchro')) >= 0.5);
  // Calé sur le tempo, c'est la division qui se règle, sous le nom de la vitesse.
  const rangees = $derived([
    [
      { court: 'forme', legende: undefined as string | undefined },
      synchro ? { court: 'division', legende: reglage(id('vitesse')).nom } : { court: 'vitesse', legende: undefined },
      { court: 'synchro', legende: undefined },
      { court: 'depart', legende: undefined },
    ],
    [
      { court: 'montee', legende: undefined },
      { court: 'phase', legende: undefined },
    ],
  ]);

  const points = $derived(pointsDe(atelier, tranche, lfo));
  const temps = $derived<TempsLfo>({
    synchro,
    division: lire(id('division')),
    vitesse: lire(id('vitesse')),
    depart: lire(id('depart')),
    phase: lire(id('phase')),
    tempo: magasin.position?.tempo || atelier.valeur({ tranche: 255, rang: 0, id: 'morceau.tempo' }),
  });

  const vers = $derived(versDuLfo(fils, lfo, colonnesDe(tranche)));

  const ou = $derived(ouEnSont());
  const tete = $derived(
    teteDuLfo(ou.modulations, choisi + 1, temps, atelier.joue ? (magasin.position?.pas_morceau ?? null) : null),
  );
</script>

<Module titre={T.lfo.titre} teinte="citron" {hauteur} {tenu}>
  {#snippet ecran()}
    <Dessin
      {lfo}
      nom={titre}
      forme={lire(id('forme'))}
      {points}
      {temps}
      mesure={magasin.position?.mesure ?? 0}
      {tete}
      aimant={16}
      crayon={false}
      dessiner={(p, g) => dessiner(atelier, tranche, lfo, p, g)}
    />
  {/snippet}
  {#snippet outils()}
    <Choix
      forme="ecran"
      noms={LFOS.map((_, i) => String(i + 1))}
      {choisi}
      choisir={(i) => (LFO_MONTRE.v = i)}
      etiquette={T.lfo.choisir}
    />
  {/snippet}

  {#each rangees as rangee, r (r)}
    <Rang>
      {#each rangee as c, i (c.court)}
        <Cellule
          id={id(c.court)}
          valeur={lire(id(c.court))}
          changer={changer(id(c.court))}
          legende={c.legende}
          modulation={balayage(fils, id(c.court), lire(id(c.court)), ou)}
          premiere={i === 0}
        />
      {/each}
      {#if r === 1}
        <CelluleLibre
          legende={T.lfo.vers}
          unite={vers?.unite ?? ''}
          place={vers?.place}
          part={2.1}
          onclick={() => (atelier.onglet = 'modulation')}
        >
          {#snippet texte()}
            {#if vers}{vers.but} <span class="quantite">{vers.quantite}</span>{:else}{T.lfo.aucun}{/if}
          {/snippet}
        </CelluleLibre>
      {/if}
    </Rang>
  {/each}
</Module>

<style>
  .quantite {
    color: var(--citron);
  }
</style>
