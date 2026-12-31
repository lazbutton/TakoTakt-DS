// Un morceau de la DS qui nomme des sons du Lab : les trouver sur la carte, les alléger, ce qu'en font l'import, le
// fichier et les messages au moteur. Le morceau et son sample : mac/contrats/vecteurs/import/ (samples.sds, essai.son).
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Message } from '../../src/gen/protocole';
import { arrivees } from '../../src/interface/feuilles/importer/arrivees';
import { aPousser } from '../../src/interface/feuilles/importer/pousses';
import { modelesDesFuts, nomDuSon } from '../../src/interface/etat/vues';
import {
  allegerSonLab,
  appliquer,
  BATTERIE,
  chargerSon,
  compiler,
  compilerEcart,
  ecrireProjet,
  importerProjet,
  lireProjet,
  lireSonLab,
  projetNeuf,
  sampleDeLaPiste,
  samplesDeLaDs,
  sonDeLaPiste,
  sonsNommes,
  valeurDe,
  varier,
  type Projet,
} from '../../src/modele';
import { FauxMoteur } from '../../src/modele/essais/faux_moteur';
import { importerSds } from '../../src/principal/ds';
import { dossierDEssai } from './dossier';

const VECTEURS = join(import.meta.dirname, '..', '..', '..', 'contrats', 'vecteurs');
const octets = (f: string): Uint8Array => new Uint8Array(readFileSync(join(VECTEURS, f)));
const VIDAGE = JSON.parse(readFileSync(join(VECTEURS, 'import', 'samples.json'), 'utf8')) as Record<string, unknown>;
const SDS = octets('import/samples.sds');
const ESSAI = octets('import/essai.son');
const repris = (sons: Record<string, Uint8Array> = { essai: ESSAI }): Projet => importerProjet(VIDAGE, SDS, sons);
const fut = (p: Projet, rang: number, id: 'fut.modele' | 'fut.groupe' | 'fut_echantillon.actif'): number =>
  valeurDe(p, { tranche: BATTERIE, rang, id });
const cote = (p: Projet, tranche: number): number => valeurDe(p, { tranche, rang: 0, id: 'piste.cote' });
const lesSons = (m: readonly Message[]): string[] =>
  m.flatMap((x) =>
    x.type === 'son_lab'
      ? [`son ${x.nom} ${x.octets.length}`]
      : x.type === 'piste_son'
        ? [`piste ${x.tranche} « ${x.nom} » ${x.boucle} ${x.envers}`]
        : x.type === 'ds_projet'
          ? ['morceau']
          : [],
  );

describe('un son du Lab', () => {
  it('se relit : son nom, ses zones, leur boucle', () => {
    const s = lireSonLab(ESSAI);
    expect(s).toMatchObject({ nom: 'Essai', canaux: 1, table: false });
    expect(s?.zones).toHaveLength(1);
    const z = s?.zones[0];
    expect(z?.boucle).toBeGreaterThan(4000);
    expect(z?.octets).toHaveLength(2 * ((z?.tete ?? 0) + (z?.boucle ?? 0)));
  });
  it('coupé, vide ou d’une autre sorte, il ne se lit pas', () => {
    for (const o of [ESSAI.slice(0, ESSAI.length - 4), ESSAI.slice(0, 40), new Uint8Array(0), SDS])
      expect(lireSonLab(o)).toBeNull();
  });
  it('s’allège de ce que seul le Lab relit, et se relit pareil', () => {
    // Rien à ôter : tel quel. Avec la prise brute en plus, elle s'en va, et l'en-tête suit.
    expect(allegerSonLab(ESSAI)).toBe(ESSAI);
    const plus = new Uint8Array(ESSAI.length + 24);
    plus.set(ESSAI);
    plus.set(new TextEncoder().encode('LABO'), ESSAI.length);
    new DataView(plus.buffer).setUint32(ESSAI.length + 4, 8, true);
    new DataView(plus.buffer).setUint32(8, plus.length, true);
    expect(lireSonLab(plus)?.nom).toBe('Essai');
    expect(allegerSonLab(plus)).toEqual(ESSAI);
  });
});

