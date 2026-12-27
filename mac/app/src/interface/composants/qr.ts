// Un code QR : une adresse que l'appareil photo d'un iPad sait lire. Juste ce qu'il faut de la norme (ISO 18004) : des
// octets, la correction moyenne (« M »), les six premières versions, soit 106 octets. Rien à télécharger, rien à croire.

/** Par version : les octets de correction de chaque bloc, le nombre de blocs, et les octets de données de chacun. */
const VERSIONS = [
  [10, 1, 16],
  [16, 1, 28],
  [26, 1, 44],
  [18, 2, 32],
  [24, 2, 43],
  [16, 4, 27],
] as const;

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x;
  LOG[x] = i;
  x = (x << 1) ^ (x & 0x80 ? 0x11d : 0);
}
const fois = (a: number, b: number): number => (a === 0 || b === 0 ? 0 : (EXP[(LOG[a] ?? 0) + (LOG[b] ?? 0)] ?? 0));

/** Les octets de correction de Reed-Solomon. */
function corriger(donnees: readonly number[], n: number): number[] {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const suite = [...g, 0];
    g.forEach((c, j) => (suite[j + 1] = (suite[j + 1] ?? 0) ^ fois(c, EXP[i] ?? 0)));
    g = suite;
  }
  const r = [...donnees, ...Array<number>(n).fill(0)];
  for (let i = 0; i < donnees.length; i++) {
    const c = r[i] ?? 0;
    if (c !== 0) g.forEach((x, j) => (r[i + j] = (r[i + j] ?? 0) ^ fois(x, c)));
  }
  return r.slice(donnees.length);
}

const MASQUES: readonly ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** Ce qui gênerait la lecture : de longues suites, des pavés, de faux repères, trop de noir ou de blanc. */
function gene(m: readonly (readonly boolean[])[]): number {
  const n = m.length;
  let [total, noirs] = [0, 0];
  for (const sens of [0, 1])
    for (let i = 0; i < n; i++) {
      const l = Array.from({ length: n }, (_, j) => (sens === 0 ? m[i]?.[j] : m[j]?.[i]) === true);
      let suite = 1;
      for (let j = 1; j <= n; j++) {
        if (j < n && l[j] === l[j - 1]) suite++;
        else {
          if (suite >= 5) total += suite - 2;
          suite = 1;
        }
      }
      const s = l.map(Number).join('');
      total += 40 * (s.split('10111010000').length + s.split('00001011101').length - 2);
      if (sens === 0) noirs += l.filter(Boolean).length;
    }
  for (let y = 0; y + 1 < n; y++)
    for (let x = 0; x + 1 < n; x++) {
      const a = m[y]?.[x];
      if (a === m[y]?.[x + 1] && a === m[y + 1]?.[x] && a === m[y + 1]?.[x + 1]) total += 3;
    }
  return total + 10 * Math.floor(Math.abs((noirs * 100) / (n * n) - 50) / 5);
}

