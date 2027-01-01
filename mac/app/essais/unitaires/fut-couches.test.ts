// Les couches d'un fût, et TUNE TO KEY, sans écran : partir d'un kick de la DS, le régler couche par couche, et le retrouver
// tel quel. Ce qui s'écrit est ce qu'on voyait ; ce qui ne ferait rien est éteint.
import { describe, expect, it } from 'vitest';

import { reglage, type IdReglage } from '../../src/gen/registre';
import { accorderAuMorceau, casesDeLaCouche, COUCHES_DU_FUT, type CoucheDuFut } from '../../src/interface/bras/sound/couches'; // prettier-ignore
import { casesDe, laCouche, mene, type Lieu } from '../../src/interface/bras/sound/groupes';
import { casesDuGrondement } from '../../src/interface/bras/sound/kit';
import { motsDe } from '../../src/interface/etabli/toile';
import { Fine } from '../../src/interface/pupitre/ecrans/toile-hd.js';
import type { Direct } from '../../src/interface/pupitre/pages';
import type { Montre } from '../../src/interface/bras/sound/montre';
import { groupeDe, pagesDe } from '../../src/interface/bureau/sound/etapes';
import { couchesEcrites } from '../../src/interface/ecrans/batterie/fut';
import {
  appliquer,
  auMorceau,
  importerProjet,
  joueTelQuel,
  prendreUnFut,
  sonsDuFut,
  valeurDe,
  versBase64,
  type Operation,
  type Projet,
  type Reglages,
} from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const KIT = 4;
const [KICK, CAISSE, CHARLEY] = [0, 1, 2];
const DEPART = importerProjet(DEMO, DEMO_SDS);
const D = { montre: 0, pas: 0, niveaux: [], baisses: [], entendues: [], scene: 0, suivante: null, faites: 0, reste: 0, doses: {} as Direct['doses'], energie: 0 } satisfies Direct; // prettier-ignore
const faire = (p: Projet, o: Operation | null): Projet => (o === null ? p : appliquer(p, o).projet);
const fut = (p: Projet, f = KICK): Reglages => p.pistes[KIT]?.futs[f]?.reglages ?? {};
const v = (p: Projet, id: IdReglage, f = KICK): number => valeurDe(p, { tranche: KIT, rang: f, id });
const enTonalite = (p: Projet, tonique: string): Projet =>
  faire(p, { op: 'regler', adresse: auMorceau('morceau.tonique'), valeur: reglage('morceau.tonique').choix.indexOf(tonique) }); // prettier-ignore
const la = (p: Projet, couche: CoucheDuFut, nom: string, f = KICK): Montre => {
  const m = casesDeLaCouche(p, KIT, f, couche, true).find((x) => x.adresse.id === `fut_${couche}.${nom}`);
  if (m === undefined) throw new Error(`${couche} ${nom}`);
  return m;
};

