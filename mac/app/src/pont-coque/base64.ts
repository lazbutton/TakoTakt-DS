// Des octets en base64 et retour (RFC 4648, l'alphabet ordinaire, avec ses « = ») : c'est ainsi qu'ils passent le fil
// d'une coque native, qui ne porte que du texte. btoa et atob sont partout (WebKit, Chromium, Node) ; les méthodes
// d'Uint8Array qui font la même chose sont trop récentes pour iOS 17.

/** Par morceaux : String.fromCharCode ne prend pas un million d'arguments. */
const MORCEAU = 0x8000;

export function versBase64(octets: Uint8Array): string {
  let binaire = '';
  for (let i = 0; i < octets.length; i += MORCEAU) {
    binaire += String.fromCharCode(...octets.subarray(i, i + MORCEAU));
  }
  return btoa(binaire);
}

/** Lève sur un texte qui n'est pas du base64. */
export function deBase64(texte: string): Uint8Array<ArrayBuffer> {
  const binaire = atob(texte);
  const octets = new Uint8Array(binaire.length);
  for (let i = 0; i < binaire.length; i++) octets[i] = binaire.charCodeAt(i);
  return octets;
}
