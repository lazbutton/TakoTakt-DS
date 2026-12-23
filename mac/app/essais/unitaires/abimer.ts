// Des fichiers JSON abîmés au hasard, toujours les mêmes pour la même graine : ce que donnent fuzz.test.ts au modèle, et
// essais/app/securite.test.ts à l'app entière.
import type { Hasard } from '../../src/modele/essais/hasard';

/** De quoi remplacer une valeur : ce qui fait trébucher un lecteur trop confiant. */
const VALEURS: readonly string[] = [
  ...['null', 'true', 'false', '0', '-0', '-1', '1e308', '-1e308', '1e999', '5e-324', '4294967296', '0.1', '1e-7'],
  ...[
    '""',
    '"\\u0000"',
    '"\\ud800"',
    '"constructor"',
    '"__proto__"',
    '"toString"',
    '"lfo1"',
    '"NaN"',
    '"@"',
    '"filtre1.coupure@-1"',
  ],
  ...[
    '"env_ampli.attaque@99999999999"',
    '"<img src=x onerror=alert(1)>"',
    '"../../x"',
    '[]',
    '{}',
    '[[]]',
    '[null]',
    '{"": null}',
  ],
  ...[
    '{"__proto__": {"x": 1}}',
    '{"constructor": {"prototype": null}}',
    '[1,2,3,4,5,6,7,8,9]',
    '{"reglages": {"piste.cote": 0.5}}',
  ],
];

/** Un morceau de JSON : une chaîne, un nombre, un mot, ou un signe. */
const MORCEAUX = /"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[[\]{},:]/g;

/** Un geste sur le texte : il reste le plus souvent du JSON, pour aller plus loin que JSON.parse. */
export function abimer(h: Hasard, texte: string, autres: readonly string[]): string {
  const morceaux = [...texte.matchAll(MORCEAUX)];
  if (morceaux.length === 0 || h.chance(0.05)) {
    const [a, b] = [h.entier(texte.length + 1), h.entier(texte.length + 1)].sort((x, y) => x - y) as [number, number];
    return h.chance(0.5) ? texte.slice(0, a) + texte.slice(b) : texte.slice(0, b) + texte.slice(a);
  }
  const m = h.un(morceaux);
  const ici = m.index;
  const fin = ici + m[0].length;
  const poser = (v: string): string => texte.slice(0, ici) + v + texte.slice(fin);
  switch (h.entier(7)) {
    case 0:
    case 1:
      return /^[[\]{},:]$/.test(m[0]) ? texte : poser(h.un(VALEURS));
    case 2: // une valeur ou une clé d'ailleurs dans le même fichier
      return poser(h.un(morceaux)[0]);
    case 3: {
      // un nombre poussé hors de ses bornes
      const n = Number(m[0]);
      return Number.isFinite(n) && m[0] !== ''
        ? poser(String(h.un([-n, n * 1000, n + 0.5, n / 1000, n + 1, n - 1])))
        : texte;
    }
    case 4: {
      // un élément répété : trop de pas, deux fois la même clé
      const fois = h.un([1, 2, 70]);
      const suite = /^[^[\]{}]*,/.exec(texte.slice(ici));
      return suite === null ? texte : texte.slice(0, ici) + suite[0].repeat(fois) + texte.slice(ici);
    }
    case 5: {
      // un bout d'un autre fichier
      const autre = [...h.un(autres).matchAll(MORCEAUX)];
      return poser(h.un(autre)[0]);
    }
    default: {
      const i = h.entier(texte.length);
      return texte.slice(0, i) + String.fromCharCode(h.entier(h.un([128, 0xffff]))) + texte.slice(i + 1);
    }
  }
}

/** Des fichiers qui valent la peine : ceux qui se relisent encore s'abîment à leur tour. */
export class Corpus {
  private readonly textes: string[];
  constructor(
    private readonly h: Hasard,
    private readonly depart: readonly string[],
    private readonly autres: readonly string[],
  ) {
    this.textes = [...depart];
  }
  suivant(): string {
    let t = this.h.chance(0.3) ? this.h.un(this.depart) : this.h.un(this.textes);
    // Des répétitions de répétitions rempliraient la mémoire de l'essai avant celle du modèle.
    for (let n = 1 + this.h.entier(4); n > 0 && t.length < 1_000_000; n--) t = abimer(this.h, t, this.autres);
    return t;
  }
  garder(derive: string): void {
    if (derive.length > 400_000) return;
    // Recopié : sinon il tiendrait en mémoire tous ceux dont il est découpé.
    const t = Buffer.from(derive, 'utf16le').toString('utf16le');
    if (this.textes.length < 400) this.textes.push(t);
    else this.textes[this.h.entier(400)] = t;
  }
}
