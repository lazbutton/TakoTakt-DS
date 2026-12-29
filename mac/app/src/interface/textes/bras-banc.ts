// Ce que dit le banc de l'app (S541) : une ligne simple, puis le tableau, en quarante-deux signes de large. La page mesure
// le son et les images ; l'app autour d'elle (mac/iphone/Atelier/Banc/) la mémoire, la chaleur et la batterie.
export const PHASES = ['song', 'touch', 'loop', 'view'] as const;
export type Phase = (typeof PHASES)[number];
const NOMS: Readonly<Record<Phase, string>> = { song: 'Song', touch: 'Touch', loop: 'Loop', view: 'View' };

export interface Mesure {
  readonly secondes: number;
  /** La part du temps que prend le calcul du son, de 0 à 1 : en moyenne, et le pire bloc. */
  readonly part: number;
  readonly pire: number;
  /** Combien de fois la carte n'a pas eu son bloc à temps. */
  readonly trous: number;
  /** Les images montrées, celles qui ont manqué à soixante par seconde, la plus longue attente et ce qu'une image coûte de
   * calcul à la page, en millisecondes. */
  readonly images: number;
  readonly manquees: number;
  readonly attente: number;
  readonly cout: number;
  /** Ce qui n'a pas eu lieu ; '' : tout s'est fait. */
  readonly rate: string;
}
/** Ce que l'app a relevé pendant une phase. */
export interface DuTelephone {
  readonly phase: Phase;
  /** null : la page est tombée. */
  readonly mesure: Mesure | null;
  /** Le plus de mémoire que l'app ait prise, moteur compris, page non comprise ; en Mo. */
  readonly memoire: number;
  /** ProcessInfo.thermalState, de 0 à 3. */
  readonly chaleur: number;
}
export interface Releves {
  readonly appareil: string;
  readonly quand: string;
  /** Un Mac qui se fait passer pour un iPhone. */
  readonly simulateur: boolean;
  readonly phases: readonly DuTelephone[];
  /** De 0 à 1 ; null : iOS ne le dit pas. */
  readonly batterie: readonly [avant: number | null, apres: number | null];
  readonly branche: boolean;
  /** L'app est passée derrière : les nombres ne valent plus rien. */
  readonly quittee: boolean;
  readonly minutes: number;
}

/** Au-delà, un saut se voit : une image sur cinquante. */
const IMAGES_PERDUES = 0.02;
const CHALEURS = ['cool', 'warm', 'hot', 'very hot'];
const pour = (x: number): string => `${Math.round(100 * x)}%`;
export const perdues = (m: Mesure): number => m.manquees / Math.max(m.images + m.manquees, 1);

/** La ligne simple. */
export function verdict(phases: readonly DuTelephone[]): string {
  if (phases.some((p) => p.mesure === null)) return 'The page stopped: this phone ran out of room.';
  const m = phases.flatMap((p) => (p.mesure === null ? [] : [p.mesure]));
  const trous = m.reduce((s, x) => s + x.trous, 0);
  if (trous > 0) return `The sound broke up ${trous} time${trous === 1 ? '' : 's'}.`;
  if (m.some((x) => perdues(x) > IMAGES_PERDUES)) return 'The sound holds. The picture stutters.';
  if (m.some((x) => x.rate !== '')) return 'It holds, but part of it did not run.';
  return 'It holds: no gap, and a smooth picture.';
}

const COLONNES = [7, 6, 7, 6, 8, 8] as const;
const ligne = (...x: readonly string[]): string =>
  x.map((s, i) => (i === 0 ? s.padEnd(COLONNES[0]) : s.padStart(COLONNES[i] ?? 0))).join('');

export function texte(r: Releves): string {
  const l = ['ATELIER APP BENCH', r.appareil, r.quand, '', verdict(r.phases), ''];
  if (r.quittee) l.push('THE APP WAS LEFT MEANWHILE: START OVER.', '');
  if (r.simulateur) l.push('THIS IS A MAC: these numbers say nothing', 'of an iPhone.', '');
  l.push('Sound: how much of its time it takes.', 'Over 100% for long, it breaks up: a gap.', '');
  l.push(ligne('', 'usual', 'worst', 'gaps'));
  for (const { phase, mesure: m } of r.phases)
    l.push(
      m === null ? `${NOMS[phase]}: the page stopped` : ligne(NOMS[phase], pour(m.part), pour(m.pire), String(m.trous)),
    );
  l.push('', 'Picture, out of 60 a second', '', ligne('', 'late', 'wait', 'cost'));
  for (const { phase, mesure: m } of r.phases)
    if (m !== null) l.push(ligne(NOMS[phase], pour(perdues(m)), `${Math.round(m.attente)}ms`, `${m.cout.toFixed(1)}`));
  l.push('', 'late: pictures missed. wait: the longest', 'without a new one. cost: ms of work each.');
  l.push('', 'Phone', '', ligne('', 'memory', '', 'heat'));
  for (const { phase, memoire, chaleur } of r.phases)
    l.push(ligne(NOMS[phase], `${Math.round(memoire)}MB`, '', '  ' + (CHALEURS[chaleur] ?? '?')));
  l.push('', 'memory: the app and its sound engine. iOS', 'does not say what the page itself takes.', '');
  const [avant, apres] = r.batterie;
  if (avant === null || apres === null) l.push('Battery: iOS does not say.');
  else {
    l.push(`Battery: ${pour(avant)} to ${pour(apres)} in ${r.minutes.toFixed(1)} min.`);
    if (r.branche) l.push('THE CHARGER WAS PLUGGED IN.');
  }
  for (const { phase, mesure: m } of r.phases) if (m !== null && m.rate !== '') l.push(`${NOMS[phase]}: ${m.rate}`);
  l.push(
    '',
    'Song: eight tracks, eight effects each.',
    'Touch: a finger on two of them, in LIVE.',
    'Loop: two bars caught and played back.',
    'View: the phone on its side.',
  );
  return l.join('\n') + '\n';
}
