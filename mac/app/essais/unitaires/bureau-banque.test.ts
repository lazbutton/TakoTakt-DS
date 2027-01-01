// La banque de sons du Mac, sans écran (S613) : ce qu'on cherche, comment la liste se range et défile, ce qu'on tape.
import { describe, expect, it } from 'vitest';

import {
  borner,
  chercher,
  chercherDesFichiers,
  dossiersDe,
  nomDe,
  pourVoir,
  ranger,
  taper,
  type Rayon,
} from '../../src/interface/bureau/banque/liste';
import { entreesDe } from '../../src/interface/ecrans/sonotheque/catalogue';
import { INDEX } from '../../src/interface/ecrans/sonotheque/sources';

const TOUS = entreesDe(INDEX, []);
const SONS = TOUS.filter((e) => e.son.famille !== 'kits');
const famille = (f: string): Rayon => ({ quoi: 'famille', famille: f });

describe('les sons', () => {
  it('sont tous là, une ligne chacun, la version poussée avec la sienne', () => {
    expect(TOUS.length + TOUS.filter((e) => e.pousse !== null).length).toBe(294);
    const vus = [...new Set(SONS.map((e) => e.son.famille))].flatMap((f) => chercher(SONS, famille(f), ''));
    expect(vus).toHaveLength(SONS.length);
    expect(chercher(SONS, { quoi: 'miens' }, '')).toEqual([]);
  });
  it('se cherchent partout, par leur nom d’abord, sans majuscules ni accents', () => {
    const l = chercher(SONS, famille('voix'), 'bAss');
    expect(l.length).toBeGreaterThan(3);
    // Ceux dont le nom commence ainsi, ceux qui le contiennent, puis ceux dont on le dit.
    const rang = l.map((e) => (nomDe(e).toLowerCase().startsWith('bass') ? 0 : nomDe(e).toLowerCase().includes('bass') ? 1 : 2)); // prettier-ignore
    expect(rang).toEqual([...rang].sort());
    for (const e of SONS) expect(chercher(SONS, { quoi: 'tous' }, e.son.nom), e.son.nom).toContain(e);
    expect(chercher(SONS, { quoi: 'tous' }, 'zzz')).toEqual([]);
  });
});

describe('la liste', () => {
  it('garde des rangées qu’on vise, et défile quand tout ne tient pas', () => {
    for (const [n, l, h] of [
      [208, 424, 420],
      [208, 1000, 900],
      [45, 424, 420],
      [1, 424, 420],
      [0, 424, 420],
    ] as const) {
      // prettier-ignore
      const x = ranger(n, l, h);
      expect(x.r).toBeGreaterThanOrEqual(22);
      expect(x.vues * x.r).toBeLessThanOrEqual(h + 0.01);
      expect(x.colonnes * x.rangees).toBeGreaterThanOrEqual(n);
      // Du premier au dernier : chacun se voit d'un endroit au moins.
      for (let i = 0; i < n; i++) {
        const haut = pourVoir(0, i, x);
        expect(Math.floor(i / x.colonnes)).toBeGreaterThanOrEqual(haut);
        expect(Math.floor(i / x.colonnes)).toBeLessThan(haut + x.vues);
      }
      expect([borner(-5, x), borner(1e6, x)]).toEqual([0, Math.max(x.rangees - x.vues, 0)]);
    }
  });
  it('ce qu’on tape s’écrit ; une espace seule reste la lecture', () => {
    expect(['r', 'E', 'é', '8', ' ', 'Backspace'].map((t) => taper('ree', t))).toEqual(['reer', 'reeE', 'reeé', 'ree8', 'ree ', 're']); // prettier-ignore
    expect([taper('', ' '), taper('', 'Backspace'), taper('a', 'Shift'), taper('a', 'F5')]).toEqual([null, null, null, null]); // prettier-ignore
  });
});

describe('les fichiers à soi', () => {
  const f = (chemin: string) => ({ chemin, nom: chemin.split('/').at(-1)?.replace('.wav', '') ?? '' });
  const l = [f('Samples/Kicks 10/Gros_kick-01.wav'), f('Samples/Kicks 2/Boum.wav'), f('Samples/kick sec.wav'), f('Samples/Clap.wav')]; // prettier-ignore
  const noms = (x: readonly { nom: string }[]): string[] => x.map((y) => y.nom);

  it('ses sous-dossiers, rangés comme des nombres ; la racine n’en est pas un', () => {
    expect(dossiersDe(l)).toEqual(['Kicks 2', 'Kicks 10']);
    expect(noms(chercherDesFichiers(l, 'Kicks 2', ''))).toEqual(['Boum']);
    expect(chercherDesFichiers(l, null, '')).toHaveLength(4);
  });
  it('dès qu’on tape, partout : le début du nom, puis le nom, puis le dossier ; ses traits ne comptent pas', () => {
    expect(noms(chercherDesFichiers(l, 'Kicks 2', 'kick'))).toEqual(['kick sec', 'Gros_kick-01', 'Boum']);
    expect(noms(chercherDesFichiers(l, null, 'gros kick 01'))).toEqual(['Gros_kick-01']);
    expect(chercherDesFichiers(l, null, 'zzz')).toEqual([]);
  });
});
