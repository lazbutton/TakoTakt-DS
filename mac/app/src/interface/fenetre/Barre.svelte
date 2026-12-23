<script lang="ts">
  // La barre de la nouvelle fenêtre (barre() de outils/maquettes_grille_base.py) : le projet et son menu, annuler et
  // refaire, les lieux ; lire, garder ● ce qu'on vient de jouer, la position, le tempo, la tonalité ; SIMPLE |
  // COMPLET, les contrôleurs, Exporter. Les trois feux sont ceux de macOS : leur place reste vide.
  //
  // Ce que l'ancienne barre montrait toujours (INT | EXT, la charge, les voix, la sortie) ne se dit plus que quand
  // ça va mal : un point rouge, et sa bulle. Le reste est dans Réglages.
  import { ecrire, FINE, reglage } from '../../gen/registre';
  import { auMorceau } from '../../modele';
  import type { Recent } from '../../pont/api';
  import Reglable from '../cadre/Reglable.svelte';
  import { Bouton, BoutonNu, Icone, Logo, Menu, Segments } from '../composants/grille';
  import { atelier } from '../etat/atelier.svelte';
  import { lieux, MESURES, MODES, PAS_PAR_MESURE } from '../etat/lieux.svelte';
  import { magasin } from '../etat/magasin.svelte';
  import { position, tonalite } from '../etat/vues';
  import { ouvrirLeDepart } from '../feuilles/depart/ouvrir';
  import { CADRE } from '../textes/cadre';
  import { CHARGE } from '../textes/charge';
  import { CLAVIERS } from '../textes/claviers';
  import { FENETRE } from '../textes/fenetre';
  import { exporter, importer } from './actions';
  import { lecture } from './lecture.svelte';
  import Manettes from './Manettes.svelte';

  /** Réduite : sous une feuille qui prend toute la fenêtre (le départ), il ne reste que l'app, le mode et les
   * contrôleurs. */
  let { reduite = false }: { reduite?: boolean } = $props();

  const T = FENETRE.barre;
  const B = CADRE.barre;
  const M = CADRE.menu;
  const TEMPO = reglage('morceau.tempo');
  const TONIQUE = reglage('morceau.tonique');
  const MODE = reglage('morceau.mode');
  /** Les projets récents que montre le menu. */
  const RECENTS = 6;
  /** Au-delà, le calcul du son n'a plus de marge (la visée du plan : moins de 80 %). */
  const CHARGE_HAUTE = 0.8;

  const complet = $derived(lieux.mode === 'complet');

  // Le menu du projet
  let nom: HTMLElement | undefined = $state();
  let recents = $state.raw<Recent[] | null>(null);
  const actions = [
    [T.depart, () => ouvrirLeDepart()],
    [M.nouveau, () => atelier.nouveau()],
    [M.ouvrir, () => atelier.ouvrir()],
    [M.enregistrer, () => atelier.enregistrer()],
    [M.enregistrerSous, () => atelier.enregistrerSous()],
    [M.importer, () => importer()],
  ] as const;
  const options = $derived([...actions.map(([texte]) => texte), ...(recents ?? []).map((r) => r.nom)]);
  async function ouvrirLeMenu(): Promise<void> {
    recents = (await atelier.recents()).slice(0, RECENTS);
  }
  function choisir(rang: number): void {
    const recent = recents?.[rang - actions.length];
    if (recent) void atelier.rouvrir(recent.chemin);
    else void actions[rang]?.[1]();
  }

  // Ce qui joue
  const joue = $derived(lecture.joue);
  // La position. À Composer on lit la boucle : la mesure se compte dans ses quatre, comme la tête de lecture.
  const ici = $derived.by(() => {
    const p = lecture.position;
    if (p === null || !lieux.entoure) return p;
    return { ...p, mesure: Math.floor(Math.max(p.pas_morceau, 0) / PAS_PAR_MESURE) % MESURES };
  });
  const [mesure, reste] = $derived(position(ici));
  const tempo = $derived(atelier.valeur(auMorceau('morceau.tempo')));
  const deLui = $derived(atelier.entendu.morceau.reglages);
  const tempoVu = $derived(atelier.ecoute === null ? tempo : Number(deLui['morceau.tempo'] ?? TEMPO.defaut));
  // Une horloge reçue et suivie : c'est son tempo qu'on montre, et il ne se règle pas ici.
  const EXT = 1;
  const recue = $derived(
    atelier.valeur(auMorceau('morceau.horloge')) === EXT &&
      atelier.ecoute === null &&
      (atelier.claviers.horloge?.etat ?? 0) > 0
      ? atelier.claviers.horloge
      : null,
  );

  // La tonalité : la tonique, puis le mode, dans une seule liste.
  let ton: HTMLElement | undefined = $state();
  let tonOuvert = $state(false);
  const tonique = $derived(atelier.valeur(auMorceau('morceau.tonique')));
  const nomDuTon = $derived(tonalite(atelier.projet));
  function choisirTon(rang: number): void {
    if (rang < TONIQUE.choix.length) atelier.regler(auMorceau('morceau.tonique'), rang);
    else atelier.regler(auMorceau('morceau.mode'), rang - TONIQUE.choix.length);
  }

  // Ce qui va mal
  const part = $derived(magasin.charge?.part ?? 0);
  const alertes = $derived([
    ...(magasin.fils !== null ? [CHARGE.fils] : []),
    ...(part >= CHARGE_HAUTE ? [T.alerte.charge(Math.round(part * 100))] : []),
    ...(part >= CHARGE_HAUTE && (magasin.charge?.decrochages ?? 0) > 0
      ? [T.alerte.decrochages(magasin.charge?.decrochages ?? 0)]
      : []),
  ]);
