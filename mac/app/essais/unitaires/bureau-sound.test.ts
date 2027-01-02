// SOUND, sans écran (S620) : les étapes d'un bras et leurs pages ; ce que chaque réglage écrit et relit ; poser, ranger,
// ôter un effet dans une chaîne à trous ; où va chaque chose à toutes les tailles.
import { rangsDe } from '../../src/interface/bureau/panneaux/reglage/groupe';
import { describe, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { EFFETS } from '../../src/interface/bras/sound/chaine';
import { ligneDuBras, mettreEnPlace } from '../../src/interface/bureau/place';
import { basculer, FAMILLES, inserer, oter } from '../../src/interface/bureau/sound/effets';
import {
  etapesDe,
  groupeDe,
  nomDeLEtape,
  pagesDe,
  phareDe,
  premiereEtape,
  pris,
  type Etape,
} from '../../src/interface/bureau/sound/etapes';
import { AVANT, filDe, JOUER, onduler, placeDeSound } from '../../src/interface/bureau/sound/place';
import { auPas, enUne, notes, versCela, voir, type Motif, type Vue } from '../../src/interface/bureau/compo/loi';
import { cibleDe, delier, doserLeLien, enPlace, enQuantite, filVers, menes, placeMenee, quantiteDe, relier, sourcesDe } from '../../src/interface/bureau/sound/liens'; // prettier-ignore
import {
  courseDUnFut,
  courseDUnLfo,
  deQui,
  hauteurDe,
  peindre,
  sien,
  type Peint,
} from '../../src/interface/bureau/sound/peindre';
import { courbeDe, placeDuHertz } from '../../src/interface/bureau/sound/courbe';
import { passerEnCouches } from '../../src/interface/ecrans/batterie/fut';
import { deplacer, neuf } from '../../src/interface/etabli/pieces/chaine/loi';
import type { Montre } from '../../src/interface/bureau/panneaux/reglage/groupe';
import { appliquer, avecLesMacros, avecLesMacrosDOffice, ecrireCible, importerProjet, valeurDe, versBase64, type Operation, type Projet } from '../../src/modele'; // prettier-ignore
import { prendreUnFut } from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const DEPART = avecLesMacrosDOffice(importerProjet(DEMO, DEMO_SDS));
const [ACCORDS, BASSE, MELODIE, KIT] = [0, 1, 3, 4];
const faire = (p: Projet, o: Operation | null): Projet => (o === null ? p : appliquer(p, avecLesMacros(p, o)).projet);
const nu = (tranche: number): Projet => pris(DEPART, tranche).reduce((p, i) => faire(p, oter(tranche, i)), DEPART);
const sortes = (p: Projet, tranche: number): string[] =>
  pris(p, tranche).map((i) => p.pistes[tranche]?.effets[i]?.sorte ?? '');
let graine = 7;
const hasard = (n: number): number => {
  graine = (graine + 0x6d2b79f5) | 0;
  let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) % n;
};

