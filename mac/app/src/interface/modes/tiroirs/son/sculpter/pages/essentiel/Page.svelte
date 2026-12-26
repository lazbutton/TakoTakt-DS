<script lang="ts">
  // L'essentiel (grille/Sculpter) : les huit macros et ce que chacune fait bouger, puis la source, le filtre,
  // l'enveloppe et la tranche, huit réglages chacun sous leur dessin. D'un kit : ses macros, sa tranche, et le
  // chemin de ses effets et de ses fils, que le kit n'a pas dans son fil. Hors « Expert » (S213), c'est la seule page
  // d'un instrument : les effets y sont, dans une rangée de plus.
  import { ecrire, FUTS, NOMBRES, reglage } from '../../../../../../../gen/registre';
  import { Bouton, nouveauGeste } from '../../../../../../composants/grille';
  import { donnerLaCouleur } from '../../../../../../ecrans/batterie/fut';
  import { courbe, enDb, frequenceDe, module_, reponse, reponseDe, TYPE } from '../../../../../../ecrans/son/filtre';
  import { enParallele, filtresDe, frequenceNote, noteTenue, oscDe } from '../../../../../../ecrans/son/piste';
  import { sampleMontre } from '../../../../../../ecrans/son/sample';
  import { atelier } from '../../../../../../etat/atelier.svelte';
  import { modes } from '../../../../../../etat/modes.svelte';
  import { regarder } from '../../../../../../etat/regarder.svelte';
  import { SCULPTER } from '../../../../../../textes/sculpter';
  import { SOURCE } from '../../../../../../textes/sculpter-source';
  import Corps from '../../Corps.svelte';
  import Barres from '../../dessins/Barres.svelte';
  import Enveloppe from '../../dessins/Enveloppe.svelte';
  import Filtre, { type PointDeFiltre } from '../../dessins/Filtre.svelte';
  import Onde from '../../dessins/Onde.svelte';
  import { AXE, barresDesRaies, barresMesurees } from '../../dessins/spectre';
  import { dessiner, harmoniques } from '../../etages';
  import { sculpter } from '../../etat.svelte';
  import { ceQueMene } from '../../noms';
  import Rangee from '../../Rangee.svelte';
  import { choixOuNon, lire, regler, type ReglageDeRangee } from '../../reglages';
  import { niveauxDe, partDuSecond } from './equilibre';
  import Macro from './Macro.svelte';
  import RangeeDEffets from './RangeeDEffets.svelte';

  const T = SCULPTER.essentiel;
  const tranche = $derived(atelier.piste);
  const kit = $derived(atelier.kit);
  const piste = $derived(atelier.projet.pistes[tranche]);

  // Le spectre, derrière la réponse du filtre.
  regarder(() => ({ spectres: !kit }));

  // --- Les macros ---------------------------------------------------------------------------------------------

  const fils = $derived(piste?.son.fils ?? []);
  const macros = $derived(
    Array.from({ length: NOMBRES.macros }, (_, rang) => ({
      nom: piste?.son.macros[rang]?.nom || T.macros.sansNom(rang + 1),
      valeur: lire('macro.valeur', rang) / 100,
      vers: ceQueMene(fils, rang),
    })),
  );

  // --- La source ----------------------------------------------------------------------------------------------

  /** Un son du Lab, à la place du premier oscillateur. */
  const sample = $derived(kit ? null : sampleMontre());
  const oscs = $derived(([1, 2, 3] as const).map(oscDe));
  const somme = $derived(harmoniques(oscs));
  const onde = $derived(dessiner(somme, 200, 2));
  /** Les voix de l'unisson, de part et d'autre : d'autant plus loin que l'écart est grand. */
  const copies = $derived.by(() => {
    const [un] = oscs;
    if (un === undefined || un.unisson < 2) return [];
    const pas = Math.round(3 * Math.min(Math.max(un.ecart / 14, 0.3), 2));
    // Deux cycles sur 200 points : décaler d'un cran, c'est décaler la phase.
    return [pas, -pas].map((d) => onde.map((_, i) => onde[(i + d + 200) % 200] ?? 0));
  });

  // L'équilibre garde la somme qu'il avait au début du geste : sans cela, une butée à 100 la rognerait en chemin.
  let depart = { geste: -1, somme: 100 };
  function equilibrer(part: number, geste: number): void {
    if (depart.geste !== geste) depart = { geste, somme: lire('melange.osc1') + lire('melange.osc2') };
    const [un, deux] = niveauxDe(part, depart.somme);
    regler('melange.osc1', un, geste);
    regler('melange.osc2', deux, geste);
  }
  const niveau = (v: number): string => ecrire(reglage('melange.osc1'), Math.round(v)).texte;
  const [non1, non2, non3] = [T.source.eteint(1), T.source.eteint(2), T.source.eteint(3)];

  const source = $derived.by((): ReglageDeRangee[] => {
    const [n1, n2] = [lire('melange.osc1'), lire('melange.osc2')];
    const seul = lire('osc1.unisson') < 2;
    return [
      {
        ...choixOuNon('osc1.onde', 'osc1.actif', T.source.formes, T.source.onde(1)),
        ...(sample === null ? {} : { pourquoi: SOURCE.osc.auSample }),
      },
      choixOuNon('osc2.onde', 'osc2.actif', T.source.formes, T.source.onde(2)),
      { id: 'osc2.demi_tons', nom: T.source.demiTons, unite: '', pourquoi: oscs[1]?.actif ? undefined : non2 },
      {
        id: 'osc1.ecart',
        pourquoi: oscs[0]?.actif !== true ? non1 : seul ? T.source.seul : undefined,
      },
      {
        id: 'melange.osc2',
        nom: T.source.melange,
        texte: `${niveau(n1)} · ${niveau(n2)}`,
        valeur: partDuSecond(n1, n2),
        changer: equilibrer,
      },
      { id: 'melange.osc3', pourquoi: oscs[2]?.actif ? undefined : non3 },
      { id: 'melange.bruit' },
      { id: 'melange.glisse' },
    ];
  });

  // --- Le filtre ----------------------------------------------------------------------------------------------

  const filtres = $derived(filtresDe());
  const parallele = $derived(enParallele());
  const reponseTotale = $derived(courbe(filtres, parallele, AXE.min, AXE.max, 140));
  const mesure = $derived(atelier.regards.spectre(tranche));
  /** Rien ne sonne : ce spectre-là n'est que du silence. */
  const sonne = $derived(mesure !== null && Math.max(...mesure) > -80);
  const barres = $derived.by(() => {
    if (mesure !== null && sonne) return barresMesurees(mesure);
    const f0 = frequenceNote(noteTenue());
    const raies = Array.from(somme.amplitude, (a, i): [number, number] => {
      const f = f0 * (i + 1);
      return [f, 20 * Math.log10(Math.max(a * module_(reponse(filtres, parallele, f)), 1e-6))];
    });
    return barresDesRaies(raies);
  });
  const points = $derived(
    ([1, 2] as const).flatMap((n): PointDeFiltre[] => {
      const x = filtres[n - 1];
      if (!x?.actif) return [];
      const voyelle = x.type === TYPE.formant;
      const deCote = voyelle ? (`filtre${n}.voyelle` as const) : (`filtre${n}.coupure` as const);
      const reso = `filtre${n}.reso` as const;
      const hz = frequenceDe(x);
      return [
        {
          numero: n,
          hz,
          db: enDb(parallele ? reponseDe(x, hz) : reponse(filtres, false, hz)),
          nom: voyelle ? SCULPTER.dessins.pointVoyelle(n) : SCULPTER.dessins.pointCoupure(n),
          plein: n === 1,
          horizontal: { id: deCote, valeur: lire(deCote), changer: (v, g) => regler(deCote, v, g) },
          vertical: { id: reso, valeur: x.reso, changer: (v, g) => regler(reso, v, g) },
        },
      ];
    }),
  );
  const filtre = $derived.by((): ReglageDeRangee[] => {
    const non = filtres[0].actif ? undefined : T.filtre.eteint(1);
    const formant = filtres[0].type === TYPE.formant;
    return [
      { id: 'filtre1.type', pourquoi: non },
      { id: formant ? 'filtre1.voyelle' : 'filtre1.coupure', pourquoi: non },
      { id: 'filtre1.reso', pourquoi: non },
      { id: 'filtre1.env', nom: T.filtre.env, pourquoi: non },
      { id: 'filtre1.suivi', pourquoi: non },
      { id: 'filtre1.saturation', pourquoi: non },
      choixOuNon('filtre2.type', 'filtre2.actif', reglage('filtre2.type').choix, T.filtre.type2),
      { id: 'filtre2.melange', pourquoi: filtres[1].actif ? undefined : T.filtre.eteint(2) },
    ];
  });

  // --- L'enveloppe et la tranche ------------------------------------------------------------------------------

  const TRANCHE: readonly ReglageDeRangee[] = [
    { id: 'tranche.volume' },
    { id: 'tranche.pano' },
    { id: 'tranche.envoi_echo' },
    { id: 'tranche.envoi_reverbe' },
  ];
  const ENVELOPPE: readonly ReglageDeRangee[] = [
    { id: 'env_ampli.attaque' },
    { id: 'env_ampli.declin' },
    { id: 'env_ampli.maintien', nom: T.enveloppe.maintien },
    { id: 'env_ampli.relache' },
    ...TRANCHE,
  ];
  const DU_KIT: readonly ReglageDeRangee[] = [...TRANCHE, { id: 'tranche.largeur', nom: T.kit.largeur }];
  /** Le volume des huit fûts. Sur un son de la DS tel quel il ne s'entend qu'avec la couleur : le régler la donne. */
  const futs = $derived(
    (piste?.futs ?? []).map((_, rang): ReglageDeRangee => {
      const id = 'fut_couleur.volume';
      return {
        id,
        rang,
        nom: FUTS[rang]?.[0] ?? '',
        changer: (v, geste) => {
          const reglages = atelier.projet.pistes[tranche]?.futs[rang]?.reglages ?? {};
          const couleur = donnerLaCouleur(tranche, rang, reglages, id);
          if (couleur !== null) atelier.faire(couleur, geste);
          regler(id, v, geste, rang);
        },
      };
    }),
  );
  const nbEffets = $derived((piste?.effets ?? []).filter((e) => e !== null).length);
  const nbFils = $derived(fils.filter((f) => f !== null).length);
