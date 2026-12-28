// SOUND › EFFECTS et la pièce de la chaîne, sans écran (S424) : les huit places d'une piste, d'un retour, du général ;
// la feuille des effets ; ce que mène chaque molette ; le lampion sous le doigt ; un plugin qu'on ne touche pas.
import { describe, expect, it } from 'vitest';

import { reglage, versNorme } from '../../src/gen/registre';
import { estLibre } from '../../src/interface/etabli/brique';
import {
  deplacer,
  doseDe,
  EFFETS,
  effetDe,
  estAllume,
  lampionEn,
  lampionPres,
  lampionSous,
  molettesDe,
  neuf,
  nomDe,
  partDe,
  PLACES,
  poser,
} from '../../src/interface/etabli/pieces/chaine/loi';
import { pageDeLaPlace, pageDesLampions } from '../../src/interface/etabli/pieces/chaine/pages';
import { EFFETS_DESSINES } from '../../src/interface/pupitre/effets';
import { ECRANS } from '../../src/interface/pupitre/ecrans/tous.js';
import type { Direct } from '../../src/interface/pupitre/pages';
import {
  appliquer,
  ecrireProjet,
  importerProjet,
  lireProjet,
  valeurDe,
  type Effet,
  type Operation,
  type Projet,
} from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const [BASSE, ECHO, GENERAL] = [1, 5, 7];
const la = <X>(x: X | null | undefined): X => {
  if (x === null || x === undefined) throw new Error('il manque');
  return x;
};
const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const NU = [BASSE, ECHO, GENERAL].reduce(
  (p, t) => faire(p, ...Array.from({ length: PLACES }, (_, i) => poser(t, i, null))),
  importerProjet(DEMO, DEMO_SDS),
);
const D = { pas: 0, montre: 0, niveaux: [], baisses: [] } as unknown as Direct;
const PLUGIN: Effet = {
  sorte: 'plugin',
  reglages: {},
  plugin: { id: '0123456789ABCDEF0123456789ABCDEF', nom: 'EchoBoy', editeur: 'Soundtoys', etat: 'QUJD' },
};
const rien = (): void => undefined;

describe('la feuille des effets', () => {
  it('les a tous, une fois chacun, sauf le plugin ; avec la place vide, trois rangs de neuf', () => {
    expect([...EFFETS].sort()).toEqual(
      Object.keys(EFFETS_DESSINES)
        .filter((s) => s !== 'plugin')
        .sort(),
    );
    expect(new Set(EFFETS).size).toBe(EFFETS.length);
    expect(EFFETS.length + 1).toBeLessThanOrEqual(27);
    for (const s of EFFETS) {
      expect(ECRANS[la(EFFETS_DESSINES[s]).ecran], s).toBeDefined();
      expect(nomDe({ sorte: s, reglages: {} }), s).not.toBe(s);
      // Chacun a de quoi se doser, et sa part.
      expect([doseDe(s), partDe(s)], s).not.toContain(null);
    }
  });
});

describe('une chaîne', () => {
  it('est la même à une piste, à un retour, au général : poser, déplacer, ôter', () => {
    for (const t of [BASSE, ECHO, GENERAL]) {
      let p = faire(NU, poser(t, 0, neuf(t, 'distorsion')), poser(t, 1, neuf(t, 'echo')));
      expect([0, 1, 2].map((i) => nomDe(effetDe(p, t, i)))).toEqual(['Distortion', 'Echo', 'Empty']);
      const { v, chaine } = pageDesLampions(t, 1).etat(p, D) as { v: number[]; chaine: number[][] };
      expect(v).toEqual([2, 1, 50, t === ECHO ? 100 : 50]);
      expect(chaine.map((c) => (c[0] === 0 ? 0 : 1))).toEqual([1, 1, 0, 0, 0, 0, 0, 0]);
      expect(pageDeLaPlace(p, t, 0)?.ecran).toBe('herisson');
      expect(pageDeLaPlace(p, t, 2)).toBeNull();
      p = faire(p, deplacer(t, 1, 0));
      expect([0, 1].map((i) => effetDe(p, t, i)?.sorte)).toEqual(['echo', 'distorsion']);
      p = faire(p, poser(t, 0, null));
      expect(effetDe(p, t, 0)).toBeNull();
    }
  });

  it('la guirlande dit le vrai nom, la vraie dose, et l’effet éteint', () => {
    const p = faire(NU, poser(BASSE, 0, { sorte: 'rotatif', reglages: { 'emplacement.actif': 0 } }));
    const page = pageDesLampions(BASSE, 0);
    // Le dessin le range avec le chorus ; il se lit sous son nom.
    expect(page.dits?.(p)[1]).toBe('ROTARY');
    expect(estAllume(p, BASSE, 0)).toBe(false);
    expect((page.etat(p, D) as unknown as { chaine: number[][] }).chaine[0]).toEqual([4, 80, 100, 0]);
    const filtre = faire(NU, poser(BASSE, 0, neuf(BASSE, 'fx_filtre')));
    const v = valeurDe(filtre, { tranche: BASSE, rang: 0, id: 'fx_filtre.coupure' });
    expect(page.etat(filtre, D).v[2]).toBe(Math.round(versNorme(reglage('fx_filtre.coupure'), v) * 100));
  });
});

