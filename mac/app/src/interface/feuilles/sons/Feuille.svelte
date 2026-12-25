<script lang="ts">
  // La feuille des sons (grille/Sons.png, feuille_sons() des maquettes), la seule hors Expert : le nom du son en tête
  // de la grille, le nom du son dans le panneau, « New track ». On y entend un son dans la boucle sans le charger ; les
  // flèches écoutent, Entrée choisit, Échap rend le son d'avant, la recherche garde le focus. « Sort by ear » la met en
  // tri : → garde, ← jette, ↑ ↓ passent (trier.svelte.ts). En Expert, « The map » ouvre la feuille en grand. Fermer,
  // sans choisir, rend à la piste son son. Le mode d'emploi : LISEZMOI.md.
  import { onDestroy, onMount, tick, untrack } from 'svelte';

  import { CARACTERES, sorteDe, type Sorte } from '../../../modele';
  import { Bouton, BoutonNu, enTeinte, Feuille, Icone, Segments, Touche, type NomIcone } from '../../composants/grille';
  import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
  import { atelier } from '../../etat/atelier.svelte';
  import { lieux } from '../../etat/lieux.svelte';
  import { modes } from '../../etat/modes.svelte';
  import { nomDuSon } from '../../etat/vues';
  import { SIMPLE_SONS as TRI } from '../../textes/simple-sons';
  import { SONOTHEQUE } from '../../textes/sonotheque';
  import { SONS_FEUILLE as T } from '../../textes/sons-feuille';
  import { ChoixDeSon, COLONNES } from './choix.svelte';
  import Familles from './Familles.svelte';
  import Fiche from './Fiche.svelte';
  import { Triage } from './trier.svelte';
  import Tuiles from './Tuiles.svelte';

  /** Les sons jetés n'y sortent pas ; « Kept » : les gardés seuls. */
  let montrer = $state<'restants' | 'gardes'>('restants');
  // La liste est celle de la piste, sa famille d'abord ; en tri, l'ordre que garder et jeter ne bougent pas.
  const choix = new ChoixDeSon({
    source: () =>
      triage.actif ? sonotheque.aTrier(atelier.piste) : sonotheque.pourLaPiste(atelier.piste, { montrer }),
    rayon: 'tous',
  });
  const triage = new Triage(choix);

  const ICONES_DES_SORTES: Readonly<Record<Sorte, NomIcone>> = {
    accords: 'clavier',
    basse: 'vague',
    arpege: 'haut',
    melodie: 'note',
    batterie: 'grille',
  };

  const tranche = $derived(atelier.piste);
  const aLaPlace = $derived(T.aLaPlace(nomDuSon(atelier.projet, tranche)));
  const vide = $derived(
    choix.rayon === 'miens' && choix.comptes.miens === 0
      ? T.rienAMoi
      : montrer === 'gardes' && !triage.actif && sonotheque.pourLaPiste(tranche, { montrer }).length === 0
        ? TRI.rienDeGarde
        : T.rien,
  );
  const comptes = $derived(triage.actif ? sonotheque.tri.comptes(choix.liste) : null);

  let champ = $state<HTMLInputElement>();
  let corps = $state<HTMLElement>();

  // « Mes sons » ont pu changer depuis que l'app est ouverte.
  sonotheque.relire();
  choix.commencer(null);

  let pisteVue = untrack(() => atelier.piste);
  $effect(() => {
    const t = atelier.piste;
    untrack(() => {
      if (t === pisteVue) return;
      pisteVue = t;
      sonotheque.rendre();
      choix.commencer(null);
      triage.recaler();
    });
  });

  onMount(() => void tick().then(() => champ?.focus()));
  onDestroy(() => sonotheque.rendre());

  /** En tri, la recherche part et ses flèches avec elle : la feuille prend le focus ; au retour, la recherche. */
  async function basculerLeTri(): Promise<void> {
    if (triage.actif) triage.quitter();
    else triage.commencer();
    await tick();
    (triage.actif ? corps : champ)?.focus();
  }

  /** La feuille entière, recherche comprise : ses touches. La barre, hors d'elle, garde les siennes. */
  function touche(e: KeyboardEvent): void {
    if (e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    const cible = e.target;
    if (cible instanceof Element && cible !== document.body && cible.closest('[data-feuille]') === null) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      choix.annuler();
    } else if (triage.actif && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      // Une flèche tenue ne juge pas des sons qu'on n'a pas entendus.
      if (!e.repeat) triage.juger(e.key === 'ArrowRight' ? 'garde' : 'jete');
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (triage.actif) triage.passer(e.key === 'ArrowDown' ? 1 : -1);
      else choix.deplacer(e.key === 'ArrowDown' ? COLONNES : -COLONNES);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      // Une recherche commencée garde ses flèches, sauf « droite » au bout du texte.
      if (cible instanceof HTMLInputElement && cible.value !== '' && !auBout(cible, e.key)) return;
      e.preventDefault();
      choix.deplacer(e.key === 'ArrowRight' ? 1 : -1);
    } else if (e.key === 'Enter') {
      // « Annuler », la croix, une famille gardent leur Entrée ; partout ailleurs elle choisit.
      if (cible instanceof HTMLButtonElement && !cible.matches('[data-son]')) return;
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
  <!-- Le geste à la souris ne fait que laisser le focus à la recherche (en tri, à la feuille). -->
  <div
    class="choix"
    role="presentation"
    tabindex="-1"
    data-tri={triage.actif ? 'oui' : undefined}
    bind:this={corps}
    style={enTeinte(atelier.teinteDe(tranche) ?? undefined)}
    onmousedown={garderLeFocus}
  >
    <header>
      <span class="piste">
        <Icone nom={ICONES_DES_SORTES[sorteDe(atelier.projet, tranche) ?? 'melodie']} taille={16} epaisseur={1.8} />
      </span>
      <h2>{T.titre(tranche, atelier.nomDe(tranche), atelier.kit)}</h2>
      <span class="place">{aLaPlace}</span>
      <span class="ressort"></span>
      {#if triage.actif}
        <Touche>{TRI.fleches.jeter}</Touche>
        <span class="legende">{TRI.jeterDit}</span>
        <Touche>{TRI.fleches.garder}</Touche>
        <span class="legende">{TRI.garderDit}</span>
      {/if}
      <Touche>{T.fleches.haut}</Touche>
      <Touche>{T.fleches.bas}</Touche>
      <span class="legende">{triage.actif ? TRI.passerDit : T.ecouter}</span>
      <Touche largeur={26}>{T.fleches.entree}</Touche>
      <span class="legende">{T.choisirDit}</span>
      <Bouton
        hauteur={30}
        icone={triage.actif ? 'coche' : undefined}
        enfonce={triage.actif}
        data-aide="sons-trier"
        onclick={() => void basculerLeTri()}
      >
        {triage.actif ? TRI.fini : TRI.trier}
      </Bouton>
      {#if modes.expert}
        <Bouton hauteur={30} data-aide="sons-carte" onclick={() => lieux.ouvrir('sons-complet')}>{TRI.carte}</Bouton>
      {/if}
      <BoutonNu icone="croix" etiquette={T.fermer} cote={30} ton="second" onclick={() => choix.annuler()} />
    </header>

    <div class="corps">
      <Familles
        rayon={choix.rayon}
        comptes={choix.comptes}
        kits={choix.kits}
        choisir={(r) => {
          choix.choisirRayon(r);
          triage.recaler();
        }}
      />

      <div class="milieu">
        <div class="haut">
          {#if comptes !== null}
            <div class="comptes" role="status" data-comptes>
              <span>{TRI.comptes(comptes.gardes, comptes.jetes, comptes.reste)}</span>
              {#if comptes.reste === 0 && choix.liste.length > 0}<span class="juge">{TRI.toutJuge}</span>{/if}
            </div>
          {:else}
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
            <div class="montrer" data-aide="sons-montrer">
              <span class="legende">{TRI.montrer}</span>
              <Segments
                etiquette={TRI.montrerQuoi}
                noms={[TRI.tous, TRI.gardes]}
                choisi={montrer === 'gardes' ? 1 : 0}
                hauteur={30}
                choisir={(rang) => (montrer = rang === 1 ? 'gardes' : 'restants')}
              />
            </div>
          {/if}
        </div>
        <div class="caracteres" role="group" aria-label={T.caracteres}>
          {#each CARACTERES as c (c)}
            {const allume = $derived(choix.caracteres.includes(c))}
            <button
              type="button"
              class={{ allume }}
              data-caractere={c}
              aria-pressed={allume}
              onclick={() => {
                choix.basculerCaractere(c);
                triage.recaler();
              }}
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
          etat={(e) => sonotheque.tri.etat(e)}
          ecouter={(e) => {
            if (triage.actif) sonotheque.tri.noterIci(e.son.id);
            void choix.ecouter(e);
          }}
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
    outline: none;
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
  .haut {
    flex: none;
    height: 36px;
    display: flex;
    gap: 12px;
    min-width: 0;
  }
  .montrer {
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .comptes {
    flex: 1;
    min-width: 0;
    padding: 0 12px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    gap: 14px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
    font-size: 13px;
    font-weight: 620;
    color: var(--texte);
    white-space: nowrap;
  }
  .juge {
    color: var(--vert);
  }
  .cherche {
    height: 36px;
    flex: 1;
    min-width: 0;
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
