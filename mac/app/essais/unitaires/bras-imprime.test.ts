// Les bras du Mac sur l'iPhone, sans écran : lequel des cas est un bras, et ce qui ne s'y entend pas.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  casDuBras,
  enBoucles,
  estMuet,
  plugInParti,
  seMetAHacher,
  tempoDImpression,
} from '../../src/interface/bras/imprime/loi';
import { largeurMot } from '../../src/interface/bras/traits';
import { IMPRIME as T } from '../../src/interface/textes/bras-imprime';
import type { IdReglage } from '../../src/gen/registre';
import { appliquer, lireProjet, RIEN_NE_MANQUE, SANS_PLUGIN, type Operation, type Projet } from '../../src/modele';

const lu = (nom: string): Projet =>
  lireProjet(readFileSync(join(import.meta.dirname, '../../../contrats/vecteurs/projets', `${nom}.atelier`), 'utf8'));
const BASSE = 1;
const IMPRIMEE = lu('v8_imprime');
const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const regle = (id: IdReglage, valeur: number, tranche = BASSE, rang = 0): Operation => ({ op: 'regler', adresse: { tranche, rang, id }, valeur }); // prettier-ignore
const cas = (p: Projet, variation = 0) => casDuBras(p, BASSE, SANS_PLUGIN, variation);

describe('ce qu’on entend d’un bras du Mac', () => {
  it('les cinq cas, et rien d’un bras ordinaire ni sur une machine qui a tout', () => {
    expect(cas(IMPRIMEE)).toBe('imprime');
    expect(cas(IMPRIMEE, 3)).toBe('lettre');
    expect(cas(faire(IMPRIMEE, regle('morceau.tempo', 99, 255)))).toBe('vieilli');
    expect(cas(faire(IMPRIMEE, regle('filtre1.coupure', 99)))).toBe('vieilli');
    expect(cas(faire(IMPRIMEE, regle('pas.note', 50, BASSE, 0)))).toBe('notes');
    expect(cas(faire(IMPRIMEE, { op: 'imprimer', tranche: BASSE, imprime: null }))).toBe('sans');
    expect(cas(lu('v7_synthe'))).toBe('sans');
    expect(casDuBras(IMPRIMEE, 0, SANS_PLUGIN, 0)).toBe(null);
    expect(casDuBras(IMPRIMEE, BASSE, RIEN_NE_MANQUE, 0)).toBe(null);
    expect(casDuBras(IMPRIMEE, 9, SANS_PLUGIN, 0)).toBe(null);
    expect([enBoucles('vieilli'), enBoucles('notes'), enBoucles(null)]).toEqual([true, false, false]);
  });
  it('ce qui est rendu dans ses boucles est muet ; son fader, ses envois, ce qui les mène et ses notes ne le sont pas', () => {
    const muet = (...l: readonly Operation[]): boolean => estMuet(IMPRIMEE, faire(IMPRIMEE, ...l), BASSE, SANS_PLUGIN);
    const fil = (cible: string): Operation => ({ op: 'poser_fil', tranche: BASSE, rang: 0, fil: { source: 'lfo1', cible, reglages: {} } }); // prettier-ignore
    expect(muet(regle('filtre1.coupure', 99))).toBe(true);
    expect(muet({ op: 'poser_effet', tranche: BASSE, emplacement: 0, effet: { sorte: 'echo', reglages: {} } })).toBe(true); // prettier-ignore
    expect(muet(fil('filtre1.coupure'))).toBe(true);
    for (const id of ['tranche.volume', 'tranche.pano', 'tranche.envoi_echo', 'tranche.muet'] as const)
      expect([id, muet(regle(id, 1))]).toEqual([id, false]);
    expect(muet(fil('tranche.volume'))).toBe(false);
    expect(muet(regle('pas.note', 50))).toBe(false);
    expect(muet(regle('morceau.tempo', 99, 255))).toBe(false);
    expect(muet(regle('filtre1.coupure', 99, 0))).toBe(false);
    // Sorti de son impression, tout s'entend.
    const sorti = faire(IMPRIMEE, { op: 'imprimer', tranche: BASSE, imprime: null });
    expect(estMuet(sorti, faire(sorti, regle('filtre1.coupure', 99)), BASSE, SANS_PLUGIN)).toBe(false);
  });
  it('un autre tempo que le sien le fait hacher ; y revenir, non', () => {
    expect(tempoDImpression(IMPRIMEE, BASSE)).toBe(240);
    expect(tempoDImpression(IMPRIMEE, 0)).toBe(null);
    const autre = faire(IMPRIMEE, regle('morceau.tempo', 200, 255));
    const hache = (a: Projet, b: Projet, t = BASSE): boolean => seMetAHacher(a, b, t, SANS_PLUGIN);
    expect([hache(IMPRIMEE, autre), hache(autre, IMPRIMEE), hache(autre, autre), hache(IMPRIMEE, autre, 0)]).toEqual([true, false, false, false]); // prettier-ignore
    // Il joue déjà ses voix : elles suivent le tempo.
    const voix = faire(IMPRIMEE, regle('pas.note', 50));
    expect(hache(voix, faire(voix, regle('morceau.tempo', 200, 255)))).toBe(false);
  });
  it('son plug-in parti se voit ; l’impression ôtée, non', () => {
    const sans = faire(IMPRIMEE, { op: 'poser_effet', tranche: BASSE, emplacement: 8, effet: null });
    expect(plugInParti(IMPRIMEE, sans, BASSE)).toBe(true);
    expect(plugInParti(IMPRIMEE, faire(IMPRIMEE, { op: 'imprimer', tranche: BASSE, imprime: null }), BASSE)).toBe(false); // prettier-ignore
    expect(plugInParti(IMPRIMEE, faire(IMPRIMEE, regle('filtre1.coupure', 99)), BASSE)).toBe(false);
  });
  it('les mots tiennent, et ne disent jamais la marque', () => {
    const tous = [...Object.values(T.cas), T.muet, ...Object.values(T.annonces).flat(), ...T.sortir];
    for (const x of tous) expect(x).not.toMatch(/VST/i);
    // Sous un nom de TRACKS, en se serrant ; dans le bocal, de son bord à celui de la dalle.
    for (const x of [...Object.values(T.cas), T.muet]) expect(70 / largeurMot(x, 1)).toBeGreaterThan(0.85);
    for (const [, dessous] of Object.values(T.annonces)) expect(51 + largeurMot(dessous, 1)).toBeLessThanOrEqual(128);
  });
});