describe('les étapes', () => {
  it('un instrument a les siennes, un kit les siennes ; puis ses effets, sans les trous', () => {
    let p = nu(BASSE);
    expect(etapesDe(p, BASSE)).toEqual(['osc', 'filtre', 'env', 'lfo']);
    p = faire(p, { op: 'poser_effet', tranche: BASSE, emplacement: 5, effet: neuf(BASSE, 'echo') });
    p = faire(p, { op: 'poser_effet', tranche: BASSE, emplacement: 2, effet: neuf(BASSE, 'bits') });
    expect(etapesDe(p, BASSE).slice(4)).toEqual(['fx2', 'fx5']);
    expect(etapesDe(p, BASSE).map((e) => nomDeLEtape(p, BASSE, e))).toEqual(['OSC', 'FILTER', 'ENV', 'LFO', 'Bits', 'Echo']); // prettier-ignore
    const kit = etapesDe(nu(KIT), KIT);
    expect([kit, premiereEtape(kit)]).toEqual([['kit', 'fut'], 'fut']);
  });

  /** Toutes les pages de toutes les étapes, et de tous les effets. */
  const pages: (readonly [string, Projet, number, Etape, number])[] = [];
  for (const [t, p] of [[ACCORDS, DEPART], [BASSE, nu(BASSE)], [MELODIE, DEPART], [KIT, DEPART]] as const) // prettier-ignore
    for (const e of etapesDe(p, t))
      for (let k = 0; k < Math.max(1, pagesDe(p, t, e).length); k++) pages.push([`bras ${t}, ${e}, page ${k}`, p, t, e, k]); // prettier-ignore
  for (const sorte of EFFETS) {
    const p = faire(nu(BASSE), { op: 'poser_effet', tranche: BASSE, emplacement: 3, effet: neuf(BASSE, sorte) });
    for (let k = 0; k < Math.max(1, pagesDe(p, BASSE, 'fx3').length); k++) pages.push([`${sorte}, page ${k}`, p, BASSE, 'fx3', k]); // prettier-ignore
  }
  it.each(pages)('%s : ce qui s’écrit se relit, et revenir au départ rend tout', (_, p0, tranche, etape, page) => {
    const g = groupeDe({ tranche, etape, page, fut: 2 }, p0);
    const les = (p: Projet): readonly Montre[] => g.lire(p).filter((m) => m !== null);
    const ids = les(p0).map((m) => m.id);
    expect(ids.length).toBeGreaterThan(2);
    // Trois rangs au plus : le panneau n'en a pas davantage dans la plus petite fenêtre.
    expect(rangsDe(ids.length, g.cinq)).toBeLessThanOrEqual(3);
    expect(new Set(ids).size).toBe(ids.length);
    expect(phareDe(etape, g.lire(p0))?.vain).toBe(false);
    for (const id of ids) {
      const lui = (p: Projet): Montre | undefined => les(p).find((m) => m.id === id);
      const depart = lui(p0);
      if (depart === undefined || depart.vain) continue;
      expect(depart.dit, id).not.toBe('');
      const bouts = depart.choix === null ? [0, 0.4, 1] : [0, depart.choix - 1];
      for (const place of bouts) {
        const p = faire(p0, depart.ecrire(place, depart));
        // Certains réglages changent la page (un LFO qui se cale) : il est encore là, à sa place.
        // TO n'a plus RIEN dans ses choix une fois qu'il mène quelque chose : son rang recule d'un.
        if (!id.endsWith('.vers')) expect(lui(p)?.place, `${id} à ${place}`).toBeCloseTo(place, 1);
        const q = faire(p, lui(p)?.ecrire(depart.place, depart) ?? null);
        expect(valeurDe(q, depart.adresse), id).toBe(valeurDe(p0, depart.adresse));
      }
    }
  });
});

describe('l’écho, la réverbe et ALL', () => {
  const [ECHO, TOUT] = [5, 7];
  it('ce qu’ils ont d’eux-mêmes, puis leurs effets ; on en pose un, on l’ôte, le morceau est celui d’avant', () => {
    for (const t of [ECHO, 6, TOUT])
      expect(etapesDe(DEPART, t)).toEqual(['bus', ...pris(DEPART, t).map((i) => `fx${i}`)]);
    expect([ECHO, 6, TOUT].map((t) => nomDeLEtape(DEPART, t, 'bus'))).toEqual(['ECHO', 'REVERB', 'ALL']);
    const ids = (t: number) => groupeDe({ tranche: t, etape: 'bus', page: 0, fut: 0 }, DEPART).lire(DEPART).map((m) => m?.adresse.id); // prettier-ignore
    expect(ids(ECHO)).toEqual(['tranche.volume', 'tranche.pano', 'tranche.largeur']);
    expect(ids(TOUT)).toEqual(['tranche.volume', 'tranche.largeur', 'general.plafond']);
    for (const t of [ECHO, 6, TOUT]) {
      const fait = inserer(DEPART, t, null, neuf(t, 'phaser'));
      const p = faire(DEPART, fait?.operation ?? null);
      const etape: Etape = `fx${fait?.emplacement ?? -1}`;
      expect(etapesDe(p, t).at(-1)).toBe(etape);
      // Il a tous ses réglages, et chacun s'écrit dans sa chaîne.
      const cases = groupeDe({ tranche: t, etape, page: 0, fut: 0 }, p).lire(p);
      expect(cases.length).toBeGreaterThan(4);
      for (const m of cases)
        if (m !== null && !m.vain) {
          const o = m.ecrire(m.choix === null ? (m.place > 0.5 ? 0.1 : 0.9) : (m.place + 1) % m.choix);
          expect(valeurDe(faire(p, o), m.adresse), m.adresse.id).not.toBe(valeurDe(p, m.adresse));
        }
      expect(pris(faire(p, oter(t, fait?.emplacement ?? 0)), t)).toEqual(pris(DEPART, t));
    }
  });
});

