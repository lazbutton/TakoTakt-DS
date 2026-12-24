// Garder ce qu'on vient de jouer : d'abord sur la piste que jouent les claviers, qui n'est pas toujours celle de l'écran.
import { CLAVIERS } from '../../textes/claviers';
import { atelier } from '../atelier.svelte';
import { capturer } from '../capture';

/** Où est ce qu'on vient de jouer, parmi ces pistes ; null : nulle part. */
export function pisteAGarder(tranches: readonly number[]): number | null {
  if (atelier.ecoute !== null) return null;
  return tranches.find((t) => (atelier.prises.nombres[t] ?? 0) > 0) ?? null;
}

export function garder(piste: number | null): void {
  if (piste === null) return;
  if (piste === atelier.piste) {
    atelier.capturer();
    return;
  }
  // La même capture (atelier.capturer), sur une piste que l'écran ne montre pas : on ne la quitte pas pour autant.
  const ici = atelier.magasin.position?.pas_morceau ?? 0;
  const prise = capturer(atelier.projet, piste, atelier.prises.retirer(piste), ici);
  if (prise === null) return;
  atelier.faire(prise.operation);
  atelier.annoncer(CLAVIERS.capture(prise.pas, atelier.nomDe(piste)));
}
