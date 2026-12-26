<script lang="ts">
  // Les pas des huit fûts, ligne par ligne : la force remplit la case, un roulement la coupe, une chance n'en remplit
  // qu'une part, l'avance la décale, un verrou met un point citron. Ce qu'Energy ajoute ou tait, et un fill, ont leur
  // dessin. Aucun geste ici : ils sont à la surface (zones/grille/Surface.svelte). Chaque ligne se dessine d'un bloc, et
  // chaque case ne change que si elle dit autre chose.
  import { enTeinte } from '../../../../composants/grille';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { futs } from '../../../../etat/futs.svelte';
  import { COMPO_GRILLE } from '../../../../textes/compo-grille';
  import { COMPOSER } from '../../../../textes/composer';
  import { FUTS } from '../../../../textes/futs';
  import { ecriture } from '../../grille/ecriture.svelte';
  import { xDe, yDe } from '../../grille/geometrie';
  import { pose, poseListe } from '../../grille/pose.svelte';
  import { jeuMontre } from '../jeu.svelte';
  import { auMorceau } from '../../../../../modele';
  import { casesDuFut } from './cases';

  const laDisposition = pose(() => ecriture.disposition);
  const d = $derived(laDisposition.v);
  const mesures = pose(() => ecriture.montrees);
  const premiere = pose(() => ecriture.premiere);
  const eteintes = pose(
    () => ecriture.eteintes,
    (a, b) => a.join() === b.join(),
  );
  /** Ce que dure un pas, en ms : une avance se compte en ms. */
  const pasMs = $derived(60000 / Math.max(atelier.valeur(auMorceau('morceau.tempo')), 1) / ecriture.grille.parTemps);

  const lignes = Array.from({ length: 8 }, (_, f) =>
    poseListe(() =>
      casesDuFut(ecriture.grille, f, ecriture.debut, ecriture.disposition.xs.length, pasMs, jeuMontre.du(f)),
    ),
  );

  const parMesure = $derived(d.xs.length / mesures.v);
  const nomDe = (f: number, c: number): string => {
    const pas = (c % parMesure) + 1;
    return mesures.v === 1
      ? COMPOSER.case(FUTS.nom(f), pas)
      : COMPO_GRILLE.case(FUTS.nom(f), premiere.v + Math.floor(c / parMesure) + 1, pas);
  };
</script>

