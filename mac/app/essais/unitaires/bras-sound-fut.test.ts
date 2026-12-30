// Le son d'un seul fût, dans SOUND de l'iPhone : ses modèles et les kits, ‹ › qui en font le tour, prendre et retrouver.
import { describe, expect, it } from 'vitest';

import { FUTS, NOMS_MODELES } from '../../src/gen/registre';
import { aCote, nomDansLaListe, ouEstIl, sonsDuRayon } from '../../src/interface/bras/sound/fut.svelte';
import { appliquer, chargerSon, prendreUnFut, projetNeuf, type Projet } from '../../src/modele';
import { sonDUsine } from '../../src/modele/essais/sons';

const KIT = 4;
const beton = (): Projet => {
  const p = projetNeuf('');
  return appliquer(p, chargerSon(p, KIT, 'kits/beton', sonDUsine('kits/beton'))).projet;
};
const TOUS_LES_FUTS = FUTS.map((_, f) => f);

describe('le son d’un seul fût', () => {
  it('tous les modèles de chaque fût, sans deux noms pareils, puis les kits', () => {
    for (const f of TOUS_LES_FUTS) {
      const [modeles, kits] = [sonsDuRayon(f, 0), sonsDuRayon(f, 1)];
      expect(modeles.map(nomDansLaListe)).toEqual(NOMS_MODELES[FUTS[f]?.[0] ?? '']);
      expect(new Set(modeles.map(nomDansLaListe)).size).toBe(modeles.length);
      expect(modeles.length).toBeGreaterThan(50);
      expect(kits.length).toBeGreaterThanOrEqual(21);
      expect(new Set(kits.map(nomDansLaListe)).size).toBe(kits.length);
    }
  });
  it('‹ et › font le tour de ses modèles, chacun retrouvé une fois pris', () => {
    for (const f of TOUS_LES_FUTS) {
      const l = sonsDuRayon(f, 0);
      const premier = l[0];
      if (premier === undefined) throw new Error('aucun modèle');
      let p = beton();
      p = appliquer(p, prendreUnFut(p, KIT, f, premier)).projet;
      for (let k = 0; k < l.length; k++) {
        expect(ouEstIl(p, KIT, f)).toEqual({ rayon: 0, rang: k });
        const s = aCote(p, KIT, f, 1);
        expect(s).toBe(l[(k + 1) % l.length]);
        if (s !== null) p = appliquer(p, prendreUnFut(p, KIT, f, s)).projet;
      }
      expect(aCote(p, KIT, f, -1)).toBe(l.at(-1));
    }
  });
  it('dans un kit, ‹ et › passent d’un kit à l’autre', () => {
    const p = beton();
    expect(ouEstIl(p, KIT, 0)).toEqual({ rayon: 1, rang: 0 });
    expect(aCote(p, KIT, 0, 1)?.de).toBe(sonsDuRayon(0, 1)[1]?.de);
  });
  it('prendre un son ne change que ce fût', () => {
    const p = beton();
    const gabber = sonsDuRayon(0, 0).find((s) => s.nom === 'Gabber');
    if (gabber === undefined) throw new Error('pas de Gabber');
    const q = appliquer(p, prendreUnFut(p, KIT, 0, gabber)).projet;
    expect(q.pistes[KIT]?.futs[0]?.reglages['fut.modele']).toBe(gabber.reglages['fut.modele']);
    for (let f = 1; f < 8; f++) expect(q.pistes[KIT]?.futs[f]).toBe(p.pistes[KIT]?.futs[f]);
  });
});
