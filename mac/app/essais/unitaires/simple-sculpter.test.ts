// Le son en grand sur une page (S213), sans écran ni moteur : les pages qui se montrent hors Expert, et l'effet que
// montre la rangée d'effets quand la chaîne change. À l'écran, et devant le vrai moteur :
// essais/app/simple-sculpter.test.ts.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { atelier } from '../../src/interface/etat/atelier.svelte';
import { lieux } from '../../src/interface/etat/lieux.svelte';
import { modes } from '../../src/interface/etat/modes.svelte';
import { PAGES, sculpter } from '../../src/interface/modes/tiroirs/son/sculpter/etat.svelte';
import type { Chaine } from '../../src/interface/modes/tiroirs/son/sculpter/pages/effets/chaine';
import { rangeesDe } from '../../src/interface/modes/tiroirs/son/sculpter/pages/effets/effets';
import { EFFETS_DU_REGISTRE } from '../../src/interface/modes/tiroirs/son/sculpter/pages/effets/facade';
import { montre, suivre } from '../../src/interface/modes/tiroirs/son/sculpter/pages/essentiel/choisi';
import { reglage } from '../../src/gen/registre';
import { Historique, type Effet, type Operation } from '../../src/modele';
import { morceauCompo } from './compo-morceau';

const [MELODIE, BATTERIE] = [3, 4] as const;

describe('les pages', () => {
  beforeEach(async () => {
    await atelier.ouvrirImporte(morceauCompo());
    modes.mettreExpert(false);
  });
  afterEach(() => modes.mettreExpert(false));

  it('hors Expert, un instrument n’a que L’essentiel, un kit a aussi son fût ; aller ailleurs y mène', () => {
    lieux.choisirPiste(MELODIE);
    for (const page of PAGES) {
      sculpter.aller(page);
      expect(sculpter.page, page).toBe('essentiel');
    }
    lieux.choisirPiste(BATTERIE);
    for (const [page, la] of [
      ['fut', 'fut'],
      // Un kit n'a pas de source : rien ne bouge.
      ['source', 'fut'],
      ['effets', 'essentiel'],
      ['fut', 'fut'],
      ['mouvement', 'essentiel'],
    ] as const) {
      sculpter.aller(page);
      expect(sculpter.page, page).toBe(la);
    }
  });

  it('la page où l’on était en Expert attend qu’il revienne', () => {
    modes.mettreExpert(true);
    lieux.choisirPiste(MELODIE);
    sculpter.aller('filtres');
    lieux.choisirPiste(BATTERIE);
    sculpter.aller('mouvement');
    modes.mettreExpert(false);
    expect(sculpter.page).toBe('essentiel');
    lieux.choisirPiste(MELODIE);
    expect(sculpter.page).toBe('essentiel');
    modes.mettreExpert(true);
    expect(sculpter.page).toBe('filtres');
    lieux.choisirPiste(BATTERIE);
    expect(sculpter.page).toBe('mouvement');
  });
});

describe('l’effet que montre la rangée', () => {
  const e = (sorte: string): Effet => ({ sorte, reglages: {} });
  const chaine = (...effets: (Effet | null)[]): Chaine => Array.from({ length: 8 }, (_, i) => effets[i] ?? null);
  const [a, b, c] = [e('echo'), e('chorus'), e('porte')];

  it('le choisi ; vide, celui d’avant, sinon celui d’après ; aucun, rien', () => {
    expect(montre(chaine(a, b), 1)).toBe(1);
    expect(montre(chaine(a, null, null, b), 2)).toBe(0);
    expect(montre(chaine(null, null, b), 0)).toBe(2);
    expect(montre(chaine(), 3)).toBeNull();
  });

  it('un effet posé devient le choisi ; déplacé, on le suit ; les autres gestes ne changent rien', () => {
    expect(suivre(chaine(a), chaine(a, b), 0)).toBe(1);
    expect(suivre(chaine(a, b, c), chaine(b, a, c), 0)).toBe(1);
    expect(suivre(chaine(a, b, c), chaine(b, a, c), 1)).toBe(0);
    expect(suivre(chaine(a, b, c), chaine(b, a, c), 2)).toBe(2);
    // Réglé : le même emplacement, un autre objet.
    expect(suivre(chaine(a, b), chaine(a, e('chorus')), 1)).toBe(1);
    expect(suivre(chaine(a, b), chaine(a), 1)).toBe(1);
    // Une chaîne entière qui arrive (un son, une annulation de plusieurs) : aucun n'est « le » nouveau.
    expect(suivre(chaine(), chaine(a, b, c), 0)).toBe(0);
  });

  it('les opérations du modèle gardent l’effet qu’elles déplacent, comme le suivi le suppose', () => {
    const h = new Historique(morceauCompo());
    const faire = (o: Operation): void => void h.faire(o);
    const effets = (): Chaine => h.projet.pistes[MELODIE]?.effets ?? [];
    for (const [emplacement, effet] of effets().entries())
      if (effet !== null) faire({ op: 'poser_effet', tranche: MELODIE, emplacement, effet: null });
    faire({ op: 'poser_effet', tranche: MELODIE, emplacement: 0, effet: a });
    let avant = effets();
    faire({ op: 'poser_effet', tranche: MELODIE, emplacement: 1, effet: b });
    expect(suivre(avant, effets(), 0)).toBe(1);
    avant = effets();
    faire({ op: 'deplacer_effet', tranche: MELODIE, de: 1, vers: 0 });
    expect(
      effets()
        .map((x) => x?.sorte ?? null)
        .slice(0, 2),
    ).toEqual(['chorus', 'echo']);
    expect(suivre(avant, effets(), 1)).toBe(0);
  });

  it('chacun des effets du registre a de un à huit réglages à montrer', () => {
    for (const m of EFFETS_DU_REGISTRE) {
      const [huit] = rangeesDe(m.module, (id) => reglage(id).defaut);
      expect(huit?.reglages.length, m.nom).toBeGreaterThan(0);
      expect(huit?.reglages.length, m.nom).toBeLessThanOrEqual(8);
    }
  });
});
