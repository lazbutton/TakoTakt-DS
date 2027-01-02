// MIX sur le Mac (S623), sans écran : ce qu'il pose dans une chaîne d'effets. Regarder n'écrit rien ; toucher pose un vrai
// effet ; rendre au repos rend le morceau d'avant, octet pour octet dans le fichier et dans le son ; un effet que
// l'utilisateur a posé ne bouge jamais. Et ce que cela fait au son, mesuré sur le vrai moteur : mac/build/bureau-mix.txt.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';
import { chaineDe, estAMix, GENERAL, rangDe } from '../../src/interface/bureau/mix/chaine';
import { deLaTranche, DU_GENERAL } from '../../src/interface/bureau/mix/reglages';
import { nomme, remise } from '../../src/interface/bureau/panneaux/reglage/groupe';
import {
  appliquer,
  compiler,
  ecrireProjet,
  pousserLaBasse,
  type Effet,
  type Operation,
  type Projet,
} from '../../src/modele';
import { MOTEUR } from '../app/lancer';
import { laDemoReprise, projetFait } from '../app/parcours';
import { morceauDesFuts } from './futs-morceau';

const BUILD = join(import.meta.dirname, '..', '..', '..', 'build');
const DOSSIER = join(BUILD, `bureau-mix-${process.pid}`);
mkdirSync(DOSSIER, { recursive: true });
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

interface Rendu {
  readonly octets: Buffer;
  readonly son: Float32Array;
  readonly lufs: number;
}
let rendus = 0;
/** Un même morceau ne se rend qu'une fois. */
const connus = new Map<Projet, Rendu>();
function rendre(p: Projet, mesures = 2): Rendu {
  const la = connus.get(p);
  if (la !== undefined) return la;
  const ou = join(DOSSIER, `${++rendus}.wav`);
  const dit = execFileSync(
    MOTEUR,
    ['--rendre', '-', ou, '--messages', '--format', '32', '--mesures', String(mesures)],
    {
      input: Buffer.concat(compiler(p).map((m) => coder(m))),
      encoding: 'utf8',
    },
  );
  const octets = readFileSync(ou);
  const [, lufs] = /, (-?[\d.]+) LUFS/.exec(dit) ?? [];
  const data = octets.indexOf('data') + 8;
  const son = new Float32Array(new Uint8Array(octets.subarray(data, data + ((octets.length - data) & ~3))).buffer);
  const r = { octets, son, lufs: Number(lufs) };
  connus.set(p, r);
  return r;
}
const LA_DEMO = laDemoReprise();
const force = (l: Float32Array): number => 10 * Math.log10(l.reduce((s, x) => s + x * x, 0) / l.length + 1e-20);
/** Ce qui reste sous cette fréquence, en dB : un passe-bas d'un pôle, deux fois. */
function grave(l: Float32Array, hz: number): number {
  const a = 1 - Math.exp((-2 * Math.PI * hz) / 48_000);
  let [x1, x2, s] = [0, 0, 0];
  for (let i = 0; i < l.length; i += 2) {
    x1 += a * ((l[i] ?? 0) - x1);
    x2 += a * (x1 - x2);
    s += x2 * x2;
  }
  return 10 * Math.log10(s / (l.length / 2) + 1e-20);
}

const faire = (p: Projet, o: Operation | null): Projet => (o === null ? p : appliquer(p, o).projet);
/** Mène ce réglage là, comme la souris : depuis la photo prise à l'appui. */
function mener(p: Projet, tranche: number, id: string, place: number): Projet {
  const g = deLaTranche(tranche);
  const depart = nomme(g, p, id);
  if (depart === null) throw new Error(`pas de réglage « ${id} »`);
  expect(depart.vain, id).toBe(false);
  return [0.31, 0.77, place].reduce((q, x) => faire(q, nomme(g, q, id)?.ecrire(x, depart) ?? null), p);
}
const poser = (tranche: number, emplacement: number, effet: Effet): Operation => ({ op: 'poser_effet', tranche, emplacement, effet }); // prettier-ignore
/** Un morceau mélangé à la main : des effets de toutes les sortes que MIX pose aussi, là où il les poserait. */
const melange = (): Projet =>
  projetFait(laDemoReprise(), [
    poser(1, 0, { sorte: 'egaliseur', reglages: { 'egaliseur.coupe_bas': 90, 'egaliseur.bande2_gain': -4 } }),
    poser(1, 1, { sorte: 'pompe', reglages: { 'pompe.quantite': 35 } }),
    poser(GENERAL, 0, { sorte: 'compresseur', reglages: { 'compresseur.seuil': -14, 'compresseur.taux': 2 } }),
    poser(GENERAL, 2, { sorte: 'egaliseur', reglages: { 'egaliseur.bande4_gain': 3 } }),
  ]);

