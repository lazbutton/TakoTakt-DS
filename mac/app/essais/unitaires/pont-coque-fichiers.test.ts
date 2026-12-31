// Pont.fichiers, Pont.morceaux et Pont.ds dans une coque (pont-coque/fichiers.ts, ds.ts), sur un dossier en mémoire : le
// dossier de l'app est la bibliothèque ; ce qui vient d'ailleurs y entre en copie ; l'export s'y écrit puis se partage.
import { describe, expect, it } from 'vitest';

import type { MessageVersMoteur } from '../../src/gen/protocole';
import type { DossierSds, MessageDuMoteur } from '../../src/pont/api';
import { dsDeCoque } from '../../src/pont-coque/ds';
import { fichiersDeCoque, type FichiersDeCoque, type Rangement } from '../../src/pont-coque/fichiers';
import { TAILLE_MAX } from '../../src/modele/lire';
import { FausseCoque, RACINE } from './pont-coque-faux';

interface Monte extends FichiersDeCoque {
  coque: FausseCoque;
  f: FichiersDeCoque['fichiers'];
  /** Ce qui est parti au moteur hors du lot de l'interface. */
  partis: MessageVersMoteur[];
  /** Ce que la page garde d'un lancement à l'autre. */
  garde: Map<string, string>;
  ds: ReturnType<typeof dsDeCoque>;
  /** Le moteur est-il là ? */
  moteur: { la: boolean };
}
function monter(garde = new Map<string, string>(), coque = new FausseCoque()): Monte {
  const partis: MessageVersMoteur[] = [];
  const moteur = { la: true };
  const rangement: Rangement = {
    getItem: (cle) => garde.get(cle) ?? null,
    setItem: (cle, valeur) => void garde.set(cle, valeur),
    removeItem: (cle) => void garde.delete(cle),
  };
  const ds = dsDeCoque(coque);
  const coffre = fichiersDeCoque({
    coque,
    envoyer: (messages) => {
      if (moteur.la) partis.push(...messages);
      return moteur.la;
    },
    rangement,
    garderUnSds: ds.garderUnSds,
  });
  return { ...coffre, coque, f: coffre.fichiers, partis, garde, ds, moteur };
}
const octets = (texte: string): Uint8Array => new TextEncoder().encode(texte);
const SDS = Uint8Array.of(0x53, 0x59, 0x44, 0x53, 9, 0, 0, 0);
const fini = (chemin: string, ok = 1): Extract<MessageDuMoteur, { type: 'export_fini' }> => ({
  type: 'export_fini',
  ok,
  chemin,
  texte: ok === 1 ? '' : 'cancelled',
});

