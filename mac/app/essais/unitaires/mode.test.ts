// Ce qu'une app publiée écoute du dehors : rien (S44). La même règle, avec le vrai Electron et un vrai paquet :
// essais/app/securite.test.ts.
import { describe, expect, it } from 'vitest';

import { auDepot, essaisPermis, refusDeSOuvrir, TEMOIN, type Lieu } from '../../src/principal/mode';

const R = '/Applications/TakoTakt Atelier.app/Contents/Resources';
const DEPOT: Lieu = { emballee: false, enArgument: true, ressources: '/electron/Resources' };
const PAQUET: Lieu = { emballee: true, enArgument: false, ressources: R };
const rien = (): boolean => false;
const temoin = (chemin: string): boolean => chemin === `${R}/${TEMOIN}`;

describe('le mode d’essai', () => {
  it('est à l’app du dépôt et au paquet d’essai, à personne d’autre', () => {
    expect(essaisPermis(DEPOT, rien)).toBe(true);
    expect(essaisPermis(PAQUET, rien)).toBe(false);
    expect(essaisPermis(PAQUET, temoin)).toBe(true);
    expect(TEMOIN).toBe('essais-permis');
  });

  it('ne s’ouvre pas à un paquet dont le programme est renommé « Electron »', () => {
    expect(essaisPermis({ ...PAQUET, emballee: false }, rien)).toBe(false);
    expect(auDepot({ ...PAQUET, emballee: false })).toBe(false);
  });

  it('ni à une app qui se dit emballée (ELECTRON_FORCE_IS_PACKAGED), et le paquet d’essai n’est pas le dépôt', () => {
    expect(essaisPermis({ ...DEPOT, emballee: true }, rien)).toBe(false);
    expect(auDepot(PAQUET)).toBe(false);
  });
});

describe('les options au lancement', () => {
  const lancee = (...options: string[]): string | null =>
    refusDeSOuvrir(false, ['/x/TakoTakt Atelier', ...options], false);

  it('une app publiée n’en prend aucune, à un tiret ou à deux', () => {
    expect(lancee()).toBeNull();
    for (const o of [
      '--remote-debugging-port=9222',
      '-remote-debugging-port=9222',
      '--no-sandbox',
      '--inspect',
      '-x',
      '--',
      '-',
    ])
      expect(lancee(o), o).toContain(o);
    expect(lancee('un.atelier', '--gpu-launcher=/tmp/x')).toContain('--gpu-launcher');
  });

  it('laisse passer ce que macOS ajoute, et un fichier', () => {
    expect(lancee('-psn_0_12345')).toBeNull();
    expect(lancee('/Users/x/morceau.atelier')).toBeNull();
    expect(lancee('-psn_0_1 --no-sandbox')).not.toBeNull();
  });

  it('ne s’ouvre pas sans bac à sable, même demandé par l’environnement', () => {
    expect(refusDeSOuvrir(false, ['/x/app'], true)).toContain('bac à sable');
  });

  it('le dépôt et le paquet d’essai en prennent (les captures en ont besoin)', () => {
    expect(refusDeSOuvrir(true, ['/x/app', '--force-device-scale-factor=1'], true)).toBeNull();
  });
});
