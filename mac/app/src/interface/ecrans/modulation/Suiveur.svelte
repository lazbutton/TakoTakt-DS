<script lang="ts">
  // Le suiveur : ce qu'il écoute, la courbe qu'il en tire (les frappes de la mesure qui joue), ses réglages,
  // et les deux premiers buts qu'il mène.
  import { MODULES, reglage, TRANCHES, type IdReglage } from '../../../gen/registre';
  import { BATTERIE } from '../../../modele';
  import { Cellule, CelluleLibre, chemin, Menu, Module, nouveauGeste, Rang } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import { MODULATION as T } from '../../textes/modulation';
  import { frappesEcoutees, trancheEcoutee } from './ecoute';
  import { poserFil } from './fils';
  import { colonnesDe, filsDe, nomDuBut, suivre } from './lois';
  import Vers from './Vers.svelte';

  interface Props {
    tranche: number;
    hauteur: number;
    choisir: (source: string, cible: string) => void;
    selection: { source: string; cible: string };
  }
  let { tranche, hauteur, choisir, selection }: Props = $props();

  const R = reglage('suiveur.source');
  const DU_REGISTRE = MODULES.find((m) => m.module === 'suiveur');
  const NOM = DU_REGISTRE?.nom ?? '';
  const lire = (id: IdReglage): number => atelier.valeur({ tranche, rang: 0, id });
  const changer =
    (id: IdReglage) =>
    (v: number, geste: number): void =>
      atelier.regler({ tranche, rang: 0, id }, v, geste);

  const source = $derived(lire('suiveur.source'));
  const nomDeSource = $derived(R.choix[source] ?? '');
  const teinte = $derived(TRANCHES[trancheEcoutee(source)]?.teinte ?? 'cyan');

  const tempo = $derived(magasin.position?.tempo || atelier.valeur({ tranche: 255, rang: 0, id: 'morceau.tempo' }));
  const msParDouble = $derived(15_000 / tempo);
  const frappes = $derived(frappesEcoutees(atelier.projet, source, magasin.position?.mesure ?? 0, tempo));
  const params = $derived({
    attaque: lire('suiveur.attaque'),
    tient: lire('suiveur.tient'),
    relache: lire('suiveur.relache'),
    seuil: lire('suiveur.seuil'),
  });

  let l = $state(0);
  let h = $state(0);
  const [G, D] = [14, 14];
  const bas = $derived(h - 14);
  const haut = $derived(h < 110 ? 30 : 36);
  const x = (ms: number): number => G + ((l - G - D) * ms) / (16 * msParDouble);

  const courbe = $derived.by((): [number, number][] => {
    const duree = 16 * msParDouble;
    // Des points réguliers, et un à chaque sommet, pour qu'aucune attaque ne se perde entre deux.
    const temps = [
      ...Array.from({ length: 221 }, (_, i) => (duree * i) / 220),
      ...frappes.flatMap((f) => [f.ms, f.ms + params.attaque]).filter((t) => t >= 0 && t <= duree),
    ].sort((a, b) => a - b);
    return temps.map((t) => [x(t), bas - (bas - haut) * suivre(frappes, params, t)]);
  });

  /** Le niveau que dit le moteur, et la place de la mesure où il l'est (null : à l'arrêt). */
  const niveau = $derived(atelier.regards.modulations(tranche)?.suiveur ?? null);
  const pas = $derived(atelier.joue ? (magasin.position?.pas_morceau ?? null) : null);

  /** Le son écouté, dessiné en éclats qui s'éteignent : une illustration, pas sa forme exacte. */
  const eclats = $derived(
    frappes
      .filter((f) => f.ms >= 0)
      .map((f) => {
        const milieu = (bas + haut - 2) / 2;
        const demi = ((bas - haut - 2) / 2) * Math.min(f.niveau * 1.2, 1);
        const duree = Math.min(260, 16 * msParDouble - f.ms);
        const dessus: [number, number][] = [];
        const dessous: [number, number][] = [];
        for (let i = 0; i <= 48; i++) {
          const t = (duree * i) / 48;
          const a = Math.exp(-t / 45) * demi;
          dessus.push([x(f.ms + t), milieu - a * (0.15 + 0.85 * Math.abs(Math.sin(i * 2.3)))]);
          dessous.push([x(f.ms + t), milieu + a * (0.15 + 0.85 * Math.abs(Math.cos(i * 1.9)))]);
        }
        return chemin([...dessus, ...dessous.reverse()], true);
      }),
  );

  // Les buts du suiveur, dans l'ordre de la grille.
  const colonnes = $derived(colonnesDe(tranche));
  const buts = $derived(
    filsDe(atelier.projet.pistes[tranche]?.son.fils ?? [], 'suiveur', colonnes).toSorted((a, b) => a.rang - b.rang),
  );
  const libres = $derived(colonnes.filter((c) => !buts.some((b) => b.fil.cible === c.id)));
  const nomDe = (cible: string): string => {
    const b = nomDuBut(cible);
    return b.groupe === '' ? b.nom : `${b.nom} · ${b.groupe}`;
  };

  let menuSource = $state<HTMLElement | null>(null);
  let menuBut = $state<HTMLElement | null>(null);

  const COURTS = (DU_REGISTRE?.reglages ?? []).filter((c) => c !== 'source');