</script>

<header class={{ complet, reduite }}>
  <div class="gauche">
    <span class="feux"></span>
    <span class="app">
      <Logo />
      {#if reduite}
        <span class="nom">{FENETRE.app}</span>
      {:else}
        <button
          type="button"
          class="projet"
          bind:this={nom}
          aria-label={B.projet(atelier.titre)}
          aria-haspopup="listbox"
          onclick={() => void ouvrirLeMenu()}
        >
          <span class="nom">{atelier.titre}</span><Icone nom="bas" taille={13} />
        </button>
      {/if}
    </span>
    {#if !reduite}
      <span class="histoire">
        <BoutonNu
          icone="annuler"
          etiquette={B.annuler}
          disabled={atelier.aAnnuler === null}
          onclick={() => atelier.annuler()}
        />
        <BoutonNu
          icone="refaire"
          etiquette={B.refaire}
          disabled={atelier.aRefaire === null}
          onclick={() => atelier.refaire()}
        />
      </span>
      <nav class="lieux" aria-label={FENETRE.lieux.nom}>
        {#each lieux.offerts as l (l)}
          <button
            type="button"
            class={{ ici: l === lieux.lieu }}
            aria-current={l === lieux.lieu ? 'page' : undefined}
            onclick={() => lieux.aller(l)}
          >
            {FENETRE.lieux.noms[l]}
          </button>
        {/each}
      </nav>
    {/if}
  </div>

  {#if !reduite}
    <div class="milieu">
      <span class="transport">
        <button
          type="button"
          class={['lecture', { joue }]}
          aria-label={joue ? B.arreter : B.lire}
          disabled={!magasin.pret}
          onclick={() => atelier.basculerLecture()}
        >
          <Icone nom={joue ? 'arret' : 'lecture'} />
        </button>
        <button
          type="button"
          class={['prise', { pleine: atelier.aCapturer }]}
          aria-label={T.garder}
          title={atelier.aCapturer ? CLAVIERS.capturer : T.rienAGarder}
          disabled={!atelier.aCapturer}
          onclick={() => atelier.capturer()}
        >
          <Icone nom="rec" taille={14} />
        </button>
      </span>
      <span class="position" role="status" aria-live="off" aria-label={B.position}>{mesure}{reste}</span>
      <span class="tempo">
        {#if recue}
          <span class="recu" title={CLAVIERS.horloge.tempo}>
            <span class="grand">{ecrire(TEMPO, recue.tempo).texte}</span><span class="unite">{TEMPO.unite}</span>
          </span>
        {:else}
          <Reglable id="morceau.tempo" valeur={tempoVu} changer={(v, g) => atelier.reglerTempo(v, g)}>
            <span class="grand">{ecrire(TEMPO, tempoVu).texte}</span><span class="unite">{TEMPO.unite}</span>
          </Reglable>
        {/if}
      </span>
      <button
        type="button"
        class="ton"
        bind:this={ton}
        aria-label={T.tonalite(nomDuTon)}
        aria-haspopup="listbox"
        onclick={() => (tonOuvert = true)}
      >
        <span>{nomDuTon}</span><Icone nom="bas" taille={12} />
      </button>
    </div>
  {/if}

  <div class="droite">
    {#if alertes.length > 0}
      <span class="alerte" role="img" aria-label={alertes.join('. ')} title={alertes.join('. ')}></span>
    {/if}
    <Segments
      forme="pastilles"
      teinte="rose"
      etiquette={FENETRE.modes.nom}
      noms={FENETRE.modes.noms}
      choisi={MODES.indexOf(lieux.mode)}
      choisir={(rang) => lieux.choisirMode(MODES[rang] ?? 'simple')}
    />
    <span class="manettes longues"><Manettes court={complet} /></span>
    <span class="manettes courtes"><Manettes court /></span>
    {#if !reduite}
      <span class="exporter">
        <Bouton
          icone="sortir"
          plein
          teinte="rose"
          disabled={atelier.exporte || !magasin.pret}
          onclick={() => exporter()}
        >
          <span class="mot">
            {#if atelier.exporte}{Math.floor((magasin.exportAvance ?? 0) * 100)}{FINE}%{:else}{B.exporter}{/if}
          </span>
        </Bouton>
      </span>
    {/if}
  </div>
</header>

{#if recents !== null && nom}
  <Menu
    etiquette={M.nom}
    {options}
    traits={recents.length > 0 ? [3, 5, 6] : [3, 5]}
    choisi={-1}
    ancre={nom}
    {choisir}
    fermer={(rendre) => {
      recents = null;
      if (rendre) nom?.focus();
    }}
  />
{/if}
{#if tonOuvert && ton}
  <Menu
    etiquette={T.tonaliteMenu}
    options={[...TONIQUE.choix, ...MODE.choix]}
    traits={[TONIQUE.choix.length]}
    choisi={tonique}
    ancre={ton}
    choisir={choisirTon}
    fermer={(rendre) => {
      tonOuvert = false;
      if (rendre) ton?.focus();
    }}
  />
{/if}

<style>
  header {
    height: 52px;
    flex: none;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 0 16px 0 18px;
    background: var(--nuit);
    box-shadow: inset 0 -1px 0 var(--filet);
    white-space: nowrap;
    -webkit-app-region: drag;
  }
  header.complet {
    gap: 8px;
  }
  header.reduite {
    padding-right: 18px;
  }
  header :global(button) {
    -webkit-app-region: no-drag;
  }
  .gauche,
  .milieu,
  .droite,
  .app,
  .histoire,
  .transport {
    display: flex;
    align-items: center;
    flex: none;
  }
  .gauche,
  .milieu {
    gap: 14px;
  }
  /* La place des trois feux de macOS. */
  .feux {
    width: 52px;
    flex: none;
  }
  .app {
    gap: 8px;
    min-width: 0;
  }
  .projet {
    display: flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
    border-radius: 6px;
    color: var(--legende);
  }
  .nom {
    max-width: 200px;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 15px;
    font-weight: 650;
    color: var(--texte);
  }
  .projet:hover .nom {
    color: var(--blanc);
  }
  .histoire {
    gap: 2px;
  }
  .lieux {
    display: flex;
    gap: 2px;
    flex: none;
  }
  .lieux button {
    height: 32px;
    padding: 0 14px;
    border-radius: 9px;
    font-size: 14px;
    font-weight: 560;
    color: var(--legende);
  }
  .complet .lieux button {
    padding: 0 11px;
  }
  .lieux button:hover {
    color: var(--texte);
  }
  .lieux .ici,
  .lieux .ici:hover {
    background: var(--releve);
    box-shadow: inset 0 1px 0 var(--bord);
    font-weight: 680;
    color: var(--blanc);
  }
  .transport {
    gap: 6px;
  }
  .transport button {
    height: 34px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--releve);
  }
  .lecture {
    width: 46px;
    color: var(--texte);
  }
  .lecture.joue {
    background: var(--vert);
    color: var(--encre);
  }
  .lecture:hover:not(:disabled):not(.joue) {
    background: var(--survol);
  }
  .lecture:disabled {
    color: var(--eteint);
    cursor: default;
  }
  .prise {
    width: 34px;
    color: var(--rouge);
  }
  /* Quelque chose attend d'être gardé. */
  .prise.pleine {
    background: var(--rouge);
    color: var(--encre);
  }
  .prise:disabled {
    cursor: default;
  }
  .position {
    min-width: 62px;
    font-size: 20px;
    font-weight: 650;
    letter-spacing: -0.01em;
    color: var(--blanc);
  }
  .tempo,
  .recu {
    display: flex;
    align-items: baseline;
  }
  .tempo :global(.valeur),
  .recu {
    gap: 4px;
  }
  .grand {
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: var(--blanc);
  }
  .unite {
    font-size: 10px;
    font-weight: 650;
    color: var(--legende);
  }
  .ton {
    height: 28px;
    padding: 0 10px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    gap: 6px;
    background: var(--releve);
    font-size: 13px;
    font-weight: 620;
    color: var(--legende);
  }
  .ton span {
    color: var(--texte);
  }
  .ton:hover {
    background: var(--survol);
  }
  .droite {
    gap: 12px;
  }
  .reduite .droite {
    gap: 14px;
  }
  .manettes {
    display: flex;
  }
  .courtes {
    display: none;
  }
  /* Le calcul du son n'a plus de marge, ou des fils ne sont pas prioritaires. */
  .alerte {
    width: 8px;
    height: 8px;
    flex: none;
    border-radius: 50%;
    background: var(--rouge);
    -webkit-app-region: no-drag;
  }
  .exporter {
    display: flex;
  }
  /* Une fenêtre plus étroite que les maquettes : les contrôleurs perdent leur nom, puis Exporter son mot, puis
     l'unité du tempo et le blanc entre les zones. */
  @media (max-width: 1400px) {
    .longues {
      display: none;
    }
    .courtes {
      display: flex;
    }
  }
  @media (max-width: 1330px) {
    .mot {
      display: none;
    }
    .exporter :global(button) {
      padding: 0 9px !important;
    }
    header.complet .unite {
      display: none;
    }
  }
  @media (max-width: 1250px) {
    header,
    header.complet {
      gap: 6px;
      padding: 0 12px 0 14px;
    }
    .gauche,
    .milieu {
      gap: 9px;
    }
    .droite {
      gap: 8px;
    }
    .nom {
      max-width: 110px;
    }
    .lieux button {
      padding: 0 9px;
    }
    .complet .lieux button {
      padding: 0 7px;
    }
    .position {
      min-width: 56px;
    }
    .droite :global(.pastilles button) {
      padding: 0 9px;
    }
    .unite {
      display: none;
    }
  }
</style>
