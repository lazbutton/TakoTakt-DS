// MIX et LIVE plus lisibles (S810), sans écran : les noms de colonne en entier, les crêtes et le point rouge, « 3/16 » à la
// place des mesures de la scène qui joue, et la scène qui vient, dite en grand. Ce qui se dessine est relevé par les mots :
// les traits ne sont pas faits. Devant la fenêtre : essais/app/compose-mix-live.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { MsgDeroule, MsgPosition } from '../../src/gen/protocole';
import { nomEnEntier } from '../../src/interface/bureau/mix/colonnes';
import { mix } from '../../src/interface/bureau/mix/etat.svelte';
import { attentes, ceQuiVient, leNom, noms, sousCeQuiVient } from '../../src/interface/bureau/live/scenes';
import type { Contexte } from '../../src/interface/bureau/page';
import { largeurMot } from '../../src/interface/bureau/traits';
import { atelier } from '../../src/interface/etat/atelier.svelte';

const ecrits = vi.hoisted(() => [] as string[]);
/** Les traits d'ambre posés : d'où à où, et leur hauteur. */
const ambres = vi.hoisted(() => [] as number[][]);
vi.mock('../../src/interface/bureau/mouvement', async (vrais) => ({
  ...(await vrais<Record<string, unknown>>()),
  ambre: (_: unknown, x1: number, x2: number, y: number) => void ambres.push([x1, x2, y]),
}));
vi.mock('../../src/interface/bureau/traits', async (vrais) => {
  const tout = await vrais<Record<string, unknown>>();
  const rien = (): void => undefined;
  const dit = (_: unknown, __: number, ___: number, s: string): number => (ecrits.push(s), 0);
  return {
    ...tout,
    mot: dit,
    lib: dit,
    nombre: dit,
    barre: dit,
    sous: rien,
    trait: rien,
    grain: rien,
    rond: rien,
    champ: rien,
    plus: rien,
    chevron: rien,
    bouton: rien,
    choix: rien,
  };
});

const X = { E: {}, cible: () => undefined, joue: true } as unknown as Contexte;
const lus = (faire: () => void): string[] => {
  ecrits.length = 0;
  faire();
  return [...ecrits];
};

const POSITION: MsgPosition = {
  type: 'position',
  lecture: 1,
  mesure: 18,
  temps: 0,
  pas: 0,
  pas_morceau: 288,
  accord: 0,
  scene: 0,
  scene_suivante: 255,
  mesure_scene: 2,
  tempo: 124,
};
const DEROULE: MsgDeroule = {
  type: 'deroule',
  lecture: 1,
  fini: 0,
  scene: 0,
  mesure: 2,
  mesures: 16,
  pas_scene: 40,
  suivante: 1,
  demandee: 0,
  reste: 14,
};
const jouer = (deroule: Partial<MsgDeroule>, position: Partial<MsgPosition> = {}): void => {
  atelier.magasin.position = { ...POSITION, ...position };
  atelier.deroule = { ...DEROULE, ...deroule };
};
beforeEach(() => jouer({}));
afterEach(() => {
  atelier.magasin.position = null;
  atelier.deroule = null;
});

