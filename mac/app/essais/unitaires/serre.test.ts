// Un long sample (S731) : ce qui se range en AAC, ce qui reste au bit près, ce que le fichier en dit, et ce que le vrai moteur
// en joue. Le morceau : contrats/vecteurs/projets/v9_long.atelier ; ses deux sons d'avant : serre-sons.ts.
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';
import {
  CROISE,
  ecrireDecoupe,
  glisser,
  lireDecoupe,
  PREMIERE,
  recouper,
} from '../../src/interface/bras/fichiers/decoupe';
import { fiche } from '../../src/interface/bras/fichiers/loi';
import { Deplies, echantillonsDuFut, serrerLeFut, serrerLeSon } from '../../src/interface/etat/serre.svelte';
import type { Magasin } from '../../src/interface/etat/magasin.svelte';
import {
  appliquer,
  BATTERIE,
  compiler,
  deBase64,
  dureeEnSecondes,
  ecrireFichierSon,
  ecrireProjet,
  ecrireSonLab,
  estSerre,
  futAGarder,
  futASerrer,
  lireFichierSon,
  lireProjet,
  lireSonLab,
  lisibleSurIPhone,
  projetNeuf,
  recouperSerre,
  sampleDeLaPiste,
  sonASerrer,
  sonSerre,
  SUITE,
  versBase64,
  type Echantillon,
  type Projet,
  type SampleDePiste,
} from '../../src/modele';
import { lireVecteur } from '../../src/modele/essais/exemples';
import { FauxMoteur } from '../../src/modele/essais/faux_moteur';
import { prendreUnSample } from '../../src/interface/modes/zones/futs/samples.svelte';
import { BOUCLE, orgue, pluie, TETE } from './serre-sons';

const MAC = join(import.meta.dirname, '..', '..', '..');
const MOTEUR = join(MAC, 'build', 'moteur', 'atelier-moteur');
const DOSSIER = join(MAC, 'build', 'essais-app', `serre-${process.pid}`);
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

const MELODIE = 3;
const octetsDe = (x: Int16Array): Uint8Array => new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
const versionDe = (p: Projet): number => (JSON.parse(ecrireProjet(p)) as { version: number }).version;
const LONG = lireProjet(lireVecteur('projets/v9_long.atelier'));
const PLUIE: Echantillon = { nom: 'Rain', frequence: 8000, canaux: 1, octets: versBase64(octetsDe(pluie())) };
const ORGUE = ecrireSonLab({ nom: 'Organ', canaux: 1, zones: [orgue()] });
const surLeFut = (e: Echantillon, p = projetNeuf('')): Projet =>
  appliquer(p, prendreUnSample(p, BATTERIE, 0, e)).projet;
/** Le même morceau, ses deux sons comme ils étaient. */
function avant(): Projet {
  const sample = sampleDeLaPiste(LONG, MELODIE);
  const son = LONG.pistes[MELODIE]?.son;
  if (sample === undefined || son === undefined) throw new Error('v9_long a changé');
  const p = appliquer(LONG, { op: 'poser_son', tranche: MELODIE, son: { ...son, sample: { ...sample, octets: versBase64(ORGUE) } } }).projet; // prettier-ignore
  return surLeFut(PLUIE, p);
}
/** Un moteur qui range en ne gardant qu'une trame sur mille, et ne déplie que des zéros : il ne dit que les longueurs. */
function fauxMagasin(): { readonly m: Magasin; readonly demandes: string[] } {
  const demandes: string[] = [];
  const oreilles = new Set<(m: object) => void>();
  const m = {
    entendre: (f: (m: object) => void) => (oreilles.add(f), () => oreilles.delete(f)),
    auChangement: () => () => undefined,
    envoyer(x: { type: string; jeton: number; canaux: number; trames: number; octets: Uint8Array }) {
      demandes.push(x.type);
      const n = x.octets.length / 2 / x.canaux;
      const r = x.type === 'sample_serrer' ? { type: 'sample_serre', jeton: x.jeton, trames: n, tete: 2112, octets: new Uint8Array(Math.ceil(n / 1000)).fill(9) } : { type: 'sample_deplie', jeton: x.jeton, octets: new Uint8Array(2 * x.canaux * x.trames) }; // prettier-ignore
      queueMicrotask(() => {
        // La réponse d'un autre d'abord : elle ne compte pas.
        for (const f of [...oreilles]) f({ ...r, jeton: x.jeton + 7 });
        for (const f of [...oreilles]) f(r);
      });
      return true;
    },
  };
  return { m: m as unknown as Magasin, demandes };
}

