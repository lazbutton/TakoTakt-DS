// Planche grille/JouerDuo, ligne par ligne : ce que tient chaque contrôleur en Jouer.
import { describe, expect, it } from 'vitest';

import { reglage, versNorme } from '../../../gen/registre';
import { valeurDe } from '../../projet';
import type { Image } from '../index';
import { rvb } from '../palette';
import { affaiblir, CITRON } from '../teintes';
import { apc, minilab, PetiteApp } from './maquettes';

const JOUER: Partial<Image> = { lieu: 'jouer' };

describe('JouerDuo', () => {
  it('APC · les pads : la matrice des scènes et des colonnes', () => {
    const app = new PetiteApp(undefined, JOUER);
    const lignes = app.lumieres('apc').filter((l) => l.cle.startsWith('pad') && l.octets[2] !== 0);
    // 4 + 7 + 8 + 4 + 8 + 2 cases allumées sur la planche.
    expect(lignes).toHaveLength(33);
    const l = app.recevoir(apc.pad(1, 3));
    expect(l).toMatchObject([{ faire: 'regler', adresse: { rang: 1, id: 'scene.melodie' }, valeur: 1 }]);
    expect(app.recevoir(apc.leverPad(1, 3))).toEqual([]);
  });

  it('APC · à droite, MiniLab · pads B : les scènes ; celle qu’on a demandée attend sa mesure', () => {
    const app = new PetiteApp(undefined, JOUER);
    const droite = (): number[] => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => app.lumiere('apc', `droite ${k}`)[2] ?? -1);
    // « Pont, ensuite » : elle suivra d'elle-même, personne ne l'a demandée.
    expect(droite()).toEqual([0, 0, 1, 0, 0, 0, 0, 0]);
    const demandes = [apc.droite(3), minilab.pad('B', 3)].map((ev) => app.recevoir(ev));
    expect(demandes).toEqual([[{ faire: 'lancer', scene: 3 }], [{ faire: 'lancer', scene: 3 }]]);
    expect(droite()).toEqual([0, 0, 1, 2, 0, 0, 0, 0]);
    const jaune = affaiblir(CITRON, 0.75).map((x) => x >> 1);
    expect(app.lumiere('minilab', 'b 3').slice(10, 13)).toEqual(jaune);
    expect(rvb(CITRON)).toEqual([239, 231, 90]);
  });

  it('APC · les 9 faders : rien ne saute, un fader se reprend au passage', () => {
    const app = new PetiteApp(undefined, JOUER);
    const volume = { tranche: 1, rang: 0, id: 'tranche.volume' } as const;
    const place = (): number => Math.round(127 * versNorme(reglage(volume.id), valeurDe(app.image.projet, volume)));
    const depart = place();
    expect(app.recevoir(apc.fader(1, 0), apc.fader(1, 20), apc.fader(1, depart - 10))).toEqual([]);
    // Il passe sur la valeur : il la tient.
    app.recevoir(apc.fader(1, depart + 5));
    expect(place()).toBe(depart + 5);
    app.recevoir(apc.fader(1, 10));
    expect(place()).toBe(10);
    // Changée à la souris, elle lui échappe jusqu'au prochain passage.
    app.montrer({ projet: new PetiteApp().image.projet });
    expect(app.recevoir(apc.fader(1, 12))).toEqual([]);
    expect(place()).toBe(depart);
  });

  it('MiniLab · les faders, les pads A : tout le live, sans lâcher la grille', () => {
    const app = new PetiteApp(undefined, JOUER);
    app.recevoir(minilab.pad('A', 3), apc.pad(5, 6));
    expect(app.etat.minilab.tenus).toEqual([3]);
    app.recevoir(minilab.fader(2, 5));
    expect(app.recevoir(minilab.fader(2, 90), minilab.leverPad('A', 3))).toEqual([
      { faire: 'doser', effet: 'reverbe', dose: 90 / 127 },
      { faire: 'tenir', effet: 'hachoir', dose: 0 },
    ]);
  });
});
