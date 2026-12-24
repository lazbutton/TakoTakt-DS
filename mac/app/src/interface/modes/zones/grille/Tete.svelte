<script lang="ts">
  // L'en-tête de la grille (tete2() des maquettes) : la piste, son son, puis Idées, Doubler et vider.
  import { Bouton, Icone, type NomIcone } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { nomDePiste, nomDuSon } from '../../../etat/vues';
  import type { Genre } from '../../../lieux/composer/grille';
  import { COMPO_GRILLE } from '../../../textes/compo-grille';
  import { COMPOSER } from '../../../textes/composer';
  import { ecriture } from './ecriture.svelte';

  const T = COMPO_GRILLE;
  /** L'icône de chaque sorte de piste. */
  const ICONES_DES_SORTES: Readonly<Record<Genre, NomIcone>> = {
    accords: 'clavier',
    basse: 'vague',
    arpege: 'haut',
    melodie: 'note',
    batterie: 'grille',
  };

  const son = $derived(nomDuSon(atelier.projet, atelier.piste));
  const doubler = $derived.by((): string => {
    const d = ecriture.doublage;
    if (d === null) return COMPOSER.doublerRien;
    return d.quoi === 'motif'
      ? COMPOSER.doublerMotif(d.longueur)
      : COMPOSER.doublerMesure(lieux.mesure + 1, d.vers + 1);
  });
</script>

<div class="tete">
  <span class="tuile"><Icone nom={ICONES_DES_SORTES[ecriture.grille.genre]} taille={17} epaisseur={1.8} /></span>
  <h2>{nomDePiste(atelier.piste)}</h2>
  <button type="button" class="son" aria-label={T.son(son)} title={T.son(son)} onclick={() => lieux.ouvrir('sons')}>
    <span>{son}</span><Icone nom="bas" taille={11} />
  </button>
  <span class="ressort"></span>
  <div class="outils">
    <Bouton icone="de" hauteur={30} corps={12} title={COMPOSER.ideesDit} onclick={() => ecriture.proposer()}>
      {COMPOSER.idees}
    </Bouton>
    <Bouton
      icone="copier"
      hauteur={30}
      corps={12}
      title={doubler}
      disabled={ecriture.doublage === null}
      onclick={() => ecriture.doubler()}
    >
      {COMPOSER.doubler}
    </Bouton>
    <Bouton
      icone="corbeille"
      hauteur={30}
      etiquette={T.vider}
      title={T.vider}
      disabled={ecriture.vide}
      onclick={() => ecriture.vider()}
    />
  </div>
</div>

<style>
  .tete {
    height: 36px;
    flex: none;
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }
  .tuile {
    width: 32px;
    height: 32px;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    background: var(--piste);
    color: var(--encre);
  }
  h2 {
    margin: 0;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 21px;
    font-weight: 730;
    letter-spacing: -0.015em;
    white-space: nowrap;
    color: var(--blanc);
  }
  .son {
    height: 26px;
    min-width: 0;
    max-width: 260px;
    padding: 0 9px 0 11px;
    display: flex;
    align-items: center;
    gap: 5px;
    border-radius: 26px;
    background: color-mix(in srgb, var(--piste) 26%, var(--panneau));
    color: color-mix(in srgb, var(--blanc) 35%, var(--piste));
    font-size: 12px;
    font-weight: 650;
    white-space: nowrap;
  }
  .son:hover {
    background: color-mix(in srgb, var(--piste) 34%, var(--panneau));
  }
  .son span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .ressort {
    flex: 1;
  }
  .outils {
    display: flex;
    gap: 6px;
  }
</style>