describe('ce qui se range', () => {
  it('au-delà de quatre secondes seulement ; un sample court reste au bit près', async () => {
    const { m, demandes } = fauxMagasin();
    const court = { ...PLUIE, octets: versBase64(octetsDe(pluie()).slice(0, 64_000)) };
    expect(futASerrer(court)).toBeNull();
    expect(await serrerLeFut(court, m)).toBe(court);
    const f = fiche('x', 60, {}, ecrireSonLab({ nom: 'x', canaux: 1, zones: [{ ...orgue(), tete: 0, boucle: 100, octets: new Uint8Array(200) }] })); // prettier-ignore
    expect(await serrerLeSon(f, 0, m)).toBe(f);
    expect(demandes).toEqual([]);
    const long = await serrerLeFut(PLUIE, m);
    expect(long).toMatchObject({ frequence: 8000, canaux: 1, serre: { trames: 40_000, tete: 2112 } });
    expect(dureeEnSecondes(long)).toBe(5);
    expect(await serrerLeFut(long, m)).toBe(long);
  });

  it('chaque zone est suivie d’un bout d’elle-même en tournant, ou de silence', () => {
    const b = sonASerrer(ORGUE);
    const x = new Int16Array(b?.octets.slice().buffer ?? new ArrayBuffer());
    expect(x).toHaveLength(TETE + BOUCLE + SUITE);
    expect(x.subarray(-SUITE)).toEqual(x.subarray(TETE, TETE + SUITE));
    const deux = ecrireSonLab({ nom: 'x', canaux: 1, zones: [40, 60].map((racine, i) => ({ ...orgue(), racine, derniere: i === 0 ? 50 : 127, tete: TETE + BOUCLE, boucle: 0 })) }); // prettier-ignore
    const y = new Int16Array(sonASerrer(deux)?.octets.slice().buffer ?? new ArrayBuffer());
    expect(y).toHaveLength(2 * (TETE + BOUCLE + SUITE));
    expect(y.subarray(-SUITE).every((v) => v === 0)).toBe(true);
    // Serré, il ne se resserre pas.
    expect(sonASerrer(deBase64(sampleDeLaPiste(LONG, MELODIE)?.octets ?? ''))).toBeNull();
  });

  it('une découpe redevient un seul son ; la recouper ne touche pas à l’AAC', () => {
    const x = Int16Array.from({ length: 200_000 }, (_, i) => Math.round(9000 * Math.sin(i / 9)));
    const d = { canaux: 1, trames: x.length, x, coupes: [0, 30_000, 90_001] } as const;
    const pcm = ecrireDecoupe(d, 'x');
    const b = sonASerrer(pcm, CROISE);
    expect(new Int16Array(b?.octets.slice().buffer ?? new ArrayBuffer())).toEqual(x);
    const aac = Uint8Array.from({ length: 5001 }, (_, i) => i);
    const s: SampleDePiste = { nom: 'x', boucle: 0, envers: 0, octets: versBase64(sonSerre(pcm, { trames: x.length, tete: 2112, octets: aac }, CROISE)) }; // prettier-ignore
    expect(estSerre(s.octets)).toBe(true);
    const lu = lireDecoupe(s);
    if (lu === null) throw new Error('ce n’est plus une découpe');
    expect([lu.coupes, lu.trames, lu.x.length]).toEqual([d.coupes, d.trames, 0]);
    const { d: glissee } = glisser(lu, [], 1, 31_234, { tempo: 120, n: 16 });
    const neuf = recouper(s, glissee);
    expect(lireDecoupe(neuf)?.coupes).toEqual([0, 31_234, 90_001]);
    const [f, g] = [s, neuf].map((y) => lireSonLab(deBase64(y.octets))?.flux);
    expect(g).toEqual(f);
    expect([...(g?.octets ?? [])]).toEqual([...aac]);
    expect(recouperSerre(neuf, PREMIERE, [30_033, 60_034, 109_999]).octets).toBe(s.octets);
  });

  it('ce que l’écran en dessine se déplie une fois, et n’attend pas ce qu’on vient de ranger', async () => {
    const { m, demandes } = fauxMagasin();
    const l = new Deplies(m);
    const flux = () => ({ canaux: 1, trames: 10, tete: 0, octets: new Uint8Array(4) }) as const;
    expect([l.du('a', flux), l.du('a', flux)]).toEqual([null, null]);
    await new Promise((ok) => setTimeout(ok, 5));
    expect(l.du('a', flux)).toHaveLength(10);
    expect(demandes).toEqual(['sample_deplier']);
    expect(echantillonsDuFut(await serrerLeFut(PLUIE, m))).toEqual(pluie());
  });
});

