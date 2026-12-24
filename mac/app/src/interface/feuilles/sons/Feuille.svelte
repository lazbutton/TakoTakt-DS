<script lang="ts">
  // La feuille des sons (grille/Sons.png, feuille_sons() des maquettes) : « Changer » du dock, ou le dé
  // (`lieux.ouvrirSons('varier')`, les flèches parcourent alors les variations). On y entend un son dans la boucle
  // sans le charger. Au clavier : les flèches écoutent, Entrée choisit, Échap annule, la recherche garde le focus.
  // Fermer, sans choisir, rend à la piste son son. Le mode d'emploi : LISEZMOI.md.
  import { onDestroy, onMount, tick, untrack } from 'svelte';

  import { BATTERIE, CARACTERES, sorteDe, type Sorte } from '../../../modele';
  import { BoutonNu, enTeinte, Feuille, Icone, Touche, type NomIcone } from '../../composants/grille';
  import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
  import { atelier } from '../../etat/atelier.svelte';
  import { lieux } from '../../etat/lieux.svelte';
  import { nomDuSon } from '../../etat/vues';
  import { SONOTHEQUE } from '../../textes/sonotheque';
  import { SONS_FEUILLE as T } from '../../textes/sons-feuille';
  import { ChoixDeSon, COLONNES } from './choix.svelte';
  import Familles from './Familles.svelte';
  import Fiche from './Fiche.svelte';
  import Tuiles from './Tuiles.svelte';

  const choix = new ChoixDeSon();
  const ICONES_DES_SORTES: Readonly<Record<Sorte, NomIcone>> = {
    accords: 'clavier',
    basse: 'vague',
    arpege: 'haut',
    melodie: 'note',
    batterie: 'grille',
  };

  const tranche = $derived(atelier.piste);
  const aLaPlace = $derived(T.aLaPlace(nomDuSon(atelier.projet, tranche)));
  const vide = $derived(choix.rayon === 'miens' && choix.comptes.miens === 0 ? T.rienAMoi : T.rien);

  let champ = $state<HTMLInputElement>();

  // « Mes sons » ont pu changer depuis que l'app est ouverte.
  sonotheque.relire();
  choix.commencer(untrack(() => lieux.feuille?.pour));

  let pisteVue = untrack(() => atelier.piste);
  $effect(() => {
    const t = atelier.piste;
    untrack(() => {
      if (t === pisteVue) return;
      pisteVue = t;
      sonotheque.rendre();
      choix.commencer(null);
    });
  });

  onMount(() => void tick().then(() => champ?.focus()));
  onDestroy(() => sonotheque.rendre());

  /** La feuille entière, recherche comprise : ses touches. La barre, hors d'elle, garde les siennes. */
  function touche(e: KeyboardEvent): void {
    if (e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    const cible = e.target;
    if (cible instanceof Element && cible !== document.body && cible.closest('[data-feuille]') === null) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      choix.annuler();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      choix.deplacer(e.key === 'ArrowDown' ? COLONNES : -COLONNES);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      // Une recherche commencée garde ses flèches, sauf « droite » au bout du texte.
      if (cible instanceof HTMLInputElement && cible.value !== '' && !auBout(cible, e.key)) return;
      e.preventDefault();
      choix.deplacer(e.key === 'ArrowRight' ? 1 : -1);
    } else if (e.key === 'Enter') {
      // « Annuler », la croix, une famille gardent leur Entrée ; partout ailleurs elle choisit.
      if (cible instanceof HTMLButtonElement && !cible.matches('[data-son], [data-variation]')) return;
      e.preventDefault();
      if (!e.repeat) void choix.choisir();
    }
  }
  const auBout = (c: HTMLInputElement, touche: string): boolean =>
    touche === 'ArrowRight' && c.selectionStart === c.value.length && c.selectionEnd === c.value.length;

  /** La recherche garde le focus : toucher une tuile ou un bouton ne le lui prend pas. */
  function garderLeFocus(e: MouseEvent): void {
    if (e.target !== champ) e.preventDefault();
  }
</script>

<svelte:window onkeydown={touche} />