describe('la chaîne', () => {
  it('chaque effet est dans une famille, et une seule', () => {
    expect(Object.values(FAMILLES).flat().toSorted()).toEqual([...EFFETS].toSorted());
  });

  it('un effet se pose juste après un autre, où que soient les trous, et ce qui visait les autres les suit', () => {
    for (let tour = 0; tour < 400; tour++) {
      let p = nu(BASSE);
      for (let i = 0; i < 8; i++)
        if (hasard(3) > 0) p = faire(p, { op: 'poser_effet', tranche: BASSE, emplacement: i, effet: neuf(BASSE, EFFETS[hasard(EFFETS.length)] ?? 'echo') }); // prettier-ignore
      const la = pris(p, BASSE);
      const apres = la.length === 0 || hasard(4) === 0 ? null : (la[hasard(la.length)] ?? null);
      // Un LFO sur le mélange de chacun, tant qu'il reste des fils.
      const vises = la.slice(0, 4).map((i, k) => ({ sorte: p.pistes[BASSE]?.effets[i]?.sorte, i, fil: 20 + k }));
      for (const v of vises)
        p = faire(p, { op: 'poser_fil', tranche: BASSE, rang: v.fil, fil: { source: 'lfo1', cible: ecrireCible(`${v.sorte}.melange` as IdReglage, v.i), reglages: { 'fil.quantite': 40 } } }); // prettier-ignore
      const avant = sortes(p, BASSE);
      const fait = inserer(p, BASSE, apres, { ...neuf(BASSE, 'pli'), reglages: { 'pli.gain': 11 } });
      if (la.length === 8) {
        expect(fait).toBe(null);
        continue;
      }
      if (fait === null) throw new Error('rien');
      const q = faire(p, fait.operation);
      const rang = apres === null ? avant.length : la.indexOf(apres) + 1;
      expect(sortes(q, BASSE)).toEqual(avant.toSpliced(rang, 0, 'pli'));
      expect(pris(q, BASSE)[rang]).toBe(fait.emplacement);
      expect(q.pistes[BASSE]?.effets[fait.emplacement]?.reglages['pli.gain']).toBe(11);
      for (const [k, v] of vises.entries()) {
        const rangNeuf = k < rang ? k : k + 1;
        expect(q.pistes[BASSE]?.son.fils[v.fil]?.cible).toBe(
          ecrireCible(`${v.sorte}.melange` as IdReglage, pris(q, BASSE)[rangNeuf]),
        );
      }
      // Tout se défait.
      const { inverse } = appliquer(p, fait.operation);
      expect(appliquer(q, inverse).projet).toEqual(p);
    }
  });

  it('un effet ôté emporte ce qui le visait ; rangé, il le garde', () => {
    let p = nu(BASSE);
    for (const [i, s] of (['echo', 'bits', 'chorus'] as const).entries())
      p = faire(p, { op: 'poser_effet', tranche: BASSE, emplacement: i, effet: neuf(BASSE, s) });
    const fil = { source: 'lfo2', cible: 'bits.frequence@1', reglages: { 'fil.quantite': 30 } } as const;
    p = faire(p, { op: 'poser_fil', tranche: BASSE, rang: 9, fil });
    const range = faire(p, deplacer(BASSE, 1, 2));
    expect([sortes(range, BASSE), range.pistes[BASSE]?.son.fils[9]?.cible]).toEqual([['echo', 'chorus', 'bits'], 'bits.frequence@2']); // prettier-ignore
    expect(faire(range, oter(BASSE, 2)).pistes[BASSE]?.son.fils[9]).toBe(null);
    const actif = { tranche: BASSE, rang: 1, id: 'emplacement.actif' as IdReglage };
    const eteint = faire(p, basculer(p, BASSE, 1));
    expect([valeurDe(eteint, actif), valeurDe(faire(eteint, basculer(eteint, BASSE, 1)), actif)]).toEqual([0, 1]);
  });
});