describe('dans un morceau', () => {
  it('il fait la version 9, se relit à l’octet, et part au moteur tel quel', () => {
    expect([versionDe(LONG), lisibleSurIPhone(LONG), lisibleSurIPhone(LONG, 8)]).toEqual([9, true, false]);
    expect(ecrireProjet(LONG)).toBe(lireVecteur('projets/v9_long.atelier'));
    const e = LONG.pistes[BATTERIE]?.futs[0]?.echantillon;
    expect(e?.serre).toEqual({ trames: 40_000, tete: 2112 });
    const messages = compiler(LONG);
    expect(messages.filter((x) => x.type === 'fut_echantillon_serre')).toHaveLength(1);
    expect(messages.some((x) => x.type === 'fut_echantillon')).toBe(false);
    new FauxMoteur('fil gardé').recevoir(messages);
  });

  it('un sample court ne change ni la version, ni ce qu’on en écrit ; un long qu’on n’a pas serré fait la neuvième', () => {
    const court = surLeFut({ ...PLUIE, octets: versBase64(octetsDe(pluie()).slice(0, 64_000)) });
    expect(versionDe(court)).toBe(5);
    expect(ecrireProjet(court)).not.toContain('serre');
    expect(versionDe(surLeFut(PLUIE))).toBe(9);
    // Au-delà des six mégaoctets d'avant, de même : l'ancienne app ne le rouvrirait pas.
    const lourd = { nom: 'x', frequence: 48_000, canaux: 2, octets: 'A'.repeat(4 * 256_000) } as const;
    const plein = (n: number): Projet => Array.from({ length: n }, (_, f) => f).reduce((p, f) => appliquer(p, prendreUnSample(p, BATTERIE, f, lourd)).projet, projetNeuf('')); // prettier-ignore
    expect([versionDe(plein(6)), versionDe(plein(7))]).toEqual([5, 9]);
  });

  it('un son gardé qui en porte un passe à sa version 2 ; les autres restent à la première', () => {
    const f = fiche('Organ', 60, {}, deBase64(sampleDeLaPiste(LONG, MELODIE)?.octets ?? ''));
    const texte = ecrireFichierSon(f);
    expect((JSON.parse(texte) as { version: number }).version).toBe(2);
    expect(ecrireFichierSon(lireFichierSon(texte))).toBe(texte);
    expect((JSON.parse(ecrireFichierSon(fiche('x', 60, {}, ORGUE))) as { version: number }).version).toBe(1);
  });

  it('abîmé, il dit où ; gardé, il laisse ses molettes à Tune et Decay', () => {
    const e = LONG.pistes[BATTERIE]?.futs[0]?.echantillon;
    if (e === undefined) throw new Error('v9_long a changé');
    for (const serre of [{ trames: 0, tete: 0 }, { trames: 8000 * 61, tete: 0 }, { trames: 9.5, tete: 0 }, { trames: 9, tete: 1e6 }]) // prettier-ignore
      expect(() => surLeFut({ ...e, serre }) && lireProjet(ecrireProjet(surLeFut({ ...e, serre }))), JSON.stringify(serre)).toThrow(); // prettier-ignore
    const r = { 'fut.couches': 1, 'fut_echantillon.actif': 1, 'fut_huit.accord': -12, 'fut_huit.declin': 0.5 };
    const garde = futAGarder(r, e);
    expect(garde.echantillon).toBe(e);
    expect(garde.reglages).toMatchObject({ 'fut_huit.accord': -12, 'fut_huit.declin': 0.5 });
  });
});

describe.runIf(existsSync(MOTEUR))('devant le moteur', () => {
  let rendus = 0;
  async function rendre(p: Projet): Promise<Float32Array> {
    mkdirSync(DOSSIER, { recursive: true });
    const ou = join(DOSSIER, `${++rendus}.wav`);
    await new Promise<void>((ok, non) => {
      const options = ['--rendre', '-', ou, '--messages', '--format', '32', '--mesures', '4'];
      const e = execFile(MOTEUR, options, (erreur) => (erreur === null ? ok() : non(new Error(erreur.message))));
      e.stdin?.end(Buffer.concat(compiler(p).map((m) => coder(m))));
    });
    const wav = readFileSync(ou);
    const la = wav.indexOf('data') + 8;
    return new Float32Array(wav.buffer.slice(wav.byteOffset + la, wav.byteOffset + wav.length));
  }
  it('sur un bras et sur un fût, il joue comme l’original, sa boucle aussi', { timeout: 60_000 }, async () => {
    const [a, b] = await Promise.all([rendre(avant()), rendre(LONG)]);
    // L'export s'arrête quand sa queue se tait : à quelques blocs près.
    expect(Math.abs(b.length - a.length)).toBeLessThan(4800);
    let [juste, ecart, pas, pasB] = [0, 0, 0, 0];
    for (let i = 2; i < Math.min(a.length, b.length); i++) {
      juste += (a[i] ?? 0) ** 2;
      ecart += ((a[i] ?? 0) - (b[i] ?? 0)) ** 2;
      pas = Math.max(pas, Math.abs((a[i] ?? 0) - (a[i - 2] ?? 0)));
      pasB = Math.max(pasB, Math.abs((b[i] ?? 0) - (b[i - 2] ?? 0)));
    }
    expect(juste / a.length).toBeGreaterThan(1e-5);
    expect(10 * Math.log10(ecart / juste)).toBeLessThan(-22);
    // Aucun claquement à la couture : la plus forte marche reste celle de l'original.
    expect(pasB).toBeLessThan(1.1 * pas);
  });
});
