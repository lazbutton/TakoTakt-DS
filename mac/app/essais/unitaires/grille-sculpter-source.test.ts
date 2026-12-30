// Les pages « La source » et « Les filtres » de Sculpter (S77), sans écran : quels réglages sur quelle face, ce que
// disent les rangées, les voix de l'unisson et les raies du mélange, les barres derrière un filtre.
import { describe, expect, it } from 'vitest';

import { REGLAGES, reglage, type IdReglage } from '../../src/gen/registre';
import {
  facesMelange,
  facesOsc,
  cycles,
  decalages,
  lit,
  noteOsc,
  raies,
  RAIES,
  type NumeroOsc,
} from '../../src/interface/modes/tiroirs/son/sculpter/pages/source/lois';
import {
  barresDuSon,
  facesEnveloppe,
  facesFiltre,
  noteFiltre,
} from '../../src/interface/modes/tiroirs/son/sculpter/pages/filtres/lois';
import { ONDE, TORSION } from '../../src/interface/ecrans/son/ondes';
import { SOURCE } from '../../src/interface/textes/sculpter-source';

const NUMEROS: readonly NumeroOsc[] = [1, 2, 3];
const BOOLS = [false, true];
const OUVERTURES = ['coupure', 'voyelle', 'bouche'] as const;
const facesPartout = (): { devant: readonly IdReglage[]; derriere: readonly IdReglage[] }[] => [
  ...NUMEROS.flatMap((n) => BOOLS.flatMap((table) => BOOLS.map((tordu) => facesOsc(n, { table, tordu })))),
  ...BOOLS.map(facesMelange),
  ...OUVERTURES.flatMap((ouverture) => [facesFiltre(1, ouverture), facesFiltre(2, ouverture)]),
  facesEnveloppe('env_ampli'),
  facesEnveloppe('env_filtre'),
];

describe('les faces', () => {
  it('tout réglage qu’avait l’écran Son a sa cellule, sauf « allumé » (le voyant) et l’enveloppe de modulation', () => {
    const DE_L_ECRAN = [
      'osc1',
      'osc2',
      'osc3',
      'melange',
      'ampli',
      'filtre1',
      'filtre2',
      'filtres',
      'env_ampli',
      'env_filtre',
      'env_mod',
    ];
    const tous = REGLAGES.filter((r) => !r.retire && DE_L_ECRAN.includes(r.prefixe)).map((r) => r.id);
    const montres = new Set<IdReglage>(facesPartout().flatMap((f) => [...f.devant, ...f.derriere]));
    const manquent = tous.filter((id) => !montres.has(id));
    // « env_mod » est l'affaire de la page Mouvement ; « actif » celle du voyant et du « Non » de la liste.
    expect(manquent.filter((id) => !id.startsWith('env_mod.'))).toEqual(tous.filter((id) => id.endsWith('.actif')));
    expect(manquent.filter((id) => id.startsWith('env_mod.')).length).toBeGreaterThan(0);
  });

  it('huit places devant, et aucun réglage deux fois sur les deux faces', () => {
    for (const f of facesPartout()) {
      expect(f.devant.length).toBeLessThanOrEqual(8);
      expect(f.derriere.length).toBeLessThanOrEqual(8);
      const tous = [...f.devant, ...f.derriere];
      expect(new Set(tous).size).toBe(tous.length);
      for (const id of tous) expect(() => reglage(id)).not.toThrow();
    }
  });

  it('celles des planches : la sinusoïde, la table pliée, le filtre et le formant', () => {
    const court = (ids: readonly IdReglage[]): string => ids.map((i) => i.split('.')[1]).join(' ');
    expect(court(facesOsc(1, { table: false, tordu: false }).devant)).toBe(
      'onde demi_tons fin phase torsion unisson ecart stereo',
    );
    const table = facesOsc(3, { table: true, tordu: true });
    expect(court(table.devant)).toBe('onde demi_tons fin position torsion quantite unisson ecart');
    expect(court(table.derriere)).toBe('table phase stereo');
    expect(court(facesMelange(false).devant)).toBe('osc1 osc2 osc3 sub bruit mode jeu glisse');
    // En FM, l'indice prend la place de la glisse, qui passe derrière.
    expect(court(facesMelange(true).devant)).toBe('osc1 osc2 osc3 sub bruit mode fm jeu');
    expect(facesMelange(true).derriere).toContain('melange.glisse');
    expect(court(facesFiltre(1, 'coupure').devant)).toBe('type coupure reso env suivi velocite saturation routage');
    expect(court(facesFiltre(2, 'voyelle').devant)).toBe('type voyelle reso env suivi velocite melange saturation');
    expect(court(facesFiltre(2, 'bouche').devant)).toBe('type bouche reso env suivi velocite melange saturation');
  });
});