const DES_BRAS = ['mix.coupe', 'mix.pompe'];
const DU_TOUT = ['mix.bande1', 'mix.bande2', 'mix.bande3', 'mix.bande4', 'mix.colle', 'mix.poussee'];

describe('ce que MIX pose', () => {
  it('regarder n’écrit rien ; tout se lit au repos, même à côté d’effets posés à la main', () => {
    for (const p of [laDemoReprise(), melange()]) {
      for (const t of [...p.places, 5, 6, GENERAL]) deLaTranche(t).lire(p);
      const dits = [...DES_BRAS.map((id) => nomme(deLaTranche(1), p, id)?.dit), ...DU_TOUT.map((id) => nomme(DU_GENERAL, p, id)?.dit)]; // prettier-ignore
      expect(dits).toEqual(['OFF', 'OFF', '0', '0', '0', '0', 'OFF', '0']);
    }
  });

  it(
    'chaque réglage pose un effet, et le rendre au repos rend le morceau d’avant ; ceux de l’utilisateur ne bougent pas',
    { timeout: 180_000 },
    () => {
      for (const p of [laDemoReprise(), melange()]) {
        const [avant, sien] = [ecrireProjet(p), rendre(p, 1).octets];
        for (const [t, ids] of [
          [1, DES_BRAS],
          [GENERAL, DU_TOUT],
        ] as const)
          // prettier-ignore
          for (const id of ids) {
          const q = mener(p, t, id, 0.6);
          expect(ecrireProjet(q), id).not.toBe(avant);
          const [chaine, siens] = [chaineDe(q, t), chaineDe(p, t)];
          expect(chaine.filter((e) => e !== null && !estAMix(e))).toEqual(siens.filter((e) => e !== null));
          siens.forEach((e, i) => e !== null && expect(chaine[i]).toEqual(e));
          const m = nomme(deLaTranche(t), q, id);
          if (m === null) throw new Error(id);
          expect(m.place).toBeCloseTo(0.6, 1);
          // En le tirant jusqu'au bout, en revenant d'où l'on était parti, ou d'un double clic.
          const depart = nomme(deLaTranche(t), p, id);
          expect(ecrireProjet(faire(q, m.ecrire(m.centre))), id).toBe(avant);
          expect(ecrireProjet(faire(q, m.ecrire(depart?.place ?? 0, depart ?? undefined))), id).toBe(avant);
          const rendu = faire(q, remise(deLaTranche(t), q, m));
          expect(ecrireProjet(rendu), id).toBe(avant);
          if (id === 'mix.colle') expect(rendre(rendu, 1).octets.equals(sien)).toBe(true);
        }
      }
    },
  );

  it('la colle passe avant la poussée, dans quelque ordre qu’on les touche ; ce qu’on y change dans la chaîne reste', () => {
    let p = melange();
    for (const id of ['mix.poussee', 'mix.colle', 'mix.bande1']) p = mener(p, GENERAL, id, 0.7);
    const rangs = (['egaliseur', 'colle', 'poussee'] as const).map((q) => rangDe(p, GENERAL, q) ?? -1);
    expect(rangs).toEqual(rangs.toSorted((a, b) => a - b));
    expect(rangs[0]).toBeGreaterThan(2);
    // Une fréquence changée à la main : au repos, l'égaliseur reste, avec elle.
    const adresse = { tranche: GENERAL, rang: rangs[0] ?? 0, id: 'egaliseur.bande1_frequence' } as const;
    const q = faire(p, { op: 'regler', adresse, valeur: 140 });
    const r = faire(q, nomme(DU_GENERAL, q, 'mix.bande1')?.ecrire(0.5) ?? null);
    expect(chaineDe(r, GENERAL)[adresse.rang]?.reglages['egaliseur.bande1_frequence']).toBe(140);
  });

  it('PUMP reprend la pompe qu’un kit a mise sur la basse ; une chaîne pleine l’éteint ; le kit ne se pompe pas', () => {
    const p = projetFait(
      laDemoReprise(),
      [pousserLaBasse(laDemoReprise(), 4, 40)].filter((o) => o !== null),
    );
    expect(nomme(deLaTranche(1), p, 'mix.pompe')?.dit).toBe('40');
    const q = mener(p, 1, 'mix.pompe', 0.6);
    expect(chaineDe(q, 1).filter((e) => e?.sorte === 'pompe')).toHaveLength(1);
    expect(chaineDe(mener(q, 1, 'mix.pompe', 0), 1).filter((e) => e?.sorte === 'pompe')).toHaveLength(0);
    const pleine = projetFait(laDemoReprise(), Array.from({ length: 8 }, (_, i) => poser(1, i, { sorte: 'chorus', reglages: {} }))); // prettier-ignore
    expect(nomme(deLaTranche(1), pleine, 'mix.coupe')?.vain).toBe(true);
    expect(nomme(deLaTranche(4), p, 'mix.pompe')?.vain).toBe(true);
  });
});

