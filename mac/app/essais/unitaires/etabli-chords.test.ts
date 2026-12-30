// CHORDS, CHORD, LENGTH, ARP (S431), sans écran : l'arc et la flûte règlent le même accord, la corde pose l'accord de la
// tonalité le plus proche, l'accord proposé se prend et s'annule, la longueur d'un motif change sans rien perdre. Devant
// le vrai moteur : essais/app/etabli-chords.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { reglage, type IdReglage } from '../../src/gen/registre';
import { estLibre, type Molette, type MoletteLibre } from '../../src/interface/etabli/brique';
import {
  choisir,
  molettesDeLaFlute,
  nombreDAccords,
  prendre,
  rangAuPas,
  rangChoisi,
  tendre,
} from '../../src/interface/etabli/sections/compose/chords/accords';
import { molette } from '../../src/interface/etabli/sections/compose/chords/longueur';
import { dessiner as dessinerLArc } from '../../src/interface/etabli/ecrans/arc';
import { motsDe } from '../../src/interface/etabli/toile';
import { Fine } from '../../src/interface/pupitre/ecrans/toile-hd.js';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { qualiteDuType, typeDeLaQualite, TYPES_DE_LA_FLUTE } from '../../src/interface/pupitre/pages';
import { Partition } from '../../src/interface/ecrans/pas/partition';
import { auMorceau, ecrireProjet, oreille, type Projet } from '../../src/modele';
import { morceauCompo } from './compo-morceau';

const [BASSE, MELODIE] = [1, 3] as const;
beforeEach(async () => {
  vi.stubGlobal('requestAnimationFrame', () => 1);
  await atelier.ouvrirImporte(morceauCompo());
  choisir(0);
});
afterEach(() => void vi.unstubAllGlobals());

const lu = (id: IdReglage, rang = rangChoisi()): number => atelier.valeur(auMorceau(id, rang));
const libre = (m: Molette | undefined): MoletteLibre => {
  if (m === undefined || !estLibre(m)) throw new Error('une molette à soi');
  return m;
};

