// Les fichiers de l'app et la carte de la DS, sur un faux volume sous mac/build/ : jamais /Volumes.
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { open, type FileHandle } from 'node:fs/promises';
import { join } from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import {
  importerSds,
  listerCartes,
  listerSds,
  parPaquets,
  relireParLeMoteur,
  SDS_PAR_DOSSIER,
  surUneCarte,
  suivreVolumes,
} from '../../src/principal/ds';
import { ecrire, lire, lireTexte, Recents, RECENTS_MAX } from '../../src/principal/fichiers';
import { dossierDEssai, FAUX_MOTEUR } from './dossier';

const DOSSIER = dossierDEssai('fichiers');
const VOLUMES = join(DOSSIER, 'volumes');
const CARTE = join(VOLUMES, 'R4');
const PROJETS = join(CARTE, 'takotakt', 'projets');
const TRAVAIL = join(DOSSIER, 'travail');

beforeEach(() => {
  rmSync(DOSSIER, { recursive: true, force: true });
  mkdirSync(PROJETS, { recursive: true });
  mkdirSync(TRAVAIL, { recursive: true });
  mkdirSync(join(VOLUMES, 'Autre disque', 'photos'), { recursive: true });
  writeFileSync(join(PROJETS, 'demo_2.sds'), 'FAUX Démo 2');
  writeFileSync(join(PROJETS, 'demo_10.SDS'), 'FAUX Démo 10');
  writeFileSync(join(PROJETS, 'casse.sds'), 'rien de bon');
  writeFileSync(join(PROJETS, '._demo_2.sds'), 'ce que macOS pose sur une carte FAT');
  writeFileSync(join(PROJETS, 'lisez.txt'), 'autre chose');
  mkdirSync(join(PROJETS, 'dossier.sds'));
});

/** Un fichier qui se lit à moitié, puis dont le volume s'en va. */
const retireEnRoute = (code: string): typeof open =>
  (async (...args: Parameters<typeof open>) => {
    const f = await open(...args);
    let lectures = 0;
    return {
      stat: () => f.stat(),
      read: (octets: Uint8Array, ou: number, n: number, place: number) => {
        if (lectures++ > 0) return Promise.reject(Object.assign(new Error(code), { code }));
        return f.read(octets, ou, Math.ceil(n / 2), place);
      },
      close: async () => {
        await f.close();
        throw Object.assign(new Error('EIO'), { code: 'EIO' });
      },
    } as unknown as FileHandle;
  }) as typeof open;

describe('écrire un projet', () => {
  it('remplace l’ancien d’un coup, et ne laisse rien à côté', async () => {
    const ou = join(TRAVAIL, 'Été.atelier');
    expect(await ecrire(ou, '{"a":1}')).toEqual({ ok: true });
    chmodSync(ou, 0o600);
    expect(await ecrire(ou, '{"a":"é"}')).toEqual({ ok: true });
    expect(await lireTexte(ou)).toEqual({ ok: true, texte: '{"a":"é"}' });
    expect(statSync(ou).mode & 0o777).toBe(0o600);
    expect(readdirSync(TRAVAIL)).toEqual(['Été.atelier']);
  });

  it('échoue sans toucher à l’ancien', async () => {
    const ou = join(TRAVAIL, 'x.atelier');
    await ecrire(ou, 'ancien');
    chmodSync(TRAVAIL, 0o500);
    expect(await ecrire(ou, 'nouveau')).toMatchObject({ ok: false, raison: 'interdit' });
    chmodSync(TRAVAIL, 0o700);
    expect(readFileSync(ou, 'utf8')).toBe('ancien');
    expect(await ecrire(join(DOSSIER, 'nulle', 'part.atelier'), 'x')).toMatchObject({ ok: false, raison: 'absent' });
    expect(await ecrire(TRAVAIL, 'x')).toMatchObject({ ok: false, raison: 'ecriture' });
    expect(readdirSync(TRAVAIL)).toEqual(['x.atelier']);
  });

  it('sous un nom aussi long que macOS le permet', async () => {
    const chemin = join(DOSSIER, `${'é'.repeat(80)}${'あ'.repeat(20)}.atelier`);
    expect(await ecrire(chemin, 'un')).toEqual({ ok: true });
    expect(await ecrire(chemin, 'deux')).toEqual({ ok: true });
    expect(readFileSync(chemin, 'utf8')).toBe('deux');
  });

  it('suit un alias sans le remplacer', async () => {
    const vrai = join(TRAVAIL, 'vrai.atelier');
    const alias = join(TRAVAIL, 'alias.atelier');
    await ecrire(vrai, '1');
    symlinkSync(vrai, alias);
    await ecrire(alias, '2');
    expect(readFileSync(vrai, 'utf8')).toBe('2');
    expect(readdirSync(TRAVAIL)).toHaveLength(2);
  });
});

