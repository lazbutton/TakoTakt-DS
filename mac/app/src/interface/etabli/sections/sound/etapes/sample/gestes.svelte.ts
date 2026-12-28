// Le sample du fût choisi (S426) : ses quatre molettes, et le charger. Charger est celui de la fenêtre du Mac
// (modes/zones/futs/samples.svelte.ts) : le sélecteur du système, quatre secondes au plus, une annulation.
import { reglage, type IdReglage } from '../../../../../../gen/registre';
import { joueUnSample, type Echantillon } from '../../../../../../modele';
import { atelier } from '../../../../../etat/atelier.svelte';
import { futs } from '../../../../../etat/futs.svelte';
import { samples } from '../../../../../modes/zones/futs/samples.svelte';
import { FUTS_SAMPLE } from '../../../../../textes/futs-sample';
import { annoncer } from '../../../../annonces/annoncer';
import { suivant, tourner, type MoletteLibre } from '../../../../brique';
import { auFut, redire, reglagesDuFut } from '../kit/gestes.svelte';

type Id = Extract<IdReglage, `fut_echantillon.${string}`>;
/** Les deux coupes ne se touchent pas : il en reste toujours de quoi faire un bruit. */
const RESTE = 1;

/** Le sample que joue le fût choisi ; null : il n'en joue pas. */
export function leSample(): Echantillon | null {
  const e = atelier.projet.pistes[atelier.piste]?.futs[futs.choisi]?.echantillon;
  return e !== undefined && joueUnSample(reglagesDuFut()) ? e : null;
}

/** Jusqu'où va chaque coupe : celle d'en face l'arrête. */
function bornee(id: Id, v: number): number {
  if (id === 'fut_echantillon.debut') return Math.min(v, atelier.valeur(auFut('fut_echantillon.fin')) - RESTE);
  if (id === 'fut_echantillon.fin') return Math.max(v, atelier.valeur(auFut('fut_echantillon.debut')) + RESTE);
  return v;
}
function ecrire(id: Id, v: number, geste: number): void {
  const w = bornee(id, v);
  if (w === atelier.valeur(auFut(id))) return;
  atelier.regler(auFut(id), w, geste);
  redire();
}
/** Des centièmes entiers : c'est ce que l'écran écrit. */
const nombre = (id: Id): MoletteLibre => ({
  tourner: (n, geste) => ecrire(id, Math.round(tourner(reglage(id), atelier.valeur(auFut(id)), n)), geste),
  toucher: (deux, geste) => {
    if (deux) ecrire(id, reglage(id).defaut, geste);
  },
});
const SENS = 'fut_echantillon.sens';
/** START, END, WAY, LEVEL. */
export const LES_QUATRE: readonly MoletteLibre[] = [
  nombre('fut_echantillon.debut'),
  nombre('fut_echantillon.fin'),
  {
    choix: true,
    tourner: (n, geste) => ecrire(SENS, tourner(reglage(SENS), atelier.valeur(auFut(SENS)), n), geste),
    toucher: (_, geste) => ecrire(SENS, suivant(reglage(SENS), atelier.valeur(auFut(SENS))), geste),
  },
  nombre('fut_echantillon.niveau'),
];

/** Pourquoi le dernier fichier choisi ne s'est pas posé ; null : il s'est posé, ou l'on n'a rien choisi. */
export type Refus = 'pasLu' | 'plein' | null;

/** Demande un son au système et le pose sur ce fût ; elle le tire à elle sur l'écran « sur ». */
export async function charger(sur: string): Promise<Refus> {
  const avant = [atelier.projet, atelier.annonce] as const;
  await samples.charger(futs.choisi);
  if (atelier.projet !== avant[0]) void annoncer('pieuvre-noeud', { charge: 100 }, 1.3, sur);
  const dit = atelier.annonce;
  if (dit === avant[1] || dit?.erreur !== true) return null;
  return dit.texte === FUTS_SAMPLE.lourd ? 'plein' : 'pasLu';
}
