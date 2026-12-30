// SOUND › MOTION sans écran (S423) : les liens que l'écran montre à la place des fils du morceau, ce que rend chaque
// geste, les quatre qui tiennent et le cinquième qu'on refuse, la vitesse d'un LFO, et où il en est entre deux mots du
// moteur. Sur la démo et sur les sons d'usine.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  BUTS,
  butDe,
  butSuivant,
  changerDeBut,
  changerDeSource,
  ciblesDe,
  courbeDe,
  creer,
  creuser,
  DEPARTS,
  doser,
  lienDe,
  LIENS,
  liensDe,
  nomDeLaSource,
  plusLoin,
  quantiteDe,
  rangDeLaSource,
  type Lien,
} from '../../src/interface/etabli/sections/sound/etapes/motion/liens';
import {
  caler,
  changerDeDivision,
  changerDeForme,
  hertz,
  motDeLaVitesse,
  pasDeLaMarionnette,
  pasDuBateau,
  rangDeLaVitesse,
  Suite,
  tempsDe,
} from '../../src/interface/etabli/sections/sound/etapes/motion/lfo';
import { Mouvement, pageDuLfo, pageDuLien } from '../../src/interface/etabli/sections/sound/etapes/motion/pages';
import { ECRANS } from '../../src/interface/pupitre/ecrans/tous.js';
import type { Direct } from '../../src/interface/pupitre/pages';
import { MOTION as T } from '../../src/interface/textes/etabli-motion';
import { appliquer, importerProjet, lireFichierSon, valeurDe, type Operation, type Projet } from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const BASSE = 1;
const faire = (p: Projet, o: readonly Operation[] | Operation | null): Projet => {
  if (o === null) throw new Error('refusé');
  return ('op' in o ? [o] : o).reduce((q, x) => appliquer(q, x).projet, p);
};
/** La basse de la démo, sans aucun fil. */
const NU = ((): Projet => {
  const p = importerProjet(DEMO, DEMO_SDS);
  return (p.pistes[BASSE]?.son.fils ?? []).reduce<Projet>(
    (q, f, rang) => (f === null ? q : faire(q, { op: 'poser_fil', tranche: BASSE, rang, fil: null })),
    p,
  );
})();
const la = <X>(x: X | null | undefined): X => {
  if (x === null || x === undefined) throw new Error('il manque');
  return x;
};
const lien = (p: Projet, k = 0): Lien => la(liensDe(p, BASSE)[k]);
const cibles = (l: Lien): string[] => l.fils.map((f) => f.fil.cible);

describe('un lien, pour l’écran', () => {
  it('réunit les fils d’une source vers un même but ; ceux des huit molettes n’en sont pas', () => {
    let p = faire(NU, creer(NU, BASSE, 'lfo2', 'hauteur'));
    p = faire(p, {
      op: 'poser_fil',
      tranche: BASSE,
      rang: 9,
      fil: { source: 'macro1', cible: 'filtre1.coupure', reglages: {} },
    });
    p = faire(p, creer(p, BASSE, 'velocite', 'coupure'));
    expect(liensDe(p, BASSE).map((l) => [l.source, l.but.cle, l.fils.length])).toEqual([
      ['lfo2', 'hauteur', 3],
      ['velocite', 'coupure', 1],
    ]);
    expect(cibles(lien(p))).toEqual(['osc1.fin', 'osc2.fin', 'osc3.fin']);
    // Une hauteur se dose au centième, un LFO tourne autour de la valeur ; une coupure, au quart, d'un côté.
    expect(lien(p).fils[0].fil.reglages).toEqual({ 'fil.quantite': 1, 'fil.sens': 1 });
    expect(lien(p, 1).fils[0].fil.reglages).toMatchObject({ 'fil.quantite': 25 });
  });

  it('dit chaque lien des sons d’usine : un nom pour sa source, un nom pour son but, un rang que la marionnette a', () => {
    const [de, vers] = [0, 1].map((i) => la(ECRANS['marionnette']?.FICHE.molettes[i]?.choix).length);
    const SONS = join(import.meta.dirname, '..', '..', '..', 'sons');
    let vus = 0;
    for (const f of readdirSync(SONS, { recursive: true, encoding: 'utf8' })) {
      if (!/^[^/]+\/[^/]+\.json$/.test(f)) continue;
      const { son } = lireFichierSon(readFileSync(join(SONS, f)));
      const p: Projet = {
        ...NU,
        pistes: NU.pistes.map((x, i) => (i === BASSE && x !== undefined ? { ...x, son } : x)),
      };
      for (const l of liensDe(p, BASSE)) {
        vus++;
        expect(nomDeLaSource(l.source), f).not.toBe(l.source);
        expect(l.but.nom, `${f}, ${l.but.cle}`).not.toMatch(/[@.]/);
        expect(rangDeLaSource(l.source)).toBeLessThan(la(de));
        expect(l.but.dessin).toBeGreaterThanOrEqual(0);
        expect(l.but.dessin).toBeLessThan(la(vers));
      }
    }
    expect(vus).toBeGreaterThan(300);
  });

  it('ses buts sont ceux de la marionnette, dans son ordre ; ce qui ne ferait rien ne se propose pas', () => {
    expect(BUTS.map((b) => T.buts[b].toUpperCase())).toEqual(ECRANS['marionnette']?.FICHE.molettes[1]?.choix);
    for (const b of BUTS) for (const c of ciblesDe(NU, BASSE, b)) expect(butDe(c).cle).toBe(b);
    const unisson = faire(NU, {
      op: 'regler',
      adresse: { tranche: BASSE, rang: 0, id: 'osc1.unisson' },
      valeur: 1,
    });
    expect(ciblesDe(unisson, BASSE, 'largeur')).not.toContain('osc1.stereo');
    const table = faire(NU, { op: 'regler', adresse: { tranche: BASSE, rang: 0, id: 'osc1.onde' }, valeur: 5 });
    expect(ciblesDe(table, BASSE, 'onde')).toContain('osc1.position');
  });
});

