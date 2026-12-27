// TakoTakt Atelier, « au plus simple » (mac/PLAN-SIMPLE.md) : les textes du socle (S200). En anglais, comme tout
// texte neuf de ce plan, d'après son glossaire. Les fiches suivantes ont chacune le leur : textes/simple-<fiche>.ts.
// (Le nom de l'entrée du menu est dans menus.ts, que le processus principal lit.)

export const SIMPLE = {
  /** L'interrupteur de la barre : ce qui sort de l'écran y revient. */
  expert: {
    nom: 'Expert',
    /** Sa bulle, selon qu'il est mis ou non. */
    bulle: (mis: boolean) =>
      mis ? 'Expert is on: every control is shown' : 'Expert is off: only the essentials are shown',
    /** Ce que l'app annonce quand il change. */
    allume: 'Expert on: every control is shown',
    eteint: 'Expert off: back to the essentials',
  },
} as const;
