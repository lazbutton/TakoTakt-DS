// Quelle interface va avec la façon dont on tient l'iPhone : debout, les bras ; couché, le spectacle. Jamais l'établi, qui est
// à l'iPad et au Mac.
export type Laquelle = 'bras' | 'spectacle';

/** Dit laquelle poser, tout de suite puis à chaque changement ; deux fois la même ne se redit pas. */
export function suivreLeTelephone(poser: (quoi: Laquelle) => void): void {
  const portrait = matchMedia('(orientation: portrait)');
  let posee: Laquelle | null = null;
  const suivre = (): void => {
    const quoi = portrait.matches ? 'bras' : 'spectacle';
    if (quoi === posee) return;
    posee = quoi;
    poser(quoi);
  };
  portrait.addEventListener('change', suivre);
  suivre();
}
