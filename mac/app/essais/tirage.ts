// Le tirage des essais : mulberry32. Tout en Math.imul et en décalages, donc exact ; l'ancien « g * 1103515245 + 12345 »,
// calculé en nombres de JavaScript, perdait des chiffres et bouclait au bout de 10 466 nombres, quelle que soit la graine.
// La même graine rejoue la même série. Rien n'y est importé : TIRAGE le donne aussi à une page (`(${TIRAGE})(7)`).

/** Une suite semée de nombres de 0 à 1, 1 exclu. */
export function tirage(graine: number): () => number {
  let etat = graine | 0;
  return () => {
    etat = (etat + 0x6d2b79f5) | 0;
    let t = Math.imul(etat ^ (etat >>> 15), 1 | etat);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Le même, en texte, pour le script d'une page. */
export const TIRAGE = tirage.toString();
