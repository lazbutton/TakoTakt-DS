// Ce que porte la bande : elle suit la section où l'on est, et la piste choisie.
export type QuoiEnBas = 'touches' | 'futs' | 'scenes' | 'pistes';

/** « section » : song, compose, sound, mix ou live ; « kit » : la piste choisie est une batterie. */
export function quoiEnBas(section: string, kit: boolean): QuoiEnBas {
  if (section === 'mix') return 'pistes';
  if (section === 'live' || section === 'song') return 'scenes';
  return kit ? 'futs' : 'touches';
}
