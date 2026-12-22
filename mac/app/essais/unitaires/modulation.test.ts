// Les gestes de l'écran Modulation sur les fils et les dessins, devant un faux pont : ce qui part au moteur, ce
// qui s'annule, et un fil qu'on retire pendant qu'une note sonne. Et les règles que tient tout écran.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { reglage } from '../../src/gen/registre';
import { dessiner, pointsDe, poserFil, quantiteDe, retirerFil } from '../../src/interface/ecrans/modulation/fils';
import { ajouterPoint, semer, FORME } from '../../src/interface/ecrans/modulation/lois';
import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { importerProjet, type PointDessin } from '../../src/modele';
import type { MessageDeLInterface } from '../../src/pont/api';
import { DEMO, DEMO_SDS } from './demo';
import { FausseHorloge } from './horloge';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', () => 1);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const BASSE = 1;

interface Monte {
  a: Atelier;
  m: Magasin;
  pont: FauxPont;
  messages(): MessageDeLInterface[];
}
async function monter(): Promise<Monte> {
  const h = new FausseHorloge();
  const pont = new FauxPont();
  const m = new Magasin(h);
  const a = new Atelier(m);
  a.brancher(pont);
  m.brancher(pont);
  await Promise.resolve();
  pont.demarrer();
  await a.ouvrirImporte(importerProjet(DEMO, DEMO_SDS));
  const messages = (): MessageDeLInterface[] => {
    h.avancer(50);
    return pont.lots.splice(0).flatMap((l) => l.lot);
  };
  messages();
  return { a, m, pont, messages };
}

const fil = (a: Atelier, rang: number) => a.projet.pistes[BASSE]?.son.fils[rang] ?? null;
const libre = (a: Atelier): number => a.projet.pistes[BASSE]?.son.fils.indexOf(null) ?? -1;

describe('poser, doser et retirer un fil', () => {
  it('poser : à la première place libre, avec de quoi s’entendre ; le moteur le reçoit ; une annulation', async () => {
    const { a, messages } = await monter();
    const place = libre(a);
    expect(poserFil(a, BASSE, 'lfo2', 'filtre1.coupure', 1)).toBe(place);
    expect(fil(a, place)).toMatchObject({ source: 'lfo2', cible: 'filtre1.coupure' });
    expect(quantiteDe(a, BASSE, place)).toBe(25);
    expect(messages()).not.toEqual([]);
    a.annuler();
    expect(fil(a, place)).toBeNull();
    expect(a.aAnnuler).toBeNull();
    a.refaire();
    expect(quantiteDe(a, BASSE, place)).toBe(25);
    // Le même croisement ne se pose pas deux fois.
    expect(poserFil(a, BASSE, 'lfo2', 'filtre1.coupure', 2)).toBe(place);
  });

  it('une hauteur se pose d’un centième : des octaves à 100 %', async () => {
    const { a } = await monter();
    const rang = poserFil(a, BASSE, 'lfo1', 'osc1.fin', 1) ?? -1;
    expect(quantiteDe(a, BASSE, rang)).toBe(1);
  });

  it('doser d’un même geste : une seule annulation, qui rend la quantité d’avant', async () => {
    const { a, messages } = await monter();
    const rang = poserFil(a, BASSE, 'lfo2', 'filtre1.coupure', 1) ?? -1;
    for (const v of [30, 45, -12]) a.regler({ tranche: BASSE, rang, id: 'fil.quantite' }, v, 2);
    expect(quantiteDe(a, BASSE, rang)).toBe(-12);
    expect(messages().length).toBeGreaterThan(0);
    a.annuler();
    expect(quantiteDe(a, BASSE, rang)).toBe(25);
  });

  it('retirer à l’arrêt : le fil s’en va tout de suite, et l’annulation le rend', async () => {
    const { a, m } = await monter();
    const rang = poserFil(a, BASSE, 'lfo2', 'filtre1.coupure', 1) ?? -1;
    retirerFil(a, m, BASSE, rang, 2);
    expect(fil(a, rang)).toBeNull();
    a.annuler();
    expect(quantiteDe(a, BASSE, rang)).toBe(25);
  });

  it('retirer pendant qu’une note sonne : la quantité à zéro d’abord, puis le fil, d’une seule annulation', async () => {
    const { a, m, pont, messages } = await monter();
    const rang = poserFil(a, BASSE, 'lfo2', 'filtre1.coupure', 1) ?? -1;
    a.regler({ tranche: BASSE, rang, id: 'fil.lissage' }, 200, 2);
    pont.dire([{ type: 'voix', total: 1, pistes: [0, 1, 0, 0, 0] }]);
    messages();
    retirerFil(a, m, BASSE, rang, 3);
    expect(fil(a, rang)).not.toBeNull();
    expect(quantiteDe(a, BASSE, rang)).toBe(0);
    expect(messages()).toContainEqual(
      expect.objectContaining({ type: 'reglage', rang, id: reglage('fil.quantite').code, valeur: 0 }),
    );
    // Le lissage du fil donne le temps à attendre.
    vi.advanceTimersByTime(229);
    expect(fil(a, rang)).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(fil(a, rang)).toBeNull();
    a.annuler();
    expect(quantiteDe(a, BASSE, rang)).toBe(25);
  });

  it('un retrait en attente ne touche pas à un fil changé entre-temps', async () => {
    const { a, m, pont } = await monter();
    const rang = poserFil(a, BASSE, 'lfo2', 'filtre1.coupure', 1) ?? -1;
    pont.dire([{ type: 'voix', total: 1, pistes: [0, 1, 0, 0, 0] }]);
    retirerFil(a, m, BASSE, rang, 2);
    a.annuler();
    vi.runAllTimers();
    expect(quantiteDe(a, BASSE, rang)).toBe(25);
  });

  it('la batterie n’a pas de but de la grille ; une table pleine le dit', async () => {
    const { a } = await monter();
    expect(poserFil(a, 4, 'lfo1', 'filtre1.coupure', 1)).toBeNull();
    for (let k = 0; libre(a) >= 0; k++) {
      a.faire({
        op: 'poser_fil',
        tranche: BASSE,
        rang: libre(a),
        fil: { source: 'note', cible: 'ampli.pano', reglages: {} },
      });
      expect(k).toBeLessThan(256);
    }
    expect(poserFil(a, BASSE, 'lfo2', 'filtre1.coupure', 2)).toBeNull();
    // Mais un fil déjà là se retrouve.
    expect(poserFil(a, BASSE, 'note', 'ampli.pano', 2)).not.toBeNull();
  });
});