describe('les quatre couches d’un fût', () => {
  it('le téléphone : quatre pages de huit cases au plus ; le Mac : les mêmes d’abord', () => {
    const vues = Array.from({ length: 6 }, (_, page) => laCouche({ groupe: 'fut', page }));
    expect(vues).toEqual([null, null, ...COUCHES_DU_FUT]);
    for (const [i, couche] of COUCHES_DU_FUT.entries()) {
      const ici: Lieu = { tranche: KIT, groupe: 'fut', page: i + 2, fut: KICK, place: 0 };
      const siennes = casesDe(DEPART, ici).map((m) => m?.adresse.id);
      expect(siennes.length).toBeLessThanOrEqual(8);
      const g = groupeDe({ tranche: KIT, etape: 'fut', page: i + 1, fut: KICK }, DEPART);
      expect(g.lire(DEPART).slice(0, siennes.length).map((m) => m?.adresse.id), couche).toEqual(siennes); // prettier-ignore
      // Un doigt sur le dessin mène toujours quelque chose qui s'entend.
      expect(mene(DEPART, ici, null)?.vain).toBe(false);
    }
    expect(pagesDe(DEPART, KIT, 'fut')).toHaveLength(5);
  });

  it('un kick de la DS passe en couches au premier geste, tel qu’on le voyait ; revenir au départ rend tout', () => {
    expect(joueTelQuel(fut(DEPART))).toBe(true);
    for (const couche of ['corps', 'claque', 'bruit'] as const)
      for (const m of casesDeLaCouche(DEPART, KIT, KICK, couche, true)) {
        if (m.vain) continue;
        const p = faire(DEPART, m.ecrire(m.choix === null ? 0.8 : m.choix - 1, m));
        expect(joueTelQuel(fut(p)), m.id).toBe(false);
        expect(couchesEcrites(fut(p)), m.id).toBe(true);
        // Rien d'autre n'a bougé que ce qu'on a tourné (et sa couche, allumée).
        for (const c of ['corps', 'claque', 'bruit'] as const)
          for (const x of casesDeLaCouche(DEPART, KIT, KICK, c, true))
            if (x.id !== m.id)
              expect(la(p, c, x.adresse.id.split('.')[1] ?? '').dit, `${m.id} change ${x.id}`).toBe(x.dit);
        const encore = casesDeLaCouche(p, KIT, KICK, couche, true).find((x) => x.id === m.id);
        expect(encore?.place, m.id).toBeCloseTo(m.choix === null ? 0.8 : m.choix - 1, 2);
        expect(fut(faire(p, encore?.ecrire(m.place, m) ?? null)), m.id).toEqual(fut(DEPART));
      }
  });

  it('la couleur se pose sur le son de la DS sans le refaire', () => {
    const p = faire(DEPART, la(DEPART, 'couleur', 'saturation').ecrire(0.5));
    expect(joueTelQuel(fut(p))).toBe(true);
    expect([v(p, 'fut.ds_couleur'), v(p, 'fut_couleur.actif'), v(p, 'fut_couleur.saturation')]).toEqual([1, 1, 50]);
    // Sans rien qui sature, la sorte ne change rien ; tel quel, la force garde la loi de la DS.
    expect([la(DEPART, 'couleur', 'genre').vain, la(p, 'couleur', 'genre').vain]).toEqual([true, false]);
    expect(la(p, 'couleur', 'velocite').vain).toBe(true);
    const q = faire(p, la(p, 'corps', 'chute').ecrire(0.5));
    expect([v(q, 'fut_couleur.saturation'), la(q, 'couleur', 'velocite').vain]).toEqual([50, false]);
  });

  it('une couche qu’on n’entend pas n’a que LEVEL ; le monter l’allume', () => {
    expect(la(DEPART, 'bruit', 'niveau').dit).toBe('0');
    for (const m of casesDeLaCouche(DEPART, KIT, KICK, 'bruit', true))
      expect(m.vain, m.id).toBe(!m.id.startsWith('fut_bruit.niveau'));
    let p = faire(DEPART, { op: 'regler', adresse: { tranche: KIT, rang: KICK, id: 'fut_bruit.actif' }, valeur: 0 });
    p = faire(p, { op: 'regler', adresse: { tranche: KIT, rang: KICK, id: 'fut_bruit.niveau' }, valeur: 70 });
    expect(la(p, 'bruit', 'niveau').dit).toBe('0');
    p = faire(p, la(p, 'bruit', 'niveau').ecrire(0.4));
    expect([v(p, 'fut_bruit.actif'), v(p, 'fut_bruit.niveau')]).toEqual([1, 40]);
    expect(la(p, 'bruit', 'coupure').vain).toBe(false);
    // Les éclats : leur écart ne s'entend qu'à deux ; le métal, son accord.
    expect([la(p, 'bruit', 'ecart').vain, la(p, 'bruit', 'accord').vain]).toEqual([true, true]);
    p = faire(faire(p, la(p, 'bruit', 'eclats').ecrire(1)), la(p, 'bruit', 'sorte').ecrire(2));
    expect([la(p, 'bruit', 'ecart').vain, la(p, 'bruit', 'accord').vain]).toEqual([false, false]);
    // Du métal pur, rien n'est tiré au sort : RANDOM attend qu'on y mêle du blanc.
    expect(la(p, 'bruit', 'hasard').vain).toBe(true);
    expect(la(faire(p, la(p, 'bruit', 'mele').ecrire(0.3)), 'bruit', 'hasard').vain).toBe(false);
  });

  it('un double clic rend ce qu’avait le son quand on l’a pris', () => {
    const g = groupeDe({ tranche: KIT, etape: 'fut', page: 1, fut: KICK }, DEPART);
    const p = faire(DEPART, la(DEPART, 'corps', 'declin').ecrire(0.9));
    const q = faire(p, g.remettre?.(p, la(p, 'corps', 'declin'), DEPART) ?? null);
    expect(la(q, 'corps', 'declin').dit).toBe(la(DEPART, 'corps', 'declin').dit);
    expect(g.remettre?.(q, la(q, 'corps', 'declin'), DEPART)).toBe(null);
  });
});

