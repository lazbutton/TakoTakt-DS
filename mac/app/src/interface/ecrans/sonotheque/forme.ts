// La petite forme d'un son, dans la liste : ses 44 colonnes de volume, en barres autour du milieu (forme_son() des
// maquettes), dans un cadre de 78 × 18.
export const FORME = { largeur: 78, hauteur: 18 } as const;

export function dessinForme(colonnes: readonly number[]): string {
  if (colonnes.length === 0) return '';
  const haut = Math.max(...colonnes, 1);
  const pas = FORME.largeur / colonnes.length;
  const large = Math.max(pas - 0.7, 0.5);
  return colonnes
    .map((v, i) => {
      const h = Math.max(1.2, (v / haut) * (FORME.hauteur - 2));
      return `M${(i * pas).toFixed(2)} ${((FORME.hauteur - h) / 2).toFixed(2)}h${large.toFixed(2)}v${h.toFixed(2)}h-${large.toFixed(2)}z`;
    })
    .join('');
}
