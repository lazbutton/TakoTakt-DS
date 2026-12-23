<script lang="ts">
  // Composer, en mode simple (editeur() de outils/maquettes_grille.py) : la grille de la piste choisie, sous la boucle.
  // On y écrit une mesure à la fois ; le panneau de droite règle le pas choisi et le motif.
  import { Bouton, Carte, Icone, Puce, Segments, type NomIcone } from '../../composants/grille';
  import { atelier } from '../../etat/atelier.svelte';
  import { lieux, MESURES } from '../../etat/lieux.svelte';
  import { nomDePiste, nomDuSon } from '../../etat/vues';
  import { COMPOSER } from '../../textes/composer';
  import { composer } from './composer.svelte';
  import Grille from './Grille.svelte';
  import Panneau from './Panneau.svelte';

  const T = COMPOSER;
  /** L'icône de chaque piste (tuile_piste() des maquettes). */
  const ICONES_DES_PISTES: readonly NomIcone[] = ['clavier', 'vague', 'haut', 'note', 'grille'];

  const tranche = $derived(atelier.piste);
  const grille = $derived(composer.grille);
  /** La mesure du motif que redit celle qu'on regarde ; null : c'est la sienne. */
  const reprise = $derived.by((): string | null => {
    const debut = lieux.mesure * grille.colonnes;
    if (debut < grille.longueur) return null;
    const dans = (debut % grille.longueur) / grille.colonnes;
    return Number.isInteger(dans) ? T.reprise(dans + 1) : T.reprises;
  });
  const doubler = $derived.by((): string => {
    const d = composer.doublage;
    if (d === null) return T.doublerRien;
    return d.quoi === 'motif' ? T.doublerMotif(d.longueur) : T.doublerMesure(lieux.mesure + 1, d.vers + 1);
  });
</script>

<Carte souple marge="14px 16px 15px">
  <div class="editeur">
    <div class="tete">
      <span class="tuile"><Icone nom={ICONES_DES_PISTES[tranche] ?? 'grille'} taille={16} epaisseur={1.8} /></span>
      <h2>{nomDePiste(tranche)}</h2>
      <Puce teintee hauteur={24} corps={12}>{nomDuSon(atelier.projet, tranche)}</Puce>
      <span class="ressort"></span>
      {#if reprise !== null}<span class="reprise"><Icone nom="boucle" taille={13} />{reprise}</span>{/if}
      <div class="mesures">
        <span>{T.mesure}</span>
        <Segments
          etiquette={T.mesure}
          noms={Array.from({ length: MESURES }, (_, m) => String(m + 1))}
          choisi={lieux.mesure}
          choisir={(m) => lieux.regarder(m)}
          corps={13}
        />
      </div>
      <div class="outils">
        <Bouton icone="de" hauteur={30} corps={12} title={T.ideesDit} onclick={() => composer.proposer()}>
          {T.idees}
        </Bouton>
        <Bouton
          icone="copier"
          hauteur={30}
          corps={12}
          title={doubler}
          disabled={composer.doublage === null}
          onclick={() => composer.doubler()}
        >
          {T.doubler}
        </Bouton>
        <Bouton
          icone="corbeille"
          hauteur={30}
          etiquette={T.effacer}
          title={T.effacer}
          onclick={() => composer.effacerLaMesure()}
        />
      </div>
    </div>
    <div class="corps"><Grille /><Panneau /></div>
  </div>
</Carte>

<style>
  .editeur {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .tete {
    flex: none;
    display: flex;
    align-items: center;
    gap: 12px;
    height: 34px;
  }
  .tuile {
    width: 30px;
    height: 30px;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 9px;
    background: var(--piste);
    color: var(--encre);
  }
  h2 {
    margin: 0;
    font-size: 19px;
    font-weight: 720;
    letter-spacing: -0.01em;
    color: var(--blanc);
  }
  .ressort {
    flex: 1;
  }
  .reprise {
    display: flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
    font-size: 12px;
    font-weight: 560;
    color: var(--discret);
  }
  .mesures {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    font-weight: 560;
    color: var(--legende);
  }
  .outils {
    display: flex;
    gap: 6px;
  }
  .corps {
    flex: 1;
    min-height: 0;
    display: flex;
    gap: 18px;
  }
</style>