describe('le morceau qui le nomme', () => {
  const p = repris();
  it('dit quels sons chercher, chacun une fois', () => {
    expect(sonsNommes(VIDAGE)).toEqual(['essai', 'absent']);
  });
  it('joue ici ce que la voix sait lire, laisse à la console ce qu’elle ne sait pas', () => {
    expect(sampleDeLaPiste(p, 0)).toMatchObject({ nom: 'essai', boucle: 1, envers: 0 });
    expect(sampleDeLaPiste(p, 3)).toMatchObject({ nom: 'essai', boucle: 0, envers: 2 });
    // Par grains : ici aussi (S751), comme son bloc le dit. Celui qu'on n'a pas : ses oscillateurs, comme sur une DS sans le
    // fichier.
    expect(sampleDeLaPiste(p, 1)).toMatchObject({ nom: 'essai' });
    const deux = (id: 'nuage.lecture' | 'nuage.vitesse'): number => valeurDe(p, { tranche: 1, rang: 0, id });
    expect([deux('nuage.lecture'), deux('nuage.vitesse')]).toEqual([1, 50]);
    expect(sampleDeLaPiste(p, 2)).toBeUndefined();
    expect([0, 1, 2, 3, 4].map((t) => cote(p, t))).toEqual([1, 1, 1, 1, 1]);
    expect([0, 1, 2, 3].map((t) => samplesDeLaDs(p, t))).toEqual([
      [{ nom: 'essai', sort: 'ici' }],
      [{ nom: 'essai', sort: 'ici' }],
      [{ nom: 'absent', sort: 'manque' }],
      [{ nom: 'essai', sort: 'ici' }],
    ]);
    expect(samplesDeLaDs(p, BATTERIE)).toEqual([{ nom: 'essai', sort: 'ici' }]);
    expect(samplesDeLaDs(projetNeuf(''), 0)).toEqual([]);
    // Un nuage qui puise dans deux samples : la console, qui sait.
    const q = importerProjet({ ...VIDAGE, samples2: ['', 'essai', '', ''] }, SDS, { essai: ESSAI });
    expect([sampleDeLaPiste(q, 1), cote(q, 1), samplesDeLaDs(q, 1)[0]?.sort]).toEqual([undefined, 0, 'console']);
  });
  it('se nomme d’après lui, et ne se pousse pas : ses oscillateurs ne s’entendent pas', () => {
    expect([0, 1, 3].map((t) => nomDuSon(p, t))).toEqual(['Essai', 'Essai', 'Essai']);
    const pousse = { id: 'nappes/pad_chaud_pousse', ds: 'Pad chaud', pousseDe: 'nappes/pad_chaud', forme: [] };
    const index = ['Pad chaud', 'Basse ronde', 'Pluck', 'Lead carré'].map((ds) => ({ ...pousse, id: ds, ds }));
    expect(aPousser(p, index as never).map((a) => a.tranche)).toEqual([2]);
    const l = arrivees(p, [], false);
    expect(l.map((a) => [a.manquent, a.aLaConsole])).toEqual([
      [[], false],
      [[], false],
      [['absent.son'], false],
      [[], false],
      [[], false],
    ]);
  });
  it('garde les fûts Tek et Zap, les pas à trois frappes, l’étouffement, et le fût qui joue le sample', () => {
    expect([0, 1, 2].map((f) => fut(p, f, 'fut.modele'))).toEqual([9, 0, 8]);
    expect(valeurDe(p, { tranche: BATTERIE, rang: 0, id: 'frappe.roulement' })).toBe(3);
    expect(fut(p, 2, 'fut.groupe')).toBe(1);
    expect(p.pistes[BATTERIE]?.futs[1]?.echantillon).toMatchObject({ nom: 'Essai', canaux: 1 });
    expect(fut(p, 1, 'fut_echantillon.actif')).toBe(1);
    expect(modelesDesFuts(p)).toEqual(['Zap', 'Essai', 'Tek']);
  });
  it('s’écrit en version 6, le sample une seule fois, et se rouvre pareil', () => {
    const texte = ecrireProjet(p);
    expect(JSON.parse(texte)).toMatchObject({ version: 6 });
    // Le fût a le sien, taillé à quatre secondes : hors de lui, les octets n'y sont qu'à l'origine.
    const tete = Buffer.from(ESSAI.slice(0, 48)).toString('base64');
    expect(texte.split(tete)).toHaveLength(2);
    expect(lireProjet(texte)).toEqual(p);
    if (process.env['REFAIRE'] !== undefined) writeFileSync(join(VECTEURS, 'projets', 'v6_samples.atelier'), texte);
    expect(texte).toBe(readFileSync(join(VECTEURS, 'projets', 'v6_samples.atelier'), 'utf8'));
  });
  it('sans aucun de ses fichiers, reste d’une version que l’app d’avant ouvre', () => {
    const sans = repris({});
    expect(JSON.parse(ecrireProjet(sans))).toMatchObject({ version: 2 });
    expect([0, 1, 2, 3].flatMap((t) => samplesDeLaDs(sans, t).map((s) => s.sort))).toEqual(Array(4).fill('manque'));
    expect(compiler(sans).some((m) => m.type === 'son_lab' || m.type === 'piste_son')).toBe(false);
    // Un fichier abîmé ne vaut pas mieux que pas de fichier.
    expect(repris({ essai: ESSAI.slice(0, 900) })).toEqual(sans);
  });
});

