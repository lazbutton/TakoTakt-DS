// La sortie son devant un faux moteur : dite au moteur, redite à un moteur neuf et à la carte qui
// revient, reprise quand le moteur la refuse.
import { describe, expect, it } from 'vitest';

import { ERREURS } from '../../src/gen/protocole';
import { sortie } from '../../src/interface/feuilles/reglages/sortie.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin, magasin } from '../../src/interface/etat/magasin.svelte';
import type { MessageDuMoteur } from '../../src/pont/api';

const CASQUE = { id: 'casque', nom: 'Casque', frequences: [44100, 48000] };
const INTERNE = { id: 'interne', nom: 'Haut-parleurs', frequences: [48000] };
const sorties = (...liste: (typeof CASQUE)[]): MessageDuMoteur => ({
  type: 'sorties',
  liste,
  id: liste[0]?.id ?? '',
  frequence: 48000,
  bloc: 512,
});
/** Laisse partir les envois regroupés. */
const souffler = (): Promise<void> => new Promise((ok) => setTimeout(ok, 40));

describe('la sortie son', () => {
  it('suit le moteur', async () => {
    expect(magasin).toBeInstanceOf(Magasin);
    const pont = new FauxPont();
    sortie.brancher();
    magasin.brancher(pont);
    pont.demarrer();
    await souffler();
    const demandes = (): string[] => pont.envoyes.map((m) => m.type);
    const dites = (): unknown[] => pont.envoyes.filter((m) => m.type === 'sortie');
    expect(demandes(), 'au choix du système, fenêtre fermée : rien').toEqual([]);
    pont.dire([sorties(INTERNE, CASQUE)]);
    await souffler();
    expect(dites(), 'au choix du système, rien à redire').toEqual([]);

    const choix = { id: 'casque', nom: 'Casque', frequence: 44100, bloc: 128 };
    sortie.choisir(choix);
    await souffler();
    expect(dites()).toEqual([{ type: 'sortie', id: 'casque', frequence: 44100, bloc: 128 }]);
    pont.dire([sorties(CASQUE, INTERNE)]);
    await souffler();
    expect(dites(), 'la réponse ne la redit pas').toHaveLength(1);

    pont.demarrer();
    await souffler();
    expect(demandes().filter((t) => t === 'sorties_lire')).toHaveLength(1);
    pont.dire([sorties(INTERNE, CASQUE)]);
    await souffler();
    expect(dites(), 'redite au moteur neuf').toHaveLength(2);

    pont.dire([sorties(INTERNE)]);
    await souffler();
    pont.dire([sorties(INTERNE, CASQUE)]);
    await souffler();
    expect(dites(), 'redite à la carte revenue').toHaveLength(3);

    sortie.choisir({ ...choix, frequence: 96000 });
    pont.dire([{ type: 'erreur', code: ERREURS.sortie, texte: 'non' }, sorties(INTERNE, CASQUE)]);
    await souffler();
    expect(sortie.choix).toEqual(choix);
    expect(sortie.refusee).toBe(true);
  });
});
