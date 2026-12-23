// Planche grille/Manettes, ligne par ligne : ce qui est branché, et ses réglages.
import { describe, expect, it } from 'vitest';

import { clavier, ETAT_NEUF, lumieres, recevoir, reconnaitre, REGLAGES, type Evenement } from '../index';
import { apc, avecShift, IMAGE, LES_DEUX, minilab, PetiteApp, PISTE, touche, type Branches } from './maquettes';

const TOUT: readonly Evenement[] = [
  apc.pad(3, 4),
  apc.leverPad(3, 4),
  apc.droite(2),
  apc.bas(1),
  minilab.pad('A', 0),
  minilab.leverPad('A', 0),
  minilab.centrale(1),
  minilab.shiftPad(4),
];

describe('Manettes · Ce qui est branché', () => {
  it('Sans contrôleur : tout se fait à la souris et au clavier du Mac. Rien ne manque.', () => {
    for (const ev of [...TOUT, touche(3, 60, 100)]) {
      expect(recevoir(ETAT_NEUF, IMAGE, REGLAGES, ev).actions).toEqual([]);
    }
    expect(lumieres(ETAT_NEUF, IMAGE, REGLAGES)).toEqual({ apc: [], minilab: [] });
  });

  it('Un seul : il garde son rôle. Le reste se fait à l’écran.', () => {
    const faire = (branches: Branches): string[] =>
      TOUT.flatMap((ev) => new PetiteApp(branches).recevoir(ev)).map((a) => a.faire);
    const [seule, seul, deux] = [faire(['apc']), faire(['minilab']), faire(LES_DEUX)];
    expect(seule).toEqual(['poser', 'page', 'choisir']);
    expect(seul).toEqual(['tenir', 'son', 'aller']);
    expect(deux).toEqual([...seule, ...seul]);
  });
  it('Un seul : même réglé « Indépendants », il suit l’écran.', () => {
    const app = new PetiteApp(['minilab'], {}, { lies: false });
    app.montrer({ colonne: PISTE.basse });
    expect(clavier(app.etat, app.image, app.reglages).piste).toBe(PISTE.basse);
    expect(app.recevoir(minilab.centrale(1, true))).toEqual([{ faire: 'choisir', colonne: PISTE.arpege }]);
  });

  it('Les deux : chacun garde son rôle, et trois gestes s’ajoutent.', () => {
    const gestes = (branches: Branches): number => {
      const app = new PetiteApp(branches);
      app.recevoir(minilab.molette(0, 10), apc.pad(3, 0));
      const l = app.recevoir(touche(PISTE.melodie, 60, 90), minilab.molette(0, 20));
      return l.filter((a) => a.faire === 'poser_note' || a.faire === 'verrouiller').length;
    };
    expect([gestes(['apc']), gestes(['minilab']), gestes(LES_DEUX)]).toEqual([0, 0, 2]);
  });

  it('Un autre appareil MIDI : ce n’est pas une manette ; un message appris l’emporte sur le profil.', () => {
    expect(reconnaitre('Launchkey Mini MK3 MIDI Port')).toBeNull();
    const appris = [
      { appareil: 'minilab', sorte: 'controle', canal: 0, numero: 114, commande: { nom: 'centrale', n: 0 } },
    ] as const;
    const app = new PetiteApp(['minilab'], {}, { appris });
    const tourner: Evenement = { appareil: 'minilab', sorte: 'controle', canal: 0, numero: 114, valeur: 66 };
    expect(app.recevoir(tourner)).toEqual([{ faire: 'son', piste: PISTE.melodie, sens: 1 }]);
    expect(new PetiteApp(['minilab']).recevoir(tourner)).toEqual([]);
  });

  it('Brancher, débrancher : rien ne change de place, et rien ne reste tenu.', () => {
    const app = new PetiteApp();
    app.recevoir(...avecShift(apc.droite(6)), apc.pad(4, 2), minilab.pad('A', 1), minilab.pad('A', 5));
    app.debrancher('apc');
    app.debrancher('minilab');
    const l = app.lire();
    expect(l).toHaveLength(3);
    expect(l[0]).toMatchObject({ faire: 'note', piste: PISTE.melodie, velocite: 0 });
    expect(l.slice(1)).toEqual([
      { faire: 'tenir', effet: 'roulement', dose: 0 },
      { faire: 'tenir', effet: 'flanger', dose: 0 },
    ]);
    app.brancher('apc');
    // Revenue : saluée, puis rallumée en entier, avec les pads qui montrent l'écran.
    expect(app.lire().map((a) => a.faire)).toEqual(['envoyer', 'envoyer', 'rallumer']);
    expect(app.recevoir(apc.leverPad(4, 2))).toEqual([]);
    expect(app.lumieres('apc')).toEqual(new PetiteApp().lumieres('apc'));
  });
});

