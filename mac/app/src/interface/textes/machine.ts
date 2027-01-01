// Un bras qui joue une machine, sur l'iPhone et sur le Mac. Ce sont les dessins qui mettent en capitales. Aucun port ne se
// nomme : un numéro, celui de la page de l'horloge.
export const MACHINE = {
  /** Le mot qui branche, et le groupe ou l'étape qui en vient. */
  mot: 'Machine',
  brancher: 'Play a machine',
  /** Le bras reprend ses voix. */
  ici: 'Play here',
  canal: 'Channel',
  notes: 'Notes go to',
  sortie: (n: number): string => `Out ${n}`,
  canalDe: (n: number): string => `Ch ${n}`,
  aucune: 'No MIDI output',
  brancherLa: 'Plug the machine in',
  debranchee: 'Unplugged',
  /** À côté de la machine, dans la liste d'un kit. */
  kits: 'Kits',
} as const;
