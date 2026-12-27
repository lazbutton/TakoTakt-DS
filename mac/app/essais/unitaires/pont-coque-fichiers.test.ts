// Pont.fichiers dans une coque (pont-coque/fichiers.ts), sur un dossier en mémoire : ce que la vague 0 fait (les
// derniers morceaux, rouvrir, enregistrer), et la réponse nette de ce qui attend S411.
import { describe, expect, it } from 'vitest';

import { fichiersDeCoque } from '../../src/pont-coque/fichiers';
import { FausseCoque } from './pont-coque-faux';

function monter(): { coque: FausseCoque; f: ReturnType<typeof fichiersDeCoque> } {
  const coque = new FausseCoque();
  return { coque, f: fichiersDeCoque(coque.dossier) };
}

describe('les morceaux dans le dossier d’une coque', () => {
  it('les derniers : les .atelier du dossier, le dernier écrit d’abord, douze au plus', async () => {
    const { coque, f } = monter();
    expect(await f.recents()).toEqual([]);
    coque.ecrireUnFichier('Ancien.atelier', '{}', 100);
    coque.ecrireUnFichier('Neuf.atelier', '{}', 300);
    coque.ecrireUnFichier('Entre deux.atelier', '{}', 200);
    // Ni un autre fichier, ni un fichier caché, ni ce qui est dans un sous-dossier.
    coque.ecrireUnFichier('notes.txt', 'x', 900);
    coque.ecrireUnFichier('.cache.atelier', '{}', 900);
    coque.ecrireUnFichier('exports/Song.atelier', '{}', 900);
    coque.ecrireUnFichier('.atelier', '{}', 900);
    expect(await f.recents()).toEqual([
      { chemin: 'Neuf.atelier', nom: 'Neuf', present: true, modifie: 300 },
      { chemin: 'Entre deux.atelier', nom: 'Entre deux', present: true, modifie: 200 },
      { chemin: 'Ancien.atelier', nom: 'Ancien', present: true, modifie: 100 },
    ]);
    for (let i = 0; i < 20; i++) coque.ecrireUnFichier(`Song ${i}.atelier`, '{}', 1000 + i);
    const tous = await f.recents();
    expect(tous).toHaveLength(12);
    expect(tous[0]?.nom).toBe('Song 19');
    // Il n'y a pas de liste à part : « oublier » ne retire aucun morceau.
    await f.oublierRecents();
    expect(await f.recents()).toHaveLength(12);
  });

  it('rouvre et regarde un morceau du dossier, et seulement lui', async () => {
    const { coque, f } = monter();
    coque.ecrireUnFichier('Démo.atelier', '{"nom":"Démo"}');
    const lu = { ok: true, chemin: 'Démo.atelier', nom: 'Démo', texte: '{"nom":"Démo"}' };
    expect(await f.rouvrir('Démo.atelier')).toEqual(lu);
    expect(await f.regarder('Démo.atelier')).toEqual(lu);
    expect(await f.rouvrir('Parti.atelier')).toMatchObject({ ok: false, raison: 'absent' });
    coque.ecrireUnFichier('notes.txt', 'x');
    coque.ecrireUnFichier('sous/Song.atelier', '{}');
    for (const chemin of ['notes.txt', 'sous/Song.atelier', '../Song.atelier', '/etc/Song.atelier', '.atelier', '']) {
      expect(await f.rouvrir(chemin), chemin).toMatchObject({ ok: false, raison: 'refuse' });
    }
    expect(await f.rouvrir(12 as never)).toMatchObject({ ok: false, raison: 'refuse' });
    // Un fichier qui n'est pas du texte : il ne se lit pas, et rien ne lève.
    coque.ecrireUnFichier('Abime.atelier', Uint8Array.of(0xff, 0xfe, 0x00));
    expect(await f.rouvrir('Abime.atelier')).toMatchObject({ ok: false, raison: 'lecture' });
  });

  it('enregistre à sa place ; « sous » : dans le dossier, sous un nom libre, sans rien remplacer', async () => {
    const { coque, f } = monter();
    expect(await f.enregistrerSous('Song', '{"v":1}')).toEqual({ ok: true, chemin: 'Song.atelier', nom: 'Song' });
    expect(await f.enregistrer('Song.atelier', '{"v":2}')).toEqual({ ok: true, chemin: 'Song.atelier', nom: 'Song' });
    expect(coque.texteDe('Song.atelier')).toBe('{"v":2}');
    expect(await f.enregistrerSous('Song', '{"v":3}')).toMatchObject({ chemin: 'Song 2.atelier', nom: 'Song 2' });
    // La casse ne fait pas deux fichiers sur un téléphone.
    expect(await f.enregistrerSous('SONG', '{}')).toMatchObject({ chemin: 'SONG 3.atelier' });
    expect(coque.texteDe('Song.atelier')).toBe('{"v":2}');
    // Un nom n'est jamais un chemin, et jamais vide.
    expect(await f.enregistrerSous('../../etc/x', '{}')).toMatchObject({ ok: true, chemin: 'etc x.atelier' });
    expect(await f.enregistrerSous('', '{}')).toMatchObject({ ok: true, chemin: 'Untitled.atelier' });
    expect(await f.enregistrerSous('...', '{}')).toMatchObject({ ok: true, chemin: 'Untitled 2.atelier' });
    for (const chemin of ['x.txt', 'sous/Song.atelier', '../Song.atelier']) {
      expect(await f.enregistrer(chemin, '{}'), chemin).toMatchObject({ ok: false, raison: 'refuse' });
    }
    expect(await f.enregistrer('Song.atelier', 12 as never)).toMatchObject({ ok: false, raison: 'refuse' });
    expect(coque.fichiers.has('x.txt')).toBe(false);
  });

  it('ce qui passe par une feuille du système attend S411 : une réponse nette, jamais une erreur', async () => {
    const { f } = monter();
    const demandes = [
      f.ouvrir(),
      f.ouvrirSons(),
      f.enregistrerTous([{ nom: 'a', texte: '{}' }]),
      f.exporter({ nom: 'a', quoi: 0, format: 0, frequence: 48000, mesures: 4 }),
      f.destination({ nom: 'a', quoi: 0, changer: false }),
      f.lireRecu(),
    ];
    for (const r of await Promise.all(demandes)) expect(r).toMatchObject({ ok: false, raison: 'refuse' });
    expect(await f.prendreRecu()).toBeNull();
    expect(f.suivreRecus(() => undefined)()).toBeUndefined();
  });
});
