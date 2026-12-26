<script lang="ts">
  // La barre de la fenêtre à deux modes (barre2() d'outils/maquettes_compo.py) : le projet et son menu, annuler et
  // refaire, COMPO | LIVE ; lire, garder ● ce qu'on vient de jouer, la position, le tempo, la tonalité ; les deux
  // contrôleurs, Exporter. Trois parts : la lecture reste au milieu de la fenêtre, quoi qu'il y ait à gauche et à
  // droite. Les trois feux sont ceux de macOS : leur place reste vide.
  //
  // « Au plus simple » (S200) y ajoute, à droite : la place de la ligne d'aide (aide/Aide.svelte, trouvée seule ;
  // S216 la remplit), entre la tonalité et l'interrupteur « Expert », lui-même à gauche des contrôleurs. L'aide prend
  // ce qui reste et ne pousse rien ; dans une fenêtre étroite elle n'est pas posée du tout.
  //
  // « DS original » (S217) est au menu d'un morceau repris de la DS : coché, la console le joue, et une marque le dit à
  // côté du nom (etat/original.svelte.ts).
  //
  // Ce qui va mal se dit d'un point rouge et de sa bulle.
  import { ecrire, FINE, reglage } from '../../gen/registre';
  import { auMorceau } from '../../modele';
  import type { Recent } from '../../pont/api';
  import { Bouton, BoutonNu, Icone, Logo, Menu, Segments } from '../composants/grille';
  import { atelier } from '../etat/atelier.svelte';
  import { MESURES, PAS_PAR_MESURE } from '../etat/lieux.svelte';
  import { magasin } from '../etat/magasin.svelte';
  import { modes, MODES } from '../etat/modes.svelte';
  import { original } from '../etat/original.svelte';
  import { position, tonalite } from '../etat/vues';
  import { exporter, importer } from './actions';
  import { lecture } from '../ecrans/morceau/lecture.svelte';
  import Reglable from './Reglable.svelte';
  import { ouvrirLeDepart } from '../feuilles/depart/ouvrir';
  import { CADRE } from '../textes/cadre';
  import { CHARGE } from '../textes/charge';
  import { CLAVIERS } from '../textes/claviers';
  import { FENETRE } from '../textes/fenetre';
  import { MODES_TEXTES } from '../textes/modes';
  import { SIMPLE } from '../textes/simple';
  import { REPRISE } from '../textes/simple-reprise';
  import { mini } from '../pupitre/mini.svelte';
  import Manettes from './Manettes.svelte';
  import { aideTrouvee } from './trouver';

  /** Réduite : sous une feuille qui prend toute la fenêtre (le départ), il ne reste que l'app et les contrôleurs. */
  let { reduite = false }: { reduite?: boolean } = $props();

  const T = FENETRE.barre;
  const B = CADRE.barre;
  const M = CADRE.menu;
  const E = SIMPLE.expert;
  const O = REPRISE.original;
  /** La ligne d'aide, si sa fiche est faite. */
  const Aide = aideTrouvee();
  /** À cette largeur et en dessous, la barre se resserre (le @media du bas) : l'aide n'y a plus sa place. */
  const ETROITE = 1250;
  const aidePosee = $derived(!reduite && modes.largeur > ETROITE);
  const TEMPO = reglage('morceau.tempo');
  const TONIQUE = reglage('morceau.tonique');
  const MODE = reglage('morceau.mode');
  /** Les projets récents que montre le menu. */
  const RECENTS = 6;
  /** Au-delà, le calcul du son n'a plus de marge (la visée du plan : moins de 80 %). */
  const CHARGE_HAUTE = 0.8;

  // Le menu du projet
  let nom: HTMLElement | undefined = $state();
  let recents = $state.raw<Recent[] | null>(null);
  const DE_L_APP: readonly (readonly [texte: string, faire: () => unknown])[] = [
    // Comme ⌘N : le départ et ses cinq cartes, jamais un morceau vide d'office (S210).
    [M.nouveau, () => ouvrirLeDepart()],
    [M.ouvrir, () => atelier.ouvrir()],
    [M.enregistrer, () => atelier.enregistrer()],
    [M.enregistrerSous, () => atelier.enregistrerSous()],
    [M.importer, () => importer()],
  ];
  // La console à la place de l'Atelier : seulement pour un morceau qu'elle sait jouer.
  const actions = $derived(original.offert ? [...DE_L_APP, [O.nom, () => original.basculer()] as const] : DE_L_APP);
  // Ce qui touche au côté d'une piste la rendrait à l'Atelier pendant que c'est coché : on le redit au moteur.
  $effect(() => original.tenir());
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
  // La position. En Compo on lit la boucle : la mesure se compte dans ses quatre ; en Live, c'est celle du morceau.
  const ici = $derived.by(() => {
    const p = lecture.position;
    if (p === null || modes.mode !== 'compo') return p;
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

<header class={{ reduite }}>
  <div class="part">
    <div class="gauche">
      <span class="feux"></span>
      <span class="app">
        {#if reduite}
          <Logo />
          <span class="nom">{FENETRE.app}</span>
        {:else}
          <!-- La pieuvre ouvre sa fenêtre. -->
          <button
            type="button"
            class="logo"
            aria-label={T.mini}
            title={T.mini}
            aria-pressed={mini.ouverte}
            onclick={() => mini.basculer()}
          >
            <Logo />
          </button>
          <button
            type="button"
            class="projet"
            bind:this={nom}
            aria-label={B.projet(atelier.titre)}
            aria-haspopup="listbox"
            onclick={() => void ouvrirLeMenu()}
          >
            <span class="nom">{atelier.titre}</span>
            {#if original.coche}<span class="ds" title={O.bulle}>{O.marque}</span>{/if}
            <Icone nom="bas" taille={13} />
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
        <Segments
          forme="pastilles"
          teinte="rose"
          hauteur={30}
          etiquette={MODES_TEXTES.modes.nom}
          noms={MODES.map((m) => MODES_TEXTES.modes.noms[m])}
          choisi={MODES.indexOf(modes.mode)}
          choisir={(rang) => modes.aller(MODES[rang] ?? 'compo')}
        />
      {/if}
    </div>
  </div>

  {#if !reduite}
    <div class="milieu">
      <span class="transport">
        <button
          type="button"
          class={['lecture', { joue }]}
          data-arrivee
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

  <div class="part fin">
    {#if aidePosee}
      <!-- La place de la ligne d'aide : ce qui reste entre la tonalité et l'interrupteur. Elle coupe ce qui dépasse. -->
      <div class="aide" data-barre="aide">
        {#if Aide}<Aide />{/if}
      </div>
    {/if}
    <div class="droite">
      {#if alertes.length > 0}
        <span class="alerte" role="img" aria-label={alertes.join('. ')} title={alertes.join('. ')}></span>
      {/if}
      {#if !reduite}
        <button
          type="button"
          class="expert"
          role="switch"
          aria-checked={modes.expert}
          aria-label={E.nom}
          title={E.bulle(modes.expert)}
          onclick={() => modes.basculerExpert()}
        >
          <span class="dit">{E.nom}</span><span class="rail"><span class="bille"></span></span>
        </button>
      {/if}
      <span class="manettes longues"><Manettes /></span>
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
  </div>
</header>

{#if recents !== null && nom}
  <Menu
    etiquette={M.nom}
    {options}
    traits={recents.length > 0 ? [2, 4, actions.length] : [2, 4]}
    choisi={original.coche ? DE_L_APP.length : -1}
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
    gap: 16px;
    padding: 0 16px 0 18px;
    background: var(--nuit);
    box-shadow: inset 0 -1px 0 var(--filet);
    white-space: nowrap;
    -webkit-app-region: drag;
  }
  header.reduite {
    padding-right: 18px;
  }
  header :global(button) {
    -webkit-app-region: no-drag;
  }
  /* Deux parts égales autour du milieu : la lecture reste au centre de la fenêtre. */
  .part {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
  }
  .part.fin {
    justify-content: flex-end;
    gap: 12px;
  }
  /* La ligne d'aide : ce qui reste de la part de droite. Elle ne pousse rien, et coupe ce qui dépasse. */
  .aide {
    flex: 1 1 0;
    min-width: 0;
    height: 32px;
    display: flex;
    align-items: center;
    overflow: hidden;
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
  /* Un long nom de projet se coupe avant de pousser la lecture hors du milieu. */
  .gauche {
    flex: 0 1 auto;
    min-width: 0;
  }
  /* La place des trois feux de macOS. */
  .feux {
    width: 52px;
    flex: none;
  }
  .app {
    gap: 8px;
    flex: 0 1 auto;
    min-width: 0;
  }
  .logo {
    display: flex;
    flex: none;
    border-radius: 6px;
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
  /* « DS original » est coché : la console joue ce morceau. */
  .ds {
    flex: none;
    padding: 1px 5px;
    border-radius: 5px;
    background: var(--releve);
    font-size: 10px;
    font-weight: 700;
    color: var(--rose);
  }
  .histoire {
    gap: 2px;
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
  /* « Expert » : son mot, et un interrupteur qui prend la teinte de l'app quand il est mis. */
  .expert {
    height: 28px;
    flex: none;
    padding: 0 8px 0 10px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    font-weight: 650;
    color: var(--legende);
  }
  .expert:hover {
    background: var(--releve);
  }
  .expert[aria-checked='true'] {
    color: var(--texte);
  }
  .rail {
    position: relative;
    width: 26px;
    height: 16px;
    flex: none;
    border-radius: 8px;
    background: var(--releve);
    box-shadow: inset 0 0 0 1px var(--creux);
  }
  .expert:hover .rail {
    background: var(--survol);
  }
  .bille {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--legende);
  }
  .expert[aria-checked='true'] .rail {
    background: var(--rose);
    box-shadow: none;
  }
  .expert[aria-checked='true'] .bille {
    left: 13px;
    background: var(--encre);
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
  /* Une fenêtre plus étroite que les maquettes : les contrôleurs perdent leur nom, puis tout se resserre et le tempo
     perd son unité. */
  @media (max-width: 1400px) {
    .longues {
      display: none;
    }
    .courtes {
      display: flex;
    }
  }
  @media (max-width: 1250px) {
    header {
      gap: 10px;
      padding: 0 12px 0 14px;
    }
    .gauche,
    .milieu {
      gap: 9px;
    }
    .droite {
      gap: 8px;
    }
    .expert {
      padding: 0 6px 0 8px;
      gap: 6px;
    }
    .position {
      min-width: 56px;
    }
    .gauche :global(.pastilles button) {
      padding: 0 9px;
    }
    .unite {
      display: none;
    }
  }
</style>