<Feuille etiquette={T.nom} largeur={1168} hauteur={640} marge="0">
  <!-- Le geste à la souris ne fait que laisser le focus à la recherche. -->
  <div
    class="choix"
    role="presentation"
    style={enTeinte(atelier.teinteDe(tranche) ?? undefined)}
    onmousedown={garderLeFocus}
  >
    <header>
      <span class="piste">
        <Icone nom={ICONES_DES_SORTES[sorteDe(atelier.projet, tranche) ?? 'melodie']} taille={16} epaisseur={1.8} />
      </span>
      <h2>{T.titre(tranche, atelier.nomDe(tranche), tranche === BATTERIE)}</h2>
      <span class="place">{aLaPlace}</span>
      <span class="ressort"></span>
      <Touche>{T.fleches.haut}</Touche>
      <Touche>{T.fleches.bas}</Touche>
      <span class="legende">{T.ecouter}</span>
      <Touche largeur={26}>{T.fleches.entree}</Touche>
      <span class="legende">{T.choisirDit}</span>
      <BoutonNu icone="croix" etiquette={T.fermer} cote={30} ton="second" onclick={() => choix.annuler()} />
    </header>

    <div class="corps">
      <Familles rayon={choix.rayon} comptes={choix.comptes} kits={choix.kits} choisir={(r) => choix.choisirRayon(r)} />

      <div class="milieu">
        <label class="cherche">
          <Icone nom="chercher" taille={15} />
          <span class="cache">{T.recherche}</span>
          <input
            type="text"
            bind:this={champ}
            value={choix.recherche}
            placeholder={T.exemple}
            spellcheck="false"
            autocomplete="off"
            oninput={(e) => choix.chercher(e.currentTarget.value)}
          />
        </label>
        <div class="caracteres" role="group" aria-label={T.caracteres}>
          {#each CARACTERES as c (c)}
            {const allume = $derived(choix.caracteres.includes(c))}
            <button
              type="button"
              class={{ allume }}
              data-caractere={c}
              aria-pressed={allume}
              onclick={() => choix.basculerCaractere(c)}
            >
              {SONOTHEQUE.caractere.noms[c]}
            </button>
          {/each}
        </div>
        <Tuiles
          liste={choix.liste}
          tenue={choix.tenue}
          ecoutee={choix.ecoutee?.son.id ?? null}
          viser={choix.courante?.son.id ?? null}
          {vide}
          ecouter={(e) => void choix.ecouter(e)}
          choisir={(e) => void choix.ecouter(e).then(() => choix.choisir())}
        />
      </div>

      <Fiche {choix} />
    </div>
  </div>
</Feuille>

<style>
  .choix {
    height: 100%;
    min-height: 0;
    box-sizing: border-box;
    padding: 18px 20px 20px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  header {
    flex: none;
    display: flex;
    align-items: center;
    gap: 12px;
    white-space: nowrap;
  }
  .piste {
    width: 30px;
    height: 30px;
    flex: none;
    border-radius: 9px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--piste);
    color: var(--encre);
  }
  h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 720;
    letter-spacing: -0.01em;
    color: var(--blanc);
  }
  .place {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    font-weight: 500;
    color: var(--legende);
  }
  .ressort {
    flex: 1;
  }
  .legende {
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .corps {
    flex: 1;
    min-height: 0;
    display: flex;
    gap: 18px;
  }
  .milieu {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .cherche {
    height: 36px;
    flex: none;
    box-sizing: border-box;
    padding: 0 12px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    gap: 9px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
    color: var(--legende);
  }
  .cache {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  input {
    flex: 1;
    min-width: 0;
    background: none;
    border: 0;
    outline: 0;
    font: inherit;
    font-size: 13px;
    color: var(--texte);
  }
  input::placeholder {
    color: var(--legende);
  }
  .caracteres {
    flex: none;
    display: flex;
    gap: 6px;
  }
  .caracteres button {
    height: 26px;
    flex: none;
    padding: 0 10px;
    border-radius: 13px;
    display: flex;
    align-items: center;
    background: var(--panneau);
    color: var(--second);
    font-size: 12px;
    font-weight: 620;
  }
  .caracteres button:hover:not(.allume) {
    background: var(--releve);
  }
  .caracteres button.allume {
    background: var(--piste);
    color: var(--encre);
  }
</style>
