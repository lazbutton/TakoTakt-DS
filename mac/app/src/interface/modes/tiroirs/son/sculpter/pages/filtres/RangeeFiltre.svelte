<script lang="ts">
  // La rangée d'un filtre : sa réponse sur le spectre du son, avec son point à attraper, puis ses réglages. Le voyant et
  // « Non » dans la liste des types le coupent.
  import { reglage, type IdReglage } from '../../../../../../../gen/registre';
  import { ouvertureDe } from '../../../../../../../modele';
  import { nouveauGeste } from '../../../../../../composants/grille';
  import { courbe, enDb, frequenceDe, reponseDe, type Filtre as UnFiltre } from '../../../../../../ecrans/son/filtre';
  import { filtresDe, enParallele, frequenceNote, noteTenue, oscDe } from '../../../../../../ecrans/son/piste';
  import { atelier } from '../../../../../../etat/atelier.svelte';
  import { Garde, parmi } from '../../../../../../etat/garder';
  import { SCULPTER } from '../../../../../../textes/sculpter';
  import { SOURCE } from '../../../../../../textes/sculpter-source';
  import Filtre, { type PointDeFiltre } from '../../dessins/Filtre.svelte';
  import { AXE } from '../../dessins/spectre';
  import { harmoniques } from '../../etages';
  import Rangee from '../../Rangee.svelte';
  import { choixOuNon, lire, regler, type ReglageDeRangee, type UnReglage } from '../../reglages';
  import { barresDuSon, facesFiltre, noteFiltre } from './lois';

  interface Props {
    n: 1 | 2;
  }
  let { n }: Props = $props();

  const T = SOURCE.filtre;

  const filtres = $derived(filtresDe());
  const x = $derived(filtres[n - 1] as UnFiltre);
  const ouverture = $derived(ouvertureDe(x.type));
  const faces = $derived(facesFiltre(n, ouverture));
  const garde = $derived(new Garde(`sculpter.filtres.face.filtre${n}`, 0, parmi(2)));
  const seconde = $derived(garde.v === 1 && faces.derriere.length > 0);

  function cellule(id: IdReglage): UnReglage {
    const court = id.slice(id.indexOf('.') + 1);
    if (court === 'type') return choixOuNon(id, `filtre${n}.actif`, reglage(id).choix, reglage(id).nom);
    if (court === 'routage') return { id, nom: T.vers, choix: T.routage };
    return { id, nom: court === 'env' ? T.env : undefined, pourquoi: x.actif ? undefined : T.eteint(n) };
  }
  const reglages = $derived<ReglageDeRangee[]>((seconde ? faces.derriere : faces.devant).map(cellule));

  // La réponse de ce filtre seul : l'autre est éteint.
  const seul = $derived<[UnFiltre, UnFiltre]>(
    n === 1 ? [x, { ...filtres[1], actif: false }] : [{ ...filtres[0], actif: false }, x],
  );
  const reponse = $derived(courbe(seul, false, AXE.min, AXE.max, 140));
  const son = $derived(harmoniques(([1, 2, 3] as const).map(oscDe)));
  const spectre = $derived(
    barresDuSon(atelier.regards.spectre(atelier.piste), son, filtres, enParallele(), frequenceNote(noteTenue())),
  );
  const points = $derived.by((): PointDeFiltre[] => {
    if (!x.actif) return [];
    const deCote = `filtre${n}.${ouverture}` as const;
    const reso = `filtre${n}.reso` as const;
    const hz = frequenceDe(x);
    return [
      {
        numero: n,
        hz,
        db: enDb(reponseDe(x, hz)),
        nom: ouverture === 'coupure' ? SCULPTER.dessins.pointCoupure(n) : SCULPTER.dessins.pointVoyelle(n),
        plein: true,
        horizontal: { id: deCote, valeur: lire(deCote), changer: (v, g) => regler(deCote, v, g) },
        vertical: { id: reso, valeur: x.reso, changer: (v, g) => regler(reso, v, g) },
      },
    ];
  });

  const suite = $derived({
    cachees: faces.derriere.length,
    ouverte: seconde,
    basculer: () => (garde.v = seconde ? 0 : 1),
  });
</script>

<Rangee
  nom={T.titre(n)}
  note={noteFiltre(x.type, x.actif)}
  {reglages}
  {suite}
  allume={x.actif}
  basculer={() => regler(`filtre${n}.actif`, x.actif ? 0 : 1, nouveauGeste())}
>
  {#snippet ecran(l, h)}
    <div class={{ eteint: !x.actif }}>
      <Filtre {l} {h} {reponse} barres={spectre.barres} {points} mesure={spectre.sonne} />
    </div>
  {/snippet}
</Rangee>

<style>
  .eteint {
    opacity: 0.35;
  }
</style>
