<script lang="ts">
  // Exporter (grille/Exporter) : le morceau entier, la boucle, ou les pistes une par fichier ; le format et la
  // fréquence ; où. Ce qui est dit d'avance : plan.ts. L'export lui-même est celui de l'atelier : il avance, se termine
  // ou échoue comme ailleurs, un seul à la fois ; fermer la feuille ne l'arrête pas.
  import { untrack } from 'svelte';

  import { FINE } from '../../../gen/registre';
  import { auMorceau } from '../../../modele';
  import { choixParTouche } from '../../composants/gestes';
  import { Bouton, BoutonNu, Feuille, Icone, Segments } from '../../composants/grille';
  import { atelier } from '../../etat/atelier.svelte';
  import { lieux } from '../../etat/lieux.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import { EXPORTER } from '../../textes/exporter';
  import { SIMPLE_PLUGINS } from '../../textes/simple-plugins';
  import Choix from './Choix.svelte';
  import { fichier, formatsPour } from './format.svelte';
  import {
    CHOIX,
    demandeDe,
    dureeDite,
    fichiersDesPistes,
    montrer,
    nomPropose,
    nomsDesFichiers,
    type Choix as Quoi,
  } from './plan';

  const demande = untrack(() => lieux.feuille?.pour);
  const dAbord = CHOIX.find(
    (c) => typeof demande === 'object' && demande !== null && 'quoi' in demande && demande.quoi === c,
  );
  let choix = $state<Quoi>(dAbord ?? 'morceau');
  const formats = $derived(formatsPour(choix, fichier.format));

  /** Un plugin qui manque ou ne s'est pas chargé n'est pas dans le fichier : l'export est ce qu'on entend. */
  // (D'un bras imprimé, on a ce qu'il joue.)
  const sans = $derived(atelier.plugins.muets(atelier.projet).filter((x) => !atelier.impressions.joue(x.tranche)));
  const scenes = $derived(atelier.valeur(auMorceau('morceau.nb_scenes')));
  const fichiers = $derived(fichiersDesPistes(atelier.projet).length);
  const dit = $derived({
    morceau: EXPORTER.choix.morceau.dit(scenes),
    boucle: EXPORTER.choix.boucle.dit,
    pistes: EXPORTER.choix.pistes.dit(fichiers),
  });

  // Où iraient les fichiers. Ce qu'on a choisi pour un des trois choix reste le sien tant que la feuille est ouverte.
  let chemin = $state<string | null>(null);
  const choisis: Partial<Record<Quoi, string>> = {};
  let tour = 0;
  const demandeDeDestination = (c: Quoi, changer: boolean) => ({
    nom: nomPropose(c, atelier.titre),
    quoi: c === 'pistes' ? (1 as const) : (0 as const),
    changer,
  });
  async function proposer(c: Quoi): Promise<void> {
    const n = ++tour;
    const r = choisis[c] ?? (await atelier.destination(demandeDeDestination(c, false)));
    if (n === tour) chemin = r;
  }
  $effect(() => {
    const c = choix;
    void atelier.titre;
    untrack(() => void proposer(c));
  });
  async function changer(): Promise<void> {
    const c = choix;
    const r = await atelier.destination(demandeDeDestination(c, true));
    if (r === null) return;
    choisis[c] = r;
    if (choix === c) await proposer(c);
  }

  // L'export parti d'ici ferme la feuille quand il a fini ; raté, elle reste.
  let parti = $state(false);
  async function exporter(): Promise<void> {
    if (chemin === null) return;
    const d = demandeDe(
      { choix, format: fichier.format, frequence: fichier.frequence },
      nomPropose(choix, atelier.titre),
      chemin,
      nomsDesFichiers(atelier.projet),
    );
    parti = await atelier.exporter(d.quoi, d.choix);
  }
  $effect(() => {
    if (!parti || atelier.exporte) return;
    parti = false;
    if (atelier.annonce?.erreur !== true) untrack(() => lieux.fermer());
  });

  const pret = $derived(!atelier.exporte && magasin.pret && chemin !== null && (choix !== 'pistes' || fichiers > 0));

  function auxFleches(e: KeyboardEvent & { currentTarget: HTMLElement }): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const vers = choixParTouche(CHOIX.indexOf(choix), CHOIX.length, e.key);
    const c = vers === null ? undefined : CHOIX[vers];
    if (c === undefined) return;
    e.preventDefault();
    choix = c;
    const b = e.currentTarget.parentElement?.querySelector<HTMLElement>(`[data-choix="${c}"]`);
    b?.focus();
  }