</script>

{#snippet lesMacros()}
  <!-- La piste est dans la clé : en changer finit le geste en cours. -->
  {#each macros as m, rang (`${tranche} ${rang}`)}<Macro {rang} nom={m.nom} vers={m.vers} />{/each}
{/snippet}

<Corps etiquette={T.nom}>
  <Rangee nom={T.macros.titre} note={T.macros.note}>
    {#snippet ecran(l, h)}<Barres {l} {h} valeurs={macros.map((m) => m.valeur)} etiquette={T.macros.dessin} />{/snippet}
    {@render lesMacros()}
  </Rangee>
  {#if kit}
    <Rangee nom={T.kit.tranche} note={T.kit.note} reglages={DU_KIT} />
    <Rangee nom={T.kit.futs} note={T.kit.volumes} reglages={futs} />
    {#if modes.expert}
      <Rangee nom={T.kit.suite} note={T.kit.ouvrir}>
        <span class="suite">
          <Bouton icone="droite" onclick={() => sculpter.aller('effets')}>
            {T.kit.effets} · {SCULPTER.fil.effets(nbEffets, NOMBRES.emplacements)}
          </Bouton>
          <Bouton icone="droite" onclick={() => sculpter.aller('mouvement')}>
            {T.kit.mouvement} · {SCULPTER.fil.fils(nbFils)}
          </Bouton>
        </span>
      </Rangee>
    {/if}
  {:else}
    <Rangee
      nom={T.source.titre}
      note={sample === null ? T.source.note : SOURCE.osc.sample(sample.nom)}
      reglages={source}
    >
      {#snippet ecran(l, h)}
        {#if sample === null}
          <Onde {l} {h} points={onde} {copies} etiquette={T.source.dessin} />
        {:else}
          <Onde {l} {h} points={sample.forme} etiquette={SOURCE.osc.dessinSample(sample.nom)} />
        {/if}
      {/snippet}
    </Rangee>
    <Rangee
      nom={T.filtre.titre}
      note={T.filtre.note}
      reglages={filtre}
      allume={filtres[0].actif}
      basculer={() => regler('filtre1.actif', filtres[0].actif ? 0 : 1, nouveauGeste())}
    >
      {#snippet ecran(l, h)}<Filtre {l} {h} reponse={reponseTotale} {barres} {points} mesure={sonne} />{/snippet}
    </Rangee>
    <Rangee
      nom={T.enveloppe.titre}
      note={T.enveloppe.note}
      reglages={ENVELOPPE}
      source={modes.expert ? 'env_ampli' : undefined}
    >
      {#snippet ecran(l, h)}<Enveloppe {l} {h} prefixe="env_ampli" />{/snippet}
    </Rangee>
  {/if}
  {#if !modes.expert}<RangeeDEffets />{/if}
</Corps>

<style>
  .suite {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 68px;
  }
</style>
