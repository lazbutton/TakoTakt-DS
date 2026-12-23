// Un fichier donné par macOS (S48), sans Electron : ce que le processus principal en garde et ce qu'il refuse, puis ce
// que l'interface en fait, devant un faux pont.
import { execFileSync } from 'node:child_process';
import { mkdirSync, symlinkSync, truncateSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Import } from '../../src/interface/etat/import.svelte';
import { Lieux } from '../../src/interface/etat/lieux.svelte';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { Reception } from '../../src/interface/etat/recus';
import { COQUE } from '../../src/interface/textes/coque';
import { RECUS } from '../../src/interface/textes/recus';
import { ecrireProjet, importerProjet, projetNeuf } from '../../src/modele';
import type { DossierSds, FichierRecu, Resultat, SorteRecue } from '../../src/pont/api';
import { juger, Recus, sorteDe } from '../../src/principal/recus';
import { DEMO, DEMO_SDS } from './demo';
import { dossierDEssai } from './dossier';
import { FausseHorloge } from './horloge';

const DOSSIER = dossierDEssai('recus');
const PROJET = ecrireProjet(projetNeuf('Reçu'));

describe('ce qu’un fichier est', () => {
  const poser = (nom: string, contenu: string | Uint8Array): string => {
    const chemin = join(DOSSIER, nom);
    writeFileSync(chemin, contenu);
    return chemin;
  };

  it('son extension dit sa sorte, quelle que soit sa casse', () => {
    expect(['/a/x.atelier', '/a/X.ATELIER', '/a/x.sds', '/a/x.Sds'].map(sorteDe)).toEqual([
      'atelier',
      'atelier',
      'sds',
      'sds',
    ]);
    for (const c of ['/a/x.txt', '/a/x', '/a/.atelier', '/a/x.atelier.txt', '/a.sds/x', '']) {
      expect(sorteDe(c), c).toBe('autre');
    }
  });

  it('un projet, un .sds : celui-là, sans ses voisins', async () => {
    const atelier = poser('bon.atelier', PROJET);
    expect(await juger(atelier)).toEqual({ ok: true, sorte: 'atelier', chemin: atelier });
    const sds = poser('demo.sds', DEMO_SDS);
    poser('voisin.sds', DEMO_SDS);
    expect(await juger(sds)).toMatchObject({
      ok: true,
      sorte: 'sds',
      dossier: { nom: 'demo.sds', chemin: DOSSIER, fichiers: [{ chemin: sds, nom: 'demo', taille: DEMO_SDS.length }] },
    });
  });

  it('un contenu d’une autre sorte que son extension est refusé', async () => {
    expect(await juger(poser('faux.atelier', DEMO_SDS))).toMatchObject({ ok: false, raison: 'lecture' });
    expect(await juger(poser('faux.sds', PROJET))).toMatchObject({ ok: false, raison: 'illisible' });
    expect(await juger(poser('vide.atelier', ''))).toMatchObject({ ok: false, raison: 'lecture' });
    expect(await juger(poser('vide.sds', ''))).toMatchObject({ ok: false, raison: 'illisible' });
    expect(await juger(poser('notes.txt', PROJET))).toMatchObject({ ok: false, raison: 'refuse' });
  });

  it('un fichier trop gros est refusé, à un octet près', async () => {
    const atelier = poser('gros.atelier', PROJET);
    truncateSync(atelier, 8 * 1024 * 1024);
    expect(await juger(atelier)).toMatchObject({ ok: true });
    truncateSync(atelier, 8 * 1024 * 1024 + 1);
    expect(await juger(atelier)).toMatchObject({ ok: false, raison: 'trop_grand' });
    const sds = poser('gros.sds', DEMO_SDS);
    truncateSync(sds, 1024 * 1024);
    expect(await juger(sds)).toMatchObject({ ok: true });
    truncateSync(sds, 1024 * 1024 + 1);
    expect(await juger(sds)).toMatchObject({ ok: false, raison: 'trop_grand' });
  });

  it('ni un dossier, ni un tube, ni un fichier parti', async () => {
    mkdirSync(join(DOSSIER, 'dossier.atelier'));
    expect(await juger(join(DOSSIER, 'dossier.atelier'))).toMatchObject({ ok: false, raison: 'lecture' });
    // Un tube que personne ne remplit retiendrait l'app pour toujours.
    execFileSync('/usr/bin/mkfifo', [join(DOSSIER, 'tube.sds')]);
    expect(await juger(join(DOSSIER, 'tube.sds'))).toMatchObject({ ok: false, raison: 'lecture' });
    expect(await juger(join(DOSSIER, 'parti.sds'))).toMatchObject({ ok: false, raison: 'absent' });
  });

  it('un lien vaut ce qu’il désigne', async () => {
    const vrai = poser('vrai.atelier', PROJET);
    symlinkSync(vrai, join(DOSSIER, 'lien.atelier'));
    expect(await juger(join(DOSSIER, 'lien.atelier'))).toMatchObject({ ok: true, chemin: vrai });
    symlinkSync(poser('secret.json', '{"cle":1}'), join(DOSSIER, 'deguise.atelier'));
    expect(await juger(join(DOSSIER, 'deguise.atelier'))).toMatchObject({ ok: false, raison: 'refuse' });
  });
});

