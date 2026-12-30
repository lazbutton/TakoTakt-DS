// Les accords de la nouvelle interface (S66), sans écran : l'harmonie écrite en toutes lettres, sept modes et douze
// toniques, contre ce que rend harmonie.ts ; ce que la boucle dit des mêmes accords ; les gestes de la progression ;
// et ce qu'un accord écouté laisse aux prises (rien).
import { describe, expect, it, vi } from 'vitest';

import { reglage } from '../../src/gen/registre';
import { notesDe } from '../../src/interface/etat/accords';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { nomDeLAccord } from '../../src/interface/etat/accords';
import { degreDe, GAMMES, type Gamme } from '../../src/interface/ecrans/morceau/gamme';
import { dureeTiree, mesuresDe, rangDuDepot } from '../../src/interface/modes/tiroirs/accords/palette/gestes';
import {
  accordsDe,
  avecCesNotes,
  CHOIX_DE_NOTES,
  dansLaGamme,
  empruntes,
  estDeLui,
  estLui,
  FONDAMENTALES,
  intervallesDe,
  NB_BLANCHES,
  NEUVIEME,
  nomDeLaGamme,
  notesDeLaQualite,
  notesProposees,
  notesQuiSonnent,
  paletteDe,
  parallele,
  premiereTouche,
  proposer,
  reglagesDe,
  SEPTIEME,
  suivant,
  touchesDepuis,
  TOUTES_LES_QUALITES,
  TROIS,
  type AccordPropose,
} from '../../src/interface/modes/tiroirs/accords/palette/harmonie';
import { ecouter } from '../../src/interface/modes/tiroirs/accords/palette/ecoute';
import { appliquer } from '../../src/modele';
import { morceau } from './morceau';

const NOMS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const QUALITES = reglage('accord.qualite').choix;
const q = (nom: string): number => QUALITES.indexOf(nom);
const gamme = (tonique: number, mode: number): Gamme => ({ tonique, mode, demiTons: GAMMES[mode] ?? [] });
const B_MAJEUR = gamme(11, 0);

// L'harmonie des huit modes, écrite à la main, au rang de morceau.mode. Chaque accord : ses demi-tons depuis la
// tonique, sa qualité, son degré (compté sur la gamme majeure, en minuscules si sa tierce est mineure).
type Ligne = readonly [demiTons: number, qualite: string, degre: string];
const TRIADES: readonly (readonly Ligne[])[] = [
  // prettier-ignore
  [[0, 'maj', 'I'], [2, 'm', 'ii'], [4, 'm', 'iii'], [5, 'maj', 'IV'], [7, 'maj', 'V'], [9, 'm', 'vi'], [11, 'dim', 'vii']],
  // prettier-ignore
  [[0, 'm', 'i'], [2, 'dim', 'ii'], [3, 'maj', 'bIII'], [5, 'm', 'iv'], [7, 'm', 'v'], [8, 'maj', 'bVI'], [10, 'maj', 'bVII']],
  // prettier-ignore
  [[0, 'm', 'i'], [2, 'm', 'ii'], [3, 'maj', 'bIII'], [5, 'maj', 'IV'], [7, 'm', 'v'], [9, 'dim', 'vi'], [10, 'maj', 'bVII']],
  // prettier-ignore
  [[0, 'm', 'i'], [1, 'maj', 'bII'], [3, 'maj', 'bIII'], [5, 'm', 'iv'], [7, 'dim', 'v'], [8, 'maj', 'bVI'], [10, 'm', 'bvii']],
  // prettier-ignore
  [[0, 'maj', 'I'], [2, 'maj', 'II'], [4, 'm', 'iii'], [6, 'dim', '#iv'], [7, 'maj', 'V'], [9, 'm', 'vi'], [11, 'm', 'vii']],
  // prettier-ignore
  [[0, 'maj', 'I'], [2, 'm', 'ii'], [4, 'dim', 'iii'], [5, 'maj', 'IV'], [7, 'm', 'v'], [9, 'm', 'vi'], [10, 'maj', 'bVII']],
  // prettier-ignore
  [[0, 'm', 'i'], [2, 'dim', 'ii'], [3, 'aug', 'bIII'], [5, 'm', 'iv'], [7, 'maj', 'V'], [8, 'maj', 'bVI'], [11, 'dim', 'vii']],
  // prettier-ignore
  [[0, 'maj', 'I'], [1, 'maj', 'bII'], [4, 'dim', 'iii'], [5, 'm', 'iv'], [7, 'dim', 'v'], [8, 'aug', 'bVI'], [10, 'm', 'bvii']],
];
/** Les septièmes. Le mineur harmonique n'a pas celle de son troisième degré au registre : l'accord augmenté reste. Le
 * phrygien dominant est le même, lu depuis son cinquième degré : c'est son sixième. */
