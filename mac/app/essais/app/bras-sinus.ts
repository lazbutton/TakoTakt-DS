// Ce que devient le son, bras par bras, pour les essais de LIVE debout (S531, S533) : un morceau à deux sinus sans fin, et le
// spectre de ce qui sort.
import { appliquer, auMorceau, type Operation, type Projet } from '../../src/modele';
import type { BrasOuverts } from './bras';
import { BASSE, BATTERIE, laDemoReprise, MELODIE, passe, regle } from './parcours';

const sinus = (tranche: number): Operation[] => [
  regle(tranche, 'osc1.onde', 3),
  regle(tranche, 'osc1.unisson', 1),
  ...(['melange.osc2', 'melange.osc3', 'melange.sub', 'melange.bruit', 'filtre1.actif', 'filtre2.actif'] as const).map(
    (id) => regle(tranche, id, 0),
  ),
  regle(tranche, 'env_ampli.maintien', 100),
  regle(tranche, 'motif.longueur', 16),
  ...Array.from({ length: 16 }, (_, i) => [
    regle(tranche, 'pas.actif', 1, i),
    regle(tranche, 'pas.duree', 1, i),
  ]).flat(),
];
const [GRAVE, AIGU] = [0, 96];
/** Deux sinus qui jouent sans cesse, la Basse et la Mélodie ; tout le reste est coupé. Le spectre de ce qui sort dit
 * alors ce que devient chacun. */
export const DEUX_SINUS: Projet = [
  { op: 'regler', adresse: auMorceau('morceau.nb_accords'), valeur: 1 } as const,
  { op: 'regler', adresse: auMorceau('accord.fondamentale'), valeur: GRAVE } as const,
  ...sinus(BASSE),
  ...sinus(MELODIE),
  ...Array.from({ length: 16 }, (_, i) => regle(BASSE, 'pas.degre', 0, i)),
  ...Array.from({ length: 16 }, (_, i) => regle(MELODIE, 'pas.note', AIGU, i)),
  ...[0, 2, BATTERIE].map((t) => regle(t, 'tranche.muet', 1)),
].reduce((p, o) => appliquer(p, o).projet, laDemoReprise());
const [BANDES, DE_HZ, A_HZ, GENERAL] = [64, 20, 20_000, 7];
const bande = (hz: number): number => Math.floor((BANDES * Math.log(hz / DE_HZ)) / Math.log(A_HZ / DE_HZ));

export interface Entendu {
  /** Ce qui sort, dans le grave (la Basse) et dans l'aigu (la Mélodie), et les crêtes de la Basse, de la batterie et du
   * général, en dB. */
  readonly basse: number;
  readonly melodie: number;
  readonly pisteBasse: number;
  readonly batterie: number;
  readonly sortie: number;
}
/** Se met à écouter ce qui sort : le spectre du général et les crêtes. */
export async function ecouter(b: BrasOuverts): Promise<void> {
  await b.page(`(() => {
    window.S = []; window.C = [];
    window.atelier.moteur.recevoir((lot) => { for (const m of lot) {
      if (m.type === 'spectres') window.S.push([...m.tranches[${GENERAL}].points]);
      if (m.type === 'niveaux') window.C.push(m.tranches.map((t) => Math.max(t.crete_g, t.crete_d)));
    } });
    window.atelier.moteur.envoyer(1, [{ type: 'ecoute', sondes: 255, spectres: 1 }]);
  })()`);
}
/** Sur l'iPhone, ou dans la fenêtre du Mac : les essais des deux écoutent ici. */
const MAGASIN = '(window.brasOuverts ?? window.bureauOuvert).magasin';
/** Le plus haut de ce qu'on entend pendant « combien » spectres, une fois passé ce qui restait en route. */
export async function entendre(b: BrasOuverts, combien = 8, passer = 6): Promise<Entendu> {
  await b.page(passe(MAGASIN));
  await b.page('void (window.S = [], window.C = [])');
  await b.attendre('de quoi entendre', `window.S.length >= ${passer + combien}`, 20_000);
  return b.page<Entendu>(`(() => {
    const s = window.S.slice(${passer}), c = window.C.slice(-Math.max(6, Math.floor(window.C.length * ${combien / (combien + passer)})));
    const haut = (de, a) => Math.max(...s.map((l) => Math.max(...l.slice(de, a))));
    const crete = (t) => Math.max(...c.map((l) => l[t]));
    return { basse: haut(0, ${bande(400)}), melodie: haut(${bande(1500)}, ${bande(4000)}), pisteBasse: crete(${BASSE}), batterie: crete(${BATTERIE}), sortie: crete(${GENERAL}) };
  })()`);
}
