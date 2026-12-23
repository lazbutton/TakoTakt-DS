// Planche grille/Apc, ligne par ligne : ce que devient chaque bouton avec Shift, les trois vues des pads, et l'APC seule.
import { describe, expect, it } from 'vitest';

import { BLANC_APC, niveau, SESSION, TEINTES_APC } from '../apc';
import type { Action, Image } from '../index';
import { apc, avecShift, DONNEES, grillesDesMaquettes, numeroDuPad, PetiteApp, PISTE } from './maquettes';

const REPRENDRE: Action[] = [
  { faire: 'envoyer', appareil: 'apc', octets: SESSION },
  { faire: 'rallumer', appareil: 'apc' },
];
const LUMIERE = 0.75;

/** Un pad attendu, d'après la planche : la teinte d'une colonne et sa force ; null : éteint. */
type Attendu = readonly [teinte: number, force: number] | null;

/** Compare les 64 pads à une planche écrite de haut en bas. */
function comparer(app: PetiteApp, planche: readonly (readonly Attendu[])[]): void {
  planche.forEach((rangee, r) => {
    rangee.forEach((p, c) => {
      const n = numeroDuPad(r, c);
      const attendu = p === null ? [0x90, n, 0] : [0x90 + niveau(p[1], LUMIERE), n, p[0]];
      expect(app.lumiere('apc', `pad ${n}`), `rangée ${r + 1}, colonne ${c + 1}`).toEqual(attendu);
    });
  });
}
const allumes = (app: PetiteApp, ou: 'droite' | 'bas'): number[] =>
  app.lumieres('apc').flatMap((l) => (l.cle.startsWith(ou) && l.octets[2] !== 0 ? [Number(l.cle.split(' ')[1])] : []));

/** pads_pas de maquettes_grille_manettes.py. */
function padsPas(piste: number, page: number): Attendu[][] {
  const g = grillesDesMaquettes()[piste];
  const m: Attendu[][] = Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => null));
  if (g === undefined) return m;
  const haut = g.rangees === 4 ? 2 : 1;
  const bas = 8 - g.rangees * haut;
  for (const n of g.notes) {
    for (let q = 0; q < n.duree; q++) {
      const p = n.pas + q - page * 8;
      for (let h = 0; h < haut && p >= 0 && p < 8; h++) {
        const rangee = m[bas + (g.rangees - 1 - n.rangee) * haut + h];
        if (rangee !== undefined) rangee[p] = [TEINTES_APC[piste] ?? 0, q === 0 ? n.force : 0.42];
      }
    }
  }
  return m;
}