describe('les gestes sur un lien', () => {
  it('quatre tiennent ; le cinquième est refusé, et rien ne bouge', () => {
    let p = NU;
    for (const s of ['lfo1', 'lfo2', 'lfo3', 'velocite']) p = faire(p, creer(p, BASSE, s));
    expect(liensDe(p, BASSE).map((l) => l.source)).toEqual(['lfo1', 'lfo2', 'lfo3', 'velocite']);
    expect(liensDe(p, BASSE)).toHaveLength(LIENS);
    expect(creer(p, BASSE, 'lfo4')).toBeNull();
    // Un de moins, et la place est rendue ; le nouveau se met à la suite, les autres gardent leur numéro.
    p = faire(p, { op: 'poser_fil', tranche: BASSE, rang: lien(p, 1).fils[0].rang, fil: null });
    p = faire(p, creer(p, BASSE, 'lfo4'));
    expect(liensDe(p, BASSE).map((l) => l.source)).toEqual(['lfo1', 'lfo3', 'velocite', 'lfo4']);
  });

  it('changer de but garde la place, la source et la courbe ; passer par la hauteur et revenir rend la quantité', () => {
    let p = faire(NU, creer(NU, BASSE, 'lfo1', 'reso', 40));
    const { rang } = lien(p).fils[0];
    p = faire(p, { op: 'regler', adresse: { tranche: BASSE, rang, id: 'fil.courbe' }, valeur: 2 });
    const depart = lien(p);
    expect(butSuivant(p, BASSE, 'lfo1', depart, 1)).toBe('hauteur');
    p = faire(p, changerDeBut(p, BASSE, depart, 'hauteur', depart));
    expect([quantiteDe(lien(p)), courbeDe(lien(p)), lien(p).fils.length, lien(p).fils[0].rang]).toEqual([
      1,
      2,
      3,
      rang,
    ]);
    p = faire(p, changerDeBut(p, BASSE, lien(p), 'coupure', depart));
    expect(liensDe(p, BASSE)).toHaveLength(1);
    expect([quantiteDe(lien(p)), courbeDe(lien(p)), cibles(lien(p))]).toEqual([40, 2, ['filtre1.coupure']]);
  });

  it('jamais deux fois la même source au même but : on le saute, en changeant de but comme de source', () => {
    let p = faire(NU, creer(NU, BASSE, 'lfo1', 'coupure'));
    p = faire(p, creer(p, BASSE, 'lfo1'));
    expect(lien(p, 1).but.cle).toBe('reso');
    // De RESO, en arrière : CUTOFF est pris, on passe au dernier, NOISE.
    expect(butSuivant(p, BASSE, 'lfo1', lien(p, 1), -1)).toBe('bruit');
    p = faire(p, creer(p, BASSE, 'lfo2', 'coupure'));
    p = faire(p, changerDeSource(p, BASSE, lien(p, 2), -1));
    expect(lien(p, 2).source).toBe(DEPARTS.at(-1));
    // Un LFO tourne autour de la valeur, le reste la pousse d'un côté.
    p = faire(p, changerDeSource(p, BASSE, lien(p, 0), 4));
    expect(lien(p, 0).source).toBe('env_filtre');
    expect(lien(p, 0).fils[0].fil.reglages['fil.sens'] ?? 0).toBe(0);
  });

  it('une quantité se tourne un par un, une hauteur au dixième sous 5 ; DEPTH garde le sens d’un lien à l’envers', () => {
    expect(doser('filtre1.coupure', 25, 3)).toBe(28);
    expect(doser('filtre1.coupure', 99, 5)).toBe(100);
    expect(doser('osc1.fin', 1, 3)).toBe(1.3);
    expect(doser('osc1.fin', 5, 1)).toBe(6);
    expect(doser('osc1.fin', 5, -1)).toBe(4.9);
    expect(creuser('filtre1.coupure', -30, 5)).toBe(-35);
    expect(creuser('filtre1.coupure', -3, -9)).toBe(0);
    expect(creuser('filtre1.coupure', 3, -9)).toBe(0);
    expect([plusLoin([1, 2, 3], 3, 1), plusLoin([1, 2, 3], null, 1), plusLoin([1, 2, 3], null, -1)]).toEqual([1, 1, 3]);
    expect(plusLoin([], null, 1)).toBeNull();
  });
});