describe('dessiner un LFO', () => {
  it('des points se posent ; un glissé du même geste ne fait qu’une annulation', async () => {
    const { a, messages } = await monter();
    expect(pointsDe(a, BASSE, 'lfo2')).toEqual([]);
    const semis = semer(FORME.tri);
    dessiner(a, BASSE, 'lfo2', semis, 1);
    expect(messages().map((x) => x.type)).toContain('lfo_dessin');
    let points: readonly PointDessin[] = ajouterPoint(semis, 0.5, 0.9).points;
    for (const y of [0.8, 0.6, 0.3]) {
      points = points.map((p) => (p[0] === 0.5 ? [p[0], y, p[2]] : p));
      dessiner(a, BASSE, 'lfo2', points, 2);
    }
    expect(pointsDe(a, BASSE, 'lfo2')).toHaveLength(semis.length + 1);
    a.annuler();
    expect(pointsDe(a, BASSE, 'lfo2')).toEqual(semis);
    a.annuler();
    expect(pointsDe(a, BASSE, 'lfo2')).toEqual([]);
  });
});

describe('les règles de l’écran', () => {
  const INTERFACE = join(import.meta.dirname, '..', '..', 'src', 'interface');
  const DOSSIER = join(INTERFACE, 'ecrans', 'modulation');
  const fichiers = readdirSync(DOSSIER)
    .filter((f) => /\.(svelte|ts)$/.test(f))
    .map((f) => [f, readFileSync(join(DOSSIER, f), 'utf8')] as const);
  const sansCommentaires = (t: string): string => t.replaceAll(/\/\/.*|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, '');

  it('aucune couleur en dur', () => {
    for (const [nom, texte] of fichiers) {
      expect(sansCommentaires(texte).match(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/gi) ?? [], nom).toEqual([]);
    }
  });

  it('chaque teinte employée existe', () => {
    // La teinte de la piste, elle, se pose dans composants.css.
    const teintes = ['teintes.css', 'composants/composants.css']
      .map((f) => readFileSync(join(INTERFACE, f), 'utf8'))
      .join('');
    const connues = new Set([...teintes.matchAll(/--(\w+):/g)].map((m) => m[1]));
    for (const [nom, texte] of fichiers) {
      const locales = new Set([...texte.matchAll(/style:--(\w+)=/g)].map((m) => m[1]));
      for (const [, v] of texte.matchAll(/var\(--(\w+)\)/g)) {
        expect(connues.has(v) || locales.has(v), `${nom} : --${v ?? ''}`).toBe(true);
      }
    }
  });

  it('aucun texte écrit hors de textes/', () => {
    for (const [nom, texte] of fichiers.filter(([f]) => f.endsWith('.svelte'))) {
      const balises = sansCommentaires(texte.slice(texte.indexOf('</script>')))
        .replaceAll(/<style>[\s\S]*<\/style>/g, '')
        .replaceAll(/\{[^{}]*(?:\{[^{}]*(?:\{[^{}]*\})?[^{}]*\})?[^{}]*\}/g, '');
      // Du texte entre deux balises, ou un attribut qui se lit écrit en toutes lettres.
      expect(balises.match(/>[^<>]*\p{L}{2,}[^<>]*</gu) ?? [], nom).toEqual([]);
      expect(
        balises.match(/\b(aria-label|title|placeholder|etiquette|titre|legende)="[^"]*\p{L}{3,}[^"]*"/gu) ?? [],
        nom,
      ).toEqual([]);
    }
  });
});
