// Les fils de calcul hors du groupe de travail de la carte (fils_du_son) : dits une fois par le moteur, sus par une
// page rechargée, oubliés quand la carte se rouvre sans eux.
import { describe, expect, it } from 'vitest';

import { ERREURS } from '../../src/gen/protocole';
import { FauxPont } from '../../src/interface/etat/faux';
import { REPOS, type Rangement } from '../../src/interface/etat/fils';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import type { MessageDuMoteur } from '../../src/pont/api';
import { FausseHorloge } from './horloge';

const DITS: MessageDuMoteur = { type: 'fils_du_son', fils: 4, hors_groupe: 1 };
const SUS = { fils: 4, hors_groupe: 1 };
const sorties = (id: string, frequence = 48000): MessageDuMoteur => ({
  type: 'sorties',
  liste: [],
  id,
  frequence,
  bloc: 256,
});
const charge: MessageDuMoteur = { type: 'charge', part: 0.1, crete: 0.1, decrochages: 0 };

function rangement(): Rangement {
  const tout = new Map<string, string>();
  return {
    getItem: (cle) => tout.get(cle) ?? null,
    setItem: (cle, valeur) => void tout.set(cle, valeur),
    removeItem: (cle) => void tout.delete(cle),
  };
}

/** Une page neuve devant ce pont. */
async function page(pont: FauxPont, h: FausseHorloge, garde: Rangement): Promise<Magasin> {
  const m = new Magasin(h, garde);
  m.brancher(pont);
  await Promise.resolve();
  return m;
}
async function monter(): Promise<{ pont: FauxPont; h: FausseHorloge; garde: Rangement; m: Magasin }> {
  const [pont, h, garde] = [new FauxPont(), new FausseHorloge(), rangement()];
  const m = await page(pont, h, garde);
  pont.demarrer();
  return { pont, h, garde, m };
}

describe('les fils de calcul hors du groupe de travail', () => {
  it('rien tant que le moteur n’en dit rien ; dits, le magasin demande de quelle carte il parle', async () => {
    const { pont, h, m } = await monter();
    pont.dire([sorties('a'), charge]);
    expect(m.fils).toBeNull();
    pont.dire([DITS]);
    expect(m.fils).toEqual(SUS);
    h.avancer(20);
    expect(pont.envoyes).toEqual([{ type: 'sorties_lire' }]);
  });

  it('une page rechargée le sait encore ; un autre moteur ne le sait pas', async () => {
    const { pont, h, garde } = await monter();
    pont.dire([DITS]);
    expect((await page(pont, h, garde)).fils).toEqual(SUS);
    const apres = await page(pont, h, garde);
    pont.changer({ etat: 'relance', raison: 'arrete', essai: 1 });
    expect(apres.fils).toBeNull();
    pont.demarrer('arrete');
    expect(apres.fils).toBeNull();
    expect((await page(pont, h, garde)).fils).toBeNull();
  });

  it('un stockage abîmé ne dit rien', async () => {
    for (const texte of ['', '{', 'null', '[]', '{"lancement":1,"fils":"4","hors_groupe":1}']) {
      const { pont, h, garde } = await monter();
      garde.setItem('atelier.fils', texte);
      expect((await page(pont, h, garde)).fils).toBeNull();
    }
  });

  it('une autre sortie choisie l’efface ; le moteur le redit s’il le faut', async () => {
    const { pont, m } = await monter();
    pont.dire([DITS, sorties('a')]);
    m.envoyer({ type: 'sortie', id: 'b', frequence: 0, bloc: 0 });
    expect(m.fils).toBeNull();
    pont.dire([sorties('b')]);
    expect(m.fils).toBeNull();
    m.envoyer({ type: 'sortie', id: 'a', frequence: 0, bloc: 0 });
    pont.dire([DITS, sorties('a')]);
    expect(m.fils).toEqual(SUS);
  });

  it('la carte se rouvre d’elle-même : une autre, ou une autre fréquence, l’efface ; la même liste, non', async () => {
    for (const autre of [sorties('b'), sorties('a', 44100)]) {
      const { pont, m } = await monter();
      pont.dire([DITS]);
      pont.dire([sorties('a')]);
      pont.dire([sorties('a')]);
      expect(m.fils).toEqual(SUS);
      pont.dire([autre]);
      expect(m.fils).toBeNull();
      // Rouverte avec, elle : le moteur le dit avant de dire la carte.
      pont.dire([DITS, sorties('c')]);
      expect(m.fils).toEqual(SUS);
    }
  });

  it('une sortie refusée l’efface ; une autre erreur, non', async () => {
    const { pont, m } = await monter();
    pont.dire([DITS, { type: 'erreur', code: ERREURS.verrous, texte: '' }]);
    expect(m.fils).toEqual(SUS);
    pont.dire([{ type: 'erreur', code: ERREURS.sortie, texte: '' }]);
    expect(m.fils).toBeNull();
  });

  it('après une minute sans rien qui sonne, la carte est fermée : il n’y a plus rien à dire', async () => {
    const { pont, h, garde, m } = await monter();
    pont.dire([DITS]);
    for (let s = 0; s < 300; s++) {
      h.avancer(1000);
      pont.dire([charge]);
    }
    expect(m.fils).toEqual(SUS);
    h.avancer(REPOS - 1000);
    expect(m.fils).toEqual(SUS);
    h.avancer(1000);
    expect(m.fils).toBeNull();
    expect((await page(pont, h, garde)).fils).toBeNull();
    // Rouverte sans eux, rien ; avec, le moteur le redit.
    pont.dire([charge]);
    expect(m.fils).toBeNull();
    pont.dire([DITS]);
    expect(m.fils).toEqual(SUS);
  });

  it('une horloge reçue garde la carte ouverte, même en silence', async () => {
    const { pont, h, m } = await monter();
    pont.dire([DITS, { type: 'horloge_midi', etat: 1, tempo: 120 }]);
    h.avancer(5 * REPOS);
    expect(m.fils).toEqual(SUS);
    pont.dire([{ type: 'horloge_midi', etat: 0, tempo: 0 }]);
    h.avancer(2 * REPOS);
    expect(m.fils).toBeNull();
  });
});
