// Ce que la page Claviers montre et décide, sans écran (essais/unitaires/reglages-claviers.test.ts).
import { NOMBRES, TRANCHES } from '../../../gen/registre';
import { VERS } from '../../etat/claviers.svelte';
import { CLAVIERS } from '../../textes/claviers';

const T = CLAVIERS.page;

/** Ce que peut jouer un clavier, dans l'ordre du menu, avec son code (midi_entree.vers). */
export const DESTINATIONS: readonly { nom: string; vers: number }[] = [
  { nom: T.choisie, vers: VERS.choisie },
  { nom: T.canal, vers: VERS.canal },
  ...TRANCHES.slice(0, NOMBRES.pistes_ds).map((t) => ({ nom: t.nom, vers: t.n })),
];
export const destination = (vers: number): number =>
  Math.max(
    DESTINATIONS.findIndex((d) => d.vers === vers),
    0,
  );

/** Des noms tous différents : deux claviers du même modèle portent le même (« nanoKEY2 », « nanoKEY2 (2) »). */
export function distincts(noms: readonly string[]): string[] {
  const vus = new Map<string, number>();
  return noms.map((nom) => {
    const n = (vus.get(nom) ?? 0) + 1;
    vus.set(nom, n);
    return n === 1 ? nom : `${nom} (${n})`;
  });
}

/** Ce qui manque pour que l'horloge du morceau parte : il y faut le morceau et un port ; vide : rien. */
export function manque(envoie: boolean, port: string): string {
  if (envoie) return port === '' ? T.ouiSansPort : '';
  return port === '' ? '' : T.portSansEnvoi;
}
