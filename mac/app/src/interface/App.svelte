<script lang="ts">
  // TakoTakt Atelier : la fenêtre du socle. Vide, aux teintes des maquettes : la barre du haut, le
  // logo, et la version du moteur une fois qu'il a répondu. Le cadre, les pistes et les écrans sont
  // les fiches suivantes de mac/PLAN.md.
  import type { EtatMoteur } from '../pont/api';
  import { TEXTES } from './textes/textes';

  let moteur: EtatMoteur = $state({ etat: 'attente' });

  $effect(() => {
    void window.atelier.moteur.etat().then((e) => (moteur = e));
    return window.atelier.moteur.suivre((e) => (moteur = e));
  });

  // Le T de TakoTakt : seize pads, ceux du T allumés (logo() des maquettes).
  const pads = Array.from({ length: 16 }, (_, i) => ({
    x: (i % 4) * 5,
    y: Math.floor(i / 4) * 5,
    allume: i < 4 || i % 4 === 1 || i % 4 === 2,
  }));
</script>

<div class="fenetre">
  <header>
    <svg width="20" height="20" viewBox="0 0 19 19" role="img" aria-label={TEXTES.app.nom}>
      {#each pads as p (p.x * 100 + p.y)}
        <rect x={p.x} y={p.y} width="4" height="4" rx="1.1" class={p.allume ? 'allume' : 'eteint'} />
      {/each}
    </svg>
    <span class="nom">{TEXTES.app.nom}</span>
  </header>
  <main>
    <p class={['moteur', { absent: moteur.etat === 'absent' }]} data-etat={moteur.etat}>
      {#if moteur.etat === 'pret'}
        <span class="voyant"></span>
        <span class="version">{TEXTES.moteur.pret(moteur.version)}</span>
        <span class="detail">{TEXTES.moteur.reglages(moteur.reglages)}</span>
      {:else if moteur.etat === 'absent'}
        <span class="voyant"></span>
        <span class="version">{TEXTES.moteur.absent}</span>
      {:else}
        <span class="detail">{TEXTES.moteur.attente}</span>
      {/if}
    </p>
  </main>
</div>

<style>
  .fenetre {
    height: 100%;
    display: flex;
    flex-direction: column;
    background: var(--facade);
  }
  /* La barre du haut des maquettes : 52 px, l'encre la plus noire, les feux de macOS à gauche. */
  header {
    height: 52px;
    flex: none;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0 16px 0 88px;
    background: var(--nuit);
    border-bottom: 1px solid var(--filet);
    -webkit-app-region: drag;
  }
  svg {
    display: block;
    flex: none;
  }
  .allume {
    fill: var(--rose);
  }
  .eteint {
    fill: var(--creux);
  }
  .nom {
    font-size: 15px;
    font-weight: 650;
    white-space: nowrap;
  }
  main {
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .moteur {
    margin: 0;
    height: 34px;
    padding: 0 14px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    gap: 9px;
    background: var(--panneau);
    box-shadow: inset 0 1px 0 var(--filet);
  }
  .voyant {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex: none;
    background: var(--vert);
  }
  .absent .voyant {
    background: var(--rouge);
  }
  .version {
    font-size: 14px;
    font-weight: 620;
  }
  .detail {
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
</style>
