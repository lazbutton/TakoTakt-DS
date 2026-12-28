// TakoTakt Atelier : ce que le moteur tient encore quand la page plante. Elle repart de rien : les notes qu'elle tenait,
// les effets du live qu'elle dosait et les fûts qu'elle faisait rouler, personne ne les lui rendra. Le moteur ne peut pas le savoir seul : pour lui, une
// page neuve est un autre projet qui s'ouvre, et une dose passe exprès d'un projet à l'autre (moteur/src/live/).
import type { MessageVersMoteur } from '../gen/protocole';
import { FUTS, GESTES } from '../gen/registre';
import { TRANCHES_DE_PISTE } from '../modele/projet';

export const toutRendre = (): MessageVersMoteur[] => [
  { type: 'tout_relacher' },
  ...GESTES.map((g) => ({ type: 'live_dose' as const, geste: g.n, dose: 0 })),
  // Les pistes qu'ils visaient, et le doigt qui les menait (S513).
  ...GESTES.flatMap((g) =>
    g.id === 'relance' || g.id === 'energie' ? [] : [{ type: 'live_viser' as const, geste: g.n, pistes: 255 }],
  ),
  ...GESTES.filter((g) => ['filtre', 'echo', 'bits', 'reverbe'].includes(g.id)).flatMap((g) =>
    [0, 1].map((axe) => ({ type: 'live_axe' as const, geste: g.n, axe, valeur: 0 })),
  ),
  // Quel fût roulait, le processus principal ne le sait pas : il les lâche tous.
  ...TRANCHES_DE_PISTE.flatMap((tranche) =>
    FUTS.map((_, fut) => ({ type: 'fut_rouler' as const, tranche, fut, pas: 0, velocite: 0 })),
  ),
];
