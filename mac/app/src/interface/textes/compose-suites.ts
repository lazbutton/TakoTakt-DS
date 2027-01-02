// Ce qu'on a joué dans une section qui n'est plus là (S823) : CAPTURE n'en écrit rien, et le dit.
const PARTIE = 'in a section that is gone: nothing to capture';
export const SUITES = {
  partie: (n: number): string => `${n === 1 ? 'A note was' : `${n} notes were`} ${PARTIE}`,
  /** Sa fin, qui la reconnaît (etabli-vie.ts) ; et ce que le dessin a la place d'écrire. */
  finDePartie: PARTIE,
  court: 'Section is gone',
} as const;
