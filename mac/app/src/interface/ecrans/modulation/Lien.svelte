<script lang="ts">
  // Le détail du fil choisi : ce qu'il fait de son réglage (l'écran), et ses réglages.
  import { ecrireEnLigne, MODULES, reglage, type IdReglage, type Reglage, type Source } from '../../../gen/registre';
  import { LFOS, lireCible, reglageVise, valeurParmi, type Fil } from '../../../modele';
  import {
    BoutonNu,
    Cellule,
    chemin,
    echelleEnveloppe,
    enveloppe,
    Module,
    nouveauGeste,
    Rang,
    type PrefixeEnveloppe,
  } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import { MODULATION as T } from '../../textes/modulation';
  import Borne from './Borne.svelte';
  import { frappesEcoutees } from './ecoute';
  import { pointsDe, retirerFil } from './fils';
  import {
    doser,
    formeLfo,
    lfoDe,
    mener,
    nomDuBut,
    periodeMs,
    placeDuFil,
    placeSurLaCourse,
    suivre,
    valeurSurLaCourse,
  } from './lois';
  import { lireFil, valeurDeSource } from './sources';

  interface Props {
    tranche: number;
    source: string;
    cible: string;
    /** Le nom de la source (une macro porte le sien). */
    nomSource: string;
    hauteur: number;
    /** Ce croisement reste le choisi, même quand son fil s'en va. */
    garder: () => void;
  }
  let { tranche, source, cible, nomSource, hauteur, garder }: Props = $props();

  const fils = $derived(atelier.projet.pistes[tranche]?.son.fils ?? []);
  const rang = $derived(placeDuFil(fils, source, cible));
  const fil = $derived<Fil | null>(rang === null ? null : (fils[rang] ?? null));
  const but = $derived(reglageVise(cible, tranche, 'fil'));
  const nom = $derived(nomDuBut(cible));
  const titre = $derived(T.lien.ecran(nomSource, nom.groupe === '' ? nom.nom : `${nom.nom} · ${nom.groupe}`));
  const titreCourt = $derived(`${nomSource} → ${nom.nom}${nom.groupe === '' ? '' : ` · ${nom.groupe}`}`);

  const lire = (id: IdReglage, r = 0): number => atelier.valeur({ tranche, rang: r, id });
  const duFil = (id: IdReglage): number => (fil === null ? 0 : valeurParmi(fil.reglages, reglage(id)));
  const changer =
    (id: IdReglage) =>
    (v: number, geste: number): void => {
      if (rang !== null) atelier.regler({ tranche, rang, id }, v, geste);
    };

  /** Les réglages d'un fil, d'après le registre : la première rangée, les bornes, puis le reste. */
  const COURTS = MODULES.find((m) => m.module === 'fil')?.reglages ?? [];
  const PREMIERE = ['quantite', 'courbe', 'sens', 'via'];
  const BORNES = ['minimum', 'maximum'];
  const SUITE = COURTS.filter((c) => !PREMIERE.includes(c) && !BORNES.includes(c));

  const tempo = $derived(magasin.position?.tempo || atelier.valeur({ tranche: 255, rang: 0, id: 'morceau.tempo' }));

  /** Ce que vaut le « via » : la quantité d'une macro, ou une vélocité d'ordinaire ; la molette et le toucher à fond. */
  const via = $derived.by(() => {
    const v = duFil('fil.via');
    if (v >= 1 && v <= 8) return lire('macro.valeur', v - 1) / 100;
    return v === 9 ? 100 / 127 : 1;
  });

  /** La source le long de l'écran : x de 0 à 1, sa valeur ; et ce que dit le bas de l'écran. */
  const signal = $derived.by((): { valeur: (x: number) => number; legende: string } => {
    const lfo = LFOS.find((l) => l === source);
    if (lfo !== undefined) {
      const id = (c: string): IdReglage => `${lfo}.${c}` as IdReglage;
      const forme = lire(id('forme'));
      const points = pointsDe(atelier, tranche, lfo);
      const synchro = lire(id('synchro')) >= 0.5;
      const division = lire(id('division'));
      let legende: string;
      if (synchro) {
        const d = reglage(id('division')).choix[division] ?? '';
        legende = d === '1 mesure' ? T.lien.uneMesure : d;
      } else {
        const temps = { synchro, division, vitesse: lire(id('vitesse')), depart: 0, phase: 0, tempo };
        legende = ecrireEnLigne(reglage(`${lfo}.montee` as IdReglage), Math.round(periodeMs(temps)));
      }
      return { valeur: (x) => formeLfo(forme, Math.min(x, 0.99999), points), legende };
    }
    if (source.startsWith('env_')) {
      const p = source as PrefixeEnveloppe;
      const v = {
        delai: lire(`${p}.delai`),
        attaque: lire(`${p}.attaque`),
        palier: lire(`${p}.palier`),
        declin: lire(`${p}.declin`),
        maintien: lire(`${p}.maintien`),
        relache: lire(`${p}.relache`),
      };
      const e = echelleEnveloppe(v);
      return { valeur: (x) => enveloppe(v, e.tenue, x * e.duree), legende: T.lien.uneNote };
    }
    if (source === 'suiveur') {
      const frappes = frappesEcoutees(atelier.projet, lire('suiveur.source'), magasin.position?.mesure ?? 0, tempo);
      const s = {
        attaque: lire('suiveur.attaque'),
        tient: lire('suiveur.tient'),
        relache: lire('suiveur.relache'),
        seuil: lire('suiveur.seuil'),
      };
      return { valeur: (x) => suivre(frappes, s, (x * 16 * 15_000) / tempo), legende: T.lien.uneMesure };
    }
    // Les autres n'ont pas de temps à eux : l'écran va d'un bout à l'autre de leur course.
    const deux = source === 'note' || source === 'hasard';
    return { valeur: (x) => (deux ? 2 * x - 1 : x), legende: nomSource };
  });

  const base = $derived(but === null ? 0 : lire(but.r.id as IdReglage, lireCible(cible).rang));

  /** La place du réglage, le long de l'écran, menée par ce seul fil. */
  const places = $derived.by((): number[] => {
    if (but === null || fil === null) return [];
    const r: Reglage = but.r;
    const f = {
      quantite: duFil('fil.quantite'),
      courbe: duFil('fil.courbe'),
      sens: duFil('fil.sens'),
      decalage: duFil('fil.decalage'),
    };
    const [minimum, maximum] = [duFil('fil.minimum'), duFil('fil.maximum')];
    return Array.from({ length: 241 }, (_, i) => {
      const dose = doser(f, source as Source['id'], signal.valeur(i / 240)) * via;
      return placeSurLaCourse(r, mener(r, base, [{ dose, minimum, maximum }]));
    });
  });
  /** Où en est la source, et où ce fil mène le réglage ; null : elle ne bouge pas, ou le moteur ne la dit pas. */
  const ici = $derived.by((): { x: number; place: number } | null => {
    if (but === null || fil === null) return null;
    const m = atelier.regards.modulations(tranche);
    const son = atelier.projet.pistes[tranche]?.son;
    const valeur = valeurDeSource(source, { modulations: m, son });
    if (valeur === null || valeur === undefined) return null;
    const lfo = lfoDe(source);
    const pas = atelier.joue ? (magasin.position?.pas_morceau ?? null) : null;
    // Un LFO est à sa place dans son cycle, le suiveur à celle de la mesure ; une macro, à sa valeur.
    const x =
      lfo !== null
        ? (m?.phases[lfo - 1] ?? null)
        : source === 'suiveur'
          ? pas === null
            ? null
            : (pas % 16) / 16
          : valeur;
    if (x === null) return null;
    const f = lireFil(fil.reglages);
    const dose = doser(f, source, valeur) * via;
    return {
      x,
      place: placeSurLaCourse(but.r, mener(but.r, base, [{ dose, minimum: f.minimum, maximum: f.maximum }])),
    };
  });
  const basePlace = $derived(but === null ? 0 : placeSurLaCourse(but.r, base));
  /** Les places que l'écran montre : de la plus basse à la plus haute, la valeur du réglage comprise. */
  const etendue = $derived.by((): [number, number] => {
    const [a, b] = [Math.min(basePlace, ...places), Math.max(basePlace, ...places)];
    return b - a < 1e-6 ? [a - 0.05, b + 0.05] : [a, b];
  });

  let l = $state(0);
  let h = $state(0);
  const [G, D] = [14, 14];
  const haut = $derived(h < 110 ? 34 : 42);
  const bas = $derived(h - (h < 110 ? 18 : 22));
  const x = (i: number): number => G + ((l - G - D) * i) / 240;
  const y = (p: number): number => bas - ((bas - haut) * (p - etendue[0])) / (etendue[1] - etendue[0]);
  const ecrite = (p: number): string => (but === null ? '' : ecrireEnLigne(but.r, valeurSurLaCourse(but.r, p)));