describe('ce qu’en reçoit le moteur', () => {
  const p = repris();
  const avant = lesSons(compiler(p));
  it('les sons avant le morceau de la console, puis ce que lit chaque piste', () => {
    const pistes = ['piste 0 « essai » 1 0', 'piste 1 « essai » 0 0', 'piste 3 « essai » 0 2'];
    expect(avant).toEqual([`son essai ${ESSAI.length}`, 'morceau', ...pistes]);
    new FauxMoteur('fil gardé').recevoir(compiler(p));
  });
  it('un autre son sur la piste : le sample s’en va ; annuler : il revient', () => {
    const autre = sonDeLaPiste(repris({}), 2, { nom: 'Autre', famille: 'nappes', caracteres: [], description: '', auteur: '', note: 60, ds: '', pousseDe: '' }); // prettier-ignore
    const { projet: q, inverse } = appliquer(p, chargerSon(p, 0, 'nappes/autre', autre));
    expect(sampleDeLaPiste(q, 0)).toBeUndefined();
    expect(lesSons(compilerEcart(p, q))).toEqual(['piste 0 «  » 0 0']);
    expect(lesSons(compilerEcart(q, appliquer(q, inverse).projet))).toEqual(['piste 0 « essai » 1 0']);
  });
  it('« Vary » le garde ; sur la piste d’un autre morceau, il part avec ses octets, sous un nom à elle', () => {
    const son = sonDeLaPiste(p, 0, { nom: 'À moi', famille: 'nappes', caracteres: [], description: '', auteur: '', note: 60, ds: '', pousseDe: '' }); // prettier-ignore
    expect(varier(son, 1).every((v) => v.son.sample?.octets === son.son.sample?.octets)).toBe(true);
    const neuf = projetNeuf('');
    const { projet: q } = appliquer(neuf, chargerSon(neuf, 2, 'miens/a_moi', son));
    expect(lesSons(compilerEcart(neuf, q))).toEqual([`son 2/essai ${ESSAI.length}`, 'piste 2 « 2/essai » 1 0']);
    expect(lireProjet(ecrireProjet(q))).toEqual(q);
  });
});

describe('sur la carte', () => {
  const DOSSIER = dossierDEssai('samples-ds');
  const CARTE = join(DOSSIER, 'R4', 'takotakt');
  const TRAVAIL = join(DOSSIER, 'travail');
  /** Un moteur qui rend toujours ce vidage-là. */
  const PROGRAMME = join(DOSSIER, 'moteur.sh');
  beforeEach(() => {
    rmSync(DOSSIER, { recursive: true, force: true });
    for (const d of [join(CARTE, 'projets'), join(CARTE, 'sons'), TRAVAIL]) mkdirSync(d, { recursive: true });
    writeFileSync(join(CARTE, 'projets', 'samples.sds'), SDS);
    writeFileSync(PROGRAMME, `#!/bin/sh\ncat '${join(VECTEURS, 'import', 'samples.json')}'\n`, { mode: 0o755 });
  });
  afterEach(() => {
    rmSync(DOSSIER, { recursive: true, force: true });
  });
  const trouves = async (programme = PROGRAMME): Promise<string[]> => {
    const r = await importerSds(join(CARTE, 'projets', 'samples.sds'), { programme, travail: TRAVAIL });
    return r.ok ? Object.entries(r.sons ?? {}).map(([nom, o]) => `${nom} ${o.length}`) : [r.raison];
  };
  it('ils sont dans takotakt/sons, à la casse près ; sinon à côté du morceau', async () => {
    expect(await trouves()).toEqual([]);
    writeFileSync(join(CARTE, 'projets', 'essai.son'), ESSAI);
    expect(await trouves()).toEqual([`essai ${ESSAI.length}`]);
    rmSync(join(CARTE, 'projets', 'essai.son'));
    writeFileSync(join(CARTE, 'sons', 'ESSAI.SON'), ESSAI);
    expect(await trouves()).toEqual([`essai ${ESSAI.length}`]);
  });
  it('un lien ne se suit pas, un nom qui sort du dossier ne se cherche pas', async () => {
    writeFileSync(join(DOSSIER, 'essai.son'), ESSAI);
    symlinkSync(join(DOSSIER, 'essai.son'), join(CARTE, 'sons', 'essai.son'));
    expect(await trouves()).toEqual([]);
    const ruse = join(DOSSIER, 'ruse.sh');
    writeFileSync(ruse, `#!/bin/sh\necho '{"format":"takotakt-ds","samples":["../../../essai","/etc/passwd",""]}'\n`, { mode: 0o755 }); // prettier-ignore
    expect(await trouves(ruse)).toEqual([]);
  });
});
