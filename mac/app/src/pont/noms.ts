// Les noms de fichiers, pour la page et pour le processus principal : la feuille Exporter annonce d'avance ce qui
// s'écrira, il faut donc que les deux nettoient un nom de la même façon.

/** macOS coupe à 255 octets ; il faut laisser la place du numéro et de « .wav ». */
const OCTETS_MAX = 200;

/**
 * Un nom pour un fichier, sans ce que macOS refuserait ou cacherait : une barre oblique, les deux-points (que le Finder
 * montre en barre oblique), les caractères de contrôle, un point au début. Ce qui les remplace est une espace, une
 * seule de suite. Vide si rien ne reste. Deux passes donnent la même chose qu'une.
 */
export function nomDeFichier(nom: string): string {
  const net = nom
    .replaceAll(/[/:\p{Cc}]+/gu, ' ')
    .replaceAll(/\s+/g, ' ')
    .replace(/^[.\s]+/, '');
  const octets = new TextEncoder();
  let garde = '';
  let taille = 0;
  for (const lettre of net) {
    taille += octets.encode(lettre).length;
    if (taille > OCTETS_MAX) break;
    garde += lettre;
  }
  return garde.trimEnd();
}
