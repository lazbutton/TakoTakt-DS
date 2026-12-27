<script lang="ts">
  // La ligne d'aide de la barre (S216) : ce qu'est ce qu'on survole, ou ce qui a le focus au clavier, puis ses gestes.
  // Vide quand il n'y a rien à dire. Elle se pose seule (../trouver.ts) et ne touche à aucune zone : quelques écouteurs
  // sur la fenêtre, et l'on remonte de l'élément à ce qu'on reconnaît (sortes.ts ; ses mots : decrire.ts).
  //
  // Elle ne coûte rien tant que la souris ne change pas d'élément : aucun « pointermove », aucune boucle. D'un pad à
  // l'autre de la grille, la cible reste la grille : rien ne se redessine. Le mode d'emploi : LISEZMOI.md.
  import { tick } from 'svelte';

  import { lieux } from '../../etat/lieux.svelte';
  import { modes } from '../../etat/modes.svelte';
  import { lignesDAide } from '../trouver';
  import { decrire, memeLigne, type Ligne } from './decrire';
  import { reconnaitre, type Cible } from './sortes';

  const lignes = lignesDAide();
  /** Ses espaces sont à lui : Svelte ôte ceux du bord d'un élément. */
  const SEPARE = ' · ';

  let ligne = $state.raw<Ligne | null>(null);
  /** Ce que dit la ligne, et d'après qui. */
  let vue: { readonly cible: Cible; readonly auClavier: boolean } | null = null;
  /** Ce qui est sous la souris, reconnu ou non. */
  let sous: EventTarget | null = null;
  /** Le bouton de la souris est enfoncé : le focus qui vient alors vient d'elle, pas du clavier. */
  let appuye = false;

  /** Un nom qui change sans que rien ne bouge (« Play » devient « Stop ») : on ne regarde que l'élément qu'on dit. */
  const regard = new MutationObserver(() => dire());

  function dire(): void {
    const dite =
      vue === null || !vue.cible.element.isConnected ? null : decrire(vue.cible, vue.auClavier, lignes, modes.expert);
    if (!memeLigne(ligne, dite)) ligne = dite;
  }
  function montrer(cible: Cible | null, auClavier: boolean): void {
    if (cible !== null && cible.element === vue?.cible.element && auClavier === vue.auClavier) return;
    regard.disconnect();
    vue = cible === null ? null : { cible, auClavier };
    if (cible !== null) {
      const nomme = cible.element.hasAttribute('aria-label');
      regard.observe(cible.element, {
        attributeFilter: ['aria-label', 'title', 'data-aide'],
        ...(nomme ? {} : { subtree: true, childList: true, characterData: true }),
      });
    }
    dire();
  }

  /** Ce qui a le focus, quand on se sert du clavier ; sinon rien. */
  const auFocus = (): Cible | null => {
    const e = document.activeElement;
    return e !== null && e !== document.body && e.matches(':focus-visible') ? reconnaitre(e, lignes) : null;
  };
  /** La souris, sinon le focus. */
  function revoir(): void {
    const survolee = sous instanceof Element && sous.isConnected ? reconnaitre(sous, lignes) : null;
    if (survolee !== null) montrer(survolee, false);
    else montrer(auFocus(), true);
  }

  /** Un geste ne se coupe pas d'une rangée à l'autre : « ⌥ drag ». */
  const entier = (geste: string): string => geste.replaceAll(' ', '\u00a0');

  function survoler(e: PointerEvent): void {
    // Un geste en cours garde sa ligne, où qu'aille la souris.
    if (e.buttons !== 0) return;
    sous = e.target;
    revoir();
  }
  function sortir(e: PointerEvent): void {
    // D'un élément à l'autre, « pointerover » suit ; ici, la souris quitte la fenêtre.
    if (e.relatedTarget !== null || e.buttons !== 0) return;
    sous = null;
    revoir();
  }
  function venir(): void {
    if (appuye) return;
    const cible = auFocus();
    // Le clavier vient d'y mener : il passe devant la souris, qui n'a pas bougé.
    if (cible !== null) montrer(cible, true);
  }

  // Un tiroir, une feuille, un mode de plus ou de moins : ce qu'on disait n'est peut-être plus là.
  $effect(() => {
    void [modes.mode, modes.tiroir, modes.expert, lieux.feuille];
    void tick().then(() => {
      if (vue !== null && !vue.cible.element.isConnected) revoir();
    });
  });
  $effect(() => () => regard.disconnect());
</script>

<svelte:window
  onpointerovercapture={survoler}
  onpointeroutcapture={sortir}
  onpointerdowncapture={() => (appuye = true)}
  onpointerupcapture={() => (appuye = false)}
  onpointercancelcapture={() => (appuye = false)}
  onfocusincapture={venir}
  onfocusoutcapture={(e) => {
    if (e.relatedTarget === null && vue?.auClavier === true) queueMicrotask(revoir);
  }}
/>

<!-- Pour l'œil : un lecteur d'écran lit déjà le nom de ce qui a le focus. Sans <span> : la barre n'en a pas d'autre ici. -->
<p aria-hidden="true">
  {#if ligne !== null}
    <b>{ligne.nom}</b>
    {#each ligne.gestes as [geste, effet], i (i)}
      {#if i > 0 || ligne.nom !== ''}<i>{SEPARE}</i>{/if}
      <em>{entier(geste)}{effet === '' ? '' : ':'}</em>
      {effet}
    {/each}
  {/if}
</p>

<style>
  /* Une ligne dans une grande fenêtre ; là où elle n'a plus que 96 à 340 pixels, elle passe à une seconde rangée dans la
     même hauteur, puis se coupe. L'essentiel est au début. */
  p {
    flex: 1 1 0;
    min-width: 0;
    margin: 0;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    white-space: normal;
    font-size: 11px;
    line-height: 15px;
    font-weight: 500;
    color: var(--legende);
  }
  b {
    font-weight: 650;
    color: var(--texte);
  }
  em {
    font-style: normal;
    font-weight: 600;
    color: var(--second);
  }
  i {
    font-style: normal;
    color: var(--discret);
  }
</style>