describe('ce que disent les rangées', () => {
  const o = { actif: true, onde: ONDE.sinus, table: 0, unisson: 1, demiTons: 0, porteur: false };

  it('un oscillateur dit sa forme, ses voix, sa hauteur, sa table', () => {
    const S = SOURCE.osc;
    const nom = (rang: number): string => S.ondes[rang] ?? '';
    expect(noteOsc({ ...o, unisson: 5 })).toBe(S.voix(nom(ONDE.sinus), 5));
    expect(noteOsc({ ...o, onde: ONDE.tri, demiTons: 12 })).toBe(S.octave(nom(ONDE.tri), 1));
    expect(noteOsc({ ...o, demiTons: -24 })).toBe(S.octave(nom(ONDE.sinus), -2));
    expect(noteOsc({ ...o, demiTons: 7 })).toBe(S.demiTons(nom(ONDE.sinus), 7));
    expect(noteOsc({ ...o, onde: ONDE.table })).toBe(S.uneTable(S.tables[0]));
    expect(noteOsc({ ...o, porteur: true })).toBe(S.porteur);
    expect(noteOsc({ ...o, actif: false })).toBe(S.coupe);
  });

  it('un filtre dit ce qu’il fait, un nom par type du registre', () => {
    expect(noteFiltre(0, true)).toBe(SOURCE.filtre.types[0]);
    expect(noteFiltre(6, true)).toBe(SOURCE.filtre.types[6]);
    expect(noteFiltre(0, false)).toBe(SOURCE.filtre.coupe);
    for (let i = 0; i < reglage('filtre1.type').choix.length; i++) expect(noteFiltre(i, true)).not.toBe('');
  });
});

describe('les dessins', () => {
  it('deux cycles à la hauteur, quatre une octave plus haut, bornés', () => {
    expect([cycles(0), cycles(12), cycles(-48), cycles(48)]).toEqual([2, 4, 0.5, 8]);
  });

  it('les voix de l’unisson, comme sur la planche : ±0,03 et ±0,06 cycle à cinq voix et 14 c', () => {
    expect(decalages(5, 14).map((x) => Math.round(x * 1000))).toEqual([-30, 30, -60, 60]);
    expect(decalages(1, 14)).toEqual([]);
    expect(decalages(7, 14).length).toBe(6);
  });

  const osc = (plus: Partial<Parameters<typeof raies>[0][number]>): Parameters<typeof raies>[0][number] => ({
    onde: ONDE.sinus,
    torsion: TORSION.non,
    quantite: 0,
    table: 0,
    position: 0,
    niveau: 1,
    demiTons: 0,
    ...plus,
  });

  it('les raies : une sinusoïde n’en a qu’une, une scie les a toutes, une octave au-dessus les paires', () => {
    const sinus = raies([osc({})]);
    expect(sinus).toHaveLength(RAIES);
    expect(sinus[0]).toBeGreaterThan(0.99);
    expect(sinus.slice(1).every((x) => x < 0.05)).toBe(true);
    expect(raies([osc({ onde: ONDE.scie })]).every((x) => x > 0.1)).toBe(true);
    const octave = raies([osc({ demiTons: 12 })]);
    expect(octave[0]).toBeLessThan(0.05);
    expect(octave[1]).toBeGreaterThan(0.99);
    expect(raies([osc({ niveau: 0 })]).every((x) => x === 0)).toBe(true);
  });

  it('le bruit fait un lit, plus grave en rose, ramassé en bande ; rien sans bruit', () => {
    expect(lit(0, 0, 1000)).toEqual([]);
    const blanc = lit(50, 0, 1000);
    expect(blanc.every((x) => x > 0 && x <= 0.25)).toBe(true);
    const bande = lit(100, 2, 4000);
    expect(bande.indexOf(Math.max(...bande))).toBeGreaterThan(12);
  });

  it('les barres derrière un filtre : la mesure quand ça sonne, sinon les raies de la note après les filtres', () => {
    const son = { amplitude: Float64Array.from([1, 0.5]), phase: new Float64Array(2) };
    const f = { actif: true, type: 0, coupure: 200, reso: 0, voyelle: 0, bouche: 0, melange: 100 };
    const muet = { ...f, actif: false };
    const calcule = barresDuSon(null, son, [f, muet], false, 1000);
    const ouvert = barresDuSon(null, son, [muet, muet], false, 1000);
    expect(calcule.sonne).toBe(false);
    expect(Math.max(...calcule.barres)).toBeLessThan(Math.max(...ouvert.barres));
    const mesure = Array.from({ length: 44 }, () => -10);
    expect(barresDuSon(mesure, son, [f, muet], false, 1000).sonne).toBe(true);
    expect(
      barresDuSon(
        mesure.map(() => -120),
        son,
        [f, muet],
        false,
        1000,
      ).sonne,
    ).toBe(false);
  });
});