const SEPTIEMES = [
  ['maj7', 'm7', 'm7', 'maj7', '7', 'm7', 'm7b5'],
  ['m7', 'm7b5', 'maj7', 'm7', 'm7', 'maj7', '7'],
  ['m7', 'm7', 'maj7', '7', 'm7', 'm7b5', 'maj7'],
  ['m7', 'maj7', '7', 'm7', 'm7b5', 'maj7', 'm7'],
  ['maj7', '7', 'm7', 'm7b5', 'maj7', 'm7', 'm7'],
  ['7', 'm7', 'm7b5', 'maj7', 'm7', 'm7', 'maj7'],
  ['mMaj7', 'm7b5', 'aug', 'm7', '7', 'maj7', 'dim7'],
  ['7', 'maj7', 'dim7', 'mMaj7', 'm7b5', 'aug', 'm7'],
];
/** Les neuvièmes, là où elles sont dans la gamme ; ailleurs, la septième. */
const NEUVIEMES = [
  ['maj9', 'm9', 'm7', 'maj9', '9', 'm9', 'm7b5'],
  ['m9', 'm7b5', 'maj9', 'm9', 'm7', 'maj9', '9'],
  ['m9', 'm7', 'maj9', '9', 'm9', 'm7b5', 'maj9'],
  ['m7', 'maj9', '9', 'm9', 'm7b5', 'maj9', 'm9'],
  ['maj9', '9', 'm9', 'm7b5', 'maj9', 'm9', 'm7'],
  ['9', 'm9', 'm7b5', 'maj9', 'm9', 'm7', 'maj9'],
  ['mMaj7', 'm7b5', 'aug', 'm9', '7', 'maj7', 'dim7'],
  ['7', 'maj7', 'dim7', 'mMaj7', 'm7b5', 'aug', 'm9'],
];
const enNom = (fondamentale: number, qualite: string): string =>
  `${NOMS[fondamentale % 12] ?? ''}${qualite === 'maj' ? '' : qualite}`;
const dit = (accords: readonly AccordPropose[]): string[] => accords.map((a) => `${a.degre} ${a.nom}`);