describe('Apc · Trois vues pour les pads', () => {
  it('Scènes : une rangée par scène, une colonne par piste. Un pad : la piste joue, ou non.', () => {
    const app = new PetiteApp(undefined, { lieu: 'jouer' });
    comparer(
      app,
      Array.from({ length: 8 }, (_, k) =>
        DONNEES.colonnes.map((nom, c) =>
          DONNEES.scenes[k]?.jouent[nom] === 1 ? [TEINTES_APC[c] ?? 0, k === 2 ? 1 : 0.5] : null,
        ),
      ),
    );
    expect(allumes(app, 'droite')).toEqual([2]);
    expect(allumes(app, 'bas')).toEqual([PISTE.melodie]);
    const jouer = (): Action | undefined => app.recevoir(apc.pad(0, 0), apc.leverPad(0, 0))[0];
    expect(jouer()).toMatchObject({ faire: 'regler', adresse: { rang: 0, id: 'scene.accords' }, valeur: 0 });
    expect(jouer()).toMatchObject({ faire: 'regler', adresse: { rang: 0, id: 'scene.accords' }, valeur: 1 });
    // Une scène qui n'existe pas encore : ni lumière, ni action.
    expect(app.recevoir(apc.pad(7, 0), apc.droite(7))).toEqual([]);
  });

  it('Pas : huit pas de la piste choisie. Un pad : poser ou retirer la note.', () => {
    for (let piste = 0; piste < 5; piste++) {
      const app = new PetiteApp(undefined, { colonne: piste });
      for (let page = 0; page < 8; page++) {
        app.montrer({ page });
        comparer(app, padsPas(piste, page));
        expect(allumes(app, 'droite')).toEqual([page]);
        expect(allumes(app, 'bas')).toEqual([piste]);
      }
    }
    const app = new PetiteApp(undefined, { colonne: PISTE.batterie });
    // Le Tom (sixième rangée), pas 1 : on le pose, il reste ; on le reprend et on le lâche, il s'en va.
    expect(app.recevoir(apc.pad(5, 0), apc.leverPad(5, 0))).toMatchObject([{ faire: 'poser', pas: 0, rangee: 2 }]);
    expect(app.recevoir(apc.pad(5, 0))).toEqual([]);
    expect(app.recevoir(apc.leverPad(5, 0))).toMatchObject([{ faire: 'retirer', pas: 0, rangee: 2 }]);
  });

  it('Pas : toucher la tenue d’une note, c’est toucher la note ; les rangées qui ne servent pas ne font rien.', () => {
    const app = new PetiteApp();
    expect(app.recevoir(apc.pad(3, 1), apc.leverPad(3, 1))).toMatchObject([{ faire: 'retirer', pas: 0, rangee: 4 }]);
    app.montrer({ colonne: PISTE.basse });
    expect(app.recevoir(apc.pad(0, 1), apc.pad(1, 1))).toEqual([]);
    expect(app.recevoir(apc.pad(2, 1))).toMatchObject([{ faire: 'poser', piste: PISTE.basse, pas: 1, rangee: 5 }]);
    // Un accord plaqué : deux rangées de pads par voix.
    app.montrer({ colonne: PISTE.accords });
    expect(app.recevoir(apc.pad(6, 4))).toMatchObject([{ faire: 'poser', piste: PISTE.accords, pas: 4, rangee: 0 }]);
  });

  it('Notes : sans clavier, la gamme sur les pads, une octave par rangée.', () => {
    const app = new PetiteApp(['apc']);
    app.recevoir(...avecShift(apc.droite(6)));
    const violet = TEINTES_APC[PISTE.melodie] ?? 0;
    const tenus = [
      [4, 2],
      [4, 6],
    ] as const;
    const l = tenus.flatMap(([r, c]) => app.recevoir(apc.pad(r, c)));
    comparer(
      app,
      Array.from({ length: 8 }, (_, r) =>
        Array.from({ length: 8 }, (_, c): Attendu => {
          if (tenus.some(([a, b]) => a === r && b === c)) return [BLANC_APC, 1];
          return [violet, c === 0 || c === 7 ? 1 : 0.38];
        }),
      ),
    );
    expect(allumes(app, 'droite')).toEqual([]);
    expect(allumes(app, 'bas')).toEqual([PISTE.melodie]);
    // B majeur : la troisième note est D#, la septième A#.
    expect(l.map((a) => (a.faire === 'note' ? a.note % 12 : -1))).toEqual([3, 10]);
    expect(app.recevoir(...tenus.map(([r, c]) => apc.leverPad(r, c)))).toEqual(l.map((a) => ({ ...a, velocite: 0 })));
  });
});

describe('Apc · deux doigts', () => {
  it('Pas : sur deux voix du même accord, on le pose sans le retirer', () => {
    const app = new PetiteApp(undefined, { colonne: PISTE.accords });
    app.recevoir(apc.pad(6, 4));
    // L'accord entier est là : l'app en a posé les quatre voix.
    app.montrer({
      grilles: app.image.grilles.map((g, k) =>
        k === 0 ? { ...g, notes: [0, 1, 2, 3].map((rangee) => ({ pas: 4, rangee, duree: 1, force: 1 })) } : g,
      ),
    });
    expect(app.recevoir(apc.pad(2, 4), apc.leverPad(2, 4), apc.leverPad(6, 4))).toEqual([]);
  });
  it('Notes : la même note sur deux pads ne se tait qu’au dernier doigt', () => {
    const app = new PetiteApp(['apc']);
    app.recevoir(...avecShift(apc.droite(6)));
    app.recevoir(apc.pad(4, 7), apc.pad(3, 0));
    expect(app.recevoir(apc.leverPad(4, 7))).toEqual([]);
    expect(app.recevoir(apc.leverPad(3, 0))).toMatchObject([{ faire: 'note', velocite: 0 }]);
  });
});