describe('lire un fichier', () => {
  it('dit pourquoi il ne peut pas', async () => {
    expect(await lire(join(DOSSIER, 'rien'), 10)).toMatchObject({ ok: false, raison: 'absent' });
    expect(await lire(PROJETS, 10)).toMatchObject({ ok: false, raison: 'lecture' });
    expect(await lire(join(PROJETS, 'casse.sds'), 3)).toMatchObject({ ok: false, raison: 'trop_grand' });
    const ferme = join(TRAVAIL, 'ferme');
    writeFileSync(ferme, 'x');
    chmodSync(ferme, 0);
    expect(await lire(ferme, 10)).toMatchObject({ ok: false, raison: 'interdit' });
    writeFileSync(join(TRAVAIL, 'binaire'), Buffer.from([0xff, 0xfe, 0x00]));
    expect(await lireTexte(join(TRAVAIL, 'binaire'))).toMatchObject({ ok: false, raison: 'lecture' });
  });
});

describe('les récents', () => {
  it('se gardent d’un lancement à l’autre, le dernier d’abord, sans double', async () => {
    const ou = join(TRAVAIL, 'recents.json');
    const r = new Recents(ou);
    const a = join(TRAVAIL, 'a.atelier');
    writeFileSync(a, '{}');
    await Promise.all([r.ajouter(a), r.ajouter('/parti/b.atelier'), r.ajouter(a)]);
    // Sa date est celle de sa dernière modification ; un absent n'en a pas.
    const quand = new Date(2026, 11, 20, 9);
    utimesSync(a, quand, quand);
    const attendu = [
      { chemin: a, nom: 'a', present: true, modifie: quand.getTime() },
      { chemin: '/parti/b.atelier', nom: 'b', present: false },
    ];
    expect(await r.lister()).toEqual(attendu);
    const suivant = new Recents(ou);
    expect(await suivant.lister()).toEqual(attendu);
    for (let i = 0; i < 20; i++) await suivant.ajouter(`/x/${i}.atelier`);
    expect(await suivant.lister()).toHaveLength(RECENTS_MAX);
    await suivant.oublier();
    expect(await new Recents(ou).lister()).toEqual([]);
  });

  it('ne gardent que des chemins entiers', async () => {
    const ou = join(DOSSIER, 'recents.json');
    writeFileSync(ou, JSON.stringify(['../secret.atelier', '', 3, null, '/là/un.atelier', ['/x']]));
    const r = new Recents(ou);
    expect((await r.lister()).map((x) => x.chemin)).toEqual(['/là/un.atelier']);
    expect(await r.contient('../secret.atelier')).toBe(false);
  });

  it('ne craignent pas un fichier abîmé', async () => {
    const ou = join(TRAVAIL, 'recents.json');
    for (const abime of ['', '{', '{"a":1}', '[1, null, "/bon.atelier"]']) {
      writeFileSync(ou, abime);
      expect((await new Recents(ou).lister()).map((x) => x.chemin)).toEqual(
        abime.startsWith('[') ? ['/bon.atelier'] : [],
      );
    }
  });
});