describe('les accords de la tonalité', () => {
  const modes = reglage('morceau.mode').choix.map((nom, mode) => [nom, mode] as const);

  it.each(modes)('%s, sur les douze toniques : ses sept accords, leurs noms, leurs degrés', (_, mode) => {
    const lignes = TRIADES[mode] ?? [];
    expect(lignes.length).toBe(7);
    for (let tonique = 0; tonique < 12; tonique++) {
      const g = gamme(tonique, mode);
      const attendus = (qualites: readonly string[]): string[] =>
        lignes.map(([d, , degre], i) => `${degre} ${enNom(tonique + d, qualites[i] ?? '')}`);
      const ou = nomDeLaGamme(g);
      expect(dit(accordsDe(g, TROIS)), ou).toEqual(attendus(lignes.map(([, qualite]) => qualite)));
      expect(dit(accordsDe(g, SEPTIEME)), ou).toEqual(attendus(SEPTIEMES[mode] ?? []));
      expect(dit(accordsDe(g, NEUVIEME)), ou).toEqual(attendus(NEUVIEMES[mode] ?? []));
    }
  });

  it('ce qui est proposé reste dans la gamme, quoi qu’on demande ; rien d’emprunté n’y est déjà', () => {
    for (let mode = 0; mode < GAMMES.length; mode++) {
      for (let tonique = 0; tonique < 12; tonique++) {
        const g = gamme(tonique, mode);
        for (const notes of CHOIX_DE_NOTES) {
          const siens = accordsDe(g, notes);
          expect(siens.length).toBe(7);
          for (const a of siens) expect(dansLaGamme(g, a.fondamentale, a.qualite), `${a.nom} en ${mode}`).toBe(true);
          for (const a of empruntes(g, notes)) {
            expect(dansLaGamme(g, a.fondamentale, a.qualite), a.nom).toBe(false);
            expect(dansLaGamme(parallele(g), a.fondamentale, a.qualite), a.nom).toBe(true);
          }
        }
      }
    }
  });

  it('en B majeur : ceux de la planche, avec leurs notes', () => {
    const p = paletteDe(morceau(), reglagesDe(11, q('m7')));
    expect(p.tonalite.map((a) => [a.degre, a.nom, a.notes])).toEqual([
      ['I', 'Bmaj7', 'B D# F# A#'],
      ['ii', 'C#m7', 'C# E G# B'],
      ['iii', 'D#m7', 'D# F# A# C#'],
      ['IV', 'Emaj7', 'E G# B D#'],
      ['V', 'F#7', 'F# A# C# E'],
      ['vi', 'G#m7', 'G# B D# F#'],
      ['vii', 'A#m7b5', 'A# C# E G#'],
    ]);
    expect(p.empruntes.map((a) => [a.degre, a.nom, a.notes])).toEqual([
      ['i', 'Bm7', 'B D F# A'],
      ['ii', 'C#m7b5', 'C# E G B'],
      ['bIII', 'Dmaj7', 'D F# A C#'],
      ['iv', 'Em7', 'E G B D'],
      ['v', 'F#m7', 'F# A C# E'],
      ['bVI', 'Gmaj7', 'G B D F#'],
      ['bVII', 'A7', 'A C# E G'],
    ]);
    expect(nomDeLaGamme(p.gamme)).toBe('B major');
    expect(nomDeLaGamme(parallele(p.gamme))).toBe('B minor');
  });

  it('le mode parallèle : le mineur d’un mode majeur, le majeur d’un mineur ; un accord des deux ne s’emprunte pas', () => {
    expect(GAMMES.map((_, m) => parallele(gamme(0, m)).mode)).toEqual([1, 0, 0, 0, 1, 1, 0, 1]);
    // En D dorien, Em7 est déjà là : D majeur ne le prête pas.
    expect(empruntes(gamme(2, 2), SEPTIEME).map((a) => a.nom)).toEqual([
      'Dmaj7',
      'F#m7',
      'Gmaj7',
      'A7',
      'Bm7',
      'C#m7b5',
    ]);
  });

  it('le morceau dit le même nom et le même degré pour chaque accord proposé', () => {
    const depart = morceau();
    const regler = (id: 'morceau.tonique' | 'morceau.mode', valeur: number) =>
      ({ op: 'regler', adresse: { tranche: 255, rang: 0, id }, valeur }) as const;
    for (let mode = 0; mode < GAMMES.length; mode++) {
      for (let tonique = 0; tonique < 12; tonique++) {
        const g = gamme(tonique, mode);
        const enPlace = appliquer(
          appliquer(depart, regler('morceau.tonique', tonique)).projet,
          regler('morceau.mode', mode),
        );
        for (const notes of CHOIX_DE_NOTES) {
          for (const a of [...accordsDe(g, notes), ...empruntes(g, notes)]) {
            const p = appliquer(enPlace.projet, {
              op: 'ensemble',
              nom: 'accord',
              operations: [
                { op: 'regler', adresse: { tranche: 255, rang: 0, id: 'accord.fondamentale' }, valeur: a.fondamentale },
                { op: 'regler', adresse: { tranche: 255, rang: 0, id: 'accord.qualite' }, valeur: a.qualite },
              ],
            }).projet;
            const premier = p.morceau.accords[0] ?? {};
            expect(`${degreDe(tonique, premier)} ${nomDeLAccord(premier)}`).toBe(`${a.degre} ${a.nom}`);
          }
        }
      }
    }
  });
});

