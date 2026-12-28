// Le panneau de droite du Mac, sans écran (S602) : ce que chaque réglage écrit et relit ; où il se repose, d'accord avec
// les sons d'usine ; quel dessin il montre, et quel réglage on y prend.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  dessinDuGroupe,
  remise,
  sousLeDessin,
  type Groupe,
  type Montre,
} from '../../src/interface/bureau/panneaux/reglage/groupe';
import { lesHuitDuFut, lesHuitDuSon, reposDeLaMacro } from '../../src/interface/bureau/panneaux/son/huit';
import { montrer } from '../../src/interface/bras/sound/montre';
import {
  appliquer,
  avecLesMacros,
  avecLesMacrosDOffice,
  importerProjet,
  lireFichierSon,
  poserLesMacros,
  valeurDe,
  type Operation,
  type Projet,
} from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const SONS = join(import.meta.dirname, '..', '..', '..', 'sons');
const NU = importerProjet(DEMO, DEMO_SDS);
const DEPART = avecLesMacrosDOffice(NU);
const [ACCORDS, BASSE, ARPEGE, MELODIE, KIT] = [0, 1, 2, 3, 4];
const FUTS = Array.from({ length: 8 }, (_, f) => f);
const faire = (p: Projet, o: Operation | null): Projet => (o === null ? p : appliquer(p, avecLesMacros(p, o)).projet);
const les = (g: Groupe, p: Projet): readonly Montre[] => g.lire(p).filter((m) => m !== null);
const lui = (g: Groupe, p: Projet, id: string): Montre => {
  const m = les(g, p).find((x) => x.id === id);
  if (m === undefined) throw new Error(`pas de « ${id} »`);
  return m;
};
const GROUPES: readonly (readonly [string, Groupe])[] = [
  ...[ACCORDS, BASSE, ARPEGE, MELODIE].map((t) => [`piste ${t}`, lesHuitDuSon(t)] as const),
  ...FUTS.map((f) => [`fût ${f}`, lesHuitDuFut(KIT, f)] as const),
];