describe('les morceaux dans le dossier d’une coque', () => {
  it('les derniers : le dernier ouvert d’abord, puis le dernier écrit, douze au plus', async () => {
    const { coque, f, garde } = monter();
    expect(await f.recents()).toEqual([]);
    coque.ecrireUnFichier('Ancien.atelier', '{}', 100);
    coque.ecrireUnFichier('Neuf.atelier', '{}', 300);
    coque.ecrireUnFichier('Entre deux.atelier', '{}', 200);
    // Ni un autre fichier, ni un fichier caché, ni ce qui est dans un sous-dossier.
    coque.ecrireUnFichier('notes.txt', 'x', 900);
    coque.ecrireUnFichier('.cache.atelier', '{}', 900);
    coque.ecrireUnFichier('exports/Song.atelier', '{}', 900);
    coque.ecrireUnFichier('.atelier', '{}', 900);
    const parDate = [
      { chemin: 'Neuf.atelier', nom: 'Neuf', present: true, modifie: 300 },
      { chemin: 'Entre deux.atelier', nom: 'Entre deux', present: true, modifie: 200 },
      { chemin: 'Ancien.atelier', nom: 'Ancien', present: true, modifie: 100 },
    ];
    expect(await f.recents()).toEqual(parDate);
    // Regarder un morceau ne change pas l'ordre ; le rouvrir le remonte en tête, et l'app relancée s'en souvient.
    await f.regarder('Ancien.atelier');
    expect(await f.recents()).toEqual(parDate);
    await f.rouvrir('Ancien.atelier');
    expect((await f.recents()).map((r) => r.nom)).toEqual(['Ancien', 'Neuf', 'Entre deux']);
    expect((await monter(garde, coque).f.recents()).map((r) => r.nom)).toEqual(['Ancien', 'Neuf', 'Entre deux']);
    // « Oublier » ne retire aucun morceau : seulement l'ordre.
    await f.oublierRecents();
    expect(await f.recents()).toEqual(parDate);
    for (let i = 0; i < 20; i++) coque.ecrireUnFichier(`Song ${i}.atelier`, '{}', 1000 + i);
    const tous = await f.recents();
    expect(tous).toHaveLength(12);
    expect(tous[0]?.nom).toBe('Song 19');
    // L'étagère de SONG, elle, montre tout le dossier (S442).
    const dossier = await monter(garde, coque).morceaux.lister();
    expect(dossier).toHaveLength(23);
    expect(dossier.slice(0, 12)).toEqual(tous);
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

  it('enregistre à sa place ; « sous » : dans le dossier, sous un nom libre, sans rien remplacer ni rien demander', async () => {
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
    // Aucune feuille du système ne s'est ouverte.
    expect(coque.demandes).toEqual([]);
    // Le dernier écrit est celui que l'app rouvrira.
    expect((await f.recents())[0]?.chemin).toBe('Untitled 2.atelier');
  });

  it('ouvrir : le sélecteur du système, puis une copie dans le dossier ; le même fichier ne fait pas deux morceaux', async () => {
    const { coque, f } = monter();
    // Refermé sans rien choisir.
    expect(await f.ouvrir()).toEqual({ ok: false, raison: 'annule', detail: '' });
    expect(coque.demandes).toEqual([{ extensions: ['atelier'], plusieurs: false }]);

    coque.choix.push([{ nom: 'Tune.atelier', octets: octets('{"nom":"Tune"}') }]);
    expect(await f.ouvrir()).toEqual({ ok: true, chemin: 'Tune.atelier', nom: 'Tune', texte: '{"nom":"Tune"}' });
    expect(coque.texteDe('Tune.atelier')).toBe('{"nom":"Tune"}');
    // Le même, choisi encore : c'est celui du dossier qu'on ouvre, sans le récrire.
    const { modifie } = coque.fichiers.get('Tune.atelier') ?? { modifie: 0 };
    coque.choix.push([{ nom: 'Tune.atelier', octets: octets('{"nom":"Tune"}') }]);
    expect(await f.ouvrir()).toMatchObject({ ok: true, chemin: 'Tune.atelier' });
    expect(coque.fichiers.get('Tune.atelier')?.modifie).toBe(modifie);
    expect([...coque.fichiers.keys()]).toEqual(['Tune.atelier']);
    // Un autre du même nom : à côté, rien n'est remplacé.
    coque.choix.push([{ nom: 'Tune.atelier', octets: octets('{"nom":"Autre"}') }]);
    expect(await f.ouvrir()).toMatchObject({
      ok: true,
      chemin: 'Tune 2.atelier',
      nom: 'Tune 2',
      texte: '{"nom":"Autre"}',
    });
    expect(coque.texteDe('Tune.atelier')).toBe('{"nom":"Tune"}');
    expect((await f.recents())[0]?.chemin).toBe('Tune 2.atelier');
    // Ce qui n'est pas un projet n'entre pas dans le dossier.
    // (Un nom en lettres décomposées, comme un Mac le donne, est le même nom : pont-coque-fil.test.ts.)
    coque.choix.push([{ nom: 'Faux.atelier', octets: octets('RIFF....') }]);
    expect(await f.ouvrir()).toMatchObject({ ok: false, raison: 'lecture' });
    coque.choix.push([{ nom: 'Gros.atelier', octets: new Uint8Array(TAILLE_MAX + 1).fill(0x7b) }]);
    expect(await f.ouvrir()).toMatchObject({ ok: false, raison: 'trop_grand' });
    coque.choix.push([{ nom: '../../Loin.atelier', octets: octets('{}') }]);
    expect(await f.ouvrir()).toMatchObject({ ok: true, chemin: 'Loin.atelier' });
    expect([...coque.fichiers.keys()].sort()).toEqual(['Loin.atelier', 'Tune 2.atelier', 'Tune.atelier']);
  });

  it('plusieurs projets importés d’un coup : chacun son fichier, le premier en tête', async () => {
    const { coque, f } = monter();
    coque.ecrireUnFichier('demo.atelier', '{"v":0}');
    const r = await f.enregistrerTous([
      { nom: 'demo', texte: '{"v":1}' },
      { nom: 'autre', texte: '{"v":2}' },
    ]);
    expect(r).toEqual({
      ok: true,
      dossier: 'Atelier',
      fichiers: [
        { chemin: 'demo 2.atelier', nom: 'demo 2' },
        { chemin: 'autre.atelier', nom: 'autre' },
      ],
    });
    expect(coque.texteDe('demo.atelier')).toBe('{"v":0}');
    expect((await f.recents())[0]?.chemin).toBe('demo 2.atelier');
    expect(await f.enregistrerTous('x' as never)).toMatchObject({ ok: false, raison: 'refuse' });
  });

  it('les samples d’un fût : le sélecteur, huit au plus, leurs octets et leur nom', async () => {
    const { coque, f } = monter();
    expect(await f.ouvrirSons()).toMatchObject({ ok: false, raison: 'annule' });
    expect(coque.demandes[0]).toMatchObject({ plusieurs: true });
    expect(coque.demandes[0]?.extensions).toContain('wav');
    coque.choix.push(Array.from({ length: 10 }, (_, i) => ({ nom: `Kick ${i}.wav`, octets: Uint8Array.of(i) })));
    const r = await f.ouvrirSons();
    expect(r).toMatchObject({ ok: true, laisses: 2 });
    expect(r.ok && r.sons.map((s) => s.nom)).toEqual(Array.from({ length: 8 }, (_, i) => `Kick ${i}.wav`));
    expect(r.ok && r.sons[3]?.octets).toEqual(Uint8Array.of(3));
  });
});

describe('les morceaux du dossier (Pont.morceaux)', () => {
  it('renommer : le fichier change de nom d’un coup, sans prendre celui d’un autre', async () => {
    const { coque, f, morceaux } = monter();
    coque.ecrireUnFichier('Song.atelier', '{"v":1}');
    coque.ecrireUnFichier('Tune.atelier', '{"v":2}');
    await f.rouvrir('Song.atelier');
    expect(await morceaux.renommer('Song.atelier', 'First take')).toEqual({
      ok: true,
      chemin: 'First take.atelier',
      nom: 'First take',
    });
    expect(coque.texteDe('First take.atelier')).toBe('{"v":1}');
    expect(coque.fichiers.has('Song.atelier')).toBe(false);
    // Il reste celui que l'app rouvrira.
    expect((await f.recents())[0]?.chemin).toBe('First take.atelier');
    // Un nom pris : le nom libre d'après, et l'autre morceau reste intact.
    expect(await morceaux.renommer('First take.atelier', 'Tune')).toMatchObject({ ok: true, chemin: 'Tune 2.atelier' });
    expect(coque.texteDe('Tune.atelier')).toBe('{"v":2}');
    // Le même nom : rien à faire. Une autre casse : c'est le même fichier, il la prend.
    expect(await morceaux.renommer('Tune 2.atelier', 'Tune 2')).toMatchObject({ ok: true, chemin: 'Tune 2.atelier' });
    expect(await morceaux.renommer('Tune 2.atelier', 'TUNE 2')).toMatchObject({ ok: true, chemin: 'TUNE 2.atelier' });
    expect(coque.fichiers.has('TUNE 2.atelier')).toBe(true);
    expect(await morceaux.renommer('Parti.atelier', 'x')).toMatchObject({ ok: false, raison: 'absent' });
    expect(await morceaux.renommer('../x.atelier', 'x')).toMatchObject({ ok: false, raison: 'refuse' });
    expect(await morceaux.renommer('TUNE 2.atelier', '../../etc')).toMatchObject({ ok: true, chemin: 'etc.atelier' });
  });

  it('recopier, retirer, partager', async () => {
    const { coque, f, morceaux } = monter();
    coque.ecrireUnFichier('Song.atelier', '{"v":1}');
    expect(await morceaux.dupliquer('Song.atelier')).toEqual({ ok: true, chemin: 'Song 2.atelier', nom: 'Song 2' });
    expect(await morceaux.dupliquer('Song.atelier')).toMatchObject({ chemin: 'Song 3.atelier' });
    expect(coque.texteDe('Song 2.atelier')).toBe('{"v":1}');
    await f.rouvrir('Song 2.atelier');
    expect(await morceaux.retirer('Song 2.atelier')).toEqual({ ok: true });
    expect(coque.fichiers.has('Song 2.atelier')).toBe(false);
    expect((await f.recents()).map((r) => r.chemin).sort()).toEqual(['Song 3.atelier', 'Song.atelier']);
    expect(await morceaux.partager('Song.atelier')).toEqual({ ok: true });
    expect(coque.partages).toEqual(['Song.atelier']);
    for (const m of [morceaux.dupliquer('notes.txt'), morceaux.retirer('a/b.atelier'), morceaux.partager('x.wav')]) {
      expect(await m).toMatchObject({ ok: false, raison: 'refuse' });
    }
  });
});

describe('« Ouvrir avec » : le fichier qu’une autre app donne', () => {
  it('un .atelier entre dans le dossier et s’ouvre ; pris, il n’attend plus', async () => {
    const { coque, f } = monter();
    let prevenus = 0;
    const fin = f.suivreRecus(() => void prevenus++);
    expect(await f.prendreRecu()).toBeNull();
    coque.offrir('Reçu.atelier', '{"nom":"Reçu"}');
    expect(prevenus).toBe(1);
    expect(await f.prendreRecu()).toBe('atelier');
    // Rien n'est écrit tant que la page n'a pas décidé de l'ouvrir.
    expect(coque.fichiers.size).toBe(0);
    expect(await f.lireRecu()).toEqual({
      ok: true,
      sorte: 'atelier',
      chemin: 'Reçu.atelier',
      nom: 'Reçu',
      texte: '{"nom":"Reçu"}',
    });
    expect(coque.texteDe('Reçu.atelier')).toBe('{"nom":"Reçu"}');
    // Une fois.
    expect(await f.lireRecu()).toMatchObject({ ok: false, raison: 'refuse' });
    expect(await f.prendreRecu()).toBeNull();
    // Le fichier du dossier, touché dans Fichiers : il s'ouvre sur place, sans copie.
    coque.offrir('Reçu.atelier', '{"nom":"Reçu"}');
    expect(await f.prendreRecu()).toBe('atelier');
    expect(await f.lireRecu()).toMatchObject({ ok: true, chemin: 'Reçu.atelier' });
    expect(coque.fichiers.size).toBe(1);
    fin();
    coque.offrir('Autre.atelier', '{}');
    expect(prevenus).toBe(2);
  });

  it('celui qui a lancé l’app attendait déjà ; pris puis laissé, il est oublié', async () => {
    const coque = new FausseCoque();
    coque.offrir('Lance.atelier', '{}');
    const { f } = monter(new Map(), coque);
    let prevenus = 0;
    f.suivreRecus(() => void prevenus++);
    expect(prevenus).toBe(1);
    expect(await f.prendreRecu()).toBe('atelier');
    coque.offrir('Suivant.ATELIER', '{"n":2}');
    // Le premier, pris mais pas lu (« Annuler »), laisse la place au suivant.
    expect(await f.prendreRecu()).toBe('atelier');
    expect(await f.lireRecu()).toMatchObject({ ok: true, chemin: 'Suivant.atelier', texte: '{"n":2}' });
  });

  it('un .sds mène à l’import ; une autre sorte, ou un faux, est dit sans rien ouvrir', async () => {
    const { coque, f, ds } = monter();
    coque.importe = (sds, fichier) => JSON.stringify({ nom: fichier, octets: sds.length, samples: ['Aurora', ''] });
    coque.offrir('demo.sds', SDS);
    expect(await f.prendreRecu()).toBe('sds');
    const recu = await f.lireRecu();
    expect(recu).toMatchObject({
      ok: true,
      sorte: 'sds',
      dossier: { nom: 'demo', fichiers: [{ nom: 'demo', taille: 8 }] },
    });
    const dossier = (recu as { dossier: DossierSds }).dossier;
    const chemin = dossier.fichiers[0]?.chemin ?? '';
    // Rien n'est entré dans le dossier de l'app : le morceau importé emportera son .sds.
    expect(coque.fichiers.size).toBe(0);
    expect(await ds.ds.importer(chemin)).toEqual({
      ok: true,
      projet: { nom: 'demo.sds', octets: 8, samples: ['Aurora', ''] },
      sds: SDS,
      sons: {},
    });
    expect(await ds.ds.importer('demo.sds')).toMatchObject({ ok: false, raison: 'refuse' });

    coque.offrir('photo.png', 'x');
    expect(await f.prendreRecu()).toBe('autre');
    expect(await f.lireRecu()).toMatchObject({ ok: false, raison: 'refuse' });
    coque.offrir('faux.sds', 'pas un projet');
    expect(await f.prendreRecu()).toBe('sds');
    expect(await f.lireRecu()).toMatchObject({ ok: false, raison: 'illisible' });
    coque.offrir('faux.atelier', 'pas un projet');
    expect(await f.prendreRecu()).toBe('atelier');
    expect(await f.lireRecu()).toMatchObject({ ok: false, raison: 'lecture' });
    expect(coque.fichiers.size).toBe(0);
  });
});

describe('les projets de la DS, sans carte (Pont.ds)', () => {
  it('des fichiers choisis à la place d’un dossier ; les sons du Lab choisis avec eux vont aux projets qui les nomment', async () => {
    const { coque, ds } = monter();
    expect(await ds.ds.cartes()).toEqual([]);
    expect(await ds.ds.choisirDossier()).toMatchObject({ ok: false, raison: 'annule' });
    expect(coque.demandes[0]).toEqual({ extensions: ['sds', 'son'], plusieurs: true });
    coque.choix.push([
      { nom: 'b.sds', octets: SDS },
      { nom: 'a.SDS', octets: SDS },
      { nom: 'faux.sds', octets: octets('nope') },
      { nom: 'aurora.son', octets: Uint8Array.of(7, 7) },
      { nom: 'notes.txt', octets: octets('x') },
    ]);
    const r = await ds.ds.choisirDossier();
    expect(r).toMatchObject({ ok: true, dossier: { fichiers: [{ nom: 'a' }, { nom: 'b' }] } });
    const [a] = r.ok ? r.dossier.fichiers : [];
    coque.importe = () => JSON.stringify({ samples: ['Aurora', 'Absent'], samples_futs: [''] });
    // La carte de la DS ne distingue pas Aurora.son d'aurora.son ; celui qui manque n'empêche rien.
    expect(await ds.ds.importer(a?.chemin ?? '')).toMatchObject({ ok: true, sons: { Aurora: Uint8Array.of(7, 7) } });
    // Un .sds que le moteur ne lit pas (une DS plus récente que l'app).
    coque.importe = () => null;
    expect(await ds.ds.importer(a?.chemin ?? '')).toMatchObject({ ok: false, raison: 'illisible' });
    coque.importe = () => '{ pas du json';
    expect(await ds.ds.importer(a?.chemin ?? '')).toMatchObject({ ok: false, raison: 'illisible' });
    expect(await ds.ds.apercu(SDS)).toMatchObject({ ok: false, raison: 'refuse' });
  });
});

describe('l’export, dans le dossier de l’app', () => {
  const demande = { nom: 'Song', quoi: 0, format: 0, frequence: 48_000, mesures: 4 } as const;

  it('le morceau : le moteur l’écrit sous un nom libre du dossier, puis la feuille de partage s’ouvre', async () => {
    const { coque, f, partis, retoucher } = monter();
    coque.ecrireUnFichier('Song.wav', 'un export d’avant');
    expect(await f.exporter(demande)).toEqual({ ok: true, chemin: 'Song 2.wav' });
    // Le moteur reçoit un chemin entier, que la coque a donné ; l'interface, elle, n'a que le nom du dossier.
    expect(partis).toEqual([
      { type: 'exporter', chemin: `${RACINE}Song 2.wav`, quoi: 0, format: 0, frequence: 48_000, mesures: 4 },
    ]);
    // Un seul à la fois.
    expect(await f.exporter(demande)).toMatchObject({ ok: false, raison: 'refuse' });
    expect(coque.partages).toEqual([]);
    expect(await retoucher(fini(`${RACINE}Song 2.wav`))).toEqual(fini('Song 2.wav'));
    expect(coque.partages).toEqual(['Song 2.wav']);
    // Ce qui n'est pas la fin d'un export passe tel quel, et sans attendre.
    const position = { type: 'charge', part: 0.1 } as unknown as MessageDuMoteur;
    expect(retoucher(position)).toBe(position);
    // Le déroulé.
    expect(await f.exporter({ ...demande, deroule: true })).toMatchObject({ ok: true });
    expect(partis[1]).toEqual({
      type: 'exporter_deroule',
      chemin: `${RACINE}Song 2.wav`,
      quoi: 0,
      format: 0,
      frequence: 48_000,
    });
  });

  it('la destination est toujours le dossier de l’app ; un chemin que l’app n’a pas donné est refusé', async () => {
    const { f, partis } = monter();
    expect(await f.destination({ nom: 'Song', quoi: 0, changer: false })).toEqual({ ok: true, chemin: 'Song.wav' });
    expect(await f.destination({ nom: 'Song', quoi: 1, changer: true })).toEqual({ ok: true, chemin: 'Song' });
    expect(await f.destination({ nom: 'Song', quoi: 7 } as never)).toMatchObject({ ok: false, raison: 'refuse' });
    expect(await f.exporter({ ...demande, chemin: '/tmp/x.wav' })).toMatchObject({ ok: false, raison: 'refuse' });
    expect(await f.exporter({ ...demande, chemin: 'Song' })).toMatchObject({ ok: false, raison: 'refuse' });
    expect(await f.exporter({ ...demande, chemin: 'Song.wav' })).toEqual({ ok: true, chemin: 'Song.wav' });
    expect(partis).toHaveLength(1);
    for (const mauvaise of [
      { ...demande, format: 9 },
      { ...demande, frequence: 1.5 },
      { ...demande, noms: 'x' },
      null,
    ]) {
      expect(await f.exporter(mauvaise as never)).toMatchObject({ ok: false, raison: 'refuse' });
    }
  });

  it('les pistes : écrites à part, puis chacune sous son nom ; un export raté ne laisse rien', async () => {
    const { coque, f, partis, retoucher, moteur } = monter();
    const pistes = {
      ...demande,
      quoi: 1,
      noms: [
        { tranche: 0, nom: '1 Chords' },
        { tranche: 8, nom: '6 Lead/solo' },
      ],
    } as const;
    expect(await f.exporter(pistes)).toEqual({ ok: true, chemin: 'Song' });
    const entier = (partis[0] as { chemin: string }).chemin;
    expect(entier.startsWith(RACINE)).toBe(true);
    const ou = entier.slice(RACINE.length);
    expect(ou).toMatch(/^Song\/\.export-\w+$/);
    expect(coque.dossiers.has(ou)).toBe(true);
    // Le moteur nomme ses fichiers d'après la tranche.
    coque.ecrireUnFichier(`${ou}/1 Accords.wav`, 'a');
    coque.ecrireUnFichier(`${ou}/9 Track 6.wav`, 'b');
    coque.ecrireUnFichier(`${ou}/5 Drums.wav`, 'c');
    expect(await retoucher(fini(entier))).toEqual(fini('Song'));
    expect([...coque.fichiers.keys()].sort()).toEqual([
      'Song/1 Chords.wav',
      'Song/5 Drums.wav',
      'Song/6 Lead solo.wav',
    ]);
    expect(coque.dossiers.has(ou)).toBe(false);
    expect(coque.partages).toEqual(['Song']);

    // Abandonné en route : ni dossier de travail, ni dossier vide, ni feuille de partage.
    expect(await f.exporter({ ...pistes, nom: 'Raté' })).toEqual({ ok: true, chemin: 'Raté' });
    const travail = (partis[1] as { chemin: string }).chemin.slice(RACINE.length);
    coque.ecrireUnFichier(`${travail}/1 Accords.wav`, 'moitié');
    // Ce que le moteur dit de l'échec nomme son chemin : l'interface n'en voit rien.
    const rate = { ...fini(`${RACINE}${travail}`, 0), texte: `${RACINE}${travail}/1 Accords.wav : No space left` };
    expect(await retoucher(rate)).toEqual({ ...fini('Raté', 0), texte: `${travail}/1 Accords.wav : No space left` });
    expect([...coque.fichiers.keys()].filter((n) => n.startsWith('Raté'))).toEqual([]);
    expect(coque.dossiers.has('Raté')).toBe(false);
    expect(coque.partages).toEqual(['Song']);

    // Le moteur n'est pas là : rien n'est laissé non plus, et un autre export peut partir.
    moteur.la = false;
    expect(await f.exporter({ ...pistes, nom: 'Seul' })).toMatchObject({ ok: false, raison: 'moteur' });
    expect(coque.dossiers.has('Seul')).toBe(false);
    moteur.la = true;
    expect(await f.exporter({ ...demande, quoi: 1 })).toEqual({ ok: true, chemin: 'Song 2' });
    // Sans noms donnés : le moteur écrit droit dans le dossier.
    expect(partis.at(-1)).toMatchObject({ chemin: `${RACINE}Song 2`, quoi: 1 });
  });
});