describe('ce que devient un accord', () => {
  const notes = (g: Gamme, fondamentale: string, qualite: string): (string | null)[] =>
    CHOIX_DE_NOTES.map((n) => {
      const r = avecCesNotes(g, reglagesDe(NOMS.indexOf(fondamentale), q(qualite)), n);
      return r === null ? null : (QUALITES[r] ?? '');
    });

  it('avec plus ou moins de notes : celles de la tonalité, sinon du mode parallèle, sinon de sa famille', () => {
    expect(notes(B_MAJEUR, 'B', 'maj7')).toEqual(['maj', 'maj7', 'maj9', 'sus4']);
    expect(notes(B_MAJEUR, 'F#', 'maj')).toEqual(['maj', '7', '9', 'sus4']);
    // Le troisième degré n'a pas de neuvième dans la gamme ; le septième, ni neuvième ni quarte suspendue.
    expect(notes(B_MAJEUR, 'D#', 'm7')).toEqual(['m', 'm7', null, 'sus4']);
    expect(notes(B_MAJEUR, 'A#', 'dim')).toEqual(['dim', 'm7b5', null, null]);
    // La quarte de E n'est pas dans la gamme : la seconde, si.
    expect(notes(B_MAJEUR, 'E', 'maj7')).toEqual(['maj', 'maj7', 'maj9', 'sus2']);
    // Emprunté à B mineur, il en garde les notes.
    expect(notes(B_MAJEUR, 'A', 'maj')).toEqual(['maj', '7', '9', 'sus4']);
    expect(notes(B_MAJEUR, 'D', 'maj')).toEqual(['maj', 'maj7', 'maj9', 'sus4']);
    // Ni de l'une ni de l'autre.
    expect(notes(B_MAJEUR, 'C', 'm')).toEqual(['m', 'm7', 'm9', 'sus4']);
    expect(notes(B_MAJEUR, 'C', '7')).toEqual(['maj', '7', '9', '7sus4']);
  });

  it('chaque qualité du registre est offerte une fois dans « Tous les accords », et garde la sienne', () => {
    expect(TOUTES_LES_QUALITES.flat().sort((a, b) => a - b)).toEqual(QUALITES.map((_, i) => i));
    for (const i of QUALITES.keys()) {
      const n = notesDeLaQualite(i);
      if (n !== null) expect(avecCesNotes(B_MAJEUR, reglagesDe(5, i), n)).toBe(i);
      else expect(['6', 'm6', '5']).toContain(QUALITES[i]);
      expect(intervallesDe(i)[0]).toBe(0);
      expect(notesProposees(reglagesDe(0, i))).toBe(n ?? SEPTIEME);
    }
    expect(FONDAMENTALES).toEqual(NOMS);
  });

  it('le reconnaître : lui-même, ou lui avec d’autres notes', () => {
    const dmaj7 = proposer(11, 2, q('maj7'));
    expect(estLui(dmaj7, reglagesDe(2, q('maj7')))).toBe(true);
    expect(estLui(dmaj7, reglagesDe(2, q('maj')))).toBe(false);
    for (const x of ['maj', '7', '6', 'add9', 'maj9']) expect(estDeLui(dmaj7, reglagesDe(2, q(x))), x).toBe(true);
    for (const x of ['m', 'dim', 'aug', 'sus4', '5']) expect(estDeLui(dmaj7, reglagesDe(2, q(x))), x).toBe(false);
    expect(estDeLui(proposer(11, 1, q('m7')), reglagesDe(1, q('m7b5')))).toBe(false);
  });

  it('« + Accord » : depuis le premier degré, I V vi IV, puis V ; après un accord d’ailleurs, le premier', () => {
    const suite: string[] = [];
    let a = reglagesDe(11, q('maj'));
    for (let i = 0; i < 5; i++) {
      const s = suivant(B_MAJEUR, a);
      suite.push(s.nom);
      a = reglagesDe(s.fondamentale, s.qualite);
    }
    expect(suite).toEqual(['F#', 'G#m', 'E', 'F#', 'G#m']);
    expect(suivant(B_MAJEUR, reglagesDe(2, q('maj7'))).nom).toBe('Bmaj7');
    expect(suivant(B_MAJEUR, reglagesDe(11, q('sus4'))).nom).toBe('F#sus4');
  });
});

