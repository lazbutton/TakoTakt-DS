<!--
  L'établi : la page de la maquette (outils/maquettes_etabli/), sur le vrai morceau. Une ligne en haut, les pistes à
  gauche, les écrans au milieu, la bande en bas. La section où l'on est se pose seule (sections/<nom>/Section.svelte) ;
  tant qu'elle manque, sa place dit son nom. Le mode d'emploi : LISEZMOI.md.
-->
<script lang="ts">
  import { onMount } from 'svelte';

  import { atelier } from '../etat/atelier.svelte';
  import { etabli } from '../etat/etabli.svelte';
  import { magasin } from '../etat/magasin.svelte';
  import { ETABLI } from '../textes/etabli';
  import { battement } from './battement.svelte';
  import { partieQuiTourne } from './boucle.svelte';
  import { annulation } from './defaire';
  import Haut from './Haut.svelte';
  import Lieu from './Lieu.svelte';
  import { lumiere } from './lumiere.svelte';
  import { mesure } from './mesure.svelte';
  import Pistes from './Pistes.svelte';
  import { raccourci } from './raccourcis';
  import { feuilleDe, sectionDe } from './trouver';

  interface Props {
    /** Sans aucune section : chaque place dit son nom, comme celle d'une section qui manque. Pour les essais du socle,
     * qui jugent la page sans rien dessus (« ?nu »). */
    nue?: boolean;
  }
  const { nue = false }: Props = $props();

  let racine = $state<HTMLElement>();
  onMount(() => {
    if (racine === undefined) return;
    window.addEventListener('keydown', touche, true);
    const fins = [
      mesure.suivre(racine),
      battement.brancher(),
      lumiere.suivre(),
      () => window.removeEventListener('keydown', touche, true),
    ];
    return () => fins.forEach((f) => f());
  });

  // L'état du moteur, sur la racine : les essais de la page l'attendent (comme App.svelte dans la fenêtre du Mac).
  $effect(() => {
    document.documentElement.dataset['moteur'] = magasin.moteur.etat;
  });

  // La partie qu'on fait tourner (LOOP, à COMPOSE) tourne dans toutes les sections : le moteur la tient.
  $effect(() => {
    const fins = [partieQuiTourne.montrer(), partieQuiTourne.suivre()];
    return () => fins.forEach((f) => f());
  });

  const t = $derived(mesure.pour());
  const Section = $derived(nue ? null : sectionDe(etabli.section));
  /** Ce qui est ouvert à la place des écrans, dans toute section : une feuille du socle. Une section peut avoir les
   * siennes (la liste des sons) : elle les ouvre par le même « choix », et les donne elle-même à son lieu. */
  const feuille = $derived(etabli.choix === null ? null : feuilleDe(etabli.choix));
  const titreDuChoix = $derived(etabli.choix === null ? null : (ETABLI.feuilles[etabli.choix] ?? null));

  /**
   * Le clavier : ⌘Z défait, ⇧⌘Z refait, espace lit et arrête, Échap referme ce qui est ouvert à la place des écrans ; le
   * reste d'un clavier branché est dans raccourcis.ts. Écouté avant tout le monde, et gardé pour soi : par-dessus la
   * fenêtre du Mac, la même touche ne fait pas deux fois son geste.
   */
  function touche(e: KeyboardEvent): void {
    const dansUnChamp = e.target instanceof Element && e.target.closest('input, textarea, [contenteditable]') !== null;
    let faite = true;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !dansUnChamp) {
      // Pendant une proposition, ⌘Z la retire et ne défait rien d'autre (defaire.ts).
      if (e.shiftKey) annulation.refaire();
      else annulation.defaire();
    } else if (e.code === 'Space' && !e.repeat && !dansUnChamp && !(e.metaKey || e.ctrlKey || e.altKey)) {
      // Même quand un bouton a gardé le focus du dernier toucher : sur l'établi on touche, puis on joue du clavier. Espace
      // lit et arrête toujours, comme dans la maquette (Entrée reste le toucher d'un bouton qu'on tient au clavier).
      atelier.basculerLecture();
    } else if (e.key === 'Escape' && etabli.choix !== null) etabli.fermer();
    else faite = !dansUnChamp && raccourci(e);
    if (!faite) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }
</script>

<div
  bind:this={racine}
  class="etabli-page"
  data-etabli={etabli.section}
  data-facon={t.facon}
  data-etroit={t.etroit ? (t.haut > 64 ? 'deux' : 'une') : undefined}
  data-choix={etabli.choix ?? ''}
  style:--haut="{t.haut}px"
  style:--colonne="{t.pistes.colonne}px"
  style:filter={lumiere.filtre}
>
  {#if mesure.largeur > 0}
    <Haut {t} />
    <Pistes {t} />
    <main>
      {#if feuille !== null}
        {const Feuille = $derived(feuille.composant)}
        <Lieu page="feuille" places={[]} feuille={{ titre: feuille.titre, contenu, sansBande: feuille.sansBande }} />
        {#snippet contenu(taille: { largeur: number; hauteur: number })}
          <Feuille largeur={taille.largeur} hauteur={taille.hauteur} />
        {/snippet}
      {:else if titreDuChoix !== null}
        <!-- Une feuille du socle que personne n'a encore posée (les pistes, le plan : S414) : sa place dit son nom. -->
        <Lieu page="feuille" places={[]} feuille={{ titre: titreDuChoix, contenu: rien }} />
      {:else if Section !== null}
        <Section />
      {:else}
        <Lieu page={etabli.section} places={[]} manque={ETABLI.sections[etabli.section]} />
      {/if}
      {#snippet rien()}{/snippet}
    </main>
  {/if}
  {#if atelier.places.length === 0}<span class="sr">{ETABLI.sansPiste}</span>{/if}
</div>