</script>

<Feuille etiquette={EXPORTER.titre} largeur={560} marge="20px" ecart={10}>
  <div class="tete">
    <h2>{EXPORTER.titre}</h2>
    <BoutonNu icone="croix" etiquette={EXPORTER.fermer} cote={30} ton="second" onclick={() => lieux.fermer()} />
  </div>

  <div class="choix" role="radiogroup" aria-label={EXPORTER.quoi}>
    {#each CHOIX as c (c)}
      <Choix
        nom={c}
        titre={EXPORTER.choix[c].titre}
        dit={dit[c]}
        duree={dureeDite(atelier.projet, c)}
        choisi={choix === c}
        choisir={() => (choix = c)}
        onkeydown={auxFleches}
      />
    {/each}
  </div>

  <div class="filet"></div>

  <div class="rangee">
    <span class="nom">{EXPORTER.fichier}</span>
    <Segments
      neutre
      etiquette={EXPORTER.format}
      noms={formats.map((x) => x.nom)}
      choisi={formats.findIndex((x) => x.code === fichier.format)}
      choisir={(rang) => (fichier.format = formats[rang]?.code ?? fichier.format)}
    />
    <Segments
      neutre
      etiquette={EXPORTER.frequence}
      noms={EXPORTER.frequences.map((x) => x.nom)}
      choisi={EXPORTER.frequences.findIndex((x) => x.hz === fichier.frequence)}
      choisir={(rang) => (fichier.frequence = EXPORTER.frequences[rang]?.hz ?? fichier.frequence)}
    />
  </div>
  <div class="rangee">
    <span class="nom">{EXPORTER.dans}</span>
    <span class="dossier"><Icone nom="dossier" taille={15} /></span>
    <span class="chemin" data-chemin title={chemin}>{chemin === null ? '' : montrer(chemin)}</span>
    <Bouton hauteur={28} corps={12} disabled={atelier.exporte} onclick={() => void changer()}>
      {EXPORTER.changer}
    </Bouton>
  </div>

  {#if sans.length > 0}
    <p class="sans" role="status" data-sans-plugins>{SIMPLE_PLUGINS.export(sans.map((x) => x.nom))}</p>
  {/if}

  <div class="bas">
    <Bouton hauteur={40} onclick={() => lieux.fermer()}>
      {atelier.exporte ? EXPORTER.fermer : EXPORTER.annuler}
    </Bouton>
    <Bouton icone="sortir" plein teinte="rose" hauteur={40} corps={14} disabled={!pret} onclick={() => void exporter()}>
      {#if atelier.exporte}{Math.floor((magasin.exportAvance ?? 0) * 100)}{FINE}%{:else}{EXPORTER.exporter}{/if}
    </Bouton>
  </div>
</Feuille>

<style>
  .tete {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 720;
    letter-spacing: -0.01em;
    color: var(--blanc);
  }
  .choix {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 10px;
  }
  .filet {
    flex: none;
    height: 1px;
    margin: 6px 0;
    background: var(--filet);
  }
  .rangee {
    display: flex;
    flex: none;
    align-items: center;
    gap: 10px;
    height: 30px;
  }
  .nom {
    width: 64px;
    flex: none;
    font-size: 12px;
    font-weight: 560;
    color: var(--legende);
  }
  .dossier {
    display: flex;
    color: var(--second);
  }
  .chemin {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
    font-weight: 560;
    color: var(--second);
  }
  .sans {
    flex: none;
    margin: 0;
    font-size: 12px;
    font-weight: 500;
    color: var(--second);
  }
  .bas {
    display: flex;
    flex: none;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 16px;
  }
  /* 110 et 150 de large, comme sur la planche. */
  .bas > :global(button:first-child) {
    width: 110px;
  }
  .bas > :global(button:last-child) {
    width: 150px;
  }
</style>
