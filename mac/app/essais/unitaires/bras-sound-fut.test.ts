// Le son d'un seul fût, dans SOUND de l'iPhone : ses modèles et les kits, ‹ › qui en font le tour, prendre et retrouver.
import { describe, expect, it } from 'vitest';

import { FUTS, NOMS_MODELES, reglage } from '../../src/gen/registre';
import { aCote, nomDansLaListe, ouEstIl, sonsDuRayon } from '../../src/interface/bras/sound/fut.svelte';
import {
  casesDe,
  deSonFichier,
  groupeDe,
  PAGE_DES_COUPES,
  surUnRuban,
  type Lieu,
} from '../../src/interface/bras/sound/groupes';
import type { Montre } from '../../src/interface/bras/sound/montre';
import {
  appliquer,
  chargerSon,
  prendreUnFut,
  projetNeuf,
  valeurParmi,
  versBase64,
  type Projet,
} from '../../src/modele';
import { sonDUsine } from '../../src/modele/essais/sons';

const KIT = 4;
const beton = (): Projet => {
  const p = projetNeuf('');
  return appliquer(p, chargerSon(p, KIT, 'kits/beton', sonDUsine('kits/beton'))).projet;
};
const longueurDe = (r: Parameters<typeof valeurParmi>[0]): number => valeurParmi(r, reglage('fut_jeu.longueur'));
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
  it('une seconde page : sept pas contre onze, un retard à lui, ceux qui le coupent ; les coupes d’un fichier après', () => {
    const lieu = (fut: number, page: number): Lieu => ({ tranche: KIT, groupe: 'fut', page, fut, place: 0 });
    const la = (p: Projet, fut: number, i: number): Montre => {
      const m = casesDe(p, lieu(fut, 1))[i];
      if (!m) throw new Error('case vide');
      return m;
    };
    let p = beton();
    expect(casesDe(p, lieu(0, 1)).map((m) => m?.nom)).toEqual(['Loops', 'Late', 'Choke']);
    const mener = (fut: number, i: number, place: number): void => {
      const o = la(p, fut, i).ecrire(place);
      if (o !== null) p = appliquer(p, o).projet;
    };
    mener(0, 0, 7 / 128);
    mener(1, 0, 11 / 128);
    mener(1, 1, 0.75);
    expect([la(p, 0, 0).dit, la(p, 1, 0).dit, la(p, 1, 1).dit, la(p, 0, 1).dit]).toEqual(['7', '11', '+25', '0']);
    expect(p.pistes[KIT]?.futs.map((f) => longueurDe(f.reglages)).slice(0, 3)).toEqual([7, 11, 0]);

    const echantillon = {
      nom: 'clac',
      frequence: 44_100,
      canaux: 1,
      octets: versBase64(new Uint8Array(8820)),
    } as const;
    const reglages = { 'fut.couches': 1, 'fut_echantillon.actif': 1 };
    p = appliquer(p, prendreUnFut(p, KIT, 0, { nom: 'clac', sorte: 'sample', de: '', reglages, echantillon })).projet;
    // Ses huit, son jeu, ses quatre couches ; un fichier a une page de plus, la dernière, et elle seule montre le ruban.
    const pages = groupeDe(true, 'fut', deSonFichier(p, KIT, 0)).pages;
    expect([groupeDe(true, 'fut').pages, pages]).toEqual([6, 7]);
    expect(PAGE_DES_COUPES).toBe(pages - 1);
    const rubans = Array.from({ length: pages }, (_, page) => surUnRuban(p, lieu(0, page)));
    expect(rubans).toEqual([false, false, false, false, false, false, true]);
    expect(casesDe(p, lieu(0, 1))[0]?.nom).toBe('Loops');
    expect(casesDe(p, lieu(0, PAGE_DES_COUPES))[0]?.adresse.id).toBe('fut_echantillon.debut');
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
