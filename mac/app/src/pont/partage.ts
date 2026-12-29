// Un morceau que plusieurs appareils changent : la loi, la même sur le Mac (principal/morceaux.ts) et dans une coque
// (pont-coque/). Rien ne se mélange et rien ne se demande : changé des deux côtés, on garde les deux. Le premier arrivé
// garde son nom ; le second prend le sien, suivi de celui de son appareil.
import { nomDeFichier } from './noms';

/** macOS et iOS coupent un nom à 255 octets : il faut laisser la place d'un numéro et de l'extension. */
const OCTETS_MAX = 200;
const octets = (s: string): number => new TextEncoder().encode(s).length;

/** « Night Bus » changé aussi sur « MacBook de Laz » : « Night Bus (MacBook de Laz) ». Deux fois de suite sur le même
 * appareil, le nom ne s'allonge pas : à qui l'écrit d'y mettre un numéro. */
export function nomDuSecond(nom: string, appareil: string): string {
  const suite = ` (${nomDeFichier(appareil).slice(0, 60).trim() || 'copy'})`;
  if (nom.endsWith(suite)) return nom;
  let garde = nom;
  while (octets(garde + suite) > OCTETS_MAX) garde = [...garde].slice(0, -1).join('');
  return garde.trimEnd() + suite;
}
/** Ce fichier (« Night Bus (Studio).atelier ») est-il un second de ce morceau ? Une copie qu'on a voulue (« Night Bus 2 »,
 * « Night Bus (Studio) 2 ») n'en est pas un : rien ne s'y range tout seul. */
export const estUnSecond = (fichier: string, nom: string): boolean => {
  const [f, n] = [fichier.normalize('NFC'), nom.normalize('NFC')];
  return f.startsWith(`${n} (`) && /^[^()]+\)\.atelier$/.test(f.slice(n.length + 2));
};
