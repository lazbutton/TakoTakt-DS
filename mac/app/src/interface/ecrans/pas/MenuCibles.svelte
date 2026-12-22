<script lang="ts">
  // La liste de ce qu'un pas peut verrouiller. Ce qui sert le plus d'abord ; puis les modules, dont chacun
  // ouvre ses réglages.
  import { Menu } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { PAS } from '../../textes/pas';
  import { groupes, proposees, type Cible } from './verrous';

  interface Props {
    etiquette: string;
    ancre: HTMLElement;
    /** La cible qui porte la coche. */
    choisie?: string;
    choisir: (c: Cible) => void;
    /** Ce qui peut se libérer ici : proposé en tête. */
    aLiberer?: readonly Cible[];
    liberer?: (cibles: readonly Cible[]) => void;
    fermer: (rendre: boolean) => void;
  }
  let { etiquette, ancre, choisie = '', choisir, aLiberer = [], liberer, fermer }: Props = $props();

  interface Ligne {
    texte: string;
    /** Le menu reste ouvert : il change de page. */
    page?: true;
    cible?: string;
    faire: () => void;
  }
  const tous = groupes(atelier.projet, atelier.piste);
  const premieres = proposees(atelier.projet, atelier.piste);
  let groupe = $state(-1);
  let tourne = false;

  const ligneDe = (c: Cible): Ligne => ({ texte: c.long, cible: c.texte, faire: () => choisir(c) });
  const blocs = $derived.by((): Ligne[][] => {
    const g = tous[groupe];
    if (g !== undefined) {
      return [[{ texte: PAS.retour, page: true, faire: () => (groupe = -1) }], g.cibles.map(ligneDe)];
    }
    const aRendre: Ligne[] = aLiberer.map((c) => ({ texte: PAS.liberer(c.nom), faire: () => liberer?.([c]) }));
    if (aLiberer.length > 1) aRendre.push({ texte: PAS.toutLiberer, faire: () => liberer?.(aLiberer) });
    return [
      aRendre,
      premieres.map(ligneDe),
      tous.map((x, i) => ({ texte: PAS.sous(x.nom), page: true, faire: () => (groupe = i) })),
    ];
  });
  const lignes = $derived(blocs.flat());
  const traits = $derived(
    blocs.map((_, i) => blocs.slice(0, i).reduce((s, b) => s + b.length, 0)).filter((n) => n > 0 && n < lignes.length),
  );
</script>

{#key groupe}
  <Menu
    {etiquette}
    {ancre}
    {traits}
    options={lignes.map((l) => l.texte)}
    choisi={lignes.findIndex((l) => l.cible !== undefined && l.cible === choisie)}
    choisir={(i) => {
      const l = lignes[i];
      tourne = l?.page === true;
      l?.faire();
    }}
    fermer={(rendre) => {
      if (!tourne) fermer(rendre);
      tourne = false;
    }}
  />
{/key}
