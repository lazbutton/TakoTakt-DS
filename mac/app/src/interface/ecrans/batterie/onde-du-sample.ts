// L'onde d'un sample que le moteur n'a pas : celui d'un kit gardé, tant qu'aucune piste ne le joue. Elle se lit dans ses
// octets : la crête de chaque colonne, entre ses deux bords, à l'endroit ou à l'envers. Ni molettes, ni claque, ni couleur :
// dès qu'un fût le joue, c'est le moteur qui la rend (etat/ondes.svelte.ts).
import { reglage } from '../../../gen/registre';
import { valeurParmi, type Echantillon, type Reglages } from '../../../modele';
import type { Onde } from '../../etat/ondes.svelte';
import { echantillonsDuFut } from '../../etat/serre.svelte';

export type OndeDessinee = Pick<Onde, 'colonnes' | 'points'>;

/** Les octets d'un sample ne changent jamais sur place : ce qu'on en a tiré vaut tant qu'il vit. */
const faites = new WeakMap<Echantillon, Map<string, OndeDessinee>>();

export function ondeDuSample(e: Echantillon, r: Reglages, colonnes: number): OndeDessinee {
  const lire = (id: 'fut_echantillon.debut' | 'fut_echantillon.fin' | 'fut_echantillon.sens'): number =>
    valeurParmi(r, reglage(id));
  const [debut, fin, sens] = [lire('fut_echantillon.debut'), lire('fut_echantillon.fin'), lire('fut_echantillon.sens')];
  const cle = `${colonnes} ${debut} ${fin} ${sens}`;
  let siennes = faites.get(e);
  if (siennes === undefined) faites.set(e, (siennes = new Map<string, OndeDessinee>()));
  const faite = siennes.get(cle);
  if (faite !== undefined) return faite;
  // Un long sample qui se déplie : plat, et l'on y revient.
  const x = echantillonsDuFut(e);
  if (x === null) return { colonnes, points: new Int8Array(2 * colonnes) };
  const onde = calculer(x, e.canaux, debut / 100, fin / 100, sens === 1, colonnes);
  siennes.set(cle, onde);
  return onde;
}

function calculer(
  x: Int16Array,
  canaux: number,
  debut: number,
  fin: number,
  envers: boolean,
  colonnes: number,
): OndeDessinee {
  const trames = Math.floor(x.length / canaux);
  const de = Math.min(Math.floor(debut * trames), trames);
  const n = Math.max(Math.ceil(fin * trames) - de, 0);
  const [bas, haut] = [new Float64Array(colonnes), new Float64Array(colonnes)];
  let crete = 0;
  for (let i = 0; i < n; i++) {
    const c = Math.min(Math.floor((i * colonnes) / n), colonnes - 1);
    const ou = envers ? colonnes - 1 - c : c;
    for (let voie = 0; voie < canaux; voie++) {
      const v = x[(de + i) * canaux + voie] ?? 0;
      bas[ou] = Math.min(bas[ou] ?? 0, v);
      haut[ou] = Math.max(haut[ou] ?? 0, v);
      crete = Math.max(crete, Math.abs(v));
    }
  }
  // Comme celles du moteur : la crête du son vaut 127.
  const points = new Int8Array(2 * colonnes);
  if (crete > 0)
    for (let c = 0; c < colonnes; c++) {
      points[2 * c] = Math.round((127 * (bas[c] ?? 0)) / crete);
      points[2 * c + 1] = Math.round((127 * (haut[c] ?? 0)) / crete);
    }
  return { colonnes, points };
}
