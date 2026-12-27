<script lang="ts">
  // « This hit » : la frappe qu'on tient. Sa force, ses coups, sa chance ; les molettes d'au-dessus ne règlent plus
  // qu'elle. « Tout régler » s'ouvre d'ici, pour le reste.
  import { ecrireEnLigne, reglage, type IdReglage } from '../../../../gen/registre';
  import { PAS_VIDE, valeurParmi } from '../../../../modele';
  import { BoutonNu, Cap, Glissiere, nouveauGeste, Segments } from '../../../composants/grille';
  import { Partition } from '../../../ecrans/pas/partition';
  import { atelier } from '../../../etat/atelier.svelte';
  import { futs } from '../../../etat/futs.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { COMPO_SON } from '../../../textes/compo-son';
  import { FUTS_PANNEAU as T } from '../../../textes/futs-panneau';
  import { detail } from '../son/detail.svelte';
  import type { Disposition } from './disposition';
  import { panneau } from './panneau.svelte';
  import Rangee from './Rangee.svelte';

  let { d, largeur, pas }: { d: Disposition; largeur: number; pas: number } = $props();

  const FOIS = [1, 2, 3, 4];
  const rail = $derived(largeur - 138);
  const frappe = $derived(panneau.fut.frappes[pas] ?? PAS_VIDE);
  const lire = (id: IdReglage): number => valeurParmi(frappe.reglages, reglage(id));
  const regler = (id: IdReglage, valeur: number | undefined, geste = nouveauGeste()): void => {
    if (valeur !== undefined)
      atelier.regler({ tranche: atelier.piste, rang: futs.choisi * 64 + pas, id }, valeur, geste);
  };
  const ou = $derived.by(() => {
    const piste = atelier.projet.pistes[atelier.piste];
    return piste === undefined ? '' : new Partition(atelier.projet.morceau, piste, atelier.piste).nom(pas);
  });
</script>

<div class="titre">
  <Cap ton="citron">{T.cetteFrappe}</Cap>
  <span class="ou">{ou}</span>
  <span data-tout-regler>
    <BoutonNu
      icone="reglages"
      etiquette={COMPO_SON.detail.ouvrir}
      cote={20}
      taille={12}
      enfonce={detail.ouvert}
      onclick={() => detail.basculer()}
    />
  </span>
  <span class="ressort"></span>
  <button type="button" data-aide="futs-lacher" onclick={() => lieux.tenir(null)}>{T.fini}</button>
</div>
<Rangee nom={T.force} hauteur={d.ligne} valeur={ecrireEnLigne(reglage('frappe.velocite'), lire('frappe.velocite'))}>
  <Glissiere
    id="frappe.velocite"
    valeur={lire('frappe.velocite')}
    changer={(v, geste) => regler('frappe.velocite', v, geste)}
    largeur={rail}
    etiquette={T.force}
  />
</Rangee>
<Rangee nom={T.coups} hauteur={d.ligne}>
  <Segments
    etiquette={T.coups}
    noms={FOIS.map(T.fois)}
    choisi={FOIS.indexOf(lire('frappe.roulement'))}
    choisir={(i) => regler('frappe.roulement', FOIS[i])}
    hauteur={d.choix}
    largeur={largeur - 78}
    corps={11}
  />
</Rangee>
<Rangee nom={T.chance} hauteur={d.ligne} valeur={ecrireEnLigne(reglage('frappe.chance'), lire('frappe.chance'))}>
  <Glissiere
    id="frappe.chance"
    valeur={lire('frappe.chance')}
    changer={(v, geste) => regler('frappe.chance', v, geste)}
    largeur={rail}
    etiquette={T.chance}
  />
</Rangee>

<style>
  .titre {
    display: flex;
    flex: none;
    align-items: center;
    gap: 7px;
    height: 20px;
  }
  .ou {
    font-size: 12px;
    font-weight: 650;
    color: var(--blanc);
  }
  .ressort {
    flex: 1;
  }
  button {
    height: 24px;
    padding: 0 6px;
    margin-right: -6px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 640;
    color: var(--legende);
  }
  button:hover {
    color: var(--texte);
    background: var(--releve);
  }
</style>