/** Une toile sans écran : on n'y lit que les mots. */
class Retient extends Fine {
  protected override _ligne(): void {}
  protected override _grain(): void {}
  protected override _pave(): void {}
  protected override _cache(): void {}
  protected override _voile(): void {}
  protected override _fenetre(): void {}
}
describe('RUMBLE', () => {
  it('a la nef de la réverbe, avec ses quatre mots et ses valeurs ; chacun allume le sien', () => {
    const regler =
      (nom: string, valeur: number) =>
      (p: Projet): Projet =>
        faire(p, { op: 'regler', adresse: { tranche: KIT, rang: 0, id: `grondement.${nom}` as IdReglage }, valeur });
    const p = regler('creux', 62)(regler('duree', 1500)(regler('coupure', 120)(regler('quantite', 45)(DEPART))));
    const cases = casesDuGrondement(p, KIT);
    expect(cases.map((m) => [m.nom, m.dessin.page.molette])).toEqual([['Rumble', 3], ['Cutoff', 1], ['Length', 2], ['Duck', 0]]); // prettier-ignore
    for (const m of cases) {
      const T = new Retient();
      const e = m.dessin.dessin;
      if (e === undefined) throw new Error('pas de dessin');
      e.dessiner(T, { ...e.FICHE.repos, ...m.dessin.page.etat(p, D), actif: m.dessin.page.molette } as never, 0);
      const mots = motsDe(T)
        .map((x) => x.s)
        .filter((x) => x !== '');
      // La toile garde aussi ceux que le dessin voulait écrire : les siens viennent après.
      expect(mots.slice(-9)).toEqual(['RUMBLE', 'DUCK', '62', 'CUTOFF', '120', 'LENGTH', '1.5S', 'RUMBLE', '45']);
    }
    // À zéro, il n'y a que lui à tourner.
    expect(casesDuGrondement(DEPART, KIT).map((m) => m.vain)).toEqual([false, true, true, true]);
  });
});