describe('les huit', () => {
  it('sont celles du modèle, sous ses noms', () => {
    const noms = (g: Groupe): string[] => les(g, DEPART).map((m) => m.nom);
    expect(noms(lesHuitDuSon(BASSE))).toEqual(['Cutoff', 'Reso', 'Drive', 'Noise', 'Vibrato', 'Decay', 'Width', 'Space']); // prettier-ignore
    expect(noms(lesHuitDuFut(KIT, 2))).toEqual(['Tune', 'Tone', 'Drive', 'Noise', 'Snap', 'Decay', 'Width', 'Space']);
  });

  it.each(GROUPES)('%s : ce qui s’écrit se relit, et revenir au départ rend tout', (_, g) => {
    for (const { id } of les(g, DEPART)) {
      let p = DEPART;
      // WIDTH ne fait rien sur un fût sans bruit : NOISE d'abord.
      if (lui(g, p, id).vain) p = faire(p, lui(g, p, 'fut_huit.bruit@' + id.split('@')[1]).ecrire(0.5));
      const depart = lui(g, p, id);
      expect(depart.vain, id).toBe(false);
      let q = p;
      for (const place of [0, 0.31, 0.5, 0.77, 1]) {
        q = faire(q, lui(g, q, id).ecrire(place, depart));
        expect(lui(g, q, id).place, `${id} à ${place}`).toBeCloseTo(place, 1);
      }
      q = faire(q, lui(g, q, id).ecrire(depart.place, depart));
      expect(valeurDe(q, depart.adresse), id).toBe(valeurDe(p, depart.adresse));
    }
  });

  it.each(GROUPES)('%s : un double clic remet, et ne fait rien s’il y est', (_, g) => {
    for (const m of les(g, DEPART).filter((x) => !x.vain)) {
      expect(remise(g, DEPART, m), `${m.id} au repos`).toBe(null);
      const p = faire(DEPART, m.ecrire(m.place < 0.5 ? 0.9 : 0.1));
      const q = faire(p, remise(g, p, lui(g, p, m.id)));
      expect(valeurDe(q, m.adresse), m.id).toBe(valeurDe(DEPART, m.adresse));
    }
  });

  it('un son d’usine se charge là où ses molettes se reposent', () => {
    const vus = readdirSync(SONS, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name !== 'kits')
      .flatMap((d) =>
        readdirSync(join(SONS, d.name))
          .filter((f) => f.endsWith('.json'))
          .map((f) => join(d.name, f)),
      );
    expect(vus.length).toBeGreaterThan(200);
    const ecarts = vus.flatMap((f) => {
      const { son } = lireFichierSon(readFileSync(join(SONS, f), 'utf8'));
      return son.macros.flatMap((m, rang) => {
        const [la, repos] = [m.reglages['macro.valeur'] ?? 0, reposDeLaMacro(son, rang)];
        return la === repos ? [] : [`${f} ${m.nom} ${String(la)} ≠ ${repos}`];
      });
    });
    expect(ecarts).toEqual([]);
  });

  it('WIDTH d’un fût sans bruit est éteinte, même tant qu’il est le son de la DS ; NOISE l’allume', () => {
    const g = lesHuitDuFut(KIT, 0);
    expect(lui(g, DEPART, 'fut_huit.largeur@0').vain).toBe(true);
    const p = faire(DEPART, lui(g, DEPART, 'fut_huit.bruit@0').ecrire(0.5));
    expect(lui(g, p, 'fut_huit.largeur@0').vain).toBe(false);
  });

  it('un son sans macros les montre quand même, et les reçoit au premier geste', () => {
    const g = lesHuitDuSon(BASSE);
    expect(les(g, NU)).toHaveLength(8);
    expect(les(g, NU).every((m) => !m.vain && m.nom !== '')).toBe(true);
    expect(g.avant?.(NU)).toEqual(poserLesMacros(NU, BASSE));
    expect(g.avant?.(DEPART)).toBe(null);
  });
});

describe('le dessin', () => {
  const [a, kit] = [lesHuitDuSon(BASSE), lesHuitDuFut(KIT, 1)];
  it('est celui du premier tant qu’on n’a rien choisi, puis celui du réglage, sa molette allumée', () => {
    const ecran = (g: Groupe, id: string | null): unknown => {
      const page = dessinDuGroupe(g.lire(DEPART), id)?.page;
      return [page?.ecran, page?.molette];
    };
    expect(ecran(a, null)).toEqual(['iris', -1]);
    expect(ecran(a, 'macro.valeur@2')).toEqual(['iris', 2]);
    expect(ecran(a, 'macro.valeur@5')).toEqual(['diapason', 1]);
    expect(ecran(kit, null)).toEqual(['goutte', -1]);
    expect(ecran(kit, 'fut_huit.espace@1')).toEqual(['ronds', 3]);
  });
  it('donne le réglage de sa colonne, de ceux qu’il montre, et jamais un éteint', () => {
    const sous = (g: Groupe, id: string | null): (string | undefined)[] =>
      [0, 1, 2, 3].map((c) => sousLeDessin(g.lire(DEPART), id, c)?.nom);
    expect(sous(a, null)).toEqual(['Cutoff', 'Reso', 'Drive', 'Noise']);
    expect(sous(a, 'macro.valeur@4')).toEqual(['Vibrato', 'Decay', 'Width', 'Space']);
    // Un autre groupe de réglages du registre, comme MIX en fera : une ligne chacun, sans rien d'autre à écrire.
    const mix: Groupe = { lire: (p) => (['tranche.volume', 'tranche.pano'] as const).map((id) => montrer(p, { tranche: BASSE, rang: 0, id })) }; // prettier-ignore
    const [volume] = les(mix, DEPART);
    expect(volume?.dit).toBeTruthy();
    expect(dessinDuGroupe(mix.lire(DEPART), volume?.id ?? '')?.page.ecran).toBeTruthy();
  });
});