/** Le code, ligne par ligne : vrai, un carré noir. Lève une erreur si le texte est trop long. */
export function qr(texte: string): boolean[][] {
  const octets = [...new TextEncoder().encode(texte)];
  const version = VERSIONS.findIndex(([, blocs, parBloc]) => octets.length <= blocs * parBloc - 2) + 1;
  const forme = VERSIONS[version - 1];
  if (forme === undefined) throw new Error(`QR : ${octets.length} octets, c’est trop`);
  const [correction, blocs, parBloc] = forme;

  // Le mode (des octets), leur nombre, eux, la fin, puis de quoi remplir.
  const place = blocs * parBloc * 8;
  let bits = `0100${octets.length.toString(2).padStart(8, '0')}${octets.map((o) => o.toString(2).padStart(8, '0')).join('')}`;
  bits += '0'.repeat(Math.min(4, place - bits.length));
  bits += '0'.repeat((8 - (bits.length % 8)) % 8);
  const donnees = Array.from({ length: bits.length / 8 }, (_, i) => Number.parseInt(bits.slice(8 * i, 8 * i + 8), 2));
  for (let i = 0; donnees.length < blocs * parBloc; i++) donnees.push(i % 2 === 0 ? 0xec : 0x11);
  const lots = Array.from({ length: blocs }, (_, i) => donnees.slice(i * parBloc, (i + 1) * parBloc));
  const secours = lots.map((l) => corriger(l, correction));
  const suite: number[] = [];
  for (let i = 0; i < parBloc; i++) for (const l of lots) suite.push(l[i] ?? 0);
  for (let i = 0; i < correction; i++) for (const l of secours) suite.push(l[i] ?? 0);

  // Les repères, qui ne bougent pas.
  const n = 17 + 4 * version;
  const vide = (): (boolean | null)[][] => Array.from({ length: n }, () => Array<boolean | null>(n).fill(null));
  const fixe = vide();
  const poser = (x: number, y: number, v: boolean): void => {
    const l = fixe[y];
    if (l !== undefined && x >= 0 && x < n) l[x] = v;
  };
  for (const [cx, cy] of [
    [3, 3],
    [n - 4, 3],
    [3, n - 4],
  ] as const)
    for (let y = -4; y <= 4; y++)
      for (let x = -4; x <= 4; x++) {
        const d = Math.max(Math.abs(x), Math.abs(y));
        if (cy + y >= 0 && cy + y < n) poser(cx + x, cy + y, d !== 2 && d !== 4);
      }
  if (version > 1)
    for (let y = -2; y <= 2; y++)
      for (let x = -2; x <= 2; x++) poser(n - 7 + x, n - 7 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  for (let i = 8; i < n - 8; i++) {
    poser(i, 6, i % 2 === 0);
    poser(6, i, i % 2 === 0);
  }
  // La place du format, écrit plus bas ; et le carré toujours noir.
  for (let i = 0; i < 9; i++)
    for (const [x, y] of [
      [i, 8],
      [8, i],
    ] as const)
      if (fixe[y]?.[x] === null) poser(x, y, false);
  for (let i = 0; i < 8; i++) {
    poser(n - 1 - i, 8, false);
    poser(8, n - 1 - i, i === 7);
  }

  // Le reste, en zigzag depuis le coin d'en bas à droite.
  const flot = suite.flatMap((o) => Array.from({ length: 8 }, (_, i) => ((o >> (7 - i)) & 1) === 1));
  const plein = vide();
  let [rang, monte] = [0, true];
  for (let x = n - 1; x > 0; x -= 2) {
    if (x === 6) x--;
    for (let i = 0; i < n; i++) {
      const y = monte ? n - 1 - i : i;
      for (const c of [x, x - 1]) {
        const l = plein[y];
        if (l !== undefined && fixe[y]?.[c] === null) l[c] = flot[rang++] ?? false;
      }
    }
    monte = !monte;
  }

  // Le masque qui gêne le moins, et le format qui le dit.
  const essais = MASQUES.map((masque, rangDuMasque) => {
    const m = fixe.map((l, y) => l.map((v, x) => v ?? (plein[y]?.[x] === true) !== masque(x, y)));
    let reste = rangDuMasque << 10;
    for (let i = 14; i >= 10; i--) if ((reste >> i) & 1) reste ^= 0x537 << (i - 10);
    const format = ((rangDuMasque << 10) | reste) ^ 0x5412;
    const ecrire = (x: number, y: number, i: number): void => {
      const l = m[y];
      if (l !== undefined) l[x] = ((format >> i) & 1) === 1;
    };
    for (let i = 0; i < 15; i++) {
      ecrire(8, i < 6 ? i : i < 8 ? i + 1 : n - 15 + i, i);
      ecrire(i < 8 ? n - 1 - i : i === 8 ? 7 : 14 - i, 8, i);
    }
    return m;
  });
  return essais.reduce((a, b) => (gene(b) < gene(a) ? b : a));
}

/** Le même, en un seul tracé : des carrés d'un point. */
export const traceDuQr = (code: readonly (readonly boolean[])[]): string =>
  code.flatMap((l, y) => l.flatMap((v, x) => (v ? [`M${x} ${y}h1v1h-1z`] : []))).join('');