describe('un LFO', () => {
  const regle = (
    id: 'lfo1.synchro' | 'lfo1.division' | 'lfo1.vitesse' | 'lfo1.forme',
    valeur: number,
    p = NU,
  ): Projet => faire(p, { op: 'regler', adresse: { tranche: BASSE, rang: 0, id }, valeur });

  it('calé, il va de division en division ; touché, il se libère à la même vitesse, et se recale sur la plus proche', () => {
    let p = regle('lfo1.division', 5, regle('lfo1.synchro', 1));
    expect(rangDeLaVitesse(tempsDe(p, BASSE, 'lfo1'))).toBe(5);
    expect(motDeLaVitesse(tempsDe(p, BASSE, 'lfo1'))).toBeUndefined();
    p = faire(p, changerDeDivision(p, BASSE, 'lfo1', 1));
    expect(valeurDe(p, { tranche: BASSE, rang: 0, id: 'lfo1.division' })).toBe(6);
    expect(changerDeDivision(regle('lfo1.division', 8, p), BASSE, 'lfo1', 3)).toBeNull();
    const avant = hertz(tempsDe(p, BASSE, 'lfo1'));
    p = faire(p, caler(p, BASSE, 'lfo1'));
    expect(tempsDe(p, BASSE, 'lfo1').synchro).toBe(false);
    expect(hertz(tempsDe(p, BASSE, 'lfo1'))).toBeCloseTo(avant, 3);
    expect(motDeLaVitesse(tempsDe(p, BASSE, 'lfo1'))).toHaveProperty('hertz');
    p = faire(p, caler(p, BASSE, 'lfo1'));
    expect([tempsDe(p, BASSE, 'lfo1').synchro, tempsDe(p, BASSE, 'lfo1').division]).toEqual([true, 6]);
    // Un triolet du Mac se lit sous son nom, et se dessine comme la plus proche.
    p = regle('lfo1.division', 10, p);
    expect(motDeLaVitesse(tempsDe(p, BASSE, 'lfo1'))).toEqual({ division: '1/4 T' });
    expect([5, 6]).toContain(rangDeLaVitesse(tempsDe(p, BASSE, 'lfo1')));
  });

  it('d’une seule passe, il s’arrête au bout de son tour ; sinon il file entre deux nouvelles du moteur', () => {
    const suivi = (depart: number): readonly (number | null)[] => {
      const p = faire(NU, { op: 'regler', adresse: { tranche: BASSE, rang: 0, id: 'lfo1.depart' }, valeur: depart });
      const m = new Mouvement(() => ({ phases: [0.9999, null, null, null], valeurs: [1, 0, 0, 0], suiveur: 0 }));
      return [0, 0.05, 0.1].map((n) => m.tours(p, BASSE, 0, n));
    };
    expect(suivi(3)).toEqual([0.9999, 0.9999, 0.9999]);
    expect(suivi(1)[2]).toBeGreaterThan(1);
  });

  it('sa forme fait le tour des sept ; celle qu’on dessine à la main ne vient que si le son en a une', () => {
    const tour = (p: Projet): number => {
      const vues = new Set<number>();
      let q = p;
      for (let i = 0; i < 12; i++) {
        q = faire(q, changerDeForme(q, BASSE, 'lfo1', 1));
        vues.add(valeurDe(q, { tranche: BASSE, rang: 0, id: 'lfo1.forme' }));
      }
      return vues.size;
    };
    expect(tour(NU)).toBe(7);
    expect(
      tour(
        faire(NU, {
          op: 'dessiner',
          tranche: BASSE,
          lfo: 'lfo1',
          points: [
            [0, 0, 0],
            [1, 1, 0],
          ],
        }),
      ),
    ).toBe(8);
  });

  it('suit le moteur : à sa vitesse entre deux mots, sans reculer, d’un saut quand il repart, arrêté quand il se tait', () => {
    const s = new Suite();
    expect(s.avancer(null, 2, 0)).toBeNull();
    expect(s.avancer(0.1, 2, 1)).toBeCloseTo(0.1);
    // Soixante images par seconde, le moteur parle une fois sur trois : l'erreur reste sous un centième de tour.
    let [avant, dite] = [0.1, 0.1];
    for (let i = 1; i <= 120; i++) {
      const vrai = 0.1 + (2 * i) / 60;
      if (i % 3 === 0) dite = vrai % 1;
      const ici = la(s.avancer(dite, 2, 1 + i / 60));
      expect(ici).toBeGreaterThan(avant);
      expect(Math.abs(ici - vrai)).toBeLessThan(0.01);
      avant = ici;
    }
    expect(la(s.avancer((dite + 0.5) % 1, 2, 3.01)) % 1).toBeCloseTo((dite + 0.5) % 1, 5);
    let fige = 0;
    for (let i = 0; i < 60; i++) fige = la(s.avancer((dite + 0.5) % 1, 2, 3.02 + i / 60));
    expect(la(s.avancer((dite + 0.5) % 1, 2, 5))).toBe(fige);
  });

  it('le pas donné à chaque dessin rend la place voulue dans le sien', () => {
    // Le bateau : un tour dure 128, 64… doubles croches ; la marionnette : le premier LFO, un sinus de huit pas.
    for (const [rang, dure] of [128, 64, 32, 16, 8, 4, 2, 1, 0.5].entries())
      expect((pasDuBateau(3.25, rang) / dure) % 1).toBeCloseTo(0.25);
    for (const v of [-1, -0.3, 0, 0.8, 1])
      expect(Math.sin((pasDeLaMarionnette(v) / 8) * 2 * Math.PI - 0.6)).toBeCloseTo(v);
  });
});

describe('ce que montrent les deux écrans', () => {
  const D = { pas: 0, montre: 0, niveaux: [] } as unknown as Direct;
  it('un LFO sans lien, un lien vide le disent ; posé, le LFO et la marionnette disent la même chose', () => {
    const lfo = la(pageDuLfo(NU, BASSE, 2));
    expect([lfo.etat(NU, D).v[2], lfo.dits?.(NU)[3], lfo.etat(NU, D)['lfo']]).toEqual([0, T.rien, 3]);
    expect(pageDuLien(BASSE, 0).dits?.(NU)).toEqual([T.rien, T.rien]);
    const p = faire(NU, creer(NU, BASSE, 'lfo3', 'longueur', -40));
    expect(lienDe(liensDe(p, BASSE), 'lfo3')).not.toBeNull();
    expect([lfo.etat(p, D).v[2], lfo.dits?.(p)[3]]).toEqual([40, 'Decay']);
    expect([pageDuLien(BASSE, 0).etat(p, D).v[2], pageDuLien(BASSE, 0).dits?.(p)]).toEqual([-40, ['LFO 3', 'Decay']]);
  });
});
