// Les couches d'un fût, sans écran : partir d'un kick de la DS, le régler couche par couche, et le retrouver
// tel quel. Ce qui s'écrit est ce qu'on voyait ; ce qui ne ferait rien est éteint.
import { describe, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { casesDeLaCouche, COUCHES_DU_FUT, type CoucheDuFut } from '../../src/interface/bras/sound/couches'; // prettier-ignore
import { casesDe, laCouche, mene, type Lieu } from '../../src/interface/bras/sound/groupes';
import type { Montre } from '../../src/interface/bras/sound/montre';
import { groupeDe, pagesDe } from '../../src/interface/bureau/sound/etapes';
import { couchesEcrites } from '../../src/interface/ecrans/batterie/fut';
import {
  appliquer,
  importerProjet,
  joueTelQuel,
  valeurDe,
  type Operation,
  type Projet,
  type Reglages,
} from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const KIT = 4;
const KICK = 0;
const DEPART = importerProjet(DEMO, DEMO_SDS);
const faire = (p: Projet, o: Operation | null): Projet => (o === null ? p : appliquer(p, o).projet);
const fut = (p: Projet, f = KICK): Reglages => p.pistes[KIT]?.futs[f]?.reglages ?? {};
const v = (p: Projet, id: IdReglage, f = KICK): number => valeurDe(p, { tranche: KIT, rang: f, id });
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