describe('les molettes d’un effet', () => {
  it('mènent chacune le réglage que le dessin montre : la tourner change ce qu’il lit', () => {
    for (const s of EFFETS) {
      const p = faire(NU, poser(BASSE, 0, neuf(BASSE, s)));
      const page = la(pageDeLaPlace(p, BASSE, 0));
      const molettes = molettesDe(p, BASSE, 0, rien);
      expect(molettes, s).toHaveLength(4);
      molettes.forEach((m, i) => {
        if (m === null) throw new Error(`${s}, molette ${i} : rien`);
        if (estLibre(m)) return;
        const r = reglage(m.id);
        const ici = valeurDe(p, m);
        const vers = Math.abs(ici - r.max) > Math.abs(ici - r.min) ? r.max : r.min;
        const q = faire(p, { op: 'regler', adresse: m, valeur: vers });
        const lue = (x: Projet): unknown => [page.etat(x, D).v[i], page.dits?.(x)[i]];
        expect(lue(q), `${s}, ${m.id}`).not.toEqual(lue(p));
      });
    }
  });

  it('un choix que le dessin n’a pas se lit sous son nom', () => {
    const avec = (sorte: string, reglages: Effet['reglages']): Projet =>
      faire(NU, poser(BASSE, 0, { sorte, reglages }));
    const mot = (p: Projet): string | undefined => la(pageDeLaPlace(p, BASSE, 0)).dits?.(p)[0];
    expect(mot(avec('hachoir', { 'hachoir.division': 15 }))).toBe('1/16 D');
    expect(mot(avec('hachoir', { 'hachoir.division': 11 }))).toBeUndefined();
    expect(mot(avec('pompe', { 'pompe.source': 4 }))).toBe('Drums');
    expect(mot(avec('fx_filtre', { 'fx_filtre.type': 6 }))).toBeUndefined();
  });

  it('calé sur le morceau, un temps ou une vitesse se tourne par divisions', () => {
    const p = faire(NU, poser(BASSE, 0, neuf(BASSE, 'echo')), poser(BASSE, 1, neuf(BASSE, 'tremolo')));
    expect(molettesDe(p, BASSE, 0, rien)[0]).toMatchObject({ id: 'echo.temps_pas' });
    expect(molettesDe(p, BASSE, 1, rien)[0]).toMatchObject({ id: 'tremolo.vitesse' });
    const libre = faire(p, { op: 'regler', adresse: { tranche: BASSE, rang: 0, id: 'echo.synchro' }, valeur: 0 });
    expect(molettesDe(libre, BASSE, 0, rien)[0]).toMatchObject({ id: 'echo.temps' });
  });

  it('un plugin n’en a aucune, dit son nom, et revient tel quel d’un fichier', () => {
    const p = faire(NU, poser(BASSE, 0, PLUGIN), poser(BASSE, 1, neuf(BASSE, 'echo')));
    expect(molettesDe(p, BASSE, 0, rien)).toEqual([]);
    expect(nomDe(effetDe(p, BASSE, 0))).toBe('EchoBoy');
    expect(pageDeLaPlace(p, BASSE, 0)?.etat(p, D)).toMatchObject({ nom: 'ECHOBOY', noms: ['', '', '', ''] });
    expect(effetDe(lireProjet(ecrireProjet(p)), BASSE, 0)).toEqual(PLUGIN);
  });
});

describe('le lampion sous le doigt', () => {
  it('est celui qu’on voit ; les mots n’en sont pas', () => {
    for (let choisi = 0; choisi < PLACES; choisi++)
      for (let i = 0; i < PLACES; i++) {
        const x = lampionEn(i, choisi);
        expect(lampionSous(x, 25 - 0.0039 * (x - 48) ** 2 + 6, choisi)).toBe(i);
        expect(lampionPres(x, choisi)).toBe(i);
      }
    expect(lampionSous(48, 8, 0)).toBeNull();
    expect(lampionSous(16, 55, 0)).toBeNull();
  });
});