describe('l’accord qu’on règle', () => {
  it('la corde : au repos la tonique, tirée à fond la dominante ; un glissé, une annulation', () => {
    const avant = ecrireProjet(atelier.projet);
    choisir(1);
    for (const q of [0.2, 0.6, 1]) tendre(q, 4301);
    const [tendu] = [oreille.lesAccords(atelier.projet)[1]];
    expect(tendu?.tension).toBeCloseTo(Math.max(...oreille.accordsDuTon(atelier.projet).map((a) => a.tension)), 5);
    tendre(0, 4301);
    expect(oreille.lesAccords(atelier.projet)[1]).toMatchObject({ tension: 0, fondamentale: lu('morceau.tonique', 0) });
    // Les autres n'ont pas bougé, et tout revient d'un coup.
    atelier.annuler();
    expect(ecrireProjet(atelier.projet)).toBe(avant);
  });

  it('les pistes qui suivent les accords jouent celui-là', () => {
    const notesDeLaBasse = (p: Projet): number => {
      const piste = p.pistes[BASSE];
      if (piste === undefined) throw new Error('la basse');
      const q = new Partition(p.morceau, piste, BASSE);
      const k = [...Array(q.longueur).keys()].find((x) => q.joue(x)) ?? 0;
      return (q.notes(k).notes[0] ?? 0) % 12;
    };
    const degre = notesDeLaBasse(atelier.projet) - lu('accord.fondamentale', 0);
    tendre(1, 4302);
    expect((((notesDeLaBasse(atelier.projet) - lu('accord.fondamentale', 0) - degre) % 12) + 12) % 12).toBe(0);
  });

  it('celui que l’app essaierait se prend, et s’annule', () => {
    let pris = 0;
    for (let i = 0; i < nombreDAccords(atelier.projet); i++) {
      const x = oreille.accordQuiIraitMieux(atelier.projet, i);
      if (x === null) continue;
      pris++;
      const avant = ecrireProjet(atelier.projet);
      choisir(i);
      prendre();
      expect(oreille.lesAccords(atelier.projet)[i]?.nom).toBe(x.mot);
      atelier.annuler();
      expect(ecrireProjet(atelier.projet)).toBe(avant);
    }
    if (pris === 0) {
      prendre();
      expect(rangChoisi()).toBe(0);
    }
  });

  it('la flûte règle le même que l’arc ; tourner TYPE passe par les douze du dessin', () => {
    const [quel, fondamentale, type, renversement] = molettesDeLaFlute().map(libre);
    quel?.tourner(1, 1);
    expect(rangChoisi()).toBe(1);
    const f = lu('accord.fondamentale');
    fondamentale?.tourner(f === 0 ? 1 : -1, 2);
    expect(lu('accord.fondamentale')).toBe(f === 0 ? 1 : f - 1);
    renversement?.toucher?.(false, 3);
    expect(lu('accord.renversement')).toBeGreaterThanOrEqual(0);
    atelier.regler(auMorceau('accord.qualite', 1), 0);
    const vus = [0];
    for (let i = 0; i < TYPES_DE_LA_FLUTE + 2; i++) {
      type?.tourner(1, 10 + i);
      const t = typeDeLaQualite(lu('accord.qualite'));
      if (t !== vus.at(-1)) vus.push(t);
    }
    expect(vus).toEqual([...Array(TYPES_DE_LA_FLUTE).keys()]);
    for (let t = 0; t < TYPES_DE_LA_FLUTE; t++) expect(typeDeLaQualite(qualiteDuType(t))).toBe(t);
    quel?.tourner(-99, 99);
    expect(rangChoisi()).toBe(0);
  });

  it('à l’arc, tout nom d’accord tient dans sa colonne, les plus longs compris', () => {
    /** Une toile qui n'écrit rien, et retient les mots. */
    class Muette extends Fine {
      protected override _ligne(): void {}
      protected override _grain(): void {}
      protected override _pave(): void {}
      protected override _cache(): void {}
      protected override _voile(): void {}
      protected override _fenetre(): void {}
    }
    const lettres = reglage('accord.fondamentale').choix;
    for (const qualite of reglage('accord.qualite').choix) {
      const noms = [0, 4, 6, 10].map((f) => `${lettres[f] ?? ''}${qualite === 'maj' ? '' : qualite}`);
      const T = new Muette();
      dessinerLArc(T, { accords: noms, tensions: [0, 0, 0, 0], choisi: 0, joue: -1 });
      const ligne = motsDe(T).filter((t) => t.y > 43);
      expect(ligne).toHaveLength(4);
      ligne.forEach((t, i) =>
        expect(t.x + t.l, `${t.s}, avant ${noms[i + 1] ?? ''}`).toBeLessThanOrEqual((ligne[i + 1]?.x ?? 128) + 1),
      );
    }
  });

  it('celui qui joue, d’après la durée de chacun', () => {
    const p = atelier.projet;
    const durees = Array.from(
      { length: nombreDAccords(p) },
      (_, k) => 4 * atelier.valeur(auMorceau('accord.duree', k)),
    );
    const total = durees.reduce((s, x) => s + x, 0);
    let debut = 0;
    durees.forEach((d, k) => {
      for (const pas of [debut, debut + d - 0.01, debut + total]) expect(rangAuPas(p, pas)).toBe(k);
      debut += d;
    });
  });
});

describe('la longueur du motif', () => {
  it('la toucher va à la mesure d’après ; ce qu’il gagne redit ce qu’on entendait ; la retourner rend tout', () => {
    atelier.choisirPiste(MELODIE);
    atelier.regler({ tranche: MELODIE, rang: 0, id: 'motif.longueur' }, 16);
    const avant = ecrireProjet(atelier.projet);
    const m = molette();
    const longueur = (): number => atelier.valeur({ tranche: MELODIE, rang: 0, id: 'motif.longueur' });
    const pas = (): readonly unknown[] => atelier.projet.pistes[MELODIE]?.pas ?? [];
    m.toucher?.(false, 1);
    expect(longueur()).toBe(32);
    expect(pas().slice(16, 32)).toEqual(pas().slice(0, 16));
    for (const l of [48, 64, 16]) {
      m.toucher?.(false, l);
      expect(longueur()).toBe(l);
    }
    for (let i = 0; i < 4; i++) atelier.annuler();
    expect(ecrireProjet(atelier.projet)).toBe(avant);
    // Un glissé, aller et retour : le motif d'avant, aux mêmes octets.
    for (const crans of [5, 9, -14]) m.tourner(crans, 77);
    expect(longueur()).toBe(16);
    expect(ecrireProjet(atelier.projet)).toBe(avant);
    // Jusqu'où cet écran la mène (S730 : le motif, lui, va à 128).
    for (const crans of [99, 99]) m.tourner(crans, 78);
    expect(longueur()).toBe(64);
  });
});