describe('TUNE TO KEY', () => {
  it('la note est à côté des hertz, sans octave', () => {
    const p = faire(DEPART, { op: 'regler', adresse: { tranche: KIT, rang: KICK, id: 'fut.couches' }, valeur: 1 });
    const a = (hz: number): string =>
      la(faire(p, { op: 'regler', adresse: { tranche: KIT, rang: KICK, id: 'fut_corps.accord' }, valeur: hz }), 'corps', 'accord').dit; // prettier-ignore
    expect([a(43.654), a(440), a(1244)]).toEqual(['43.7 F', '440 A', '1.2K D#']);
  });

  it('un kick, à la tonique entre 32 et 65 Hz, dans les douze tonalités ; TUNE se repose ; une seule fois', () => {
    for (const nom of reglage('morceau.tonique').choix) {
      let p = enTonalite(DEPART, nom);
      p = faire(p, { op: 'regler', adresse: { tranche: KIT, rang: KICK, id: 'fut_huit.accord' }, valeur: 5 });
      const q = faire(p, accorderAuMorceau(p, KIT, KICK)?.operation ?? null);
      const hz = v(q, 'fut_corps.accord');
      expect(hz).toBeGreaterThan(32);
      expect(hz).toBeLessThan(65);
      expect(la(q, 'corps', 'accord').dit.split(' ')[1]).toBe(nom);
      expect([v(q, 'fut_huit.accord'), joueTelQuel(fut(q))]).toEqual([0, false]);
      expect(accorderAuMorceau(q, KIT, KICK)).toEqual({ operation: null });
    }
    const fa = enTonalite(DEPART, 'F');
    expect(v(faire(fa, accorderAuMorceau(fa, KIT, KICK)?.operation ?? null), 'fut_corps.accord')).toBeCloseTo(
      43.654,
      3,
    );
  });

  it('une caisse claire garde son octave ; du bruit seul, ou un fichier, n’ont pas de note', () => {
    const p = enTonalite(DEPART, 'F');
    const avant = la(p, 'corps', 'accord', CAISSE);
    const q = faire(p, accorderAuMorceau(p, KIT, CAISSE)?.operation ?? null);
    const apres = la(q, 'corps', 'accord', CAISSE);
    expect(apres.dit.endsWith(' F')).toBe(true);
    // À une demi-octave de là, au plus.
    const octaves = Number.parseFloat(apres.dit) / Number.parseFloat(avant.dit);
    expect(Math.abs(Math.log2(octaves))).toBeLessThanOrEqual(0.51);
    expect(accorderAuMorceau(p, KIT, CHARLEY)).toBe(null);
    const echantillon = {
      nom: 'clac',
      frequence: 44_100,
      canaux: 1,
      octets: versBase64(new Uint8Array(8820)),
    } as const;
    const reglages = { 'fut.couches': 1, 'fut_echantillon.actif': 1 };
    const s = faire(p, prendreUnFut(p, KIT, KICK, { nom: 'clac', sorte: 'sample', de: '', reglages, echantillon }));
    expect(accorderAuMorceau(s, KIT, KICK)).toBe(null);
    expect(casesDeLaCouche(s, KIT, KICK, 'corps').every((m) => m.vain)).toBe(true);
  });

  it('la claque va dans la gamme, si elle s’entend', () => {
    const avecClaque = sonsDuFut(KICK).find(
      (x) => Number(x.reglages['fut_claque.niveau'] ?? 0) > 0 && Number(x.reglages['fut_claque.hauteur'] ?? 1e5) < 8000,
    ); // prettier-ignore
    if (avecClaque === undefined) throw new Error('aucun kick n’a de claque');
    const p = enTonalite(faire(DEPART, prendreUnFut(DEPART, KIT, KICK, avecClaque)), 'F');
    const q = faire(p, accorderAuMorceau(p, KIT, KICK)?.operation ?? null);
    const note = 69 + 12 * Math.log2(v(q, 'fut_claque.hauteur') / 440);
    expect(Math.abs(note - Math.round(note))).toBeLessThan(0.001);
    expect(Math.abs(note - (69 + 12 * Math.log2(v(p, 'fut_claque.hauteur') / 440)))).toBeLessThanOrEqual(1.5);
    // Celle du kick de la démo ne s'entend pas : on n'y touche pas.
    const muette = faire(DEPART, accorderAuMorceau(DEPART, KIT, KICK)?.operation ?? null);
    expect([la(muette, 'claque', 'niveau').dit, v(muette, 'fut_claque.hauteur')]).toEqual(['0', v(DEPART, 'fut_claque.hauteur')]); // prettier-ignore
  });
});