{#each lignes as ligne, f (f)}
  {const tait = $derived(eteintes.v[f] === true)}
  <div
    class={['ligne', { tait, bas: d.ph < 20, serre: d.pw < 14 }]}
    data-ligne-du-fut={f}
    style={enTeinte(futs.teinte(f))}
    style:top="{yDe(d, f)}px"
    style:width="{d.largeur}px"
    style:height="{d.ph}px"
    style:--pw="{d.pw}px"
    style:--rayon="{d.rayon}px"
  >
    {#each ligne.v as x (x.c)}
      <div
        role="button"
        tabindex="-1"
        class={['pad', x.genre, { temps: x.c % d.parTemps === 0, redit: x.redit, allume: x.genre === 'ecrit' }]}
        aria-label={nomDe(f, x.c)}
        aria-pressed={x.genre === 'ecrit'}
        data-genre={x.genre}
        style:left="{xDe(d, x.c)}px"
        onclick={(e) => {
          // La souris passe par la surface ; un clic sans place vient d'un lecteur d'écran.
          if (e.detail === 0) ecriture.basculer({ r: f, c: x.c });
        }}
        onkeydown={() => undefined}
      >
        {#if x.genre !== 'vide'}
          <span
            class={['frappe', { roule: x.coups > 1, peut: x.chance < 1 }]}
            style:--part="{28 + 72 * x.force}%"
            style:--chance={x.chance < 1 ? `${Math.round(x.chance * 100)}%` : undefined}
            style:--taille={x.genre === 'ajoute' || x.genre === 'fill' ? 0.3 + 0.4 * x.force : undefined}
            style:opacity={x.chance < 1 && x.coups > 1 ? 0.35 + 0.65 * x.chance : undefined}
            style:transform={x.decale === 0 ? undefined : `translateX(${Math.round(x.decale * d.pw)}px)`}
          >
            {#if x.genre !== 'retire'}
              {#if x.coups > 1}
                {#each { length: x.coups }, k (k)}<i></i>{/each}
              {:else if x.genre !== 'ecrit'}<b></b>{/if}
              {#if x.verrou && d.ph >= 20}<em></em>{/if}
            {/if}
          </span>
        {/if}
      </div>
    {/each}
  </div>
{/each}

<style>
  .ligne {
    position: absolute;
    left: 0;
    contain: layout;
    --vive: var(--piste);
  }
  .tait {
    --vive: color-mix(in srgb, var(--piste) 20%, var(--eteint));
  }
  .pad {
    position: absolute;
    top: 0;
    width: var(--pw);
    height: 100%;
    border-radius: var(--rayon);
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
    cursor: inherit;
    --o: 1;
  }
  .pad:focus {
    outline: none;
  }
  .temps {
    background: color-mix(in srgb, var(--panneau) 90%, var(--ecran));
  }
  .redit {
    --o: 0.42;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--filet) 60%, var(--ecran));
  }
  .tait .pad {
    --o: 0.45;
  }
  .frappe {
    --fond: color-mix(
      in srgb,
      color-mix(in srgb, var(--vive) var(--part), var(--ecran)) calc(100% * var(--o)),
      var(--ecran)
    );
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 2px;
    border-radius: inherit;
    background: var(--fond);
    box-shadow:
      inset 0 1px 0 color-mix(in srgb, var(--blanc) 32%, var(--fond)),
      inset 0 -2px 0 color-mix(in srgb, var(--nuit) 22%, var(--fond));
  }
  .redit .frappe {
    box-shadow: none;
  }
  /* Un roulement : autant de tranches que de coups. */
  .roule {
    padding: 3px;
    box-sizing: border-box;
    align-items: stretch;
    background: color-mix(in srgb, var(--vive) calc(20% * var(--o)), var(--ecran));
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--vive) calc(35% * var(--o)), var(--ecran));
  }
  i {
    flex: 1 1 0;
    border-radius: 3px;
    background: var(--fond);
  }
  .bas .roule {
    padding: 2px;
    gap: 1px;
  }
  .bas i {
    border-radius: 1px;
  }
  /* Une chance : la case n'est pleine que de sa part. */
  .peut:not(.roule) {
    background: linear-gradient(
      to top,
      var(--fond) var(--chance),
      color-mix(in srgb, var(--vive) calc(20% * var(--o)), var(--ecran)) var(--chance)
    );
    box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--vive) calc(60% * var(--o)), var(--ecran));
  }
  /* Quatre mesures sur un portable : une case fait dix points de large. */
  .serre .frappe {
    gap: 1px;
  }
  .serre .roule {
    padding: 2px 1px;
  }
  .serre i {
    border-radius: 0;
  }
  em {
    position: absolute;
    right: 4px;
    top: 4px;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--citron);
    box-shadow: 0 0 0 1.5px var(--fond);
  }
  .serre em {
    right: 2px;
    top: 3px;
    width: 4px;
    height: 4px;
  }
  /* Ce qu'Energy tait : sa place, vide. */
  .retire .frappe {
    background: var(--ecran);
    box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--vive) 38%, var(--ecran));
  }
  /* Ce qu'elle ajoute, et ce que joue un fill : un petit pad dans la case. */
  .ajoute .frappe,
  .fill .frappe {
    --quoi: var(--vive);
    padding: 0;
    align-items: center;
    background: color-mix(in srgb, var(--quoi) 12%, var(--ecran));
    box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--quoi) 45%, var(--ecran));
  }
  .fill .frappe {
    --quoi: var(--citron);
  }
  .ajoute b,
  .fill b {
    height: calc(100% * var(--taille));
    aspect-ratio: 1;
    max-width: 70%;
    border-radius: 4px;
    background: color-mix(in srgb, var(--quoi) var(--part), var(--ecran));
  }
  .ajoute i,
  .fill i {
    flex: 0 0 auto;
    width: 16%;
    height: 55%;
    background: color-mix(in srgb, var(--quoi) 90%, var(--ecran));
  }
</style>
