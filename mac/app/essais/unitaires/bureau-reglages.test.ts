// Les réglages de la fenêtre du Mac, sans écran (S660) : ce que disent les raccourcis, et comment un texte passe à la ligne.
import { describe, expect, it } from 'vitest';

import { bureau } from '../../src/interface/bureau/etat.svelte';
import { lignesDe } from '../../src/interface/bureau/feuilles/reglages/pieces';
import { duMenu, enMots } from '../../src/interface/bureau/feuilles/reglages/raccourcis';
import { largeurMot } from '../../src/interface/bureau/traits';

describe('les raccourcis', () => {
  it('CMD d’abord, et des mots pour les signes que la police n’a pas', () => {
    expect(['Shift+CmdOrCtrl+S', 'CmdOrCtrl+,', 'CmdOrCtrl+Plus', 'CmdOrCtrl+-'].map(enMots)).toEqual(['CMD SHIFT S', 'CMD COMMA', 'CMD PLUS', 'CMD MINUS']); // prettier-ignore
  });
  it('aucune touche pour deux choses, et rien de la fenêtre d’avant', () => {
    // COMPOSE, puis l'ancienne page : chacune dit les siens.
    for (const [lieu, siens] of [
      ['compose', ['COMPOSE', 'MIX', 'LIVE']],
      ['compo', ['COMPO', 'SOUND', 'MIX', 'LIVE']],
    ] as const) {
      bureau.aller(lieu);
      const l = duMenu();
      expect(new Set(l.map(([t]) => t)).size).toBe(l.length);
      expect(l.filter(([t]) => /^CMD [1-4]$/.test(t))).toEqual(siens.map((nom, i) => [`CMD ${i + 1}`, nom]));
      for (const ailleurs of ['CHORDS', 'SHAPE']) expect(l.map(([, q]) => q)).not.toContain(ailleurs);
    }
  });
});

it('un texte passe à la ligne sans rien perdre ; un chemin, après une barre', () => {
  const chemin = '/LIBRARY/AUDIO/PLUG-INS/UN DOSSIER/UN AUTRE';
  const l = lignesDe(chemin, 100, 1.5, '/');
  expect(l.length).toBeGreaterThan(1);
  expect(l.join('')).toBe(chemin);
  for (const x of l) expect(largeurMot(x, 1.5)).toBeLessThanOrEqual(100);
  expect(lignesDe('A BC D', 1000, 1.5)).toEqual(['A BC D']);
  expect(lignesDe('A BC D', 1, 1.5)).toEqual(['A', 'BC', 'D']);
});