describe('la place', () => {
  it.each([
    [1180, 760],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
    [1180, 1200],
  ] as const)('%i × %i : rien ne se recouvre, rien ne sort', (l, h) => {
    const avecBras = mettreEnPlace(l, h, { bras: true, droite: false, bas: JOUER });
    // L'écho, la réverbe ou ALL : ni la colonne des bras, ni ce qu'on joue, ni le ruban.
    const sansBras = mettreEnPlace(l, h, { bras: false, droite: false, bas: 0 });
    for (const [P, i, bus] of [
      [avecBras, 0, false],
      [avecBras, 3, false],
      [avecBras, 7, false],
      [sansBras, 0, true],
    ] as const) {
      // prettier-ignore
      const x = Math.max(P.milieu.x, AVANT);
      const bras = P.bras === null ? null : ligneDuBras(P.bras, i);
      const depart = bras === null ? undefined : bras.y + bras.h - 4;
      const L = placeDeSound({ ...P.milieu, x, l: P.L - x }, { bus, depart });
      const { chaine, montee, descente, dessin, ruban, spectre, cote, comparer, ailleurs } = L;
      const tout = Object.entries({
        chaine,
        montee,
        descente,
        dessin,
        ...(bus ? {} : { ruban }),
        spectre,
        cote,
        comparer,
        ailleurs,
      });
      for (const [k, [nom, a]] of tout.entries()) {
        expect(a.l > 0 && a.h > 0, nom).toBe(true);
        expect(a.x >= 0 && a.x + a.l <= P.L && a.y >= P.barre.h && a.y + a.h <= P.H, nom).toBe(true);
        if (P.bas !== null) expect(a.y + a.h <= P.bas.y || a.x + a.l <= P.bas.x, `${nom}, le bas`).toBe(true);
        for (const [autre, b] of tout.slice(k + 1)) {
          const touche = a.x < b.x + b.l - 0.01 && b.x < a.x + a.l - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01; // prettier-ignore
          expect(touche, `${nom} et ${autre}`).toBe(false);
        }
      }
      // Trois rangs de réglages, les fûts, ce qu'on en fait : le plus haut des panneaux y tient.
      expect(cote.h).toBeGreaterThan(30 + 26 + 3 * 46 + 4);
      // Le fil ne casse pas, et ses bouts ne bougent pas.
      const fil = onduler(filDe(L), 5, 3);
      for (const [k, [x, y]] of fil.entries()) {
        const avant = fil[k - 1];
        if (avant !== undefined) expect(Math.hypot(x - avant[0], y - avant[1])).toBeLessThan(30);
      }
      expect(fil[0]).toEqual([...L.depart]);
      expect(fil.at(-1)?.[0]).toBeCloseTo(L.fin[0], 1);
    }
  });
});