describe('un nom de colonne', () => {
  const LARGE = 48;
  const NOMS = [
    'WARM PAD',
    'MAMMOTH BASS',
    'WARM',
    'BREAKDOWN',
    'SUPER LONG BASS SOUND 24',
    'ABCDEFGHIJKLMNOPQRSTUVWX',
    'A B C',
  ];
  it('est entier : jamais une lettre de moins, sur deux lignes au plus, qui tiennent dans la colonne', () => {
    for (const nom of NOMS) {
      const { lignes, z } = nomEnEntier(nom, LARGE);
      expect(lignes.length, nom).toBeLessThanOrEqual(2);
      expect(lignes.join('').replaceAll(' ', ''), nom).toBe(nom.replaceAll(' ', ''));
      for (const l of lignes) expect(largeurMot(l, z), `${nom} : ${l}`).toBeLessThanOrEqual(LARGE + 1e-9);
      expect(z, nom).toBeLessThanOrEqual(1.5);
    }
  });
  it('tient aussi en tête d’une colonne de LIVE et sous le pavé, à la plus petite fenêtre', () => {
    // 46 et 54 unités de colonne, moins l'air entre deux voisins.
    for (const [l, grand] of [
      [38, 1.5],
      [46, 1.35],
    ] as const)
      // prettier-ignore
      for (const nom of NOMS) {
        const { lignes, z } = nomEnEntier(nom, l, grand);
        expect(lignes.join('').replaceAll(' ', ''), nom).toBe(nom.replaceAll(' ', ''));
        for (const x of lignes) expect(largeurMot(x, z), `${nom} : ${x}`).toBeLessThanOrEqual(l + 1e-9);
        expect(z, nom).toBeLessThanOrEqual(grand);
      }
    expect(nomEnEntier('WARM WIDE CHORDS', 38).lignes).toEqual(['WARM WIDE', 'CHORDS']);
    // Un mot seul ne se casse pas en deux pour quelques unités : sa lettre rétrécit.
    for (const nom of ['SUBWOOFER', 'BREAKDOWN']) expect(nomEnEntier(nom, 38).lignes).toEqual([nom]);
  });

  it('tient sur une ligne quand il le peut, et se coupe entre deux mots', () => {
    expect(nomEnEntier('WARM', LARGE)).toEqual({ lignes: ['WARM'], z: 1.5 });
    expect(nomEnEntier('WARM PAD', LARGE).lignes).toEqual(['WARM', 'PAD']);
    // Un seul mot trop large : la lettre rétrécit plutôt que de le couper.
    expect(nomEnEntier('BREAKDOWN', LARGE).lignes).toEqual(['BREAKDOWN']);
  });
});

describe('les crêtes et le point rouge', () => {
  const voie = (db: number): { crete_g: number; crete_d: number; rms_g: number; rms_d: number } => ({
    crete_g: db,
    crete_d: db - 3,
    rms_g: db,
    rms_d: db,
  });
  const niveaux = (db: number[], vraie = -10): void =>
    mix.entendre({ type: 'niveaux', tranches: db.map(voie), futs: [], intensite: -20, intensite_morceau: -20, vraie_crete: vraie }); // prettier-ignore
  const huit = (un: number, sortie: number): number[] => [un, -30, -30, -30, -30, -30, -30, sortie];

  it('la plus haute reste, même quand le niveau redescend ; la lecture qui repart l’oublie', () => {
    mix.entendre({ ...POSITION, lecture: 0 });
    mix.entendre(POSITION);
    niveaux(huit(-6, -8));
    niveaux(huit(-40, -50));
    expect([mix.cretes[0], mix.cretes[7]]).toEqual([-6, -8]);
    mix.entendre({ type: 'niveaux_suite', premiere: 8, tranches: [voie(-12)] });
    expect(mix.cretes[8]).toBe(-12);
    mix.entendre({ ...POSITION, lecture: 0 });
    expect(mix.cretes[0]).toBe(-6);
    mix.entendre(POSITION);
    expect(mix.cretes[0]).toBeUndefined();
  });

  it('seul ce qui sort sature ; le point reste jusqu’au clic, et ne se rallume que pour plus', () => {
    mix.acquitter();
    mix.entendre({ ...POSITION, lecture: 0 });
    mix.entendre(POSITION);
    niveaux([6, -30, -30, -30, -30, -30, -30, -1], -0.5);
    expect(mix.sature).toBe(false);
    niveaux(huit(-30, -0.5), 0.4);
    expect(mix.sature).toBe(true);
    niveaux(huit(-30, -20), 0.4);
    expect(mix.sature).toBe(true);
    mix.acquitter();
    // La même crête, redite : elle a déjà été vue.
    niveaux(huit(-30, -20), 0.4);
    expect(mix.sature).toBe(false);
    niveaux(huit(-30, -20), 1.2);
    expect(mix.sature).toBe(true);
    mix.acquitter();
    // Un échantillon au-dessus de la pleine échelle.
    niveaux(huit(-30, 0.1), 1.2);
    expect(mix.sature).toBe(true);
    // La lecture repart : le point attend toujours le clic.
    mix.entendre({ ...POSITION, lecture: 0 });
    mix.entendre(POSITION);
    expect(mix.sature).toBe(true);
    mix.acquitter();
    expect(mix.sature).toBe(false);
  });
});

