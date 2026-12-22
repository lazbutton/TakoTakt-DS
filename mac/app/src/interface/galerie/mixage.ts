// La scène de Mixage.png : la démo jouée du côté Atelier, les chaînes d'effets, les envois et les égaliseurs de
// la maquette, et la télémétrie qu'elle montre. EnVrai.svelte l'appelle ; seuls des gestes de l'app la posent.
import { NOMBRES, type IdReglage } from '../../gen/registre';
import type { MsgSpectres } from '../../gen/protocole';
import { atelier } from '../etat/atelier.svelte';
import type { FauxPont } from '../etat/faux';
import { SPECTRES, TRANCHES_DEMO } from './donnees';

/** Les chaînes de la maquette, de la première piste au général. */
const CHAINES: readonly (readonly string[])[] = [
  ['saturation', 'chorus', 'echo', 'reverbe'],
  ['saturation', 'egaliseur', 'compresseur', 'pompe'],
  ['fx_filtre', 'phaser', 'largeur'],
  ['saturation', 'egaliseur', 'chorus', 'grains', 'echo', 'reverbe', 'largeur'],
  ['egaliseur', 'compresseur', 'saturation'],
  ['echo', 'fx_filtre', 'saturation'],
  ['reverbe', 'egaliseur'],
  ['egaliseur', 'compresseur', 'limiteur'],
];

/** Les envois des cinq pistes : écho, réverbe. */
const ENVOIS: readonly (readonly [number, number])[] = [
  [31, 24],
  [0, 6],
  [12, 38],
  [49, 30],
  [0, 8],
];
const LARGEURS = [70, 0, 92, 140, 100, 100, 120, 100];

/** Les bandes des égaliseurs (eqs de la maquette) : [type, fréquence, gain]. Les types du registre : 0 le
 * plateau bas, 1 la cloche, 2 le plateau haut. La maquette dessine aussi une courbe à l'Arpège, dont la chaîne
 * n'a pas d'égaliseur : on ne l'invente pas. */
const EGALISEURS: Readonly<Record<number, readonly (readonly [number, number, number])[]>> = {
  1: [
    [0, 80, 3],
    [1, 420, -5],
  ],
  3: [
    [0, 90, -3],
    [1, 320, -5],
    [1, 2400, 4],
    [2, 9000, 6],
  ],
  4: [
    [0, 70, 3],
    [1, 500, -4],
    [2, 8000, 3],
  ],
};
/** La largeur d'une cloche, en octaves, qui fait un Q de 1 comme sur la maquette. */
const OCTAVES = 1.39;

const souffler = (): Promise<void> => new Promise((ok) => setTimeout(ok, 60));

/** Le spectre du général : ceux des pistes empilés, chacun à la hauteur de sa crête, comme sur la maquette. */
function spectreDuGeneral(): number[] {
  const cretes = TRANCHES_DEMO.slice(0, NOMBRES.pistes).map((t) => t.crete);
  const haute = Math.max(...cretes);
  return (SPECTRES[0] ?? []).map((_, i) =>
    Math.max(
      -200,
      10 *
        Math.log10(
          SPECTRES.slice(0, NOMBRES.pistes).reduce(
            (s, sp, p) => s + 10 ** (((sp[i] ?? -200) + (cretes[p] ?? haute) - haute) / 10),
            1e-20,
          ),
        ),
    ),
  );
}

export async function poserMixage(pont: FauxPont): Promise<void> {
  // « Exporter les pistes » passe par la fenêtre de l'app : ici, c'est le faux pont.
  window.atelier = pont;
  atelier.aller('mixage');
  const regler = (tranche: number, id: IdReglage, valeur: number, rang = 0): void =>
    atelier.regler({ tranche, rang, id }, valeur);

  CHAINES.forEach((chaine, tranche) => {
    for (let rang = 0; rang < 8; rang++) {
      const sorte = chaine[rang];
      const effet = sorte === undefined ? null : { sorte, reglages: {} };
      atelier.faire({ op: 'poser_effet', tranche, emplacement: rang, effet });
    }
  });
  Object.entries(EGALISEURS).forEach(([t, bandes]) => {
    const tranche = Number(t);
    const rang = CHAINES[tranche]?.indexOf('egaliseur') ?? -1;
    bandes.forEach(([type, frequence, gain], i) => {
      const bande = `egaliseur.bande${i + 1}` as 'egaliseur.bande1';
      regler(tranche, `${bande}_type`, type, rang);
      regler(tranche, `${bande}_frequence`, frequence, rang);
      regler(tranche, `${bande}_gain`, gain, rang);
      if (type === 1) regler(tranche, `${bande}_largeur`, OCTAVES, rang);
    });
  });

  ENVOIS.forEach(([echo, reverbe], t) => {
    regler(t, 'piste.cote', 1);
    regler(t, 'tranche.envoi_echo', echo);
    regler(t, 'tranche.envoi_reverbe', reverbe);
  });
  TRANCHES_DEMO.forEach(({ volume }, t) => {
    regler(t, 'tranche.volume', volume);
    regler(t, 'tranche.largeur', LARGEURS[t] ?? 100);
  });
  regler(3, 'tranche.pano', -12);
  regler(5, 'echo.temps_pas', 6, 0);
  regler(5, 'echo.retour', 50, 0);

  await souffler();
  const spectres: MsgSpectres = {
    type: 'spectres',
    tranches: [
      ...SPECTRES.slice(0, NOMBRES.pistes).map((points) => ({ points: [...points] })),
      { points: [] },
      { points: [] },
      { points: spectreDuGeneral() },
    ],
  };
  atelier.niveaux.tranches = [];
  // La tête de lecture de la maquette, au milieu d'un pas.
  const place = { mesure: 2, temps: 0, pas: 1, pas_morceau: 33.45, accord: 1, scene: 0, scene_suivante: 255 };
  pont.dire([
    { type: 'position', lecture: 1, ...place, mesure_scene: 2, tempo: 124 },
    spectres,
    {
      type: 'niveaux',
      tranches: TRANCHES_DEMO.map(({ niveaux: [g, d] }) => ({ crete_g: g, crete_d: d, rms_g: g, rms_d: d })),
      futs: [],
      intensite: -14,
      intensite_morceau: -14,
      vraie_crete: -0.8,
    },
  ]);
  await souffler();
}
