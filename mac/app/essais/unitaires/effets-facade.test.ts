// La façade tirée du registre (ecrans/effets/facade.ts) : les 26 effets s'affichent sans code propre à
// chacun, huit cases chacun, et chacun de leurs réglages s'atteint.
import { describe, expect, it } from 'vitest';

import { dessiner, SORTES_DESSINEES } from '../../src/interface/modes/tiroirs/son/sculpter/pages/effets/dessins';
import {
  basculesHorsFacade,
  casesDeFacade,
  EFFETS_DU_REGISTRE,
  FAMILLES,
  inatteignables,
  moduleDe,
} from '../../src/interface/modes/tiroirs/son/sculpter/pages/effets/facade';
import { reglage, versNorme, type IdReglage, type Module } from '../../src/gen/registre';

const prefixe = (m: Module): string => m.instances[0]?.prefixe ?? m.module;
const complet = (m: Module, court: string): IdReglage => `${prefixe(m)}.${court}` as IdReglage;
const defaut = (id: IdReglage): number => reglage(id).defaut;

/** Ce qu'une façade de l'ancienne fenêtre n'a pas la place de montrer : les huit cases de l'écho restent ce qu'elles étaient, la
 * nouvelle fenêtre montre son côté droit (PLAN-POSTS.md, session 5). */
const SANS_CASE: Readonly<Record<string, readonly IdReglage[]>> = {
  Echo: ['echo.droite', 'echo.ecart'],
  Multi: ['multibande.montee', 'multibande.sortie'],
};

describe('les effets du registre', () => {
  it('se rangent en quatre familles, dans l’ordre des codes', () => {
    expect(FAMILLES.map((f) => [f.nom, f.effets.length])).toEqual([
      ['Color', 8],
      ['Motion', 7],
      ['Space', 6],
      ['Dynamics', 5],
    ]);
    expect(EFFETS_DU_REGISTRE).toHaveLength(26);
  });

  it.each(EFFETS_DU_REGISTRE.map((m) => [m.nom, m] as const))('%s : huit cases, tout s’atteint', (_, m) => {
    // Les deux états des bascules de temps : libre, puis calé sur le tempo.
    for (const lire of [(id: IdReglage) => defaut(id), () => 1]) {
      const cases = casesDeFacade(m, {}, lire);
      expect(cases).toHaveLength(8);
      for (const c of cases) if (c.sorte === 'reglage') expect(reglage(c.id).retire).toBeFalsy();
    }
    expect(inatteignables(m)).toEqual(SANS_CASE[m.nom] ?? []);
  });

  it('la division remplace le temps quand il se cale, sous son nom', () => {
    const echo = moduleDe('echo') as Module;
    const libre = casesDeFacade(echo, {}, (id) => (id === 'echo.synchro' ? 0 : defaut(id)));
    const cale = casesDeFacade(echo, {}, (id) => (id === 'echo.synchro' ? 1 : defaut(id)));
    expect(libre[0]).toEqual({ sorte: 'reglage', id: 'echo.temps', legende: undefined });
    expect(cale[0]).toEqual({ sorte: 'reglage', id: 'echo.temps_pas', legende: reglage('echo.temps').nom });
    // La bascule n'a pas de case : elle est au menu.
    expect(basculesHorsFacade(echo)).toContain('echo.synchro');
  });

  it('l’Égaliseur montre la bande choisie', () => {
    const eq = moduleDe('egaliseur') as Module;
    const cases = casesDeFacade(eq, { bande: 2 }, defaut);
    expect(cases[0]).toEqual({ sorte: 'page', page: 'bande', nom: 'Band', nombre: 4 });
    const ids = cases.flatMap((c) => (c.sorte === 'reglage' ? [c.id] : []));
    expect(ids.slice(0, 4)).toEqual([
      'egaliseur.bande3_type',
      'egaliseur.bande3_frequence',
      'egaliseur.bande3_gain',
      'egaliseur.bande3_largeur',
    ]);
  });

  it.each(EFFETS_DU_REGISTRE.map((m) => [m.nom, m] as const))(
    '%s : un dessin, même aux bouts de course, sans nombre impossible',
    (_, m) => {
      expect(SORTES_DESSINEES).toContain(m.module);
      const bornes = [
        (court: string) => defaut(complet(m, court)),
        (court: string) => reglage(complet(m, court)).min,
        (court: string) => reglage(complet(m, court)).max,
      ];
      for (const v of bornes) {
        for (const h of [44, 126, 300]) {
          const d = dessiner(m.module, { l: 292, h, v, page: 0, places: m.facade.map(() => 0.5) });
          const texte = JSON.stringify(d.traces);
          // JSON écrit null pour NaN et l'infini.
          expect(texte).not.toContain('null');
          expect(texte).not.toContain('NaN');
          for (const p of d.points ?? []) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
        }
      }
    },
  );

  it('un effet que rien ne dessine a quand même un écran', () => {
    const places = [0, 0.5, 1].map((x) => versNorme(reglage('echo.retour'), 100 * x));
    const d = dessiner('inconnu', { l: 292, h: 126, v: () => 0, page: 0, places });
    expect(d.traces.length).toBeGreaterThan(0);
  });
});