describe('ce qui fait bouger', () => {
  const coupure = { tranche: BASSE, rang: 0, id: 'filtre1.coupure' } as const;
  it('un clic relie, un second délie : le morceau est celui d’avant, au nœud près', () => {
    const p = nu(BASSE);
    const cible = cibleDe(p, coupure) ?? '';
    expect(sourcesDe(p, BASSE)).toEqual(['lfo1', 'lfo2', 'lfo3', 'lfo4', 'env_mod', 'suiveur', 'velocite']);
    for (const s of sourcesDe(p, BASSE)) {
      if (filVers(p, BASSE, s, cible) !== null) continue;
      const q = faire(p, relier(p, BASSE, s, cible));
      const f = filVers(q, BASSE, s, cible);
      expect(f?.fil.reglages['fil.sens'] ?? 0, s).toBe(s.startsWith('lfo') ? 1 : 0);
      expect(Math.sign(quantiteDe(f?.fil ?? { source: '', cible: '', reglages: {} })), s).toBe(
        s === 'suiveur' ? -1 : 1,
      );
      const dose = faire(q, doserLeLien(BASSE, [f?.rang ?? -1], -62));
      expect(quantiteDe(filVers(dose, BASSE, s, cible)?.fil ?? { source: '', cible: '', reglages: {} })).toBe(-62);
      expect(faire(dose, delier(BASSE, [f?.rang ?? -1])), s).toEqual(p);
    }
  });

  it('un kit n’a que le kick et la force ; un son dont le suiveur écoute autre chose ne propose pas le kick', () => {
    expect(sourcesDe(DEPART, KIT)).toEqual(['suiveur', 'velocite']);
    const autre = faire(DEPART, { op: 'regler', adresse: { tranche: BASSE, rang: 0, id: 'suiveur.source' }, valeur: 7 }); // prettier-ignore
    expect(sourcesDe(autre, BASSE)).not.toContain('suiveur');
  });

  it('la table des fils pleine, plus rien ne se relie', () => {
    let p = nu(BASSE);
    const n = p.pistes[BASSE]?.son.fils.length ?? 0;
    for (let rang = 0; rang < n; rang++)
      p = faire(p, { op: 'poser_fil', tranche: BASSE, rang, fil: { source: 'lfo1', cible: 'osc1.fin', reglages: {} } });
    expect(relier(p, BASSE, 'lfo2', 'filtre1.coupure')).toBe(null);
  });

  it('la dose suit la souris : au cube vers une hauteur, tout droit ailleurs, et revient où elle était', () => {
    for (const cible of ['osc1.fin', 'filtre1.coupure'])
      for (const q of [-100, -25, -1, 0, 0.5, 12, 100])
        expect(enQuantite(enPlace(q, cible), cible), `${cible} ${q}`).toBeCloseTo(q, 1);
    expect(enQuantite(0.2, 'osc1.fin')).toBe(0.8);
    expect(enQuantite(0.2, 'filtre1.coupure')).toBe(20);
  });

  it('un LFO dit tout ce qu’il mène, un vibrato en une ligne, un effet par son nom', () => {
    let p = nu(BASSE);
    p = (p.pistes[BASSE]?.son.fils ?? []).reduce((q, f, rang) => (f?.source.startsWith('lfo') ? faire(q, { op: 'poser_fil', tranche: BASSE, rang, fil: null }) : q), p); // prettier-ignore
    p = faire(p, { op: 'poser_effet', tranche: BASSE, emplacement: 4, effet: neuf(BASSE, 'echo') });
    for (const c of ['osc1.fin', 'osc2.fin', 'osc3.fin', 'filtre2.coupure', 'echo.retour@4'])
      p = faire(p, relier(p, BASSE, 'lfo3', c, 10));
    const l = menes(p, BASSE, 'lfo3');
    expect(l.map((x) => [x.nom, x.rangs.length, x.quantite])).toEqual([['Pitch', 3, 10], ['Filter 2 Cutoff', 1, 10], ['Echo Feedback', 1, 10]]); // prettier-ignore
    expect(menes(faire(p, delier(BASSE, l[0]?.rangs ?? [])), BASSE, 'lfo3')).toHaveLength(2);
  });

  it('le point d’un réglage va là où ses fils le mènent', () => {
    const p = faire(faire(nu(BASSE), { op: 'regler', adresse: coupure, valeur: 1000 }), relier(nu(BASSE), BASSE, 'lfo4', 'filtre1.coupure', 50)); // prettier-ignore
    const la = (v: number): number | null => placeMenee(p, coupure, (s) => (s === 'lfo4' ? v : null));
    const [bas, milieu, haut] = [la(-1), la(0), la(1)] as [number, number, number];
    expect(bas).toBeLessThan(milieu);
    expect(haut).toBeGreaterThan(milieu);
    expect(placeMenee(p, coupure, () => null)).toBe(null);
  });
});

