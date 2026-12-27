<script lang="ts">
  // La liste de ce qu'un pas peut verrouiller : ce qui sert le plus d'abord, puis les modules, dont chacun ouvre ses
  // réglages. Recopié de ecrans/pas/MenuCibles.svelte, qui ne connaît que les pistes d'instrument : ici, c'est ce
  // qu'on édite qui dit ce qui se verrouille.
  import { Menu } from '../../../../composants/grille';
  import type { Cible } from '../../../../ecrans/pas/verrous';
  import { ROULEAU } from '../../../../textes/composer-complet';
  import type { Editeur } from './editeur';

  interface Props {
    e: Editeur;
    etiquette: string;
    ancre: HTMLElement;
    /** La cible qui porte la coche. */
    choisie?: string;
    choisir: (c: Cible) => void;
    /** Proposer aussi de libérer ce que le pas verrouille. */
    libere?: boolean;
    fermer: (rendre: boolean) => void;
  }
  let { e, etiquette, ancre, choisie = '', choisir, libere = false, fermer }: Props = $props();

  const T = ROULEAU.verrous;
  interface Ligne {
    texte: string;
    /** Le menu reste ouvert : il change de page. */
    page?: true;
    cible?: string;
    faire: () => void;
  }
  // La liste est celle du moment où on l'ouvre.
  const [tous, premieres] = (() => [e.groupes(), e.proposees()] as const)();
  let groupe = $state(-1);
  let tourne = false;

  const ligneDe = (c: Cible): Ligne => ({ texte: c.long, cible: c.texte, faire: () => choisir(c) });
  const blocs = $derived.by((): Ligne[][] => {
    const g = tous[groupe];
    if (g !== undefined) return [[{ texte: T.retour, page: true, faire: () => (groupe = -1) }], g.cibles.map(ligneDe)];
    const tenus = libere ? e.verrousDuPas : [];
    const aRendre: Ligne[] = tenus.map((c) => ({ texte: T.liberer(c.nom), faire: () => e.liberer([c]) }));
    if (tenus.length > 1) aRendre.push({ texte: T.toutLiberer, faire: () => e.liberer(tenus) });
    const modules = tous.map((x, i): Ligne => ({ texte: T.sous(x.nom), page: true, faire: () => (groupe = i) }));
    return [aRendre, premieres.map(ligneDe), modules];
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