describe('ce que l’app garde', () => {
  const monter = (): { r: Recus; dits: () => number } => {
    let n = 0;
    return { r: new Recus(() => n++), dits: () => n };
  };

  it('un seul fichier, pris une fois, lu une fois', async () => {
    const { r, dits } = monter();
    expect(r.prendre()).toBeNull();
    expect(await r.juger()).toMatchObject({ ok: false, raison: 'refuse' });
    const chemin = join(DOSSIER, 'un.atelier');
    writeFileSync(chemin, PROJET);
    r.recevoir(chemin);
    expect(dits()).toBe(1);
    expect(r.prendre()).toBe('atelier');
    expect(await r.juger()).toMatchObject({ ok: true, chemin });
    expect(await r.juger()).toMatchObject({ ok: false, raison: 'refuse' });
    expect(r.prendre()).toBeNull();
  });

  it('le dernier venu remplace celui qui attendait ; une autre sorte ne le chasse pas', () => {
    const { r } = monter();
    r.recevoir('/a/x.txt');
    r.recevoir('/a/x.atelier');
    r.recevoir('/a/y.sds');
    r.recevoir('/a/z.txt');
    expect(r.prendre()).toBe('sds');
    r.recevoir('/a/z.txt');
    expect(r.prendre()).toBe('autre');
  });

  it('pris et laissé, il est oublié ; pas encore pris, il se redit', async () => {
    const { r, dits } = monter();
    r.rappeler();
    expect(dits()).toBe(0);
    r.recevoir('/a/x.atelier');
    r.rappeler();
    expect(dits()).toBe(2);
    r.prendre();
    r.rappeler();
    expect(dits()).toBe(2);
    expect(r.prendre()).toBeNull();
    expect(await r.juger()).toMatchObject({ ok: false, raison: 'refuse' });
  });
});

