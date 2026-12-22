// L'aperçu de la console, sans fenêtre : le vrai programme dessine la démo comme la DS, au pixel près, et
// ses pannes ne sont que des réponses.
import { chmodSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { PNG } from 'pngjs';
import { beforeEach, describe, expect, it } from 'vitest';

import { apercevoir, programmeDApercu } from '../../src/principal/apercu';
import { comparer } from '../captures/comparer';
import { DEMO_SDS } from './demo';
import { dossierDEssai } from './dossier';

const BUILD = join(import.meta.dirname, '../../../build');
const PROGRAMME = programmeDApercu(join(BUILD, 'moteur', 'atelier-moteur'));
/** La capture de l'essai d'interface de la DS (mac/contrats/vecteurs/apercu/). */
const CAPTURE = join(import.meta.dirname, '../../../contrats/vecteurs/apercu/pas.png');
const TRAVAIL = dossierDEssai('apercu');

beforeEach(() => {
  rmSync(TRAVAIL, { recursive: true, force: true });
  mkdirSync(TRAVAIL, { recursive: true });
});

const octetsDe = (image: string): Buffer => Buffer.from(image.replace('data:image/png;base64,', ''), 'base64');

describe('l’aperçu de la console', () => {
  it('pour la démo, est la capture de la DS : aucun pixel ne diffère', async () => {
    const r = await apercevoir(DEMO_SDS, { programme: PROGRAMME, travail: TRAVAIL });
    if (!r.ok) throw new Error(r.detail);
    const vu = octetsDe(r.image);
    const { width, height } = PNG.sync.read(vu);
    expect([width, height]).toEqual([512, 780]);
    expect(comparer(vu, readFileSync(CAPTURE), { seuil: 0 }).differents).toBe(0);
    expect(readdirSync(TRAVAIL)).toEqual([]);
  });

  it('un projet abîmé n’en a pas', async () => {
    for (const octets of [new Uint8Array(0), DEMO_SDS.slice(0, 900), new Uint8Array(100_000)]) {
      expect(await apercevoir(octets, { programme: PROGRAMME, travail: TRAVAIL })).toMatchObject({
        ok: false,
        raison: 'illisible',
      });
    }
    expect(readdirSync(TRAVAIL)).toEqual([]);
  });

  it('un programme absent, bloqué ou tué n’est qu’une réponse de plus', async () => {
    const rate = { ok: false, raison: 'moteur' };
    const travail = join(TRAVAIL, 'copies');
    mkdirSync(travail);
    expect(await apercevoir(DEMO_SDS, { programme: '/nulle/part/atelier-apercu', travail })).toMatchObject(rate);
    expect(await apercevoir(DEMO_SDS, { programme: PROGRAMME, travail: '/nulle/part' })).toMatchObject(rate);
    const bloque = join(TRAVAIL, 'bloque');
    writeFileSync(bloque, '#!/bin/sh\nexec sleep 60\n');
    chmodSync(bloque, 0o755);
    expect(await apercevoir(DEMO_SDS, { programme: bloque, travail, patience: 200 })).toMatchObject(rate);
    const arret = new AbortController();
    const parti = apercevoir(DEMO_SDS, { programme: bloque, travail, arret: arret.signal });
    arret.abort();
    expect(await parti).toMatchObject(rate);
    expect(readdirSync(travail)).toEqual([]);
  });
});