describe('Manettes · Réglages', () => {
  it('APC mini mk2 · Les pads suivent l’écran : Oui, Non', () => {
    const app = new PetiteApp();
    app.montrer({ lieu: 'jouer' });
    expect(app.recevoir(apc.droite(0))).toEqual([{ faire: 'lancer', scene: 0 }]);
    // Non : ils restent où ils étaient, et Shift change leur vue sans toucher à l'écran.
    app.montrer({ lieu: 'composer' }, { padsSuivent: false });
    expect(app.recevoir(apc.droite(0))).toEqual([{ faire: 'lancer', scene: 0 }]);
    expect(app.recevoir(...avecShift(apc.droite(5))).filter((a) => a.faire === 'aller')).toEqual([]);
    expect(app.recevoir(apc.droite(3))).toEqual([]);
    expect(app.etat.apc.page).toBe(3);
    expect(app.image).toMatchObject({ lieu: 'composer', page: 0 });
    // Liés, la colonne reste celle de tous.
    expect(app.recevoir(apc.bas(0))).toEqual([{ faire: 'choisir', colonne: 0 }]);
  });

  it('APC mini mk2 · Lumière des pads : plus ou moins fort, jamais confondus', () => {
    for (const lumiere of [0, 0.1, 0.25, 0.5, 0.75, 1, NaN, 7]) {
      const app = new PetiteApp(undefined, {}, { lumiere });
      const canal = (n: number): number => (app.lumiere('apc', `pad ${n}`)[0] ?? 0) - 0x90;
      const [note, tenue] = [canal(32), canal(33)];
      expect(note, `lumière ${lumiere}`).toBeGreaterThan(tenue);
      expect(note).toBeLessThanOrEqual(6);
      expect(tenue).toBeGreaterThanOrEqual(0);
    }
    const plein = (lumiere: number): number => new PetiteApp(['apc'], {}, { lumiere }).lumiere('apc', 'pad 32')[0] ?? 0;
    expect([plein(0), plein(1)]).toEqual([0x92, 0x96]);
  });

  it('MiniLab 3 · Le clavier joue : la piste choisie, toujours la Mélodie', () => {
    const app = new PetiteApp(undefined, { colonne: PISTE.basse });
    const piste = (): number => clavier(app.etat, app.image, app.reglages).piste;
    expect(piste()).toBe(PISTE.basse);
    app.montrer({}, { clavier: 'melodie' });
    expect(piste()).toBe(PISTE.melodie);
    // Le clavier seul : les macros restent celles de la piste choisie.
    expect(app.recevoir(minilab.molette(0, 10), minilab.molette(0, 20))).toMatchObject([
      { adresse: { tranche: PISTE.basse } },
    ]);
  });

  it('MiniLab 3 · Hors de la gamme : Libre, Ramené', () => {
    const app = new PetiteApp();
    expect(clavier(app.etat, app.image, app.reglages).ramene).toBe(false);
    app.montrer({}, { ramene: true });
    expect(clavier(app.etat, app.image, app.reglages).ramene).toBe(true);
  });

  it('BCR32 : pas encore prise en charge, elle ne gêne pas', () => {
    expect(reconnaitre('BCR32')).toBeNull();
    expect(reconnaitre('BCR32 Port 1')).toBeNull();
  });

  it('Ensemble · Liés : une piste choisie pour tous', () => {
    const app = new PetiteApp();
    app.recevoir(minilab.centrale(-1, true), minilab.centrale(-1, true));
    expect(app.image.colonne).toBe(PISTE.basse);
    expect(app.lumiere('apc', 'bas 1')[2]).toBe(1);
  });

  it('Ensemble · Indépendants : le clavier peut jouer la basse pendant que l’APC écrit la batterie', () => {
    const app = new PetiteApp(undefined, { colonne: PISTE.basse });
    app.montrer({}, { lies: false });
    app.recevoir(apc.bas(PISTE.batterie));
    expect(clavier(app.etat, app.image, app.reglages).piste).toBe(PISTE.basse);
    expect(app.recevoir(apc.pad(5, 1))).toMatchObject([{ faire: 'poser', piste: PISTE.batterie }]);
    // Deux pistes : tenir un pas et jouer ne se mêlent pas, et la molette règle le son de la basse.
    expect(app.recevoir(touche(PISTE.basse, 40, 100))).toEqual([]);
    app.recevoir(minilab.molette(3, 10));
    expect(app.recevoir(minilab.molette(3, 20))).toMatchObject([
      { faire: 'regler', adresse: { tranche: PISTE.basse } },
    ]);
    // Le MiniLab change de piste pour lui seul.
    expect(app.recevoir(minilab.centrale(1, true))).toEqual([]);
    expect(clavier(app.etat, app.image, app.reglages).piste).toBe(PISTE.arpege);
    expect(app.image.colonne).toBe(PISTE.batterie);
  });
});
