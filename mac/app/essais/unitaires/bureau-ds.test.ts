// Les trois appareils et l'écran d'avant l'envoi à la DS, sans écran (S653) : tout vient de « versDs », aucune place n'est
// prise deux fois, SOUND et la feuille disent la même chose.
import { describe, expect, it } from 'vitest';

import {
  appliquer,
  choixDOffice,
  lesPistes,
  placesPour,
  PLACES_DS,
  versDs,
  type ChoixDs,
  type Operation,
  type Projet,
} from '../../src/modele';
import { asseoir, candidats, changerLaVariation, changerLeFut, encore, variationsPour } from '../../src/interface/bureau/ds/choisir'; // prettier-ignore
import {
  ditDeLaDs,
  ditDuTelephone,
  dOffice,
  ligneDuBrasDs,
  motsDe,
  resumer,
} from '../../src/interface/bureau/ds/devenir';
import { apresLeMoteur, nouvelles } from '../../src/interface/bureau/ds/envoi';
import { ailleurs } from '../../src/interface/bureau/sound/greffons/loi';
import { GREFFONS } from '../../src/interface/textes/bureau-greffons';
import { VERS_LA_DS as T } from '../../src/interface/textes/bureau-ds';
import { laDemoReprise } from '../app/parcours';

const faire = (p: Projet, ...l: Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const plugin = { id: '00112233445566778899AABBCCDDEEFF', nom: 'Essai', editeur: '', etat: '' };
/** Huit bras : deux mélodies, un second kit et une basse de plus ; un plugin, une impression. */
function huit(): Projet {
  let p = faire(
    laDemoReprise(),
    { op: 'ajouter_piste', sorte: 'melodie' },
    { op: 'ajouter_piste', sorte: 'batterie' },
    { op: 'ajouter_piste', sorte: 'basse' },
  );
  const plus = p.places[5] ?? -1;
  p = faire(
    p,
    { op: 'poser_effet', tranche: plus, emplacement: 0, effet: { sorte: 'plugin', reglages: {}, plugin } },
    { op: 'imprimer', tranche: plus, imprime: { cle: 'x', ecrit: 'x', boucles: [{ variation: 0, impulsions: 384, trames: 1000, tete: 0, gain: 1, octets: 'AAAA' }] } }, // prettier-ignore
  );
  return p;
}
const P = huit();
/** Aucun bras à deux places, chacun là où le modèle le veut. */
const tient = (p: Projet, choix: ChoixDs): void => {
  const la = choix.flatMap((b) => (b === null ? [] : [b.tranche]));
  expect(new Set(la).size).toBe(la.length);
  expect(choix).toHaveLength(PLACES_DS);
  for (const [k, b] of choix.entries()) if (b !== null) expect(placesPour(p, b.tranche, b)).toContain(k);
};

describe('choisir les cinq bras', () => {
  it('chaque candidat s’assoit ; il quitte son autre place ; versDs le prend tel quel', () => {
    let choix = choixDOffice(P);
    tient(P, choix);
    for (let tour = 0; tour < 3; tour++)
      for (let place = 0; place < PLACES_DS; place++)
        for (const c of candidats(P, place)) {
          choix = asseoir(P, choix, place, c);
          tient(P, choix);
          expect([choix[place]?.tranche, choix[place]?.imprime]).toEqual([c.tranche, c.imprime]);
          expect(versDs(P, choix).bras.find((l) => l.tranche === c.tranche)?.place).toBe(place);
          for (const v of variationsPour(P, place, c)) {
            const autre = changerLaVariation(choix, place, v);
            tient(P, autre);
            expect(versDs(P, autre).bras.find((l) => l.tranche === c.tranche)?.place).toBe(place);
          }
        }
    const sans = asseoir(P, choix, 1, null);
    expect([sans[1], versDs(P, sans).bras.filter((l) => l.place === 1)]).toEqual([null, []]);
  });

  it('un bras imprimé a deux façons d’y aller ; ce qui n’est pas d’une place n’y est pas proposé', () => {
    const plus = P.places[5] ?? -1;
    expect(candidats(P, 3).filter((c) => c.tranche === plus).map((c) => c.imprime)).toEqual([false, true]); // prettier-ignore
    expect(candidats(P, 4).every((c) => c.tranche === 4 || c.tranche === P.places[6])).toBe(true);
    expect(candidats(P, 0).map((c) => c.tranche)).toEqual([0]);
  });

  it('les trois fûts se changent un par un, jamais deux fois le même', () => {
    let choix = choixDOffice(P);
    for (let i = 0; i < 30; i++) {
      choix = changerLeFut(choix, i % 3);
      const futs = choix[4]?.futs ?? [];
      expect(new Set(futs).size).toBe(3);
      expect(Math.max(...futs)).toBeLessThan(8);
    }
  });

  it('un bras parti laisse sa place vide', () => {
    const choix = choixDOffice(P);
    const q = faire(P, { op: 'retirer_piste', tranche: 2 });
    expect(encore(q, choix)[2]).toBe(null);
    tient(q, encore(q, choix));
  });
});

describe('ce qu’on en dit', () => {
  it('SOUND, la feuille et l’écran d’avant l’envoi disent la même chose, au mot près', () => {
    const v = dOffice(P);
    expect(v).toBe(dOffice(P));
    expect(v.bras).toHaveLength(P.places.length);
    for (const { tranche } of lesPistes(P)) {
      const l = ligneDuBrasDs(P, tranche);
      expect(GREFFONS.ailleurs[ailleurs(P, tranche).ds]).toBe(motsDe(l)[0]);
    }
  });

  it('un mot pour chaque perte, et jamais deux fois le même', () => {
    for (const l of dOffice(P).bras) {
      const [sort, pertes] = motsDe(l);
      expect(sort).not.toBe('');
      expect(new Set([sort, ...pertes]).size).toBe(1 + pertes.length);
    }
    expect(motsDe({ tranche: 0, place: 0, sort: 'sans_effets', pertes: ['effets', 'swing'] })).toEqual([T.sorts.sans_effets, [T.pertes.swing]]); // prettier-ignore
  });

  it('en un mot, pour chaque appareil', () => {
    const r = resumer(P);
    expect([r.bras, r.deLaDs, r.ds.vont]).toEqual([8, true, dOffice(P).bras.filter((l) => l.place !== null).length]);
    expect(ditDeLaDs(r)).toContain('5 OF 8 TRACKS');
    // Imprimé, son morceau ne s'ouvre pas encore sur l'iPhone ; le jour où il le lira, il dira l'impression.
    expect(ditDuTelephone(r)).toBe(T.pasEncore);
    expect(ditDuTelephone(resumer(P, 8))).toBe('1 PRINTED');
    expect([ditDuTelephone(resumer(laDemoReprise())), ditDeLaDs(resumer(laDemoReprise()))]).toEqual([
      T.toutes,
      T.toutes,
    ]);
  });
});

describe('ce que le moteur en a fait', () => {
  const proche = { tranche: 1, place: 1, sort: 'proche', pertes: [] } as const;
  const avec = (timbre: number) => ({ pistes: [null, { ecart: 3, timbre }] });
  it('un son trouvé à moins d’un décibel est le même ; plus loin, il reste « SIMPLER »', () => {
    expect(apresLeMoteur(proche, null).sort).toBe('proche');
    expect(apresLeMoteur(proche, avec(0.9)).sort).toBe('tel_quel');
    expect(apresLeMoteur(proche, avec(1)).sort).toBe('proche');
    expect(apresLeMoteur(proche, {}).sort).toBe('proche');
    // Ce qui se perd pour une autre raison ne s'efface pas.
    expect(apresLeMoteur({ ...proche, sort: 'sans_effets' }, avec(0)).sort).toBe('sans_effets');
  });
  it('ce qu’on n’avait pas dit se dit ; sinon rien', () => {
    expect(nouvelles({ fichier: 'moon', pistes: [null, { ecart: 0 }], sons: [], poids: 0, baisse: 0, corrige: 0 })).toEqual([]); // prettier-ignore
    expect(nouvelles({ baisse: 0.4 })).toEqual([]);
    expect(nouvelles({ baisse: 1.6, corrige: 1 })).toEqual(['QUIETER BY 2 DB', T.nouvelles.corrige]);
    const futs = { pistes: [null, { ecart: 0, demi_tons: 1 }], futs: [{}, { cran: 2 }, {}] };
    expect(nouvelles(futs)).toEqual([T.nouvelles.allege, T.nouvelles.desaccorde]);
  });
});
