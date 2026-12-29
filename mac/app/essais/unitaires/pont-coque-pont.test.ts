// Le pont d'une coque (pont-coque/poser.ts), devant une coque en mémoire : le même Pont que celui d'Electron, ce qui
// part vérifié, ce qui arrive regroupé, le message pressé, et la réponse nette de tout ce qu'un téléphone n'a pas.
// Puis le magasin de l'interface par-dessus : un moteur neuf retrouve son projet.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { MsgPosition, MsgSurfaceMidi } from '../../src/gen/protocole';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import type { EtatMoteur, MessageDeLInterface, MessageDuMoteur, Pont } from '../../src/pont/api';
import { GARDE, poser } from '../../src/pont-coque/poser';
import { FausseHorloge } from './horloge';
import { FausseCoque, RACINE } from './pont-coque-faux';

const position = (pas: number): MsgPosition => ({
  type: 'position',
  lecture: 1,
  mesure: 0,
  temps: 0,
  pas: 0,
  pas_morceau: pas,
  accord: 0,
  scene: 0,
  scene_suivante: 255,
  mesure_scene: 0,
  tempo: 124,
});
/** Une touche d'un contrôleur : on l'attend au doigt. */
const touche: MsgSurfaceMidi = { type: 'surface_midi', entree: 'apc', heure: 1, message: Uint8Array.of(0x90, 60, 100) };
/** Un fader : il parle deux cents fois par seconde. */
const fader: MsgSurfaceMidi = { type: 'surface_midi', entree: 'apc', heure: 1, message: Uint8Array.of(0xb0, 48, 64) };
const note = { type: 'note', tranche: 0, note: 60, velocite: 100 } as const;