describe('la carte de la DS', () => {
  it('se trouve parmi les volumes, avec ses seuls projets', async () => {
    symlinkSync('/', join(VOLUMES, 'Macintosh HD'));
    const cartes = await listerCartes(VOLUMES);
    expect(cartes.map((c) => [c.nom, c.chemin])).toEqual([['R4', PROJETS]]);
    expect(cartes[0]?.fichiers.map((f) => [f.nom, f.taille])).toEqual([
      ['casse', 11],
      ['demo_2', 12],
      ['demo_10', 13],
    ]);
    expect(cartes[0]?.fichiers[0]?.modifie).toBeGreaterThan(0);
    expect(await listerCartes(join(DOSSIER, 'nulle-part'))).toEqual([]);
    expect(await listerSds(join(DOSSIER, 'nulle-part'))).toMatchObject({ ok: false, raison: 'absent' });
  });

  it('ne mène pas hors du volume : un lien à la place d’un de ses dossiers ou d’un projet n’est pas suivi', async () => {
    // Un disque prêté, en APFS : ses liens mènent où il veut, sur le Mac ou à un partage du réseau.
    const ailleurs = join(DOSSIER, 'ailleurs');
    mkdirSync(join(ailleurs, 'projets'), { recursive: true });
    writeFileSync(join(ailleurs, 'projets', 'prive.sds'), 'FAUX Privé');
    mkdirSync(join(VOLUMES, 'Lien 1'));
    symlinkSync(ailleurs, join(VOLUMES, 'Lien 1', 'takotakt'));
    mkdirSync(join(VOLUMES, 'Lien 2', 'takotakt'), { recursive: true });
    symlinkSync(join(ailleurs, 'projets'), join(VOLUMES, 'Lien 2', 'takotakt', 'projets'));
    symlinkSync(join(ailleurs, 'projets', 'prive.sds'), join(PROJETS, 'lien.sds'));
    const cartes = await listerCartes(VOLUMES);
    expect(cartes.map((c) => c.nom)).toEqual(['R4']);
    expect(cartes[0]?.fichiers.map((f) => f.nom)).toEqual(['casse', 'demo_2', 'demo_10']);
    // Et si le lien prend la place d'un projet déjà listé.
    rmSync(join(PROJETS, 'demo_2.sds'));
    symlinkSync(join(ailleurs, 'projets', 'prive.sds'), join(PROJETS, 'demo_2.sds'));
    const r = await importerSds(join(PROJETS, 'demo_2.sds'), { programme: FAUX_MOTEUR, travail: TRAVAIL });
    expect(r).toMatchObject({ ok: false, raison: 'lecture' });
    expect(readdirSync(TRAVAIL)).toEqual([]);
  });

  it('pleine à craquer, ne donne pas une liste sans fin', async () => {
    const plein = join(DOSSIER, 'plein');
    mkdirSync(plein);
    for (let i = 0; i < SDS_PAR_DOSSIER + 5; i++) writeFileSync(join(plein, `${i}.sds`), '');
    const l = await listerSds(plein);
    expect(l.ok && l.dossier.fichiers.length).toBe(SDS_PAR_DOSSIER);
  });

  it('ne reçoit jamais un fichier de l’app', async () => {
    expect(await surUneCarte(join(CARTE, 'neuf.atelier'), VOLUMES)).toBe(true);
    expect(await surUneCarte(join(PROJETS, 'demo_2.sds'), VOLUMES)).toBe(true);
    symlinkSync(CARTE, join(TRAVAIL, 'raccourci'));
    expect(await surUneCarte(join(TRAVAIL, 'raccourci', 'x.atelier'), VOLUMES)).toBe(true);
    expect(await surUneCarte(join(VOLUMES, 'Autre disque', 'x.atelier'), VOLUMES)).toBe(false);
    expect(await surUneCarte(join(TRAVAIL, 'x.atelier'), VOLUMES)).toBe(false);
  });

  it('retirée en cours de lecture, n’est qu’une réponse de plus', async () => {
    const chemin = join(PROJETS, 'demo_2.sds');
    for (const [code, raison] of [
      ['EIO', 'lecture'],
      ['ENXIO', 'absent'],
      ['ENODEV', 'absent'],
    ] as const) {
      expect(await lire(chemin, 100, { ouvrir: retireEnRoute(code) })).toMatchObject({ ok: false, raison });
      expect(
        await importerSds(chemin, { programme: FAUX_MOTEUR, travail: TRAVAIL, ouvrir: retireEnRoute(code) }),
      ).toMatchObject({ ok: false, raison });
    }
    // Pour de vrai : le dossier s'efface pendant qu'on le liste et qu'on le lit.
    for (let i = 0; i < 300; i++) writeFileSync(join(PROJETS, `p${i}.sds`), 'FAUX p');
    const listes = Array.from({ length: 5 }, () => listerCartes(VOLUMES));
    const lectures = Array.from({ length: 300 }, (_, i) => lire(join(PROJETS, `p${i}.sds`), 100));
    rmSync(CARTE, { recursive: true });
    for (const l of await Promise.all(lectures)) if (!l.ok) expect(['absent', 'lecture']).toContain(l.raison);
    for (const l of await Promise.all(listes)) expect(l.length).toBeLessThanOrEqual(1);
    expect(await listerCartes(VOLUMES)).toEqual([]);
    expect(readdirSync(TRAVAIL)).toEqual([]);
  });

  it('branchée ou retirée, se signale', async () => {
    let avis = 0;
    let dire: () => void = () => undefined;
    const fin = suivreVolumes(VOLUMES, () => {
      avis++;
      dire();
    });
    // Le guet de macOS met un moment à s'installer : on branche des volumes jusqu'à ce qu'il parle.
    await new Promise<void>((ok) => {
      dire = ok;
      let i = 0;
      const brancher = (): void => {
        if (avis > 0) return;
        mkdirSync(join(VOLUMES, `cle-${i++}`));
        setTimeout(brancher, 500);
      };
      brancher();
    });
    expect(avis).toBe(1);
    fin();
    suivreVolumes(join(DOSSIER, 'nulle-part'), () => undefined)();
  });
});

