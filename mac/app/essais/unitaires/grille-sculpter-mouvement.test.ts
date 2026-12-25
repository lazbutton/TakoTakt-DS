// Ce que les pages Mouvement et Effets calculent sans écran (S78) : les notes d'un LFO, le sens de ses fils, les
// noms des cibles, la barre d'un fil, ce qu'on propose de lier, les rangées des vingt-cinq effets. À l'écran et à
// l'oreille : essais/app/grille-sculpter-mouvement.test.ts.
import { describe, expect, it } from 'vitest';

import { GRILLE, reglage, type IdReglage } from '../../src/gen/registre';
import { EFFETS_DU_REGISTRE, moduleDe } from '../../src/interface/modes/tiroirs/son/sculpter/pages/effets/facade';
import { FORME } from '../../src/interface/ecrans/modulation/lois';
import {
  bandeDe,
  frequenceA,
  idDe,
  placeDe,
  rangeesDe,
  reglagesDe,
} from '../../src/interface/modes/tiroirs/son/sculpter/pages/effets/effets';
import {
  barre,
  cibleCourte,
  ciblesALier,
  MONTREES,
  noteDuLfo,
  placesDe,
  sensCommun,
} from '../../src/interface/modes/tiroirs/son/sculpter/pages/mouvement/mouvement';
import { reglageVise, type Fil } from '../../src/modele';
import { MOUVEMENT } from '../../src/interface/textes/sculpter-mouvement';

const fil = (source: string, cible: string, sens = 0): Fil => ({ source, cible, reglages: { 'fil.sens': sens } });

describe('la page Mouvement', () => {
  it('dit en trois mots ce que fait un LFO', () => {
    const N = MOUVEMENT.lfo.note;
    expect(noteDuLfo(FORME.sinus, false, 3.8)).toBe(`${N.libre}, ${N.lent}`);
    expect(noteDuLfo(FORME.sinus, false, 8)).toBe(N.libre);
    expect(noteDuLfo(FORME.sinus, false, 20)).toBe(`${N.libre}, ${N.rapide}`);
    expect(noteDuLfo(FORME.sinus, true, 3)).toBe(N.tempo);
    expect(noteDuLfo(FORME.dessin, true, 3)).toBe(`${N.dessine}, ${N.tempo}`);
    expect(noteDuLfo(FORME.hasard, true, 3)).toBe(N.hasard);
  });

  it('dit le sens commun des fils d’une source, et leurs places', () => {
    const fils = [fil('lfo1', 'filtre1.coupure', 1), null, fil('lfo1', 'tranche.pano', 1), fil('lfo2', 'tranche.pano')];
    expect(sensCommun(fils, 'lfo1')).toBe(1);
    expect(sensCommun(fils, 'lfo2')).toBe(0);
    expect(sensCommun(fils, 'lfo3')).toBeNull();
    expect(sensCommun([...fils, fil('lfo1', 'filtre1.reso', 0)], 'lfo1')).toBe('mixte');
    expect(placesDe(fils, 'lfo1')).toEqual([0, 2]);
    expect(placesDe(fils, 'macro1')).toEqual([]);
  });

  it('nomme court ce qu’on fait bouger', () => {
    expect(cibleCourte('osc1.fin')).toBe(MOUVEMENT.fils.cibles['osc1.fin']);
    expect(cibleCourte('filtre1.coupure')).toBe('Coupure 1');
    expect(cibleCourte('tranche.pano')).toBe('Pano');
  });

  it('dessine la barre d’un fil depuis le milieu', () => {
    expect(barre(50)).toEqual({ gauche: 0.5, largeur: 0.25 });
    expect(barre(-100)).toEqual({ gauche: 0, largeur: 0.5 });
    expect(barre(300)).toEqual({ gauche: 0.5, largeur: 0.5 });
    expect(barre(0)).toEqual({ gauche: 0.5, largeur: 0 });
  });

  it('propose à « Lier » les colonnes de la grille et les effets posés, avec leur rang', () => {
    const sans = ciblesALier(3, [], false);
    expect(sans.length).toBeGreaterThan(8);
    expect(sans.every((c) => reglageVise(c.cible, 3, 'fil') !== null)).toBe(true);
    expect(sans.length).toBeLessThanOrEqual(GRILLE.colonnes.length);
    const avec = ciblesALier(3, [null, { sorte: 'echo', reglages: {} }], false);
    const deLEcho = avec.slice(sans.length);
    expect(deLEcho.map((c) => c.cible)).toContain('echo.melange@1');
    expect(deLEcho.every((c) => c.cible.endsWith('@1') && c.groupe === 'effet 1')).toBe(true);
  });

  it('a la place d’une enveloppe pour les trois du son et le suiveur', () => {
    expect(MONTREES).toEqual(['env_mod', 'env_filtre', 'env_ampli', 'suiveur']);
  });
});