describe('le petit clavier', () => {
  it('montre toutes les notes d’un accord, à toute octave, partout où il y a la place', () => {
    for (let f = 0; f < 12; f++) {
      for (const qualite of QUALITES.keys()) {
        for (let renversement = 0; renversement < 4; renversement++) {
          for (let octave = -3; octave <= 3; octave++) {
            const n = notesDe({
              ...reglagesDe(f, qualite),
              'accord.renversement': renversement,
              'accord.octave': octave,
            });
            for (const tonique of [0, 1, 11]) {
              const { blanches, noires } = touchesDepuis(premiereTouche(tonique, n));
              expect(blanches.length).toBe(NB_BLANCHES);
              const la = [...blanches, ...noires.map((x) => x.note)];
              for (const x of n) expect(la, `${n.join(' ')} depuis ${blanches[0] ?? ''}`).toContain(x);
            }
          }
        }
      }
    }
  });

  it('l’accord y monte d’une octave sans que le clavier bouge, tant qu’il y tient', () => {
    const bm7 = (octave: number): number[] => notesDe({ ...reglagesDe(11, q('m7')), 'accord.octave': octave });
    expect(premiereTouche(11, bm7(0))).toBe(71);
    expect(premiereTouche(11, bm7(1))).toBe(71);
    expect(premiereTouche(11, bm7(-1))).toBe(59);
    // Une tonique noire : la blanche d'avant.
    expect(premiereTouche(1, notesDe(reglagesDe(1, q('m'))))).toBe(60);
  });

  it('les notes se disent dans l’ordre où elles sonnent', () => {
    expect(notesQuiSonnent({ ...reglagesDe(11, q('m7')), 'accord.renversement': 1 })).toBe('D F# A B');
  });
});

describe('les gestes de la progression', () => {
  it('un accord glissé tombe entre ses voisins', () => {
    const milieux = [100, 200, 300, 400];
    expect([90, 250, 310, 500].map((x) => rangDuDepot(milieux, 0, x))).toEqual([0, 1, 2, 3]);
    expect([10, 150, 390, 410].map((x) => rangDuDepot(milieux, 3, x))).toEqual([0, 1, 3, 3]);
  });
  it('un bord tiré : un temps tous les seize pixels, de un à seize', () => {
    expect([0, 7, 9, 64, -48, -400, 4000].map((dx) => dureeTiree(4, dx))).toEqual([4, 4, 5, 8, 1, 1, 16]);
  });
  it('les mesures d’un accord', () => {
    expect([0, 1, 2].map((r) => mesuresDe([8, 4, 4], r))).toEqual([
      { premiere: 1, derniere: 2 },
      { premiere: 3, derniere: 3 },
      { premiere: 4, derniere: 4 },
    ]);
    expect(mesuresDe([2, 2, 4], 1)).toEqual({ premiere: 1, derniere: 1 });
    expect(mesuresDe([2, 4], 1)).toEqual({ premiere: 1, derniere: 2 });
  });
});

it('écouter un accord pendant la lecture ne laisse rien à garder ; ce qu’on joue, si', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', () => 1);
  const pont = new FauxPont();
  const fins = [atelier.brancher(pont), magasin.brancher(pont)];
  try {
    pont.demarrer();
    await vi.advanceTimersByTimeAsync(100);
    /** Ce que le moteur redit de chaque note partie depuis : elle a sonné pendant la lecture. */
    const redire = (pas: number): void => {
      const notes = pont.envoyes.filter((m) => m.type === 'note');
      pont.lots.length = 0;
      pont.dire(notes.map((m) => ({ ...m, type: 'note_jouee', midi: 0, lecture: 1, pas_morceau: pas })));
    };
    const { prises, jeu } = atelier;
    jeu.jouer(3, 71, 90);
    await vi.advanceTimersByTimeAsync(100);
    redire(4);
    expect(prises.nombres).toEqual([0, 0, 0, 1, 0]);

    // Deux accords de suite, puis le silence : leurs notes et leurs fins reviennent, rien ne s'ajoute.
    ecouter({ 'accord.fondamentale': 0, 'accord.qualite': 0 });
    await vi.advanceTimersByTimeAsync(100);
    redire(5);
    ecouter({ 'accord.fondamentale': 0, 'accord.qualite': 0 });
    await vi.advanceTimersByTimeAsync(2000);
    expect(pont.envoyes.filter((m) => m.type === 'note' && m.velocite === 0).length).toBeGreaterThan(3);
    redire(6);
    expect(prises.nombres).toEqual([0, 0, 0, 1, 0]);

    // La même note, jouée pour de bon ensuite, se garde.
    jeu.jouer(0, 60, 80);
    await vi.advanceTimersByTimeAsync(100);
    redire(7);
    expect(prises.nombres).toEqual([1, 0, 0, 1, 0]);
  } finally {
    for (const fin of fins) fin();
    atelier.prises.recommencer();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