describe('Apc · Shift tenu', () => {
  const shift = (bouton: Parameters<typeof avecShift>[0], image: Partial<Image> = {}): readonly Action[] =>
    new PetiteApp(undefined, image).recevoir(...avecShift(bouton));

  it('Scènes · CLIP STOP', () => {
    expect(shift(apc.droite(0))).toEqual([{ faire: 'aller', lieu: 'jouer' }]);
    expect(shift(apc.droite(0), { lieu: 'jouer' })).toEqual([]);
  });
  it('Isoler · SOLO', () => {
    expect(shift(apc.droite(1))).toMatchObject([
      { faire: 'regler', adresse: { tranche: PISTE.melodie, rang: 0, id: 'tranche.solo' }, valeur: 1 },
    ]);
    expect(shift(apc.droite(1), { colonne: 6 })).toEqual([{ faire: 'isoler_fut', fut: 1 }]);
  });
  it('Couper · MUTE', () => {
    expect(shift(apc.droite(2))).toMatchObject([
      { faire: 'regler', adresse: { tranche: PISTE.melodie, rang: 0, id: 'tranche.muet' }, valeur: 1 },
    ]);
    expect(shift(apc.droite(2), { colonne: 7 })).toMatchObject([
      { faire: 'regler', adresse: { tranche: PISTE.batterie, rang: 2, id: 'fut_jeu.muet' }, valeur: 1 },
    ]);
  });
  it('Garder ● · REC ARM', () => {
    expect(shift(apc.droite(3))).toEqual([{ faire: 'garder' }]);
  });
  it('libre · SELECT', () => {
    expect(shift(apc.droite(4))).toEqual([]);
  });
  it('Pas · DRUM', () => {
    expect(shift(apc.droite(5), { lieu: 'jouer' })).toEqual([{ faire: 'aller', lieu: 'composer' }, ...REPRENDRE]);
    expect(shift(apc.droite(5))).toEqual(REPRENDRE);
  });
  it('Notes · NOTE', () => {
    const app = new PetiteApp();
    expect(app.recevoir(...avecShift(apc.droite(6)))).toEqual(REPRENDRE);
    expect(app.etat.apc.notes).toBe(true);
    // On en sort par Pas, ou par Scènes.
    app.recevoir(...avecShift(apc.droite(5)));
    expect(app.etat.apc.notes).toBe(false);
  });
  it('Lire, arrêter · STOP ALL', () => {
    expect(shift(apc.droite(7))).toEqual([{ faire: 'arreter' }]);
    expect(shift(apc.droite(7), { lit: false })).toEqual([{ faire: 'lire' }]);
  });

  it('Volumes · VOLUME', () => {
    expect(shift(apc.bas(0))).toEqual([{ faire: 'banque', banque: 'volumes' }]);
  });
  it('Panos · PAN', () => {
    expect(shift(apc.bas(1))).toEqual([{ faire: 'banque', banque: 'panos' }]);
  });
  it('Envois · SEND', () => {
    const app = new PetiteApp();
    const envois = [1, 2, 3].flatMap(() => app.recevoir(...avecShift(apc.bas(2))));
    expect(envois.map((a) => (a.faire === 'banque' ? a.banque : ''))).toEqual(['echo', 'reverbe', 'echo']);
  });
  it('Macros · DEVICE', () => {
    expect(shift(apc.bas(3))).toEqual([{ faire: 'banque', banque: 'macros' }]);
  });
  it('Oct. + · ▲ et Oct. − · ▼', () => {
    expect(shift(apc.bas(4))).toEqual([{ faire: 'octave', piste: PISTE.melodie, sens: 1 }]);
    expect(shift(apc.bas(5))).toEqual([{ faire: 'octave', piste: PISTE.melodie, sens: -1 }]);
    // En vue Notes, c'est le clavier des pads qui monte, d'une octave au plus.
    const app = new PetiteApp(['apc']);
    app.recevoir(...avecShift(apc.droite(6)));
    const note = (): number => {
      const a = app.recevoir(apc.pad(4, 0), apc.leverPad(4, 0))[0];
      return a?.faire === 'note' ? a.note : NaN;
    };
    const depart = note();
    const suite = [4, 4, 5, 5, 5].map((k) => (app.recevoir(...avecShift(apc.bas(k))), note() - depart));
    expect(suite).toEqual([12, 12, 0, -12, -12]);
  });
  it('Page − · ◄ et Page + · ►', () => {
    expect(shift(apc.bas(7))).toEqual([{ faire: 'page', page: 1 }]);
    expect(shift(apc.bas(6), { page: 3 })).toEqual([{ faire: 'page', page: 2 }]);
    expect(shift(apc.bas(6))).toEqual([]);
    expect(shift(apc.bas(7), { page: 7 })).toEqual([]);
  });

  it('Sans Shift, on choisit, on écrit, on lance : le même bouton refait ce qu’il faisait.', () => {
    const app = new PetiteApp();
    app.recevoir(...avecShift(apc.droite(6)), ...avecShift(apc.droite(5)));
    expect(app.recevoir(apc.droite(6))).toEqual([{ faire: 'page', page: 6 }]);
  });
});

