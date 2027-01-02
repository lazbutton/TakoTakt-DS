// Tout le son à la place des notes (S825), sans écran : ce qui s'y range, à six tailles et d'un à huit bras ; ce que chaque étape
// dit d'elle ; la hauteur d'un niveau. Devant le vrai moteur : essais/app/compose-son.test.ts.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { placeDeCompose } from '../../src/interface/bureau/compose/place';
import { direLEtape } from '../../src/interface/bureau/compose/son/dire';
import { hauteurDuNiveau, sature } from '../../src/interface/bureau/compose/son/niveau';
import { FAMILLES } from '../../src/interface/bureau/sound/effets';
import { etapesDe } from '../../src/interface/bureau/sound/etapes';
import { placeSurPlace } from '../../src/interface/bureau/sound/place';
import { mettreEnPlace, type Boite } from '../../src/interface/bureau/place';
import { neuf } from '../../src/interface/etabli/pieces/chaine/loi';
import { appliquer, type Operation, type Projet } from '../../src/modele';
import { laDemoReprise } from '../app/parcours';

const TAILLES = [[1180, 760], [1280, 800], [1440, 900], [1531, 800], [1920, 1080], [2560, 1440]] as const; // prettier-ignore
const DEMO = laDemoReprise();
const [BASSE, KIT] = [1, 4];
const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const regler = (tranche: number, rang: number, id: string, valeur: number): Operation =>
  ({ op: 'regler', adresse: { tranche, rang, id }, valeur }) as Operation;

describe('la place', () => {
  it.each(TAILLES)('%i × %i : rien ne se couvre, rien ne sort, et trois rangs de réglages tiennent', (l, h) => {
    const P = mettreEnPlace(l, h, { bras: false, droite: true, bas: 54, debout: true });
    for (let bras = 1; bras <= 8; bras++)
      for (const partage of [0, -1000, 60, 1000])
        for (const banque of [false, true])
          for (const bus of [false, true]) {
            const C = placeDeCompose(P.milieu, { s: P.s, bras, kit: false, partage, etage: 'son', banque }, P.droite ?? undefined); // prettier-ignore
            const b = C.son as Boite;
            const L = placeSurPlace(b, bus);
            const ou = `${bras} bras, ${partage}, ${banque ? 'banque' : ''} ${bus ? 'bus' : ''}`;
            if (!banque) expect(L.vues, ou).not.toBe(null);
            const { comparer = null, ...vues } = L.vues ?? {};
            // Le mot de « comparer » commence à douze unités de sa boîte.
            const c = comparer === null ? null : { ...comparer, x: comparer.x + 12, l: comparer.l - 12 };
            const tout = Object.entries({ chaine: L.chaine, fermer: L.fermer, cote: L.cote, ...vues, comparer: c }).flatMap(([nom, a]) => (a === null ? [] : [[nom, a] as const])); // prettier-ignore
            for (const [k, [nom, a]] of tout.entries()) {
              expect(Math.min(a.l, a.h), `${nom}, ${ou}`).toBeGreaterThan(18);
              expect(a.x >= b.x - 1e-9 && a.x + a.l <= b.x + b.l + 1e-9, `${nom}, ${ou}`).toBe(true);
              expect(a.y >= b.y - 1e-9 && a.y + a.h <= b.y + b.h + 1e-9, `${nom}, ${ou}`).toBe(true);
              for (const [autre, d] of tout.slice(k + 1)) {
                const touche = a.x < d.x + d.l - 0.01 && d.x < a.x + a.l - 0.01 && a.y < d.y + d.h - 0.01 && d.y < a.y + a.h - 0.01; // prettier-ignore
                expect(touche, `${nom} et ${autre}, ${ou}`).toBe(false);
              }
            }
            // Ses pages, trois rangs, un mot d'acte, MOVED BY. Un réglage a 34 unités de son mot à sa jauge : il lui en reste.
            expect((L.cote.h - 26 - 4 - 28 - 8 - 48) / 3, ou).toBeGreaterThanOrEqual(37.5);
            // MAC, PHONE et DS, puis PRINT, sous le panneau : trois lignes qui se lisent, un mot qui se touche.
            expect((C.mesures.h - 26) / 3, ou).toBeGreaterThanOrEqual(16);
            expect(C.carte.y + C.carte.h).toBeLessThanOrEqual(b.y + 1e-9);
          }
  });
});

