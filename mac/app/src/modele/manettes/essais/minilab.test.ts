// Planche grille/Minilab, ligne par ligne : l'instrument.
import { describe, expect, it } from 'vitest';

import { valeurDe } from '../../projet';
import { ecranMinilab } from '../minilab';
import { rvb } from '../palette';
import { affaiblir, BLANC, TEINTES_TENUS, VERT } from '../teintes';
import { clavier } from '../index';
import { apc, minilab, PetiteApp, PISTE, touche } from './maquettes';

/** La couleur que reçoit un pad, de 0 à 127. */
const couleur = (app: PetiteApp, cle: string): readonly number[] => app.lumiere('minilab', cle).slice(10, 13);
const surSept = (c: readonly number[]): number[] => c.map((x) => x >> 1);

describe('Minilab', () => {
  it('Le clavier joue la piste choisie. Avec ●, ce qui est joué s’écrit dans les pas.', () => {
    const app = new PetiteApp(['minilab']);
    expect(clavier(app.etat, app.image, app.reglages).piste).toBe(PISTE.melodie);
    expect(app.recevoir(touche(PISTE.melodie, 66, 90), minilab.shiftPad(7))).toEqual([{ faire: 'garder' }]);
  });
  it('Batterie choisie : huit touches blanches, huit fûts.', () => {
    // Le moteur traduit les touches (S40) ; les manettes lui disent seulement que le clavier joue la batterie.
    for (const colonne of [4, 5, 6, 7]) {
      const app = new PetiteApp(['minilab'], { colonne });
      expect(clavier(app.etat, app.image, app.reglages).piste).toBe(PISTE.batterie);
    }
  });

  it('Les huit pads : le live. Banque A : huit effets, tant qu’on tient ; plus on appuie, plus c’est fort.', () => {
    const app = new PetiteApp(['minilab']);
    const l = app.recevoir(
      minilab.pad('A', 3, 20),
      minilab.pression(3, 0),
      minilab.pression(3, 64),
      minilab.pression(3, 127),
      minilab.leverPad('A', 3),
    );
    const doses = l.map((a) => (a.faire === 'tenir' && a.effet === 'hachoir' ? a.dose : NaN));
    expect(doses).toHaveLength(5);
    expect(doses[0]).toBe(0.5);
    expect(doses[1]).toBe(0.5);
    expect(doses[2]).toBeGreaterThan(0.5);
    expect(doses[3]).toBe(1);
    expect(doses[4]).toBe(0);
    // La pression d'un pad que personne ne tient ne réveille rien.
    expect(app.recevoir(minilab.pression(3, 90))).toEqual([]);
  });
  it('Les huit pads : le live. Banque B : les huit scènes.', () => {
    const app = new PetiteApp(['minilab'], { lieu: 'jouer' });
    expect(app.recevoir(minilab.pad('B', 4), minilab.leverPad('B', 4))).toEqual([{ faire: 'lancer', scene: 4 }]);
  });

  it('Les huit molettes : les macros. Elles tournent sans fin : aucune valeur ne saute quand on change de piste.', () => {
    const app = new PetiteApp(['minilab']);
    const macro = (tranche: number): number => valeurDe(app.image.projet, { tranche, rang: 0, id: 'macro.valeur' });
    app.recevoir(minilab.molette(0, 0));
    for (let v = 1; v <= 120; v++) app.recevoir(minilab.molette(0, v));
    expect(macro(PISTE.melodie)).toBeGreaterThan(95);
    // La Basse est à 34 : la molette est presque au bout, la macro ne bouge pourtant que d'un cran à la fois.
    app.montrer({ colonne: PISTE.basse });
    let avant = macro(PISTE.basse);
    expect(avant).toBe(34);
    for (let v = 119; v >= 0; v--) {
      app.recevoir(minilab.molette(0, v));
      expect(avant - macro(PISTE.basse)).toBeLessThan(1.5);
      avant = macro(PISTE.basse);
    }
    expect(avant).toBe(0);
    for (let v = 1; v <= 127; v++) app.recevoir(minilab.molette(0, v));
    expect(macro(PISTE.basse)).toBe(100);
  });

  it('Les quatre faders : le live aussi. Sur tout le morceau. En bas, ils ne font rien.', () => {
    const app = new PetiteApp(['minilab']);
    // L'Écho est à 38 % : le fader, parti du bas, ne le prend qu'en passant dessus.
    expect(app.recevoir(minilab.fader(1, 0), minilab.fader(1, 30))).toEqual([]);
    expect(app.recevoir(minilab.fader(1, 60))).toEqual([{ faire: 'doser', effet: 'echo', dose: 60 / 127 }]);
    expect(app.recevoir(minilab.fader(1, 0))).toEqual([{ faire: 'doser', effet: 'echo', dose: 0 }]);
  });
  it('Les quatre faders : jamais la tranche d’une piste, où qu’on soit.', () => {
    for (const lieu of ['composer', 'jouer'] as const) {
      const app = new PetiteApp(undefined, { lieu });
      const l = [0, 1, 2, 3].flatMap((k) => app.recevoir(minilab.fader(k, 127), minilab.fader(k, 0)));
      expect(new Set(l.map((a) => a.faire))).toEqual(new Set(['doser']));
    }
  });

  it('La molette et son écran. Tourner : écouter le son suivant. Appuyer : le garder. Avec Shift : changer de piste.', () => {
    const app = new PetiteApp(['minilab']);
    expect(app.recevoir(minilab.centrale(1))).toEqual([{ faire: 'son', piste: PISTE.melodie, sens: 1 }]);
    expect(app.recevoir(minilab.appuyer(), minilab.appuyer(0))).toEqual([
      { faire: 'garder_son', piste: PISTE.melodie },
    ]);
    expect(app.recevoir(minilab.centrale(-1, true))).toEqual([{ faire: 'choisir', colonne: PISTE.arpege }]);
    expect(app.lumiere('minilab', 'ecran')).toEqual(ecranMinilab('Arpège', 'Chœur'));
    // Au bout des cinq pistes, elle s'arrête.
    app.montrer({ colonne: PISTE.batterie });
    expect(app.recevoir(minilab.centrale(1, true))).toEqual([]);
  });
  it('Son écran : la piste, puis le son, sans les accents qu’il ne connaît pas.', () => {
    const app = new PetiteApp(['minilab']);
    const texte = String.fromCharCode(...app.lumiere('minilab', 'ecran').slice(14, -1));
    expect(texte).toBe('Melodie\0\x02Lead chant\0');
  });

  it('Shift + un pad : ce qui est écrit dessous. Le pad « boucle » passe de Composer à Jouer.', () => {
    const app = new PetiteApp(['minilab']);
    expect(app.recevoir(minilab.shiftPad(4), minilab.shiftPad(4))).toEqual([
      { faire: 'aller', lieu: 'jouer' },
      { faire: 'aller', lieu: 'composer' },
    ]);
    expect(app.recevoir(minilab.shiftPad(5))).toEqual([{ faire: 'arreter' }]);
    expect(app.recevoir(minilab.shiftPad(6), minilab.shiftPad(6))).toEqual([{ faire: 'lire' }]);
  });
  it('Shift + un pad : Tap. Quatre taps font un tempo, une pause recommence le compte.', () => {
    const app = new PetiteApp(['minilab']);
    const tap = (...heures: number[]): readonly unknown[] => app.recevoir(...heures.map((h) => minilab.shiftPad(8, h)));
    const [h0, noire] = [5000, 60_000 / 174];
    expect(tap(h0, h0 + noire, h0 + 2 * noire)).toEqual([]);
    expect(tap(h0 + 3 * noire)).toMatchObject([{ faire: 'regler', valeur: 174 }]);
    expect(tap(h0 + 60_000)).toEqual([]);
    // Sans heure, rien ; à toute allure, le plus vite que l'app sache faire.
    expect(app.recevoir(minilab.shiftPad(8))).toEqual([]);
    expect(tap(1, 2, 3, 4)).toMatchObject([{ valeur: 240 }]);
  });

  it('Pads A : huit effets à tenir, chacun sa teinte, blanc quand on le tient.', () => {
    const app = new PetiteApp(['minilab']);
    TEINTES_TENUS.forEach((t, k) => {
      expect(couleur(app, `a ${k}`)).toEqual(surSept(rvb(t)));
    });
    app.recevoir(minilab.pad('A', 6));
    expect(couleur(app, 'a 6')).toEqual(surSept(rvb(BLANC)));
    app.recevoir(minilab.leverPad('A', 6));
    expect(couleur(app, 'a 6')).toEqual(surSept(rvb(TEINTES_TENUS[6] ?? '')));
  });
  it('Pads B : les scènes, celle qui joue plus forte, rien là où il n’y en a pas.', () => {
    const app = new PetiteApp(['minilab']);
    const attendu = [0.3, 0.3, 0.75, 0.3, 0.3, 0.3, 0, 0];
    attendu.forEach((t, k) => {
      expect(couleur(app, `b ${k}`), `pad ${k + 1}`).toEqual(surSept(affaiblir(VERT, t)));
    });
  });
  it('Shift + un pad : Boucle, Stop, Lecture, Garder ●, Tap ; Arp, Pads et Programme sont à l’appareil.', () => {
    const app = new PetiteApp(['minilab']);
    const cles = app.lumieres('minilab').flatMap((l) => (l.cle.startsWith('shift') ? [l.cle] : []));
    expect(cles).toEqual(['shift 3', 'shift 4', 'shift 5', 'shift 6', 'shift 7']);
    expect(couleur(app, 'shift 5')).toEqual(surSept(affaiblir(VERT, 0.8)));
    app.montrer({ lit: false });
    expect(couleur(app, 'shift 5')).toEqual(surSept(affaiblir(VERT, 0.25)));
  });

  it('Aucun fût sur ses pads, même en Batterie.', () => {
    const app = new PetiteApp(undefined, { colonne: PISTE.batterie });
    app.recevoir(apc.shift());
    const l = Array.from({ length: 8 }, (_, k) => [
      ...app.recevoir(minilab.pad('A', k), minilab.leverPad('A', k)),
      ...app.recevoir(minilab.pad('B', k), minilab.leverPad('B', k)),
    ]).flat();
    expect(new Set(l.map((a) => a.faire))).toEqual(new Set(['tenir', 'lancer']));
  });
});
