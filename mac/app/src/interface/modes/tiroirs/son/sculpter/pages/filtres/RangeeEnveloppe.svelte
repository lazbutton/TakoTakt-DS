<script lang="ts">
  // La rangée d'une enveloppe (du volume, ou du filtre) : sa forme et ses points, puis ses réglages. Derrière : la
  // courbe de l'attaque et, pour le volume, l'ampli de la voix.
  import { type IdReglage } from '../../../../../../../gen/registre';
  import { atelier } from '../../../../../../etat/atelier.svelte';
  import { Garde, parmi } from '../../../../../../etat/garder';
  import { SOURCE } from '../../../../../../textes/sculpter-source';
  import { SIMPLE_SCULPTER } from '../../../../../../textes/simple-sculpter';
  import Enveloppe from '../../dessins/Enveloppe.svelte';
  import Rangee from '../../Rangee.svelte';
  import { lire, type ReglageDeRangee, type UnReglage } from '../../reglages';
  import { facesEnveloppe, type PrefixeDeLaPage } from './lois';

  interface Props {
    prefixe: PrefixeDeLaPage;
  }
  let { prefixe }: Props = $props();

  const T = SOURCE.enveloppe;
  const duFiltre = $derived(prefixe === 'env_filtre');
  const faces = $derived(facesEnveloppe(prefixe));
  const garde = $derived(new Garde(`sculpter.filtres.face.${prefixe}`, 0, parmi(2)));
  const seconde = $derived(garde.v === 1);

  /** Rien ne suit l'enveloppe du filtre : elle ne s'entend pas. Celle du volume s'entend toujours. */
  const suivie = $derived(
    !duFiltre ||
      ([1, 2] as const).some((n) => lire(`filtre${n}.actif`) >= 0.5 && lire(`filtre${n}.env`) !== 0) ||
      (atelier.projet.pistes[atelier.piste]?.son.fils ?? []).some((f) => f?.source === 'env_filtre'),
  );

  function cellule(id: IdReglage): UnReglage {
    const court = id.slice(id.indexOf('.') + 1);
    const nom = id.startsWith('ampli.')
      ? court === 'longueur'
        ? SIMPLE_SCULPTER.longueur
        : T.ampli[court]
      : court === 'maintien'
        ? T.maintien
        : court === 'courbe_attaque'
          ? T.courbeAttaque
          : undefined;
    return { id, nom, pourquoi: suivie || id.startsWith('ampli.') ? undefined : T.sansSuite };
  }
  const reglages = $derived<ReglageDeRangee[]>((seconde ? faces.derriere : faces.devant).map(cellule));
  const titre = $derived(`${T.titre} ${duFiltre ? T.filtre : T.volume}`);

  const suite = $derived({
    nom: titre,
    cachees: faces.derriere.length,
    ouverte: seconde,
    basculer: () => (garde.v = seconde ? 0 : 1),
  });
</script>

<Rangee nom={T.titre} note={duFiltre ? T.filtre : T.volume} {reglages} source={prefixe} {suite}>
  {#snippet ecran(l, h)}<Enveloppe {l} {h} {prefixe} pointille={duFiltre} />{/snippet}
</Rangee>