describe('ce que dit une étape', () => {
  const dit = (p: Projet, tranche: number, e: string, fut = 0) => direLEtape(p, tranche, e as 'osc', fut);

  it('un filtre, son type et son ouverture ; éteints tous les deux, OFF', () => {
    const p = faire(DEMO, regler(BASSE, 0, 'filtre1.actif', 1), regler(BASSE, 0, 'filtre1.type', 0), regler(BASSE, 0, 'filtre1.coupure', 900), regler(BASSE, 0, 'filtre2.actif', 0)); // prettier-ignore
    const un = dit(p, BASSE, 'filtre');
    expect(un.allumee).toBe(true);
    expect(un.mots).toHaveLength(2);
    expect(un.mots[1]).toBe('900 HZ');
    expect(dit(faire(p, regler(BASSE, 0, 'filtre1.actif', 0)), BASSE, 'filtre')).toEqual({ allumee: false, mots: ['OFF'] }); // prettier-ignore
  });

  it('les LFO : celui qui mène ; aucun ne mène rien, OFF', () => {
    const fils = DEMO.pistes[BASSE]?.son.fils ?? [];
    const nu = faire(DEMO, ...fils.flatMap((f, rang): Operation[] => (f?.source.startsWith('lfo') === true ? [{ op: 'poser_fil', tranche: BASSE, rang, fil: null }] : []))); // prettier-ignore
    expect(dit(nu, BASSE, 'lfo')).toEqual({ allumee: false, mots: ['OFF'] });
    const mene = faire(nu, regler(BASSE, 0, 'lfo3.synchro', 0), regler(BASSE, 0, 'lfo3.vitesse', 5), { op: 'poser_fil', tranche: BASSE, rang: 20, fil: { source: 'lfo3', cible: 'filtre1.coupure', reglages: {} } }); // prettier-ignore
    expect(dit(mene, BASSE, 'lfo').mots[1]).toBe('5 HZ');
  });

  it('chaque effet, chaque étape : deux valeurs au plus, jamais un nombre nu ; éteint, OFF', () => {
    const lignes: string[] = [];
    const noter = (p: Projet, tranche: number, e: string): void => {
      const { allumee, mots } = dit(p, tranche, e);
      lignes.push(`${tranche} ${e} ${allumee ? '' : '(éteinte) '}${mots.join(' · ')}`);
      expect(mots.length > 0 && mots.length <= 2, e).toBe(true);
      for (const m of mots) expect(m, e).toMatch(/[A-Z%]/);
    };
    for (const t of [0, 1, 2, 3, KIT]) for (const e of etapesDe(DEMO, t)) noter(DEMO, t, e);
    for (const sorte of Object.values(FAMILLES).flat()) {
      const p = faire(DEMO, { op: 'poser_effet', tranche: BASSE, emplacement: 0, effet: neuf(BASSE, sorte) });
      lignes.push(sorte);
      noter(p, BASSE, 'fx0');
      expect(dit(faire(p, regler(BASSE, 0, 'emplacement.actif', 0)), BASSE, 'fx0')).toEqual({ allumee: false, mots: ['OFF'] }); // prettier-ignore
    }
    for (const t of [5, 6, 7]) for (const e of etapesDe(DEMO, t)) noter(DEMO, t, e);
    const ou = join(import.meta.dirname, '..', '..', '..', 'build');
    mkdirSync(ou, { recursive: true });
    writeFileSync(join(ou, 'compose-son-etapes.txt'), `${lignes.join('\n')}\n`);
  });
});

describe('le niveau entre deux étapes', () => {
  it('autant de décibels, autant de haut ; la pleine échelle en haut, rien en bas', () => {
    expect([hauteurDuNiveau(0), hauteurDuNiveau(1e-9), hauteurDuNiveau(1), hauteurDuNiveau(3)]).toEqual([0, 0, 1, 1]);
    const pas = (a: number): number => hauteurDuNiveau(a) - hauteurDuNiveau(a / 2);
    expect(pas(1)).toBeCloseTo(pas(0.25), 9);
    expect([sature(1), sature(0.9)]).toEqual([true, false]);
  });
});
