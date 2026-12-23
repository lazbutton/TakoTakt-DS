<script lang="ts">
  // Le module d'un LFO : son écran (Dessin), ses réglages en cellules, d'après le registre, et ses formes.
  // Un réglage calé sur le tempo (synchro) montre sa division à la place de sa valeur, sous sa légende.
  import { MODULES, reglage, type IdReglage } from '../../../gen/registre';
  import { LFOS, type IdLfo } from '../../../modele';
  import { Bouton, Cellule, Choix, Menu, Module, nouveauGeste, Rang } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import { MODULATION as T } from '../../textes/modulation';
  import Dessin from './Dessin.svelte';
  import { dessiner, pointsDe } from './fils';
  import { FORME, ordreDesFormes, semer, type TempsLfo } from './lois';
  import Reglette from './Reglette.svelte';
  import { teteDuLfo } from './sources';
  import Trace from './Trace.svelte';
  import { traceDeForme } from './traces';

  interface Props {
    tranche: number;
    /** 1 à 4. */
    numero: number;
    choisirLfo: (numero: number) => void;
    hauteur: number;
  }
  let { tranche, numero, choisirLfo, hauteur }: Props = $props();

  /** Les divisions du cycle où vont les points (0 : libre) : les noms de T.lfo.grilles. */
  const GRILLES = [0, 4, 8, 16, 32];
  let grille = $state(3);
  let menuGrille = $state<HTMLElement | null>(null);
  let crayon = $state(false);

  const duRegistre = MODULES.find((m) => m.module === 'lfo');
  const lfo = $derived<IdLfo>(LFOS[numero - 1] ?? 'lfo1');
  const titre = $derived(duRegistre?.instances[numero - 1]?.nom ?? lfo);
  const id = (court: string): IdReglage => `${lfo}.${court}` as IdReglage;
  const lire = (court: string): number => atelier.valeur({ tranche, rang: 0, id: id(court) });
  const changer =
    (court: string) =>
    (v: number, geste: number): void =>
      atelier.regler({ tranche, rang: 0, id: id(court) }, v, geste);

  /** Les réglages du module, dans l'ordre du registre. */
  const COURTS = duRegistre?.reglages ?? [];
  /** Ceux de la maquette, en cellules. */
  const CELLULES = ['forme', 'vitesse', 'synchro', 'depart', 'montee', 'lissage', 'stereo'];

  const cellules = $derived(
    COURTS.filter((c) => CELLULES.includes(c)).map((court) => {
      const s = reglage(id(court)).synchro;
      // Calé sur le tempo, c'est la division qui se règle, sous le nom de ce qu'elle remplace.
      if (s !== null && atelier.valeur({ tranche, rang: 0, id: s[0] as IdReglage }) >= 0.5) {
        const division = (s[1] ?? '').slice((s[1] ?? '').indexOf('.') + 1);
        return { court: division, legende: reglage(id(court)).nom };
      }
      return { court, legende: undefined };
    }),
  );
  /** Ce que les cellules ne montrent pas, ni à la place d'une autre : une ligne sous elles. */
  const autres = $derived(
    COURTS.filter((c) => !CELLULES.includes(c) && !CELLULES.some((x) => reglage(id(x)).synchro?.[1] === `${lfo}.${c}`)),
  );

  const forme = $derived(lire('forme'));
  const formes = $derived(ordreDesFormes(reglage(id('forme')).choix.length));
  const points = $derived(pointsDe(atelier, tranche, lfo));
  const temps = $derived<TempsLfo>({
    synchro: lire('synchro') >= 0.5,
    division: lire('division'),
    vitesse: lire('vitesse'),
    depart: lire('depart'),
    phase: lire('phase'),
    tempo: magasin.position?.tempo || atelier.valeur({ tranche: 255, rang: 0, id: 'morceau.tempo' }),
  });

  const tete = $derived(
    teteDuLfo(
      atelier.regards.modulations(tranche),
      numero,
      temps,
      atelier.joue ? (magasin.position?.pas_morceau ?? null) : null,
    ),
  );

  /** Passer au dessin ; sans points, il part de la forme qu'on avait : une seule annulation. */
  function choisirForme(f: number): void {
    const adresse = { tranche, rang: 0, id: id('forme') };
    if (f === FORME.dessin && points.length === 0) {
      atelier.faire(
        {
          op: 'ensemble',
          nom: 'dessiner',
          operations: [
            { op: 'regler', adresse, valeur: f },
            { op: 'dessiner', tranche, lfo, points: semer(forme) },
          ],
        },
        nouveauGeste(),
      );
    } else atelier.regler(adresse, f, nouveauGeste());
  }

  function basculerCrayon(): void {
    crayon = !crayon;
    if (crayon && forme !== FORME.dessin) choisirForme(FORME.dessin);
  }
  // Le crayon ne sert qu'au dessin : il se pose quand on quitte le dessin, le LFO ou la piste.
  $effect.pre(() => {
    if (forme !== FORME.dessin) crayon = false;
  });