describe('pas à pas', () => {
  const vue = (p: Projet, tranche: number): Vue => {
    const v = voir(p, tranche, 0);
    if (v === null) throw new Error('rien');
    return v;
  };
  const ecrire = (p: Projet, v: Vue, motif: Motif): Projet => faire(p, enUne('pas', versCela(v, v.motif, motif)));
  const x = (id: IdReglage, cible: string | null): Peint => ({ nom: '', id, choix: null, cible, base: 0.5 });

  it('peint les notes, et elles seules ; les effacer rend le morceau', () => {
    const v = vue(DEPART, BASSE);
    const cs = notes(v).map((n) => n.c);
    const peint = x('filtre1.coupure', 'filtre1.coupure');
    const p = ecrire(DEPART, v, peindre(v, peint, cs.slice(0, 3), 440));
    const w = vue(p, BASSE);
    expect(notes(w).map((n) => sien(peint, auPas(w, n.c).p))).toEqual(cs.map((_, i) => (i < 3 ? 440 : undefined)));
    expect(hauteurDe(peint, auPas(w, cs[5] ?? 0).p)).toBe(0.5);
    expect(ecrire(p, w, peindre(w, peint, cs, null))).toEqual(DEPART);
  });

  it('les molettes d’un fût se peignent là où son panneau les montre', () => {
    const tel = DEPART.pistes[KIT]?.futs[1]?.reglages ?? {};
    const r = faire(DEPART, passerEnCouches(KIT, 1, tel)).pistes[KIT]?.futs[1]?.reglages ?? {};
    for (const id of ['fut_huit.accord', 'fut_huit.saturation', 'fut_huit.declin', 'fut_huit.espace'] as const) {
      const course = courseDUnFut(id, r);
      if (course === undefined) throw new Error(id);
      for (const part of [0, 0.3, 0.8, 1])
        expect(course.part(course.valeur(part)), `${id} ${part}`).toBeCloseTo(part, 1);
    }
    expect(courseDUnFut('filtre1.coupure', r)).toBe(undefined);
    expect(courseDUnFut('fut_huit.accord', r)?.dit(0.75)).toBe('+12');
  });
  it('RATE d’un LFO rapide s’y lit en hertz qu’on entend ; les autres vitesses, telles quelles', () => {
    const rapide = courseDUnLfo('lfo2.vitesse', { 'lfo2.rapide': 1 });
    expect([rapide?.dit(1), rapide?.dit(0), rapide?.valeur(1), rapide?.part(20)]).toEqual(['320', '0.8', 20, 1]);
    expect(courseDUnLfo('lfo2.vitesse', { 'lfo1.rapide': 1 })).toBeUndefined();
    expect(courseDUnLfo('filtre1.coupure', { 'lfo2.rapide': 1 })).toBeUndefined();
  });

  it('le ruban dit de qui est le réglage : RUMBLE et les huit du kit sont à tout le kit', () => {
    expect(deQui({ id: 'grondement.creux', cible: 'grondement.creux' }, 'HAT')).toBe('KIT');
    expect(deQui({ id: 'fut_corps.declin', cible: 'fut_corps.declin@2' }, 'HAT')).toBe('HAT');
    expect(deQui({ id: 'fut_huit.accord', cible: 'fut_huit.accord@2' }, 'HAT')).toBe('HAT');
    expect(deQui({ id: 'frappe.velocite', cible: null }, 'HAT')).toBe('HAT');
  });
  it('un fût a les siens, nommés à lui ; la force se peint aussi', () => {
    const v = vue(DEPART, KIT);
    const coup = notes(v).find((n) => n.hauteur === 2);
    if (coup === undefined) throw new Error('pas de charley');
    const p = ecrire(DEPART, v, peindre(v, x('fut_huit.declin', 'fut_huit.declin@2'), [coup.c], -0.4));
    expect(Object.values(p.pistes[KIT]?.futs[2]?.frappes ?? []).filter((f) => 'fut_huit.declin@2' in f.verrous)).toHaveLength(1); // prettier-ignore
    const force = x('frappe.velocite', null);
    const q = vue(ecrire(DEPART, v, peindre(v, force, [coup.c], 33)), KIT);
    expect(sien(force, auPas(q, coup.c).p)).toBe(33);
  });
});

