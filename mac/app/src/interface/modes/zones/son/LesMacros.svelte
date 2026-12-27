<script lang="ts">
  import { memesChamps, pose, poseListe } from '../grille/pose.svelte';
  // Les huit macros en deux rangées de quatre, comme les molettes du MiniLab. Un pas tenu qui en verrouille une la
  // montre en citron sur sa couronne. MiniLab branché, le bloc porte son étiquette, et la
  // macro de la molette qu'on tourne se montre tenue.
  //
  // Sa bulle dit ce que mène une macro. En Expert (S220), le bouton qui paraît au survol, ou un clic droit, ouvre le
  // volet qui l'assigne (VoletDesMacros.svelte) ; celle qui attend un réglage se cerne de citron. Les noms sont ceux du
  // son : les huit de modele/huit.ts quand il suit la règle (S212), les siens sinon.
  import { NOMBRES, reglage, versNorme } from '../../../../gen/registre';
  import { sansMacro } from '../../../../modele';
  import { BoutonNu, Etiquette, Molette } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { ceQueMene } from '../../tiroirs/son/sculpter/noms';
  import { CADRE } from '../../../textes/cadre';
  import { COMPO_MACROS } from '../../../textes/compo-macros';
  import { FENETRE } from '../../../textes/fenetre';
  import { SIMPLE_PASSE } from '../../../textes/simple-passe';
  import type { Degre } from './disposition';
  import { macros as etat } from './macros.svelte';
  import type { VerrouDuPas } from './pas';

  interface Props {
    degre: Degre;
    /** La largeur du panneau : une macro en prend le quart, marges ôtées. */
    largeur: number;
    verrous: readonly VerrouDuPas[];
  }
  let { degre: leDegre, largeur, verrous }: Props = $props();
  const laDisposition = pose(() => leDegre, memesChamps);
  const degre = $derived(laDisposition.v);

  const T = FENETRE.dock;
  const MARGE = 16;
  const case_ = $derived(Math.floor((largeur - 2 * MARGE) / 4));
  const tranche = $derived(atelier.piste);
  // Devant un fût, les molettes sont au sien : elles ne mènent aucune macro.
  const auxMacros = $derived(lieux.manettes.molettesAuFut !== true);
  const repere = $derived(lieux.manettes.minilab && lieux.manettes.reperes && auxMacros);
  const tournees = $derived(auxMacros ? (lieux.manettes.molettes ?? []) : []);

  // Le son seul : une note posée ne redit pas ce que mènent les macros.
  const son = pose(() => atelier.projet.pistes[tranche]?.son);
  const buts = $derived(
    Array.from({ length: NOMBRES.macros }, (_, rang) => ceQueMene(son.v?.fils ?? [], rang).join(', ')),
  );
  const vides = $derived(son.v !== undefined && sansMacro(son.v));
  // Un son dont l'enveloppe tourne en boucle (le guiro) : la molette qui mène sa longueur (Decay) n'y fait presque
  // rien, et sa bulle le dit. Elle se reconnaît à son fil : un morceau d'avant la nomme autrement.
  const boucle = $derived(atelier.valeur({ tranche, rang: 0, id: 'env_ampli.boucle' }) === 1);
  const longueurs = $derived(
    Array.from({ length: NOMBRES.macros }, (_, rang) =>
      (son.v?.fils ?? []).some((f) => f?.source === `macro${rang + 1}` && f.cible === 'ampli.longueur'),
    ),
  );

  const macros = poseListe(() =>
    Array.from({ length: NOMBRES.macros }, (_, rang) => {
      const verrou = verrous.find((v) => v.cible.r.id === 'macro.valeur' && v.cible.rang === rang);
      return {
        nom: atelier.projet.pistes[tranche]?.son.macros[rang]?.nom || CADRE.dock.macro(rang + 1),
        valeur: atelier.valeur({ tranche, rang, id: 'macro.valeur' }),
        mod: verrou === undefined ? undefined : versNorme(reglage('macro.valeur'), verrou.valeur),
      };
    }),
  );
</script>

<div
  class={['macros', { repere }]}
  role="group"
  aria-label={T.macros}
  style:grid-template-columns="repeat(4, {case_}px)"
  style:row-gap="{degre.rangees}px"
  style:padding="{degre.haut}px 8px {degre.bas}px"
>
  {#each macros.v as m, rang (rang)}
    {const but = $derived(buts[rang] ?? '')}
    {const bulle = $derived(COMPO_MACROS.vers(m.nom, but || (vides ? COMPO_MACROS.toutesVides : COMPO_MACROS.rien)))}
    <div
      class={['une', { attend: etat.attend && etat.montree === rang, montree: etat.montree === rang }]}
      role="presentation"
      data-macro={rang}
      title={boucle && longueurs[rang] ? `${bulle}\n${SIMPLE_PASSE.boucle}` : bulle}
      oncontextmenu={(e) => {
        e.preventDefault();
        if (modes.expert) etat.ouvrir(rang);
      }}
    >
      <Molette
        id="macro.valeur"
        nom={m.nom}
        etiquette={T.macro(rang + 1, m.nom)}
        numero={rang + 1}
        valeur={m.valeur}
        taille={degre.molette}
        largeur={case_}
        mod={m.mod}
        tenue={tournees.includes(rang)}
        changer={(valeur, geste) => etat.tourner(tranche, rang, valeur, geste)}
      />
      {#if modes.expert}
        <span class="lier">
          <BoutonNu
            icone="lien"
            etiquette={COMPO_MACROS.ouvrir(rang + 1)}
            cote={18}
            taille={12}
            enfonce={etat.montree === rang}
            onclick={() => etat.basculer(rang)}
          />
        </span>
      {/if}
    </div>
  {/each}
  {#if repere}<Etiquette gauche={12}>{T.molettes}</Etiquette>{/if}
</div>

<style>
  .macros {
    position: relative;
    display: grid;
    flex: none;
    margin: 0 -8px;
    border-radius: 12px;
  }
  /* Le plus long nom des sons d'usine (« Frémissement ») dépasse d'une case de 4 pixels : il les prend à ses voisines. */
  .macros :global(.nom) {
    max-width: calc(100% + 8px);
  }
  .une {
    position: relative;
    border-radius: 8px;
  }
  .montree {
    background: color-mix(in srgb, var(--releve) 60%, transparent);
  }
  .attend {
    background: none;
    box-shadow: 0 0 0 1.5px var(--citron);
  }
  /* Il ne se montre que sur la macro qu'on regarde : au repos, le panneau est celui des planches. */
  .lier {
    position: absolute;
    right: 0;
    top: -5px;
    opacity: 0;
  }
  .une:hover .lier,
  .lier:focus-within,
  .montree .lier {
    opacity: 1;
  }
  .repere {
    box-shadow: inset 0 0 0 1.5px var(--bord);
  }
</style>
