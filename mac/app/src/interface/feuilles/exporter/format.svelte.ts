// Le format et la fréquence des fichiers qu'on exporte. Ils sont à l'app, pas au morceau : ils restent d'une fois sur
// l'autre, et la feuille Exporter comme la sortie de Mixer règlent les mêmes.
import { EXPORTER } from '../../textes/exporter';
import type { Choix } from './plan';

const FORMAT = 'exporter.format';
const FREQUENCE = 'exporter.frequence';

function lu(cle: string, permis: readonly number[], sinon: number): number {
  const v = typeof localStorage === 'undefined' ? null : localStorage.getItem(cle);
  return permis.find((x) => String(x) === v) ?? sinon;
}
function garder(cle: string, valeur: number): void {
  if (typeof localStorage !== 'undefined') localStorage.setItem(cle, String(valeur));
}

class Reglages {
  private f = $state(
    lu(
      FORMAT,
      EXPORTER.formats.map((x) => x.code),
      EXPORTER.formats[0].code,
    ),
  );
  private hz = $state(
    lu(
      FREQUENCE,
      EXPORTER.frequences.map((x) => x.hz),
      EXPORTER.frequences[0].hz,
    ),
  );

  /** Le champ « format » des messages d'export. */
  get format(): number {
    return this.f;
  }
  set format(code: number) {
    this.f = code;
    garder(FORMAT, code);
  }
  get frequence(): number {
    return this.hz;
  }
  set frequence(hz: number) {
    this.hz = hz;
    garder(FREQUENCE, hz);
  }
}
export const fichier = new Reglages();

/** Les formats à montrer : le 24 et le 16 bits partout ; le 32 bits flottants avec les pistes, qu'un autre logiciel
 * reprend, et partout où il est déjà choisi. */
export function formatsPour(choix: Choix, format: number): readonly { readonly code: number; readonly nom: string }[] {
  return EXPORTER.formats.filter((x) => !('pourLesPistes' in x) || choix === 'pistes' || x.code === format);
}