it('le spectre : cent hertz, mille et dix mille à leur place, dix octaves rangées de gauche à droite', () => {
  expect([40, 16000].map(placeDuHertz)).toEqual([0, 1]);
  const l = courbeDe(Array.from({ length: 64 }, (_, i) => -90 + i));
  expect(l.every(([u], i) => i === 0 || u > (l[i - 1]?.[0] ?? 0))).toBe(true);
  expect(l.every(([u, y]) => u >= 0 && u <= 1 && y >= 0 && y <= 1)).toBe(true);
});

describe('un fût qui joue un fichier (S724)', () => {
  const echantillon = { nom: 'clac', frequence: 44_100, canaux: 1, octets: versBase64(new Uint8Array(8820)) } as const;
  const p = faire(
    DEPART,
    prendreUnFut(DEPART, KIT, 2, {
      nom: 'clac',
      sorte: 'sample',
      de: '',
      reglages: { 'fut.couches': 1, 'fut_echantillon.actif': 1 },
      echantillon,
    }),
  );
  /** La page de son fichier : la dernière, après ses couches. */
  const FICHIER = pagesDe(p, KIT, 'fut', 2).length - 1;
  const ids = (q: Projet, fut: number, page: number): string[] =>
    groupeDe({ tranche: KIT, etape: 'fut', page, fut }, q)
      .lire(q)
      .flatMap((m) => (m === null ? [] : [m.adresse.id]));
  const coupes = ['fut_echantillon.debut', 'fut_echantillon.fin', 'fut_echantillon.sens', 'fut_echantillon.niveau'];
  it('son début, sa fin, son sens, son niveau ont leur page ; un fût sans fichier n’en a pas', () => {
    expect(pagesDe(p, KIT, 'fut', 2)[FICHIER]).toBe('FILE');
    expect(ids(p, 2, FICHIER)).toEqual(coupes);
    expect(pagesDe(p, KIT, 'fut', 1)).toHaveLength(FICHIER);
    expect(pagesDe(p, KIT, 'fut', 1)).not.toContain('FILE');
    // Ses treize autres sont les mêmes qu'un fût sans fichier, et aucune de ses pages ne passe trois rangs.
    expect([ids(p, 2, 0).length, ids(p, 1, 0).length]).toEqual([13, 13]);
    for (const fut of [1, 2])
      for (let page = 0; page < pagesDe(p, KIT, 'fut', fut).length; page++) {
        const g = groupeDe({ tranche: KIT, etape: 'fut', page, fut }, p);
        expect(rangsDe(g.lire(p).length, g.cinq)).toBeLessThanOrEqual(3);
      }
  });
  it('les deux coupes ne se croisent pas', () => {
    const g = groupeDe({ tranche: KIT, etape: 'fut', page: FICHIER, fut: 2 }, p);
    const la = (q: Projet, id: string): Montre => {
      const m = g.lire(q).find((c) => c?.adresse.id === id);
      if (!m) throw new Error(id);
      return m;
    };
    const coupee = faire(p, la(p, 'fut_echantillon.fin').ecrire(0.4));
    const q = faire(coupee, la(coupee, 'fut_echantillon.debut').ecrire(0.9));
    const v = (id: 'fut_echantillon.debut' | 'fut_echantillon.fin'): number =>
      valeurDe(q, { tranche: KIT, rang: 2, id });
    expect(v('fut_echantillon.debut')).toBeLessThan(v('fut_echantillon.fin'));
  });
});