interface Monte {
  coque: FausseCoque;
  pont: Pont;
  h: FausseHorloge;
  lots: MessageDuMoteur[][];
  etats: EtatMoteur[];
}
const passer = (ms = 0): Promise<unknown> => vi.advanceTimersByTimeAsync(ms);
async function monter(): Promise<Monte> {
  const coque = new FausseCoque();
  const h = new FausseHorloge();
  const page: { atelier?: Pont } = {};
  const pont = poser(coque, { versionApp: '4.5.6', horloge: h, page, journal: () => undefined, rangement: null });
  expect(page.atelier).toBe(pont);
  const lots: MessageDuMoteur[][] = [];
  const etats: EtatMoteur[] = [];
  pont.moteur.recevoir((lot) => lots.push(lot));
  pont.moteur.suivre((e) => etats.push(e));
  await passer();
  return { coque, pont, h, lots, etats };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('le pont d’une coque', () => {
  it('a la forme de celui d’Electron, sans le menu de macOS', async () => {
    const { pont } = await monter();
    const modele = new FauxPont();
    for (const groupe of ['moteur', 'fichiers', 'ds', 'aquarium', 'document'] as const) {
      expect(Object.keys(pont[groupe]).sort(), groupe).toEqual(Object.keys(modele[groupe]).sort());
      for (const f of Object.values(pont[groupe])) expect(typeof f).toBe('function');
    }
    expect(typeof pont.prete).toBe('function');
    expect(pont.menu).toBeUndefined();
    // Ce qu'une coque a de plus : son dossier est à l'app, elle y renomme et y jette elle-même, et en donne la liste (S442).
    // Et le dossier que les appareils partagent (S651).
    expect(Object.keys(pont.morceaux ?? {}).sort()).toEqual([
      'commun',
      'dupliquer',
      'lister',
      'partager',
      'relire',
      'renommer',
      'retirer',
      'suivre',
    ]);
    expect((modele as Pont).morceaux).toBeUndefined();
  });

  it('lance le moteur dès qu’il est posé, et dit son état', async () => {
    const { coque, pont, etats } = await monter();
    expect(coque.bonjours).toMatchObject([{ secret: 'un secret', app: '4.5.6' }]);
    const pret = { etat: 'pret', version: '9.9.9', reglages: 543, lancement: 1, apres: null };
    expect(etats).toEqual([pret]);
    expect(await pont.moteur.etat()).toEqual(pret);
    pont.prete();
    expect(coque.pretes).toBe(1);
  });

  it('vérifie ce qui part, comme le processus principal : le bon passe, le reste est dit', async () => {
    const { coque, pont } = await monter();
    const refuses = await pont.moteur.envoyer(1, [
      note,
      { ...note, velocite: 300 },
      { type: 'ping', jeton: 1 },
      { type: 'exporter', chemin: '/x.wav', quoi: 0, format: 0, frequence: 48000, mesures: 4 },
      { ...note, tranche: Number.NaN },
      { ...note, glisse: 'en plus' },
    ] as unknown as MessageDeLInterface[]);
    expect(refuses).toHaveLength(4);
    expect(refuses.join('\n')).toMatch(/velocite.*u8[\s\S]*ping[\s\S]*exporter[\s\S]*tranche/);
    // Le message rendu est neuf, avec ses seuls champs.
    expect(coque.recus).toEqual([note, note]);
    expect(await pont.moteur.envoyer('1' as never, [note])).toEqual(['unreadable batch']);
    expect(await pont.moteur.envoyer(1, 'x' as never)).toEqual(['unreadable batch']);
    // Un lot pour un autre moteur est jeté.
    expect(await pont.moteur.envoyer(7, [note])).toEqual([]);
    expect(coque.recus).toHaveLength(2);
  });

  it('une note part aussitôt : dans le tuyau avant même que « envoyer » n’ait rendu', async () => {
    const { coque, pont } = await monter();
    const avant = coque.ecritures.length;
    const rendu = pont.moteur.envoyer(1, [note]);
    // Ni lot ni minuterie entre le pont et la coque : c'est déjà écrit.
    expect(coque.ecritures).toHaveLength(avant + 1);
    expect(coque.recus).toEqual([note]);
    expect(await rendu).toEqual([]);
  });

  it('regroupe la télémétrie : soixante lots par seconde au plus, la dernière position, les faits en entier', async () => {
    const { coque, h, lots } = await monter();
    const erreur = { type: 'erreur', code: 12, texte: 'x' } as const;
    coque.dire(position(1), position(2), erreur, position(3), position(4));
    expect(lots).toEqual([]);
    h.avancer(0);
    // Au repos, le lot part à la fin de la tâche. Rien ne traverse un fait : la position d'avant lui reste.
    expect(lots).toEqual([[position(2), erreur, position(4)]]);
    for (let i = 5; i < 40; i++) coque.dire(position(i));
    h.avancer(5);
    expect(lots).toHaveLength(1);
    h.avancer(12);
    expect(lots).toHaveLength(2);
    expect(lots[1]).toEqual([position(39)]);
  });

  it('une touche d’un contrôleur n’attend pas son lot ; un fader, si', async () => {
    const { coque, h, lots } = await monter();
    coque.dire(position(1));
    h.avancer(0);
    expect(lots).toHaveLength(1);
    // Un lot vient de partir : le suivant attendrait son soixantième de seconde.
    h.avancer(1);
    coque.dire(position(2), fader);
    h.avancer(0);
    expect(lots).toHaveLength(1);
    coque.dire(touche);
    h.avancer(0);
    // Elle part à la fin de la tâche, avec ce qui attendait devant elle.
    expect(lots).toHaveLength(2);
    expect(lots[1]).toEqual([position(2), fader, touche]);
  });

  it('un moteur tombé ne dit plus rien après l’annonce du suivant', async () => {
    const { coque, h, lots, etats } = await monter();
    coque.dire(position(1));
    coque.tomber();
    h.avancer(100);
    expect(lots).toEqual([]);
    await passer();
    expect(etats.map((e) => e.etat)).toEqual(['pret', 'relance', 'pret']);
    coque.dire(position(9));
    h.avancer(100);
    expect(lots).toEqual([[position(9)]]);
  });

  it('suit la vie de l’app : derrière, le moteur n’est plus surveillé', async () => {
    const { coque, pont } = await monter();
    coque.vivre('derriere');
    coque.fige = true;
    await passer(60_000);
    expect(await pont.moteur.etat()).toMatchObject({ etat: 'pret', lancement: 1 });
    expect(coque.ouvertures).toBe(1);
  });

  it('ce qu’un téléphone n’a pas a sa réponse nette, que l’interface lit sans planter', async () => {
    const { pont } = await monter();
    // La carte de la DS, le Wi-Fi.
    expect(await pont.ds.cartes()).toEqual([]);
    expect(await pont.ds.importer('demo.sds')).toMatchObject({ ok: false, raison: 'refuse' });
    expect(await pont.ds.apercu(Uint8Array.of(1))).toMatchObject({ ok: false, raison: 'refuse' });
    expect(await pont.ds.ecouterLeWifi(true)).toEqual({ ecoute: 'non', adresses: [], arrive: null, fini: null });
    expect(await pont.ds.recus()).toEqual({ nom: '', chemin: '', fichiers: [] });
    // L'écran de l'iPad.
    expect(await pont.aquarium.ecouter(true)).toEqual({ ecoute: 'non', adresses: [], ecrans: 0, neuf: 0 });
    expect(pont.aquarium.dire('{}', true)).toBeUndefined();
    // Ce qu'on suivrait ne vient jamais, et se lâche sans rien dire.
    for (const fin of [
      pont.ds.suivreCartes(() => undefined),
      pont.ds.suivreLeWifi(() => undefined),
      pont.aquarium.suivre(() => undefined),
      pont.aquarium.entendre(() => undefined),
      pont.document.suivreFermeture(() => Promise.resolve(true)),
    ]) {
      expect(fin()).toBeUndefined();
    }
    // Le projet ouvert : pas de boîte de dialogue, un morceau modifié s'enregistre.
    expect(pont.document.dire({ nom: 'Song', chemin: null, modifie: true })).toBeUndefined();
    expect(await pont.document.quoiFaire()).toBe('enregistrer');
  });

  it('un morceau s’enregistre tout seul : toutes les trente secondes s’il a changé, et quand l’app passe derrière', async () => {
    const { coque, pont } = await monter();
    let ecrits = 0;
    let modifie = false;
    // Ce que fait l'interface : elle dit où en est le projet, et donne de quoi l'écrire.
    const changer = (oui: boolean): void => {
      modifie = oui;
      pont.document.dire({ nom: 'Song', chemin: 'Song.atelier', modifie });
    };
    const fin = pont.document.suivreFermeture(async () => {
      ecrits++;
      await pont.fichiers.enregistrer('Song.atelier', `{"v":${ecrits}}`);
      changer(false);
      return true;
    });
    // Rien n'a changé : rien ne s'écrit, ni à l'heure, ni derrière.
    changer(false);
    await passer(GARDE * 3);
    coque.vivre('derriere');
    await passer();
    expect(ecrits).toBe(0);
    coque.vivre('devant');

    changer(true);
    await passer(GARDE - 1000);
    expect(ecrits).toBe(0);
    await passer(1000);
    expect(ecrits).toBe(1);
    expect(coque.texteDe('Song.atelier')).toBe('{"v":1}');
    // Écrit, il ne se récrit pas.
    await passer(GARDE * 2);
    expect(ecrits).toBe(1);

    // Derrière : tout de suite, sans attendre l'heure.
    changer(true);
    await passer(5000);
    coque.vivre('derriere');
    await passer();
    expect(ecrits).toBe(2);
    expect(coque.texteDe('Song.atelier')).toBe('{"v":2}');
    // La mémoire qui manque n'écrit rien.
    changer(true);
    coque.vivre('memoire');
    await passer();
    expect(ecrits).toBe(2);
    // L'interface partie, plus rien ne s'écrit.
    fin();
    await passer(GARDE * 2);
    expect(ecrits).toBe(2);
  });

  it('un enregistrement qui traîne ou qui échoue n’en lance pas un second, et ne fait rien tomber', async () => {
    const { coque, pont } = await monter();
    const avertis = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let appels = 0;
    let finir: (ok: boolean) => void = () => undefined;
    pont.document.suivreFermeture(() => {
      appels++;
      return new Promise((ok) => (finir = ok));
    });
    pont.document.dire({ nom: 'Song', chemin: null, modifie: true });
    await passer(GARDE);
    coque.vivre('derriere');
    await passer(GARDE);
    expect(appels).toBe(1);
    finir(false);
    await passer(GARDE);
    expect(appels).toBe(2);
    // Une écriture qui lève : dite au journal, et l'heure d'après réessaie.
    pont.document.suivreFermeture(() => Promise.reject(new Error('disk full')));
    finir(true);
    await passer(GARDE);
    expect(avertis).toHaveBeenCalled();
    avertis.mockRestore();
  });

  it('la fin d’un export se range avant de se dire à l’interface', async () => {
    const { coque, pont, h, lots } = await monter();
    expect(await pont.fichiers.exporter({ nom: 'Song', quoi: 0, format: 0, frequence: 48_000, mesures: 4 })).toEqual({
      ok: true,
      chemin: 'Song.wav',
    });
    // Parti au moteur hors du lot de l'interface, à qui « exporter » reste refusé.
    expect(coque.recus.at(-1)).toMatchObject({ type: 'exporter', chemin: `${RACINE}Song.wav` });
    coque.dire({ type: 'export_fini', ok: 1, chemin: `${RACINE}Song.wav`, texte: '' });
    await passer();
    h.avancer(20);
    expect(lots.flat()).toEqual([{ type: 'export_fini', ok: 1, chemin: 'Song.wav', texte: '' }]);
    expect(coque.partages).toEqual(['Song.wav']);
  });

  it('garde les morceaux dans le dossier de la coque', async () => {
    const { coque, pont } = await monter();
    expect(await pont.fichiers.enregistrerSous('Song', '{}')).toEqual({
      ok: true,
      chemin: 'Song.atelier',
      nom: 'Song',
    });
    expect(coque.texteDe('Song.atelier')).toBe('{}');
    expect(await pont.fichiers.recents()).toMatchObject([{ chemin: 'Song.atelier', nom: 'Song', present: true }]);
  });
});

describe('le magasin de l’interface, sur le pont d’une coque', () => {
  it('redonne le projet entier à chaque moteur neuf : arrêté puis relancé, il le retrouve', async () => {
    const coque = new FausseCoque();
    const h = new FausseHorloge();
    const pont = poser(coque, { horloge: h, page: null, journal: () => undefined });
    const magasin = new Magasin(h);
    const projet: MessageDeLInterface[] = [{ type: 'projet_debut' }, note, { type: 'projet_fin' }];
    magasin.projetEntier = () => projet;
    magasin.brancher(pont);
    await passer();
    h.avancer(0);
    await passer();
    expect(magasin.moteur).toMatchObject({ etat: 'pret', lancement: 1 });
    expect(coque.recus).toEqual(projet);

    coque.dire(position(3));
    h.avancer(0);
    expect(magasin.position?.pas_morceau).toBe(3);

    coque.tomber();
    expect(magasin.moteur).toEqual({ etat: 'relance', raison: 'arrete', essai: 1 });
    // Une position figée mentirait.
    expect(magasin.position).toBeNull();
    expect(magasin.envoyer(note)).toBe(false);
    await passer();
    h.avancer(20);
    await passer();
    expect(magasin.moteur).toMatchObject({ etat: 'pret', lancement: 2, apres: 'arrete' });
    // Le moteur neuf est parti vide : tout ce qu'il a, on vient de le lui redonner.
    expect(coque.recus).toEqual(projet);
  });
});