</script>

<Module titre={NOM} teinte="citron" {hauteur} droite={nomDeSource} choisir={(a) => (menuSource = a)}>
  {#snippet ecran()}
    <div class="ecran" bind:clientWidth={l} bind:clientHeight={h}>
      {#if l > 0 && h > 0}
        <svg width={l} height={h} role="img" aria-label={T.suiveur.ecran(nomDeSource)}>
          {#each { length: 16 }, i (i)}<path class="temps" d="M{x(i * msParDouble)} {bas - 3}v3" />{/each}
          {#each eclats as d, i (i)}<path
              class="eclat"
              style:fill="color-mix(in srgb, var(--{teinte}) 62%, var(--ecran))"
              {d}
            />{/each}
          <path class="courbe" d={chemin(courbe)} />
          {#if niveau !== null && (niveau > 0 || pas !== null)}
            {const yn = $derived(bas - (bas - haut) * Math.min(niveau, 1))}
            <path class="niveau" data-niveau={niveau.toFixed(3)} d="M{G} {yn}H{l - D}" />
            {#if pas !== null}
              {const xn = $derived(x((pas % 16) * msParDouble))}
              <path class="tete" d="M{xn} {haut - 4}V{bas}" />
              <circle class="ici" cx={xn} cy={yn} r="4.5" />
            {/if}
          {/if}
        </svg>
      {/if}
    </div>
  {/snippet}

  <Rang>
    {#each COURTS as court, i (court)}
      {const id = `suiveur.${court}` as IdReglage}
      <Cellule {id} valeur={lire(id)} changer={changer(id)} premiere={i === 0} />
    {/each}
  </Rang>
  {#if colonnes.length > 0}
    <Rang>
      {#each [0, 1] as k (k)}
        {const b = $derived(buts[k])}
        {const legende = k === 0 ? T.suiveur.vers : T.suiveur.etVers}
        {#if b}
          <Vers
            {legende}
            but={nomDuBut(b.fil.cible).nom}
            nom={T.lien.ecran(NOM, nomDe(b.fil.cible))}
            valeur={Number(b.fil.reglages['fil.quantite'] ?? 0)}
            changer={(v, g) => atelier.regler({ tranche, rang: b.rang, id: 'fil.quantite' }, v, g)}
            prendre={() => choisir('suiveur', b.fil.cible)}
            tenue={selection.source === 'suiveur' && selection.cible === b.fil.cible}
            premiere={k === 0}
          />
        {:else}
          <CelluleLibre
            {legende}
            texte={T.sansBut}
            premiere={k === 0}
            onclick={(e) => (menuBut = e.currentTarget as HTMLElement)}
          />
        {/if}
      {/each}
    </Rang>
  {/if}
</Module>

{#if menuSource}
  <Menu
    etiquette={T.suiveur.choisirSource}
    options={R.choix}
    choisi={source}
    traits={[BATTERIE]}
    ancre={menuSource}
    choisir={(v) => atelier.regler({ tranche, rang: 0, id: 'suiveur.source' }, v, nouveauGeste())}
    fermer={(rendre) => {
      if (rendre) menuSource?.focus();
      menuSource = null;
    }}
  />
{/if}
{#if menuBut}
  <Menu
    etiquette={T.suiveur.choisirBut}
    options={libres.map((c) => `${c.groupe} · ${c.nom}`)}
    choisi={-1}
    traits={libres.flatMap((c, i) => (i > 0 && libres[i - 1]?.groupe !== c.groupe ? [i] : []))}
    ancre={menuBut}
    choisir={(i) => {
      const cible = libres[i]?.id;
      if (cible === undefined) return;
      if (poserFil(atelier, tranche, 'suiveur', cible, nouveauGeste()) === null)
        atelier.annoncer(T.grille.pleine, true);
      else choisir('suiveur', cible);
    }}
    fermer={(rendre) => {
      if (rendre) menuBut?.focus();
      menuBut = null;
    }}
  />
{/if}

<style>
  .ecran {
    position: absolute;
    inset: 0;
  }
  svg {
    display: block;
  }
  path {
    fill: none;
  }
  .temps {
    stroke: var(--bord);
  }
  .niveau {
    stroke: color-mix(in srgb, var(--citron) 60%, var(--ecran));
    stroke-dasharray: 3 3;
  }
  .tete {
    stroke: var(--vert);
    stroke-width: 1.5;
  }
  .ici {
    fill: var(--citron);
  }
  .courbe {
    stroke: var(--citron);
    stroke-width: 2;
    stroke-linejoin: round;
  }
</style>
