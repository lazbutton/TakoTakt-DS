// Les kits d'usine (S34), chargés dans la batterie d'un projet : la suite de sons.test.ts, avec de vrais kits.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { FauxMoteur } from './essais/faux_moteur';
import { projetPlein } from './essais/exemples';
import {
  BATTERIE,
  chargerSon,
  compiler,
  Historique,
  lireFichierSon,
  lireIndex,
  projetNeuf,
  sonDeLaPiste,
  valeurDe,
  type FichierSon,
  type Projet,
} from './index';

const SONS = join(import.meta.dirname, '..', '..', '..', 'sons');
const kits = lireIndex(readFileSync(join(SONS, 'index.json'), 'utf8')).filter((s) => s.famille === 'kits');
const lire = (id: string): FichierSon => lireFichierSon(new Uint8Array(readFileSync(join(SONS, `${id}.json`))));
const etatDe = (p: Projet): unknown => new FauxMoteur('fil gardé').recevoir(compiler(p)).etat();

describe('les kits d’usine', () => {
  it('sont là', () => {
    expect(kits.length).toBeGreaterThanOrEqual(8);
  });

  it.each(kits.map((k) => k.id))('%s se charge dans la batterie et s’annule d’un geste', (id) => {
    const kit = lire(id);
    // Un projet neuf, avec son kit de départ, puis un projet importé de la DS.
    for (const avant of [projetNeuf('x'), projetPlein()]) {
      const h = new Historique(avant);
      const m = new FauxMoteur('fil gardé').recevoir(compiler(avant));
      m.recevoir(h.faire(chargerSon(h.projet, BATTERIE, id, kit)));
      expect(m.etat()).toEqual(etatDe(h.projet));

      const piste = h.projet.pistes[BATTERIE];
      expect([piste?.son.nom, piste?.son.origine]).toEqual([kit.nom, id]);
      expect(valeurDe(h.projet, { tranche: BATTERIE, rang: 0, id: 'piste.cote' })).toBe(1);
      // Rien du kit d'avant : relu de la piste, c'est celui du fichier, à la note de ses fûts près.
      const { son, futs, effets, tranche, ...fiche } = kit;
      expect(sonDeLaPiste(h.projet, BATTERIE, fiche)).toEqual({ ...fiche, son, futs, effets, tranche });
      piste?.futs.forEach((f, i) => {
        expect(f.reglages['fut.note']).toBe(avant.pistes[BATTERIE]?.futs[i]?.reglages['fut.note']);
      });

      m.recevoir(h.annuler());
      expect(h.projet).toEqual(avant);
      expect(m.etat()).toEqual(etatDe(avant));
      expect(h.aAnnuler).toBeNull();
    }
  });
});
