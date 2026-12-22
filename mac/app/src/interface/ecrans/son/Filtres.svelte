<script lang="ts">
  // Les deux filtres : leur réponse sur les harmoniques du son, leurs deux points qu'on attrape, et une rangée
  // de cellules par filtre. Le numéro d'une rangée l'allume et l'éteint. La seconde face (« ⋯ ») échange la
  // saturation du 1 contre son mélange, et le mélange du 2 contre sa saturation.
  import { deNorme, reglage, type IdReglage } from '../../../gen/registre';
  import { Cellule, Choix, Filtre, Module, nouveauGeste, Rang, type PointFiltre } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { SON as T } from '../../textes/son';
  import { courbe, enDb, frequenceDe, module_, reponse, reponseDe, TYPE } from './filtre';
  import { FACES } from './faces';
  import { balayage } from './modulations';
  import { melanger, spectre } from './ondes';
  import { changer, enParallele, filtresDe, frequenceNote, lire, noteTenue, oscDe, ouEnSont } from './piste';
  import Plus from './Plus.svelte';

  interface Props {
    hauteur: number;
    tenu: boolean;
  }
  let { hauteur, tenu }: Props = $props();

  const AXE = { min: 60, max: 16000 };

  const fils = $derived(atelier.projet.pistes[atelier.piste]?.son.fils ?? []);
  const filtres = $derived(filtresDe());
  const parallele = $derived(enParallele());
  const face = $derived(FACES.filtres.v);

  const reponseTotale = $derived(courbe(filtres, parallele, AXE.min, AXE.max));
  /** Le premier seul, en plus pâle, quand le second s'y ajoute. */
  const seule = $derived(
    filtres[1].actif && filtres[0].actif
      ? courbe([filtres[0], { ...filtres[1], actif: false }], false, AXE.min, AXE.max)
      : undefined,
  );

  const oscs = $derived(([1, 2, 3] as const).map(oscDe));
  /** Les notes tenues (quatre au plus), sinon la note qu'on montre. */
  const notes = $derived(atelier.jeu.notes.length > 0 ? atelier.jeu.notes.slice(0, 4) : [noteTenue()]);
  /** Les raies du son sur ces notes, après les filtres. */
  const raies = $derived.by(() => {
    const { somme } = melanger(oscs.map((o) => ({ spectre: spectre(o), niveau: o.niveau, demiTons: o.demiTons })));
    const dB = (x: number): number => 20 * Math.log10(Math.max(x, 1e-6));
    return notes.flatMap((note) =>
      Array.from(somme.amplitude, (a, i): [number, number] => {
        const f = frequenceNote(note) * (i + 1);
        return [f, dB(a) + 6 + dB(module_(reponse(filtres, parallele, f)))];
      }).filter(([f]) => f <= AXE.max),
    );
  });

  const points = $derived(
    ([1, 2] as const).flatMap((n): PointFiltre[] => {
      const x = filtres[n - 1];
      if (!x?.actif) return [];
      const formant = x.type === TYPE.formant;
      const coupe: IdReglage = `filtre${n}.${formant ? 'voyelle' : 'coupure'}`;
      const reso: IdReglage = `filtre${n}.reso`;
      const frequence = frequenceDe(x);
      return [
        {
          numero: String(n),
          nom: formant ? T.filtres.voyelle(n) : T.filtres.coupure(n),
          // Une coupure au-delà de l'axe (le filtre grand ouvert) garde son point dans l'écran.
          frequence: Math.min(Math.max(frequence, AXE.min), AXE.max),
          db: enDb(parallele ? reponseDe(x, frequence) : reponse(filtres, false, frequence)),
          plein: n === 1,
          horizontal: { id: coupe, valeur: formant ? x.voyelle : x.coupure, changer: changer(coupe) },
          vertical: { id: reso, valeur: x.reso, changer: changer(reso) },
        },
      ];
    }),
  );

  /** Jusqu'où la coupure du premier filtre se promène : son enveloppe, sinon les fils qui la visent. */
  const promenade = $derived.by((): [number, number] | undefined => {
    const x = filtres[0];
    if (!x.actif || x.type === TYPE.formant) return undefined;
    const env = lire('filtre1.env');
    if (env !== 0) return [x.coupure, x.coupure * 2 ** (env / 12)];
    const m = balayage(fils, 'filtre1.coupure', x.coupure);
    if (m === undefined) return undefined;
    const r = reglage('filtre1.coupure');
    return [deNorme(r, m.de), deNorme(r, m.a)];
  });

  const cellules = (n: 1 | 2): { id: IdReglage; part?: number }[] => {
    const id = (court: string): IdReglage => `filtre${n}.${court}` as IdReglage;
    const formant = filtres[n - 1]?.type === TYPE.formant;
    const dernier = (n === 1) === (face === 0) ? 'saturation' : 'melange';
    return [
      { id: id('type'), part: 1.15 },
      { id: id(formant ? 'voyelle' : 'coupure') },
      { id: id('reso') },
      { id: id('env') },
      { id: id('suivi') },
      { id: id('velocite') },
      { id: id(dernier) },
    ];
  };

  const routage = reglage('filtres.routage');
  const allumer = (n: 1 | 2): void => changer(`filtre${n}.actif`)(filtres[n - 1]?.actif ? 0 : 1, nouveauGeste());

  const ou = $derived(ouEnSont());
</script>

<Module titre={T.filtres.titre} {hauteur} {tenu}>
  {#snippet ecran()}
    <Filtre reponse={reponseTotale} {seule} {raies} {points} balayage={promenade} axe={AXE} />
    <Plus
      etiquette={face === 1 ? T.filtres.moins : T.filtres.plus}
      enfonce={face === 1}
      basculer={() => (FACES.filtres.v = 1 - face)}
    />
  {/snippet}
  {#snippet outils()}
    <Choix
      noms={routage.choix}
      choisi={parallele ? 1 : 0}
      choisir={(i) => changer('filtres.routage')(i, nouveauGeste())}
      etiquette={T.filtres.routage}
      hauteur={24}
    />
  {/snippet}

  {#each [1, 2] as const as n (n)}
    <Rang>
      <div class="tete">
        <button
          type="button"
          aria-label={T.filtres.allumer(n)}
          aria-pressed={filtres[n - 1]?.actif}
          onclick={() => allumer(n)}
        >
          <span class={{ plein: n === 1 }}>{n}</span>
        </button>
      </div>
      {#each cellules(n) as c, i (i)}
        <Cellule
          id={c.id}
          valeur={lire(c.id)}
          changer={changer(c.id)}
          modulation={balayage(fils, c.id, lire(c.id), ou)}
          sansEffet={!filtres[n - 1]?.actif}
          premiere={i === 0}
          part={c.part ?? 1}
        />
      {/each}
    </Rang>
  {/each}
</Module>

<style>
  .tete {
    flex: none;
    width: 26px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  button {
    width: 26px;
    height: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 7px;
  }
  button:hover {
    background: var(--releve);
  }
  span {
    width: 18px;
    height: 18px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1.5px var(--piste);
    font-size: 11px;
    font-weight: 700;
    color: var(--blanc);
  }
  span.plein {
    box-shadow: none;
    background: var(--blanc);
    color: var(--encre);
  }
  button[aria-pressed='false'] span {
    box-shadow: inset 0 0 0 1.5px var(--eteint);
    background: none;
    color: var(--legende);
  }
</style>