describe('relire un projet de la DS par le moteur', () => {
  it('rend son vidage et le fichier, sans laisser de copie ni toucher la carte', async () => {
    const chemin = join(PROJETS, 'demo_2.sds');
    chmodSync(chemin, 0o400);
    chmodSync(PROJETS, 0o500);
    const r = await importerSds(chemin, { programme: FAUX_MOTEUR, travail: TRAVAIL });
    chmodSync(PROJETS, 0o700);
    expect(r).toEqual({
      ok: true,
      projet: { format: 'takotakt-ds', version: 7, fichier: 'demo_2.sds', nom: 'Démo 2' },
      sds: new Uint8Array(readFileSync(chemin)),
      sons: {},
    });
    expect(readdirSync(TRAVAIL)).toEqual([]);
  });

  it('rend ses erreurs', async () => {
    const options = { programme: FAUX_MOTEUR, travail: TRAVAIL };
    const casse = await importerSds(join(PROJETS, 'casse.sds'), options);
    expect(casse).toMatchObject({ ok: false, raison: 'illisible' });
    expect(casse.ok ? '' : casse.detail).toContain('casse.sds');
    expect(await importerSds(join(PROJETS, 'parti.sds'), options)).toMatchObject({ ok: false, raison: 'absent' });
    const sans = { ...options, programme: '/nulle/part' };
    expect(await importerSds(join(PROJETS, 'demo_2.sds'), sans)).toMatchObject({ ok: false, raison: 'moteur' });
    // Un programme qui répond autre chose que du JSON.
    expect(await relireParLeMoteur('/bin/echo', 'x')).toMatchObject({ ok: false, raison: 'moteur' });
    expect(readdirSync(TRAVAIL)).toEqual([]);
  });

  it('n’attend pas toujours un moteur figé, et le tue si l’app se ferme', async () => {
    const chemin = join(PROJETS, 'fige.sds');
    writeFileSync(chemin, 'FIGE');
    const options = { programme: FAUX_MOTEUR, travail: TRAVAIL };
    expect(await importerSds(chemin, { ...options, patience: 1000 })).toMatchObject({ ok: false, raison: 'moteur' });
    const arret = new AbortController();
    const long = importerSds(chemin, { ...options, arret: arret.signal });
    setTimeout(() => arret.abort(), 200);
    expect(await long).toMatchObject({ ok: false, raison: 'moteur' });
    expect(existsSync(TRAVAIL) && readdirSync(TRAVAIL)).toEqual([]);
  });

  it('en relit quatre à la fois, pas plus', async () => {
    const paquets = parPaquets(4);
    let enCours = 0;
    let max = 0;
    const faits = await Promise.all(
      Array.from({ length: 25 }, (_, i) =>
        paquets(async () => {
          max = Math.max(max, ++enCours);
          await new Promise((ok) => setTimeout(ok, 1));
          enCours--;
          if (i % 7 === 3) throw new Error('raté');
          return i;
        }).catch(() => -1),
      ),
    );
    expect(max).toBe(4);
    expect(faits.filter((x) => x >= 0)).toHaveLength(21);
  });
});