describe('ce que l’interface en fait', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const demo = importerProjet(DEMO, DEMO_SDS);
  const atelierRecu = (nom: string): Resultat<FichierRecu> => ({
    ok: true,
    sorte: 'atelier',
    chemin: `/p/${nom}.atelier`,
    nom,
    texte: ecrireProjet(projetNeuf(nom)),
  });
  const dossier: DossierSds = {
    nom: 'demo.sds',
    chemin: '/p',
    fichiers: [{ chemin: '/p/demo.sds', nom: 'demo', taille: 1, modifie: 1 }],
  };
  const passer = async (): Promise<void> => {
    for (let k = 0; k < 40; k++) await Promise.resolve();
  };

  /** « attendent » : ce que l'app a reçu avant la page. « suite » : ce qui s'est demandé, dans l'ordre. */
  async function monter(...attendent: [SorteRecue, Resultat<FichierRecu>][]) {
    const pont = new FauxPont();
    const suite: string[] = [];
    let prevenir: () => void = () => undefined;
    let pris: Resultat<FichierRecu> | undefined;
    const questions: ((r: 'enregistrer' | 'abandonner' | 'annuler') => void)[] = [];
    pont.fichiers.prendreRecu = () => {
      const x = attendent.shift();
      pris = x?.[1];
      return Promise.resolve(x?.[0] ?? null);
    };
    pont.fichiers.lireRecu = () => {
      suite.push('lire');
      return Promise.resolve(pris ?? { ok: false, raison: 'refuse', detail: '' });
    };
    pont.fichiers.suivreRecus = (f) => {
      prevenir = f;
      return () => undefined;
    };
    pont.document.quoiFaire = () => {
      suite.push('question');
      return new Promise((ok) => questions.push(ok));
    };
    pont.ds.importer = () => Promise.resolve({ ok: true, projet: DEMO, sds: DEMO_SDS });
    const m = new Magasin(new FausseHorloge());
    const a = new Atelier(m);
    const i = new Import(a);
    const l = new Lieux();
    a.brancher(pont);
    i.brancher(pont);
    m.brancher(pont);
    const reception = new Reception(a, i, l);
    return {
      a,
      i,
      l,
      suite,
      brancher: async () => {
        reception.brancher(pont);
        await passer();
      },
      donner: async (sorte: SorteRecue, r: Resultat<FichierRecu>) => {
        attendent.push([sorte, r]);
        prevenir();
        await passer();
      },
      repondre: async (r: 'enregistrer' | 'abandonner' | 'annuler') => {
        questions.shift()?.(r);
        await passer();
      },
    };
  }
  const REFUS: Resultat<FichierRecu> = { ok: false, raison: 'refuse', detail: '' };

  it('celui qui a lancé l’app s’ouvre dès que la page est là, et ferme ce qui est posé dessus', async () => {
    const m = await monter(['atelier', atelierRecu('Lancé')]);
    m.l.ouvrir('depart');
    m.l.ouvrirPardessus('reglages');
    await m.brancher();
    expect([m.a.titre, m.a.fichier?.chemin, m.a.modifie]).toEqual(['Lancé', '/p/Lancé.atelier', false]);
    expect(m.l.feuille).toBeNull();
    expect(m.suite).toEqual(['lire']);
  });

  it('un projet modifié : la question d’abord, la lecture ensuite ; « annuler » ne lit rien', async () => {
    const m = await monter();
    await m.brancher();
    await m.a.ouvrirImporte(demo);
    await m.donner('atelier', atelierRecu('Autre'));
    expect(m.suite).toEqual(['question']);
    await m.repondre('annuler');
    expect(m.suite).toEqual(['question']);
    expect([m.a.projet.nom, m.a.modifie]).toEqual(['Démo', true]);
    await m.donner('atelier', atelierRecu('Autre'));
    await m.repondre('abandonner');
    expect(m.suite).toEqual(['question', 'question', 'lire']);
    expect(m.a.titre).toBe('Autre');
  });

  it('un second fichier pendant la question attend la réponse', async () => {
    const m = await monter();
    await m.brancher();
    await m.a.ouvrirImporte(demo);
    await m.donner('atelier', atelierRecu('Un'));
    await m.donner('atelier', atelierRecu('Deux'));
    expect(m.suite).toEqual(['question']);
    await m.repondre('abandonner');
    expect(m.suite).toEqual(['question', 'lire', 'lire']);
    expect(m.a.titre).toBe('Deux');
  });

  it('un .sds mène à Importer, sur lui, sans rien demander du projet ouvert', async () => {
    const m = await monter();
    await m.brancher();
    await m.a.ouvrirImporte(demo);
    await m.donner('sds', { ok: true, sorte: 'sds', dossier });
    expect(m.suite).toEqual(['lire']);
    expect(m.l.feuille).toEqual({ nom: 'importer', pour: null });
    expect([m.i.source, m.i.fichiers.length, m.i.fichier?.chemin]).toEqual(['dossier', 1, '/p/demo.sds']);
    expect(m.i.lecture.etat).toBe('lu');
    expect(m.a.modifie).toBe(true);
  });

  it('venu du départ, Importer y revient, même après un second .sds', async () => {
    const m = await monter(['sds', { ok: true, sorte: 'sds', dossier }]);
    m.l.ouvrir('depart');
    await m.brancher();
    expect(m.l.feuille).toEqual({ nom: 'importer', pour: 'depart' });
    await m.donner('sds', { ok: true, sorte: 'sds', dossier });
    expect(m.l.feuille).toEqual({ nom: 'importer', pour: 'depart' });
  });

  it('l’ancienne interface obéit aussi : la page Importer, puis une piste', async () => {
    const m = await monter();
    m.l.interface = 'ancienne';
    await m.brancher();
    await m.donner('sds', { ok: true, sorte: 'sds', dossier });
    expect([m.a.page, m.l.feuille]).toEqual(['importer', null]);
    await m.donner('atelier', atelierRecu('Ancien'));
    expect([m.a.page, m.a.titre]).toEqual(['piste', 'Ancien']);
  });

  it('un refus se dit, et laisse tout en place', async () => {
    const m = await monter();
    await m.brancher();
    m.l.ouvrir('depart');
    const avant = m.a.projet;
    await m.donner('autre', REFUS);
    expect(m.a.annonce).toEqual({ texte: RECUS.autre, erreur: true });
    expect(m.suite).toEqual([]);
    for (const [sorte, raison, texte] of [
      ['atelier', 'trop_grand', COQUE.fichiers.trop_grand],
      ['sds', 'illisible', COQUE.fichiers.illisible],
      ['atelier', 'refuse', RECUS.autre],
    ] as const) {
      await m.donner(sorte, { ok: false, raison, detail: '' });
      expect(m.a.annonce).toEqual({ texte, erreur: true });
    }
    await m.donner('atelier', { ok: true, sorte: 'atelier', chemin: '/p/x.atelier', nom: 'x', texte: '{"a":1}' });
    expect(m.a.annonce?.erreur).toBe(true);
    expect(m.a.projet).toBe(avant);
    expect(m.l.feuille?.nom).toBe('depart');
  });
});