describe('Apc · Seule, sans MiniLab', () => {
  it('Jouer des notes. Shift + NOTE : les pads deviennent un clavier, dans la gamme du morceau.', () => {
    const app = new PetiteApp(['apc'], { colonne: PISTE.basse });
    app.recevoir(...avecShift(apc.droite(6)));
    const notes = Array.from({ length: 64 }, (_, k) =>
      app.recevoir(apc.pad(7 - Math.floor(k / 8), k % 8), apc.leverPad(7 - Math.floor(k / 8), k % 8)),
    );
    const si = [11, 1, 3, 4, 6, 8, 10];
    expect(notes.flat()).toHaveLength(128);
    for (const a of notes.flat()) {
      expect(a).toMatchObject({ faire: 'note', piste: PISTE.basse });
      if (a.faire === 'note') expect(si).toContain(a.note % 12);
    }
    // Batterie choisie : huit colonnes, huit fûts.
    app.montrer({ colonne: PISTE.batterie });
    expect(app.recevoir(apc.pad(0, 5), apc.leverPad(0, 5))).toEqual([{ faire: 'fut', fut: 5, velocite: 100 }]);
  });

  it('Régler le son. Shift + DEVICE : les huit faders deviennent les huit macros. Shift + VOLUME : ils redeviennent les volumes.', () => {
    const app = new PetiteApp(['apc']);
    const fader = (k: number): Action | undefined =>
      app.recevoir(apc.fader(k, 127), apc.fader(k, 0), apc.fader(k, 64)).at(-1);
    app.recevoir(...avecShift(apc.bas(3)));
    for (let k = 0; k < 8; k++) {
      expect(fader(k)).toMatchObject({ adresse: { tranche: PISTE.melodie, rang: k, id: 'macro.valeur' } });
    }
    expect(fader(8)).toMatchObject({ adresse: { tranche: 7, id: 'tranche.volume' } });
    app.recevoir(...avecShift(apc.bas(0)));
    expect(fader(2)).toMatchObject({ adresse: { tranche: 2, id: 'tranche.volume' } });
  });

  it('Lire, garder. Shift + STOP ALL lit et arrête. Shift + REC ARM garde dans les pas ce qui est joué.', () => {
    const app = new PetiteApp(['apc']);
    expect(app.recevoir(...avecShift(apc.droite(7)), ...avecShift(apc.droite(7)))).toEqual([
      { faire: 'arreter' },
      { faire: 'lire' },
    ]);
    expect(app.recevoir(...avecShift(apc.droite(3)))).toEqual([{ faire: 'garder' }]);
  });
});