describe('ce que cela fait au son', () => {
  const dits: string[] = [];
  afterAll(() => writeFileSync(join(BUILD, 'bureau-mix.txt'), dits.join('\n') + '\n'));
  const seul = (tranche: number): Projet =>
    projetFait(laDemoReprise(), laDemoReprise().places.filter((t) => t !== tranche && t !== 4).map((t): Operation => ({ op: 'retirer_piste', tranche: t }))); // prettier-ignore

  it(
    'LOW CUT ôte le grave du bras ; PUMP le baisse ; PUSH monte tout, sans passer le plafond',
    { timeout: 180_000 },
    () => {
      const basse = faire(seul(1), {
        op: 'regler',
        adresse: { tranche: 4, rang: 0, id: 'tranche.volume' },
        valeur: -90,
      });
      const nu = rendre(basse);
      const coupe = rendre(mener(basse, 1, 'mix.coupe', 1));
      const pompe = rendre(mener(basse, 1, 'mix.pompe', 1));
      dits.push(`LOW CUT à 400 Hz : ${(grave(coupe.son, 80) - grave(nu.son, 80)).toFixed(1)} dB sous 80 Hz ; PUMP à 100 : ${(force(pompe.son) - force(nu.son)).toFixed(1)} dB en moyenne`); // prettier-ignore
      expect(grave(coupe.son, 80) - grave(nu.son, 80)).toBeLessThan(-12);
      expect(force(pompe.son) - force(nu.son)).toBeLessThan(-1);
      const p = LA_DEMO;
      const pousse = rendre(mener(p, GENERAL, 'mix.poussee', 6 / 18));
      dits.push(`PUSH à 6 : ${(pousse.lufs - rendre(p).lufs).toFixed(1)} LU`);
      expect(pousse.lufs - rendre(p).lufs).toBeGreaterThan(2);
      expect(Math.max(...[pousse.son.reduce((m, x) => Math.max(m, Math.abs(x)), 0)])).toBeLessThanOrEqual(10 ** (-0.29 / 20)); // prettier-ignore
    },
  );

  it(
    'GLUE serre sans changer l’intensité : à 2 LU près jusqu’au bout, un morceau doux ou fort',
    { timeout: 300_000 },
    () => {
      const ecarts: number[] = [];
      for (const [nom, p] of [
        ['la démo', LA_DEMO],
        ['les fûts', morceauDesFuts()],
      ] as const) {
        // prettier-ignore
        const nu = rendre(p).lufs;
        const l = [0.5, 1].map((q) => rendre(mener(p, GENERAL, 'mix.colle', q)).lufs - nu);
        dits.push(`GLUE à 50, 100, ${nom} (${nu.toFixed(1)} LUFS) : ${l.map((x) => x.toFixed(1)).join(', ')} LU`);
        ecarts.push(...l.map(Math.abs));
      }
      expect(Math.max(...ecarts)).toBeLessThan(2);
    },
  );
});
