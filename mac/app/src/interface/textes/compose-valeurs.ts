// Ce qu'un réglage dit en plus de son nombre, en capitales (S807) : son unité, et ce qu'il vaut en musique. Les lettres des
// dessins n'ont ni « ° » ni « ≈ » : l'un s'écrit, l'autre se trace (panneaux/reglage/ligne.ts).

/** L'unité du registre, telle qu'elle s'écrit à côté du nombre. Une unité qui n'est pas ici ne s'écrit pas. */
export const UNITES: Readonly<Record<string, string>> = {
  Hz: 'HZ',
  kHz: 'KHZ',
  ms: 'MS',
  s: 'S',
  dB: 'DB',
  '%': '%',
  st: 'ST',
  c: 'CT',
  '°': 'DEG',
  'oct.': 'OCT',
  BPM: 'BPM',
  '/s': '/S',
  ':1': ':1',
  step: 'STEP',
  steps: 'STEPS',
  voice: 'VOICE',
  voices: 'VOICES',
  beat: 'BEAT',
  beats: 'BEATS',
  bar: 'BAR',
  bars: 'BARS',
};

const SIMPLES: readonly (readonly string[])[] = [
  [],
  ['A SEMITONE', 'MIN 2'],
  ['A TONE', 'TONE', 'MAJ 2'],
  ['A MINOR THIRD', 'MIN THIRD', 'MIN 3'],
  ['A MAJOR THIRD', 'MAJ THIRD', 'MAJ 3'],
  ['A FOURTH', 'FOURTH', '4TH'],
  ['A TRITONE', 'TRITONE', 'AUG 4'],
  ['A FIFTH', 'FIFTH', '5TH'],
  ['A MINOR SIXTH', 'MIN SIXTH', 'MIN 6'],
  ['A MAJOR SIXTH', 'MAJ SIXTH', 'MAJ 6'],
  ['A MINOR SEVENTH', 'MIN SEVENTH', 'MIN 7'],
  ['A MAJOR SEVENTH', 'MAJ SEVENTH', 'MAJ 7'],
];
/** L'intervalle que font ces demi-tons, du plus clair au plus court : « A FIFTH UP », « FIFTH », « 5TH ». Rien pour 0. */
export function intervalle(demiTons: number): readonly string[] {
  const n = Math.abs(demiTons);
  if (n === 0) return [];
  const sens = demiTons > 0 ? 'UP' : 'DOWN';
  const [octaves, reste] = [Math.floor(n / 12), n % 12];
  const simples = SIMPLES[reste] ?? [];
  if (octaves === 0) return [`${simples[0] ?? ''} ${sens}`, ...simples];
  const o = octaves === 1 ? ['AN OCTAVE', 'OCTAVE', 'OCT'] : [`${octaves} OCTAVES`, `${octaves} OCT`];
  if (reste === 0) return [`${o[0] ?? ''} ${sens}`, ...o];
  const court = octaves === 1 ? 'OCT' : `${octaves} OCT`;
  return [`${o[0] ?? ''} AND ${simples[0] ?? ''} ${sens}`, ...simples.slice(1).map((s) => `${court} + ${s}`)];
}
