// TakoTakt Atelier : ce que le moteur tient encore quand la page plante. Elle repart de rien : les notes qu'elle tenait
// et les effets du live qu'elle dosait, personne ne les lui rendra. Le moteur ne peut pas le savoir seul : pour lui, une
// page neuve est un autre projet qui s'ouvre, et une dose passe exprès d'un projet à l'autre (moteur/src/live/).
import type { MessageVersMoteur } from '../gen/protocole';
import { GESTES } from '../gen/registre';

export const toutRendre = (): MessageVersMoteur[] => [
  { type: 'tout_relacher' },
  ...GESTES.map((g) => ({ type: 'live_dose' as const, geste: g.n, dose: 0 })),
];
