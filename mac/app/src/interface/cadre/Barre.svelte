<script lang="ts">
  // La barre du haut : la ligne d'état de la DS, au large (barre() de outils/maquettes_mac_base.py). Le
  // projet à gauche ; ce qui joue au milieu ; l'horloge, la charge, les voix, la sortie à droite. Les
  // trois feux sont ceux de macOS : leur place reste vide.
  import { ecrire, FINE, reglage, TRANCHES } from '../../gen/registre';
  import { auMorceau } from '../../modele';
  import { Bouton, BoutonNu, Diodes, Icone, Logo, Menu, Niveau } from '../composants';
  import { accordAuPas, gabaritsDe, progression } from '../etat/accords';
  import { atelier } from '../etat/atelier.svelte';
  import { magasin } from '../etat/magasin.svelte';
  import { placeDuNiveau, SILENCE } from '../etat/niveaux.svelte';
  import { position, voixAuPlus } from '../etat/vues';
  import { CADRE } from '../textes/cadre';
  import { CHARGE } from '../textes/charge';
  import { CLAVIERS } from '../textes/claviers';
  import { TEXTES } from '../textes/textes';
  import type { Recent } from '../../pont/api';
  import Reglable from './Reglable.svelte';

  const T = CADRE.barre;
  const M = CADRE.menu;
  const TEMPO = reglage('morceau.tempo');
  const SWING = reglage('morceau.swing');
  /** Les diodes des voix : une par voix, jusqu'à douze. */
  const DIODES = 12;
  /** Les projets récents que montre le menu. */
  const RECENTS = 6;

  // Le menu du projet
  let nom: HTMLElement | undefined = $state();
  let recents = $state.raw<Recent[] | null>(null);
  const actions = [
    [M.nouveau, () => atelier.nouveau()],
    [M.ouvrir, () => atelier.ouvrir()],
    [M.enregistrer, () => atelier.enregistrer()],
    [M.enregistrerSous, () => atelier.enregistrerSous()],
    [M.importer, () => atelier.aller('importer')],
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
  const joue = $derived(atelier.joue);
  const [mesure, reste] = $derived(position(magasin.position));
  const accords = $derived(progression(atelier.entendu));
  const accord = $derived(accordAuPas(accords, magasin.position?.pas_morceau ?? 0));
  // Toutes les places de la progression, l'une sur l'autre et invisibles : la plus large donne la
  // largeur, et la touche de lecture ne bouge pas quand l'accord change.
  const gabarits = $derived(gabaritsDe(accords));
  const tempo = $derived(atelier.valeur(auMorceau('morceau.tempo')));
  const swing = $derived(atelier.valeur(auMorceau('morceau.swing')));
  const deLui = $derived(atelier.entendu.morceau.reglages);
  const tempoVu = $derived(atelier.ecoute === null ? tempo : Number(deLui['morceau.tempo'] ?? TEMPO.defaut));
  const swingVu = $derived(atelier.ecoute === null ? swing : Number(deLui['morceau.swing'] ?? SWING.defaut));

  // L'horloge : celle du morceau, ou celle qu'on reçoit. Suivie, c'est son tempo qu'on montre.
  const EXT = 1;
  const HORLOGE = reglage('morceau.horloge');
  const horloge = $derived(atelier.valeur(auMorceau('morceau.horloge')));
  const recue = $derived(
    horloge === EXT && atelier.ecoute === null && (atelier.claviers.horloge?.etat ?? 0) > 0
      ? atelier.claviers.horloge
      : null,
  );
  const motHorloge = $derived.by(() => {
    if (horloge !== EXT) return CLAVIERS.horloge.interne;
    if (recue === null) return CLAVIERS.horloge.aucune;
    return recue.etat === 2 ? CLAVIERS.horloge.suivie(recue.tempo) : CLAVIERS.horloge.recue(recue.tempo);
  });
  const motCapture = $derived(atelier.aCapturer ? CLAVIERS.capturer : CLAVIERS.rienACapturer);

  // Le moteur
  const cpu = $derived(Math.round((magasin.charge?.part ?? 0) * 100));
  const voix = $derived(magasin.voix?.total ?? 0);
  // Un son qu'on essaie peut jouer de l'autre côté que celui de sa piste.
  const surVoix = $derived(voixAuPlus(atelier.essai ?? atelier.entendu, voix));
  const teintes = $derived(
    (magasin.voix?.pistes ?? [])
      .slice(0, 4)
      .flatMap((n, t) => Array.from({ length: n }, () => TRANCHES[t]?.teinte ?? '')),
  );
  const sortie = $derived((atelier.niveaux.tranches[7] ?? [SILENCE, SILENCE]).map(placeDuNiveau));
  const moteur = $derived(
    magasin.moteur.etat === 'pret'
      ? `${TEXTES.moteur.pret(magasin.moteur.version)}, ${TEXTES.moteur.reglages(magasin.moteur.reglages)}`
      : TEXTES.moteur.absent,
  );
  /** Des fils de calcul ne sont pas dans le groupe de travail de la carte : un décrochage viendrait de là. */
  const risque = $derived(magasin.fils !== null);
  const motCharge = $derived(
    [T.charge(moteur, magasin.charge?.decrochages ?? 0), ...(risque ? [CHARGE.fils] : [])].join('. '),
  );
</script>

{#snippet lAccord(nomDeLui: string, suivant: { nom: string; dans: number } | null)}
  <span class="accord-ici">{nomDeLui}</span>
  {#if suivant}
    <span class="fleche">›</span><span class="suivant">{suivant.nom}</span>
    <span class="petit dans">{T.dans(suivant.dans)}</span>
  {/if}
{/snippet}

<header>
  <div class="gauche">
    <Logo />
    <button
      type="button"
      class="projet"
      bind:this={nom}
      aria-label={T.projet(atelier.titre)}
      aria-haspopup="listbox"
      onclick={() => void ouvrirLeMenu()}
    >
      <span class="nom">{atelier.titre}</span><Icone nom="bas" taille={14} />
    </button>
    {#if atelier.projet.origine !== null}
      <span class="origine"><Icone nom="console" taille={13} epaisseur={1.5} />{T.deLaDs}</span>
    {/if}
    <span class="histoire">
      <BoutonNu
        icone="annuler"
        epaisseur={1.6}
        etiquette={T.annuler}
        disabled={atelier.aAnnuler === null}
        onclick={() => atelier.annuler()}
      />
      <BoutonNu
        icone="refaire"
        epaisseur={1.6}
        etiquette={T.refaire}
        disabled={atelier.aRefaire === null}
        onclick={() => atelier.refaire()}
      />
    </span>
  </div>

  <div class="milieu">
    <span class="transport">
      <button
        type="button"
        class={['lecture', { joue }]}
        aria-label={joue ? T.arreter : T.lire}
        disabled={!magasin.pret}
        onclick={() => atelier.basculerLecture()}
      >
        <Icone nom={joue ? 'arret' : 'lecture'} />
      </button>
      <button
        type="button"
        class="prise"
        aria-label={CLAVIERS.capturer}
        title={motCapture}
        disabled={!atelier.aCapturer}
        onclick={() => atelier.capturer()}
      >
        <Icone nom="rec" taille={14} />
      </button>
    </span>
    <span class="position" role="status" aria-live="off" aria-label={T.position}>
      {mesure}<span class="reste">{reste}</span>
    </span>
    <span class="temps">
      {#if recue}
        <span class="recu" title={CLAVIERS.horloge.tempo}>
          <span class="grand">{ecrire(TEMPO, recue.tempo).texte}</span><span class="unite">{TEMPO.unite}</span>
        </span>
      {:else}
        <Reglable id="morceau.tempo" valeur={tempoVu} changer={(v, g) => atelier.reglerTempo(v, g)}>
          <span class="grand">{ecrire(TEMPO, tempoVu).texte}</span><span class="unite">{TEMPO.unite}</span>
        </Reglable>
      {/if}
      <span class="swing">
        <Reglable
          id="morceau.swing"
          valeur={swingVu}
          changer={(v, g) => atelier.regler(auMorceau('morceau.swing'), v, g)}
        >
          <span class="petit">{T.swing} {ecrire(SWING, swingVu).texte}{FINE}{SWING.unite}</span>
        </Reglable>
      </span>
    </span>
    <span class="accords" title={T.accord}>
      {#each gabarits as g, i (i)}
        <span class="gabarit" aria-hidden="true">{@render lAccord(g.nom, g.suivant)}</span>
      {/each}
      {#if accord}<span class="accord">{@render lAccord(accord.nom, accord.suivant)}</span>{/if}
    </span>
  </div>

  <div class="droite">
    <button
      type="button"
      class={['horloge', { suivie: recue !== null }]}
      aria-label={motHorloge}
      title={motHorloge}
      onclick={() => atelier.regler(auMorceau('morceau.horloge'), horloge === EXT ? 0 : EXT)}
    >
      <!-- « INT » donne la largeur : la barre ne bouge pas quand on passe à « EXT », un peu plus large. -->
      <span class="etalon" aria-hidden="true">{HORLOGE.choix[0]}</span>
      <span class="mot">{HORLOGE.choix[horloge]}</span>
    </button>
    <span class={['petit', 'charge', { deux: cpu >= 10, risque }]} title={motCharge}>
      {#if risque}<span class="alerte" role="img" aria-label={CHARGE.fils}></span>{/if}
      {T.cpu}
      {cpu}{FINE}%
    </span>
    <span class="voix" title={T.voix(voix, surVoix)}>
      <span class="diodes"><Diodes nombre={DIODES} {teintes} hauteur={8} /></span>
      <span class={['compte', { deux: voix >= 10 }]}>{voix}<span class="sur">/{surVoix}</span></span>
    </span>
    <Niveau valeurs={sortie} nom={T.sortie} />
    <Bouton
      icone="sortir"
      plein
      teinte="rose"
      disabled={atelier.exporte || !magasin.pret}
      onclick={() => void atelier.exporter()}
    >
      {#if atelier.exporte}{Math.floor((magasin.exportAvance ?? 0) * 100)}{FINE}%{:else}{T.exporter}{/if}
    </Bouton>
  </div>
</header>

{#if recents !== null && nom}
  <Menu
    etiquette={M.nom}
    {options}
    traits={recents.length > 0 ? [2, 4, 5] : [2, 4]}
    choisi={-1}
    ancre={nom}
    {choisir}
    fermer={(rendre) => {
      recents = null;
      if (rendre) nom?.focus();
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
    padding: 0 16px 0 20px;
    background: var(--nuit);
    border-bottom: 1px solid var(--filet);
    white-space: nowrap;
    -webkit-app-region: drag;
  }
  header :global(button) {
    -webkit-app-region: no-drag;
  }
  /* À gauche et à droite, la même part de ce qui reste : le milieu est au milieu de la fenêtre, tant
     que chacun tient. */
  .gauche,
  .droite {
    flex: 1 0 0;
    min-width: max-content;
    display: flex;
    align-items: center;
  }
  .gauche {
    gap: 12px;
  }
  /* Les trois feux de macOS ; et ce qui sépare toujours le milieu de la droite. En éléments, pas en marges
     intérieures : elles compteraient dans le partage, et le milieu ne serait plus au milieu. */
  .gauche::before,
  .droite::before {
    content: '';
    flex: none;
    width: 60px;
  }
  .droite::before {
    width: 1px;
  }
  .projet {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--legende);
    border-radius: 5px;
  }
  .nom {
    max-width: 220px;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 15px;
    font-weight: 650;
    color: var(--texte);
  }
  .projet:hover .nom {
    color: var(--blanc);
  }
  .origine {
    display: flex;
    align-items: center;
    gap: 5px;
    height: 22px;
    padding: 0 8px;
    border-radius: 6px;
    background: var(--releve);
    color: var(--second);
    font-size: 11px;
    font-weight: 600;
  }
  .histoire {
    display: flex;
    gap: 14px;
    margin-left: 4px;
    padding: 6px;
  }
  .milieu {
    flex: 0 1 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 20px;
  }
  .transport {
    display: flex;
    gap: 6px;
  }
  .transport button {
    width: 44px;
    height: 32px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--releve);
    color: var(--texte);
  }
  .transport button:hover:not(:disabled) {
    background: var(--survol);
  }
  .transport .joue,
  .transport .joue:hover:not(:disabled) {
    background: var(--vert);
    color: var(--encre_lecture);
  }
  .transport .prise {
    width: 36px;
  }
  /* Quelque chose attend d'être posé. */
  .transport .prise:not(:disabled) {
    color: var(--rouge);
  }
  .transport button:disabled {
    color: var(--eteint);
    cursor: default;
  }
  .position {
    min-width: 62px;
    font-size: 22px;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: var(--blanc);
  }
  .reste {
    font-weight: 500;
    color: var(--legende);
  }
  .temps {
    display: flex;
    align-items: baseline;
    gap: 14px;
  }
  .grand {
    font-size: 22px;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: var(--blanc);
  }
  .unite {
    font-size: 11px;
    font-weight: 600;
    color: var(--legende);
  }
  .petit {
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .accords {
    display: grid;
    min-width: 0;
    overflow: hidden;
  }
  .accords > * {
    grid-area: 1 / 1;
    display: flex;
    align-items: baseline;
    gap: 8px;
  }
  .gabarit {
    visibility: hidden;
  }
  .accord-ici {
    font-size: 18px;
    font-weight: 700;
    color: var(--rose);
  }
  .fleche {
    font-size: 13px;
    font-weight: 500;
    color: var(--discret);
  }
  .suivant {
    font-size: 14px;
    font-weight: 600;
    color: var(--second);
  }
  .droite {
    justify-content: flex-end;
    gap: 13px;
  }
  .horloge {
    position: relative;
    padding: 2px 7px;
    border-radius: 5px;
    box-shadow: inset 0 0 0 1.5px var(--creux);
    font-size: 11px;
    font-weight: 700;
    color: var(--second);
  }
  .horloge .etalon {
    visibility: hidden;
  }
  .horloge .mot {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
  }
  .horloge:hover {
    color: var(--texte);
  }
  .horloge.suivie {
    color: var(--vert);
  }
  .recu {
    display: flex;
    align-items: baseline;
    gap: 6px;
  }
  .voix {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .compte {
    font-size: 11px;
    font-weight: 600;
  }
  .sur {
    color: var(--legende);
  }
  /* Un second chiffre prend sur les écarts : rien ne se pousse quand la charge ou les voix montent. */
  .petit.deux {
    margin-left: -1ch;
  }
  .compte.deux {
    margin: 0 -0.5ch;
  }
  /* Le son peut décrocher : la charge en rouge, et un point dans l'écart, qui ne pousse rien. */
  .charge {
    position: relative;
  }
  .charge.risque {
    color: var(--rouge);
  }
  .alerte {
    position: absolute;
    right: -9px;
    top: 50%;
    width: 5px;
    height: 5px;
    margin-top: -2.5px;
    border-radius: 50%;
    background: var(--rouge);
  }
  @media (max-width: 1400px) {
    .swing {
      display: none;
    }
  }
  @media (max-width: 1320px) {
    .origine,
    .diodes {
      display: none;
    }
  }
  @media (max-width: 1240px) {
    .dans {
      display: none;
    }
  }
</style>