describe('la page Effets', () => {
  it('a vingt-cinq effets', () => {
    expect(EFFETS_DU_REGISTRE).toHaveLength(25);
  });

  it.each(EFFETS_DU_REGISTRE.map((m) => [m.module]))(
    '%s : tous ses réglages sont dans au plus trois rangées de huit, une fois chacun',
    (sorte) => {
      const m = moduleDe(sorte);
      expect(m).toBeDefined();
      if (m === undefined) return;
      // Les bascules « au tempo » dans un sens, puis dans l'autre : la division prend la place de ce qu'elle cale.
      const vus = new Set<string>();
      for (const bascule of [0, 1]) {
        const lire = (id: IdReglage): number => (reglage(id).choix ? bascule : reglage(id).defaut);
        const rangees = rangeesDe(sorte, lire);
        expect(rangees.length).toBeGreaterThan(0);
        expect(rangees.length).toBeLessThanOrEqual(3);
        expect(rangees.every((r) => r.reglages.length > 0 && r.reglages.length <= 8)).toBe(true);
        const ids = rangees.flatMap((r) => r.reglages.map((x) => x.id));
        expect(new Set(ids).size).toBe(ids.length);
        for (const id of ids) vus.add(id);
      }
      const attendus = m.reglages.map((c) => idDe(m, c)).filter((id) => !reglage(id).retire);
      expect(attendus.filter((id) => !vus.has(id))).toEqual([]);
    },
  );

  it('calé sur le tempo, montre la division sous le nom de ce qu’elle remplace', () => {
    const m = moduleDe('echo');
    expect(m).toBeDefined();
    if (m === undefined) return;
    const cale = reglagesDe(m, () => 1);
    const libre = reglagesDe(m, () => 0);
    expect(cale).toHaveLength(libre.length);
    expect(cale.some((r, i) => r.id !== libre[i]?.id && r.nom !== undefined)).toBe(true);
  });

  it('range l’Égaliseur en deux bandes par rangée, puis le reste', () => {
    const r = rangeesDe('egaliseur', (id) => reglage(id).defaut);
    expect(r.map((x) => x.reglages.length)).toEqual([8, 8, expect.any(Number)]);
    expect(r[0]?.reglages[0]?.id).toBe('egaliseur.bande1_type');
    expect(r[1]?.reglages[4]?.id).toBe('egaliseur.bande4_type');
    expect(bandeDe('egaliseur.bande3_gain')).toBe(3);
    expect(bandeDe('egaliseur.melange')).toBeNull();
  });

  it('place les fréquences de 20 Hz à 20 kHz, et les retrouve', () => {
    expect(placeDe(20)).toBe(0);
    expect(placeDe(20_000)).toBeCloseTo(1, 12);
    expect(frequenceA(placeDe(2400))).toBeCloseTo(2400, 6);
    expect(frequenceA(-1)).toBe(20);
  });
});