describe('la scène qui joue et celle qui vient', () => {
  const desNoms = (): string[] => lus(() => noms(X, 92, 264));
  const ceQui = (): string[] => lus(() => ceQuiVient(X, 480, 22));

  it('le nom reste entier à côté de tous les comptes, et les deux cibles s’arrêtent avant le nombre', () => {
    const NOMS = ['BREAKDOWN', 'MAMMOTH 8', 'INTRO'];
    const NOMBRES = ['8', '64', '1/4', ...Array.from({ length: 64 }, (_, i) => [`${i + 1}/16`, `${i + 1}/64`]).flat()];
    for (const nom of NOMS)
      for (const nombre of NOMBRES) {
        const { dit, long, duree } = leNom(nom, nombre);
        const debut = 82 - largeurMot(nombre, 1.35);
        expect(dit, `${nom}, ${nombre}`).toBe(nom);
        // La cible de la scène finit où commence celle de la durée, une unité en dedans : après le nom, avant le nombre.
        expect(long).toBeLessThan(duree - 2.2);
        expect(duree).toBeLessThan(debut - 2.2);
        expect(debut - long).toBeGreaterThan(7.3);
      }
  });

  it('« 3/16 » à la place de ses mesures : le compte est celui du moteur', () => {
    expect(desNoms()).toContain('3/16');
    jouer({ mesure: 15 });
    expect(desNoms()).toContain('16/16');
    // La boucle venue de COMPO : la mesure dans la scène, telle que le moteur la dit.
    atelier.deroule = null;
    atelier.magasin.position = { ...POSITION, mesure_scene: 5 };
    expect(desNoms().some((s) => /^6\/\d+$/.test(s))).toBe(true);
    // À l'arrêt, plus que les nombres de mesures.
    atelier.magasin.position = { ...POSITION, lecture: 0 };
    expect(desNoms().some((s) => s.includes('/'))).toBe(false);
  });

  it('la suivante du morceau, en grand, et dans combien', () => {
    jouer({ suivante: 0, reste: 2 });
    expect(ceQui()).toEqual([expect.stringMatching(/ IN 2 BARS$/)]);
    jouer({ suivante: 0, reste: 1 });
    expect(ceQui()).toEqual([expect.stringMatching(/ IN 1 BAR$/)]);
    // La fin du morceau : rien ne vient.
    jouer({ suivante: 255 });
    expect(ceQui()).toEqual([]);
    // À l'arrêt, rien n'attend.
    atelier.magasin.position = null;
    expect(ceQui()).toEqual([]);
  });

  it('celle qu’on a lancée passe devant la suivante', () => {
    jouer({ suivante: 0, reste: 3, demandee: 1 });
    expect(atelier.demandee).toBe(0);
    expect(ceQui()).toEqual([expect.stringMatching(/ IN 3 BARS$/)]);
  });

  it('ce qui attend est en ambre : sous l’annonce, sous le nom de la scène lancée ; rien sinon', () => {
    const poses = (faire: () => void): number[][] => {
      ambres.length = 0;
      faire();
      return [...ambres];
    };
    jouer({ suivante: 255 });
    expect(poses(() => sousCeQuiVient(X, 480))).toEqual([]);
    expect(poses(() => attentes(X, 480, 264))).toEqual([]);
    jouer({ suivante: 0, reste: 3, demandee: 1 });
    expect(poses(() => sousCeQuiVient(X, 480))).toHaveLength(1);
    // Sous le nom, à gauche ; les noms eux-mêmes n'en dessinent pas.
    expect(poses(() => attentes(X, 480, 264)).filter(([x1]) => x1 === 0)).toHaveLength(1);
    expect(poses(() => noms(X, 92, 264))).toEqual([]);
  });
});
