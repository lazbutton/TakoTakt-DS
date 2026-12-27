// Le live relié au moteur (etat/live.svelte.ts, S63), sans fenêtre : chaque geste a son numéro au contrat, chaque dose qui
// change part, un moteur neuf les trouve toutes au repos, et la largeur de ce qui sort se lit.
import { describe, expect, it } from 'vitest';

import { GESTES } from '../../src/gen/registre';
import { FauxPont } from '../../src/interface/etat/faux';
import { Live, numeroDe } from '../../src/interface/etat/live.svelte';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { EFFETS_DOSES, EFFETS_TENUS } from '../../src/modele/manettes/types';
import type { Horloge } from '../../src/pont/regroupeur';
import { valider } from '../../src/pont/valider';

const EFFETS = [...EFFETS_DOSES, ...EFFETS_TENUS];

describe('les gestes du live', () => {
  it('sont ceux du contrat, un pour un et dans le même ordre', () => {
    // Les deux derniers ne sont pas des effets : ce que la main change à ce que joue la batterie (S301).
    const tous = [...EFFETS, 'relance', 'energie'] as const;
    expect(GESTES.map((g) => g.id)).toEqual(tous);
    expect(tous.map(numeroDe)).toEqual(tous.map((_, i) => i));
  });

  it('partent au moteur à chaque dose qui change, et reviennent au repos quand il tombe', () => {
    // Une seconde passe à chaque regard : tout part aussitôt.
    let t = 0;
    const horloge: Horloge = {
      maintenant: () => (t += 1000),
      bientot: (faire) => faire(),
      plusTard: (_ms, faire) => faire(),
    };
    const pont = new FauxPont();
    const magasin = new Magasin(horloge);
    magasin.brancher(pont);
    const live = new Live();
    live.brancher(magasin);
    const dits = () =>
      pont.lots
        .flatMap(({ lancement, lot }) => lot.map((m) => [lancement, m] as const))
        .filter(([, m]) => m.type === 'live_dose');
    pont.demarrer();
    expect(dits()).toEqual([]);
    live.doser('echo', 0.25);
    live.tenir('break');
    live.doser('echo', 0.25);
    expect(dits()).toEqual([
      [1, { type: 'live_dose', geste: 1, dose: 0.25 }],
      [1, { type: 'live_dose', geste: 4, dose: 0.5 }],
    ]);
    for (const [, m] of dits()) expect(valider(m)).toEqual(m);

    pont.dire([{ type: 'largeur', commun: 0.4 }]);
    expect(live.commun).toBe(0.4);
    pont.demarrer('arrete');
    expect([live.commun, live.tenus, live.doses.echo, live.doses.break]).toEqual([null, [], 0, 0]);
    // Rien n'arrive à un moteur neuf qu'une dose nulle.
    expect(dits().filter(([lancement, m]) => lancement === 2 && m.type === 'live_dose' && m.dose !== 0)).toEqual([]);
  });
});
