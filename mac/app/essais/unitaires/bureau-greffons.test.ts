// Les plugins de SOUND, sans écran (S622) : à quelle place va le bouton qu'on tourne chez le plugin, et ce que devient le bras
// sur les autres appareils. Dans l'app, avec les plugins d'essai du dépôt : essais/app/bureau-greffons.test.ts.
import { describe, expect, it } from 'vitest';

import { ailleurs, estMenee, placePour } from '../../src/interface/bureau/sound/greffons/loi';
import { appliquer, ecrireCible, idDeLaPlace, SYNTHE, type Operation, type Projet } from '../../src/modele';
import { enCourt } from '../../src/interface/textes/etabli-vie';
import { SIMPLE_PLUGINS } from '../../src/interface/textes/simple-plugins';
import { laDemoReprise } from '../app/parcours';

const [ACCORDS, BASSE, MELODIE, KIT] = [0, 1, 3, 4] as const;
const faire = (p: Projet, ...l: Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const plugin = { id: '00112233445566778899AABBCCDDEEFF', nom: 'Essai', editeur: '', etat: '' };
const avecLui = (tranche: number = MELODIE, emplacement = 0): Projet =>
  faire(laDemoReprise(), { op: 'poser_effet', tranche, emplacement, effet: { sorte: 'plugin', reglages: {}, plugin } });
const tenir = (p: Projet, place: number, bouton: number, rang = 0): Projet =>
  faire(p, { op: 'tenir_bouton', tranche: MELODIE, emplacement: rang, place, bouton: { bouton, nom: `B${bouton}` }, valeur: 0.5 }); // prettier-ignore
const JAMAIS = Array.from({ length: 8 }, () => 0);

describe('le bouton qu’on tourne vient dans les huit', () => {
  it('à la première place libre ; il y est déjà : il n’en prend pas une autre', () => {
    let p = avecLui();
    expect(placePour(p, MELODIE, 0, { bouton: 70 }, JAMAIS)).toBe(0);
    p = tenir(tenir(p, 0, 70), 2, 71);
    expect(placePour(p, MELODIE, 0, { bouton: 72 }, JAMAIS)).toBe(1);
    expect(placePour(p, MELODIE, 0, { bouton: 71 }, JAMAIS)).toBe(null);
  });
  it('les huit prises, il remplace celle qu’on a touchée il y a le plus longtemps, jamais une que quelque chose mène', () => {
    let p = avecLui();
    for (let k = 0; k < 8; k++) p = tenir(p, k, 100 + k);
    const touchees = [8, 1, 2, 3, 4, 5, 6, 7];
    expect(placePour(p, MELODIE, 0, { bouton: 9 }, touchees)).toBe(1);
    const cible = (k: number): string => ecrireCible(idDeLaPlace(k), 0);
    p = faire(
      p,
      { op: 'poser_fil', tranche: MELODIE, rang: 0, fil: { source: 'lfo1', cible: cible(1), reglages: {} } },
      { op: 'verrouiller', tranche: MELODIE, pas: 3, cible: cible(2), valeur: 0.2 },
    );
    expect([0, 1, 2, 3].map((k) => estMenee(p, MELODIE, 0, k))).toEqual([false, true, true, false]);
    expect(placePour(p, MELODIE, 0, { bouton: 9 }, touchees)).toBe(3);
    for (let k = 0; k < 8; k++) p = faire(p, { op: 'verrouiller', tranche: MELODIE, pas: k, cible: cible(k), valeur: 0 }); // prettier-ignore
    expect(placePour(p, MELODIE, 0, { bouton: 9 }, touchees)).toBe(null);
  });
});

describe('ailleurs', () => {
  it('sans plugin, l’iPhone l’a tel quel ; avec, effet ou synthé, il s’en passe', () => {
    expect(ailleurs(laDemoReprise(), MELODIE).telephone).toBe('telQuel');
    expect(ailleurs(avecLui(), MELODIE).telephone).toBe('sansLui');
    expect(ailleurs(avecLui(), BASSE).telephone).toBe('telQuel');
    expect(ailleurs(avecLui(MELODIE, SYNTHE), MELODIE).telephone).toBe('sansLui');
    // Une app qui s'arrête à la version 6 ne l'ouvre pas : pour tout bras du morceau.
    expect(ailleurs(avecLui(MELODIE, SYNTHE), BASSE, 6).telephone).toBe('pasEncore');
  });
  it('imprimé, l’iPhone joue l’imprimé ; ses plugins ôtés, il l’a tel quel', () => {
    const boucle = { variation: 0, impulsions: 384, trames: 1000, tete: 0, gain: 1, octets: 'AAAA' };
    const p = faire(avecLui(), {
      op: 'imprimer',
      tranche: MELODIE,
      imprime: { cle: 'x', ecrit: 'x', boucles: [boucle] },
    });
    expect([MELODIE, BASSE].map((t) => ailleurs(p, t, 7).telephone)).toEqual(['pasEncore', 'pasEncore']);
    expect([MELODIE, BASSE].map((t) => ailleurs(p, t).telephone)).toEqual(['imprime', 'telQuel']);
    const sans = faire(p, { op: 'poser_effet', tranche: MELODIE, emplacement: 0, effet: null });
    expect(ailleurs(sans, MELODIE).telephone).toBe('telQuel');
  });
  it('la DS : ce que dit versDs, un bras de chaque sorte, sans plugin', () => {
    const p = faire(avecLui(ACCORDS), { op: 'ajouter_piste', sorte: 'melodie' }, {
      op: 'regler',
      adresse: { tranche: BASSE, rang: 0, id: 'piste.cote' },
      valeur: 0,
    }); // prettier-ignore
    const neuve = p.places.at(-1) ?? -1;
    expect(ailleurs(p, ACCORDS).ds).toBe('sansLui');
    expect(ailleurs(p, BASSE).ds).toBe('telQuel');
    expect(ailleurs(p, neuve).ds).toBe('dehors');
    expect(ailleurs(p, KIT).ds).not.toBe('dehors');
  });
});

describe('ce qu’on en annonce', () => {
  it('en deux ou trois mots justes, jamais « That failed »', () => {
    const { manquent, arrete, tropLourd } = SIMPLE_PLUGINS.annonces;
    expect(enCourt('This plugin has no window of its own')).toBe('It has no window');
    expect(enCourt(manquent(['Un']))).toBe('Plug-in missing');
    expect(enCourt(manquent(['Un', 'Deux']))).toBe('Plug-ins missing');
    expect(enCourt(manquent(['Un', 'Deux', 'Trois']))).toBe('Plug-ins missing');
    expect(enCourt(arrete('Un', 'it fell over'))).toBe('Plug-in is off');
    expect(enCourt(tropLourd('Un'))).toBe('Too many settings');
  });
});
