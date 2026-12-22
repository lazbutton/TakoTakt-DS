<script lang="ts">
  // La colonne : les cinq pistes de la DS, les deux retours et le général, l'import (colonne() des
  // maquettes).
  import { NOMBRES, TRANCHES } from '../../gen/registre';
  import { Icone, Niveau } from '../composants';
  import { atelier } from '../etat/atelier.svelte';
  import { placeDuNiveau, SILENCE } from '../etat/niveaux.svelte';
  import { enDb, nomDuRetour, sEntendent } from '../etat/vues';
  import { CADRE } from '../textes/cadre';
  import CartePiste from './CartePiste.svelte';

  const T = CADRE.pistes;
  const entendues = $derived(sEntendent(atelier.projet));
  const mixage = $derived(atelier.page === 'mixage');
  const importer = $derived(atelier.page === 'importer');
  const niveau = (t: number): number => placeDuNiveau(Math.max(...(atelier.niveaux.tranches[t] ?? [SILENCE])));
</script>

<nav aria-label={T.nom}>
  {#each entendues as entendue, tranche (tranche)}<CartePiste {tranche} {entendue} />{/each}
  <button
    type="button"
    class={['mixage', { ici: mixage }]}
    aria-current={mixage}
    onclick={() => atelier.aller('mixage')}
  >
    {#each [0, 1] as const as r (r)}
      <span class="retour">
        <span class="nom">{TRANCHES[NOMBRES.pistes + r]?.nom}</span>
        <span class="quoi">{nomDuRetour(atelier.projet, r)}</span>
        <span class="diodes">
          <Niveau
            valeurs={[niveau(NOMBRES.pistes + r)]}
            diodes={10}
            longueur={3}
            largeur={6}
            ecart={1.5}
            eteinte={mixage ? 'creux' : 'releve'}
          />
        </span>
      </span>
    {/each}
    <span class="filet"></span>
    <span class="retour general">
      <span class="nom">{T.mixage}</span>
      <span class="quoi">{enDb(atelier.niveaux.crete)}</span>
      <span class="diodes"><Icone nom="droite" taille={14} /></span>
    </span>
  </button>
  <button
    type="button"
    class={['importer', { ici: importer }]}
    aria-current={importer}
    onclick={() => atelier.aller('importer')}
  >
    <Icone nom="console" epaisseur={1.5} /><span>{T.importer}</span>
  </button>
</nav>

<style>
  nav {
    width: 212px;
    flex: none;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 12px 0 0 12px;
  }
  .mixage {
    margin-top: 6px;
    padding: 7px 12px 8px;
    border-radius: 10px;
    display: flex;
    flex-direction: column;
    text-align: left;
    background: var(--panneau);
    box-shadow: inset 0 1px 0 var(--filet);
  }
  .mixage:hover {
    background: color-mix(in srgb, var(--releve) 50%, var(--panneau));
  }
  .retour {
    height: 26px;
    display: flex;
    align-items: center;
    gap: 8px;
    white-space: nowrap;
  }
  .general {
    height: 28px;
  }
  .nom {
    font-size: 13px;
    font-weight: 600;
  }
  .quoi {
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .diodes {
    margin-left: auto;
    color: var(--legende);
  }
  .filet {
    height: 1px;
    margin: 4px 0;
    background: var(--filet);
  }
  .importer {
    margin: auto 0 12px;
    height: 34px;
    padding: 0 12px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--legende);
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
  }
  .importer span {
    color: var(--second);
  }
  .importer:hover {
    background: var(--panneau);
  }
  .mixage.ici,
  .importer.ici {
    background: var(--releve);
    box-shadow: inset 0 0 0 1.5px var(--eteint);
    color: var(--second);
  }
  .importer.ici span {
    color: var(--blanc);
  }
  @media (max-height: 860px) {
    .mixage {
      padding-block: 4px;
    }
    .retour {
      height: 22px;
    }
  }
</style>
