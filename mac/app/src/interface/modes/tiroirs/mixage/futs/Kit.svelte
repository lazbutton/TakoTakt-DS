<script lang="ts">
  // Le kit entier, au bout de ses fûts : Glue (une seule quantité, un Compresseur au bout de sa chaîne : modele/futs/
  // effets.ts), Drive (la troisième des huit macros du kit), son fader et ses niveaux.
  import { ecrire, reglage } from '../../../../../gen/registre';
  import { colleDuKit, coller } from '../../../../../modele';
  import { enTeinte } from '../../../../composants/grille';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { lieux } from '../../../../etat/lieux.svelte';
  import { placeDuNiveau, SILENCE } from '../../../../etat/niveaux.svelte';
  import { FUTS_MIXAGE as T } from '../../../../textes/futs-mixage';
  import { MIXER } from '../../../../textes/mixer';
  import { memesChamps, pose } from '../../../zones/grille/pose.svelte';
  import Diodes from '../../../zones/live/pieces/Diodes.svelte';
  import LongFader from '../../../zones/live/pieces/LongFader.svelte';
  import Rond from '../pieces/Rond.svelte';

  let { largeur, hauteur }: { largeur: number; hauteur: number } = $props();

  /** Le neuvième fader de l'APC, dans le kit. */
  const NEUVIEME = 8;
  /** Drive, dans les huit d'un kit. */
  const DRIVE = 2;
  /** Ce qui n'est pas au fader : la marge, le nom, les deux molettes, la valeur, les écarts. */
  const AUTOUR = 252;

  const tranche = $derived(atelier.piste);
  const vue = pose(
    () => ({
      colle: colleDuKit(atelier.projet, atelier.piste),
      drive: atelier.valeur({ tranche: atelier.piste, rang: DRIVE, id: 'macro.valeur' }),
      nomDeDrive: atelier.projet.pistes[atelier.piste]?.son.macros[DRIVE]?.nom ?? '',
      volume: atelier.valeur({ tranche: atelier.piste, rang: 0, id: 'tranche.volume' }),
    }),
    memesChamps,
  );
  const v = $derived(vue.v);
  const voies = $derived(atelier.niveaux.tranches[tranche] ?? ([SILENCE, SILENCE] as const));
  const course = $derived(Math.max(hauteur - AUTOUR, 80));
  const drive = $derived(v.nomDeDrive === '' ? T.salir : v.nomDeDrive);

  const tenu = $derived(lieux.manettes.fadersDesFuts?.includes(NEUVIEME) ?? false);

  function reglerLaColle(x: number, geste: number): void {
    const o = coller(atelier.projet, tranche, x);
    if (o !== null) atelier.faire(o, geste);
  }
</script>

<div
  class="kit"
  data-mixage-du-kit
  style={enTeinte(atelier.teinteDe(tranche) ?? 'cyan')}
  style:width="{largeur}px"
  style:height="{hauteur}px"
>
  <b>{T.kit}</b>
  <!-- La colle n'a pas de réglage à elle : sa molette va de 0 à 100 comme une macro. -->
  <span class="molette" data-aide="futs-mixage-colle">
    <Rond id="macro.valeur" valeur={v.colle} changer={reglerLaColle} nom={T.colle} etiquette={T.colle} />
  </span>
  <span class="molette">
    <Rond
      id="macro.valeur"
      valeur={v.drive}
      changer={(x, geste) => atelier.regler({ tranche, rang: DRIVE, id: 'macro.valeur' }, x, geste)}
      nom={drive}
      etiquette={drive}
    />
  </span>
  <span class="ressort"></span>
  <div class="course" style={enTeinte('ivoire')}>
    <LongFader
      id="tranche.volume"
      valeur={v.volume}
      etiquette={T.volumeDuKit}
      hauteur={course}
      largeur={40}
      {tenu}
      changer={(x, geste) => atelier.regler({ tranche, rang: 0, id: 'tranche.volume' }, x, geste)}
    />
    <span class="niveaux" role="img" aria-label={MIXER.tranche.niveau(T.kit)}>
      {#each voies as voie, i (i)}<Diodes niveau={placeDuNiveau(voie)} hauteur={course - 12} />{/each}
    </span>
  </div>
  <span class="valeur">{ecrire(reglage('tranche.volume'), v.volume).texte}</span>
</div>

<style>
  .kit {
    box-sizing: border-box;
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 12px 10px;
    border-radius: 12px;
    background: var(--panneau);
    contain: layout;
  }
  b {
    align-self: flex-start;
    height: 20px;
    font-size: 13.5px;
    font-weight: 640;
    line-height: 20px;
    color: var(--texte);
  }
  .molette {
    width: 60px;
    flex: none;
  }
  .ressort {
    flex: 1;
  }
  .course {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .niveaux {
    display: flex;
    gap: 3px;
  }
  .valeur {
    align-self: flex-end;
    /* La hauteur de M et S, au pied des fûts : les valeurs s'alignent. */
    line-height: 20px;
    font-size: 11px;
    font-weight: 600;
    color: var(--legende);
  }
</style>
