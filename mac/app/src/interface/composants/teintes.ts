// Les teintes pour un dessin sur <canvas>, qui ne sait pas lire une variable CSS. Elles viennent
// toujours de teintes.css ; celle de la piste est la variable --piste, lue là où est le dessin.

/** Les teintes que les dessins emploient (des variables de teintes.css). */
const FIXES = [
  'ecran',
  'filet',
  'bord',
  'releve',
  'creux',
  'eteint',
  'legende',
  'second',
  'texte',
  'blanc',
  'rose',
  'bleu',
  'vert',
  'violet',
  'cyan',
  'citron',
  'rouge',
  // Les registres d'un kit (modes/teintes.css) : un dessin qui montre plusieurs fûts à la fois.
  'grave',
  'medium',
  'aigu',
] as const;
export type NomTeinte = (typeof FIXES)[number];

/** Les teintes d'un dessin : celles de l'interface, et celle de la piste. */
export type Teintes = Readonly<Record<NomTeinte | 'piste', string>>;

/** La couleur d'une teinte de teintes.css, à poser dans un attribut style : teinte('rose'). */
export function teinte(nom: string): string {
  return `var(--${nom})`;
}

/** Ce qu'il faut poser sur un élément pour que tout ce qu'il contient prenne cette teinte. */
export function enTeinte(nom: string | undefined): string | undefined {
  return nom === undefined ? undefined : `--piste: var(--${nom})`;
}

/** Par légende : la nouvelle interface a la sienne, plus claire (grille/teintes.css), et les deux peuvent se suivre. */
const lues = new Map<string, Record<NomTeinte, string>>();

/** Les teintes vues de cet élément. Celles de l'interface ne se lisent qu'une fois par interface. */
export function lireTeintes(ou: Element): Teintes {
  const style = getComputedStyle(ou);
  const legende = style.getPropertyValue('--legende').trim();
  let fixes = lues.get(legende);
  if (fixes === undefined) {
    fixes = Object.fromEntries(FIXES.map((n) => [n, style.getPropertyValue(`--${n}`).trim()])) as Record<
      NomTeinte,
      string
    >;
    lues.set(legende, fixes);
  }
  return { ...fixes, piste: style.getPropertyValue('--piste').trim() || fixes.second };
}

function composantes(c: string): readonly [number, number, number] {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c);
  if (m === null) throw new Error(`teinte illisible : « ${c} » (attendu : #rrvvbb)`);
  return [parseInt(m[1] ?? '', 16), parseInt(m[2] ?? '', 16), parseInt(m[3] ?? '', 16)];
}

const melanges = new Map<string, string>();

/** De la teinte a vers b, t de 0 à 1 : mel() des maquettes, color-mix(in srgb) des feuilles de style. */
export function meler(a: string, b: string, t: number): string {
  const cle = `${a}${b}${t}`;
  let c = melanges.get(cle);
  if (c === undefined) {
    const [ra, va, ba] = composantes(a);
    const [rb, vb, bb] = composantes(b);
    const m = (x: number, y: number): string =>
      Math.round(x + (y - x) * t)
        .toString(16)
        .padStart(2, '0');
    c = `#${m(ra, rb)}${m(va, vb)}${m(ba, bb)}`;
    if (melanges.size > 2000) melanges.clear();
    melanges.set(cle, c);
  }
  return c;
}