</script>

<Module titre={titreCourt} {hauteur} tenu={fil !== null}>
  {#snippet ecran()}
    <div class="ecran" bind:clientWidth={l} bind:clientHeight={h}>
      {#if l > 0 && h > 0}
        <svg width={l} height={h} role="img" aria-label={titre}>
          {#if fil !== null && but !== null}
            <rect class="champ" x={G} y={haut} width={l - G - D} height={bas - haut} rx="4" />
            <path class="haut" d="M{G} {haut}H{l - D}" />
            <path class="bas" d="M{G} {bas}H{l - D}" />
            {#if basePlace > etendue[0] + 1e-6 && basePlace < etendue[1] - 1e-6}
              <path class="valeur" d="M{G} {y(basePlace)}H{l - D}" />
            {/if}
            <path class="courbe" d={chemin(places.map((p, i) => [x(i), y(p)] as const))} />
            {#if ici !== null}
              <circle class="ici" data-ici={ici.x.toFixed(4)} cx={x(240 * ici.x)} cy={y(ici.place)} r="4.5" />
            {/if}
            <text class="min" x={l - D} y={bas + 15} text-anchor="end">{ecrite(etendue[0])}</text>
            <text class="axe" x={G} y={bas + 15}>{signal.legende}</text>
            <text class="max" x={l - D - 4} y={haut + 14} text-anchor="end">{ecrite(etendue[1])}</text>
          {:else}
            <text class="aucun" x={l / 2} y={h / 2 + 8} text-anchor="middle">{T.lien.aucun}</text>
            <text class="axe" x={l / 2} y={h / 2 + 26} text-anchor="middle">{T.lien.poser}</text>
          {/if}
        </svg>
      {/if}
    </div>
  {/snippet}
  {#snippet outils()}
    {#if fil !== null && rang !== null}
      <span class="retirer">
        <BoutonNu
          icone="croix"
          etiquette={T.lien.retirer}
          onclick={() => {
            garder();
            if (rang !== null) retirerFil(atelier, magasin, tranche, rang, nouveauGeste());
          }}
        />
      </span>
    {/if}
  {/snippet}

  {#if fil !== null && but !== null}
    <Rang>
      {#each COURTS.filter((c) => PREMIERE.includes(c)) as court, i (court)}
        {const id = `fil.${court}` as IdReglage}
        <Cellule {id} valeur={duFil(id)} changer={changer(id)} teinte="citron" premiere={i === 0} />
      {/each}
    </Rang>
    <Rang>
      {#each ['fil.minimum', 'fil.maximum'] as const as id, i (id)}
        <Borne {id} valeur={duFil(id)} but={but.r} changer={changer(id)} premiere={i === 0} />
      {/each}
      {#each SUITE as court (court)}
        {const id = `fil.${court}` as IdReglage}
        <Cellule {id} valeur={duFil(id)} changer={changer(id)} teinte="citron" />
      {/each}
    </Rang>
  {/if}
</Module>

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
  .champ {
    fill: var(--citron);
    fill-opacity: 0.08;
  }
  .haut {
    stroke: color-mix(in srgb, var(--citron) 60%, var(--ecran));
    stroke-dasharray: 3 3;
  }
  .bas {
    stroke: color-mix(in srgb, var(--piste) 80%, var(--ecran));
    stroke-dasharray: 3 3;
  }
  .valeur {
    stroke: var(--bord);
  }
  .courbe {
    stroke: var(--piste);
    stroke-width: 2.2;
    stroke-linejoin: round;
  }
  .ici {
    fill: var(--citron);
  }
  text {
    font-size: 11px;
  }
  .min {
    fill: var(--second);
    font-weight: 600;
  }
  .axe {
    fill: var(--legende);
  }
  .max {
    fill: var(--citron);
    font-weight: 600;
  }
  .aucun {
    fill: var(--second);
    font-size: 13px;
    font-weight: 600;
  }
  /* Elle ne se montre qu'au survol du module, ou au clavier. */
  .retirer {
    opacity: 0;
  }
  :global(section:hover) .retirer,
  .retirer:focus-within {
    opacity: 1;
  }
</style>