</script>

<Module {titre} teinte="citron" {hauteur}>
  {#snippet ecran()}
    <Dessin
      {lfo}
      nom={titre}
      {forme}
      {points}
      {temps}
      mesure={magasin.position?.mesure ?? 0}
      {tete}
      aimant={GRILLES[grille] ?? 0}
      {crayon}
      dessiner={(p, g) => dessiner(atelier, tranche, lfo, p, g)}
    />
  {/snippet}
  {#snippet outils()}
    <Choix
      forme="ecran"
      noms={LFOS.map((_, i) => String(i + 1))}
      choisi={numero - 1}
      choisir={(i) => choisirLfo(i + 1)}
      etiquette={T.lfo.choisir}
    />
  {/snippet}

  <div class="module-lfo">
    <Rang>
      {#each cellules as c, i (c.court)}
        <Cellule
          id={id(c.court)}
          valeur={lire(c.court)}
          changer={changer(c.court)}
          legende={c.legende}
          premiere={i === 0}
        />
      {/each}
    </Rang>
    {#if autres.length > 0}
      <div class="autres">
        {#each autres as court (court)}
          <Reglette id={id(court)} valeur={lire(court)} changer={changer(court)} />
        {/each}
      </div>
    {/if}
    <div class="outils">
      <div class="formes">
        {#each formes as f (f)}
          {const nom = $derived(reglage(id('forme')).choix[f] ?? '')}
          <button
            type="button"
            class={{ ici: f === forme }}
            aria-label={T.lfo.forme(nom)}
            aria-pressed={f === forme}
            onclick={() => choisirForme(f)}
          >
            <Trace points={traceDeForme(f)} />
          </button>
        {/each}
      </div>
      <div class="droite">
        <Bouton
          icone="aimant"
          corps={12}
          etiquette="{T.lfo.aimant} : {T.lfo.grilles[grille]}"
          aria-haspopup="listbox"
          onclick={(e) => (menuGrille = e.currentTarget)}
        >
          <span class="texte">{T.lfo.grilles[grille]}</span>
        </Bouton>
        <Bouton icone="crayon" corps={12} enfonce={crayon} etiquette={T.lfo.dessiner} onclick={basculerCrayon}>
          <span class="texte dessiner">{T.lfo.dessiner}</span>
        </Bouton>
      </div>
    </div>
  </div>
</Module>

{#if menuGrille}
  <Menu
    etiquette={T.lfo.aimant}
    options={T.lfo.grilles}
    choisi={grille}
    ancre={menuGrille}
    choisir={(i) => (grille = i)}
    fermer={(rendre) => {
      if (rendre) menuGrille?.focus();
      menuGrille = null;
    }}
  />
{/if}

<style>
  .module-lfo {
    display: flex;
    flex: 1;
    flex-direction: column;
    justify-content: space-between;
    min-height: 0;
    container-type: inline-size;
  }
  .autres {
    display: flex;
    flex-wrap: wrap;
    min-height: 0;
  }
  .outils {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 3px 9px 7px;
  }
  .formes,
  .droite {
    display: flex;
    gap: 5px;
  }
  .formes {
    flex: 1 1 0;
    min-width: 0;
  }
  .formes button {
    flex: 0 1 44px;
    min-width: 0;
    padding: 0;
    height: 30px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 7px;
    background: var(--releve);
    color: var(--second);
  }
  .formes button:hover {
    background: var(--survol);
  }
  .formes button.ici {
    background: color-mix(in srgb, var(--citron) 24%, var(--panneau));
    color: var(--citron);
  }
  @container (max-width: 560px) {
    .formes {
      gap: 3px;
    }
    .formes button {
      flex-basis: 33px;
    }
    .dessiner {
      display: none;
    }
  }
</style>
