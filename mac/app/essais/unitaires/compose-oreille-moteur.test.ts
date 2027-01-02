// Ce que le dé fait au niveau d'un son (S827), mesuré par le vrai moteur sur la phrase qui mesure les sons d'usine : une chaîne
// tirée ne fait pas taire un bras, et ne le fait pas sauter au visage. Le relevé : mac/build/compose-oreille.txt.
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';

import {
  appliquer,
  BATTERIE,
  chargerSon,
  compiler,
  oreille,
  pasDe,
  projetNeuf,
  type FichierSon,
} from '../../src/modele';
import { index, mesurer, sonDUsine } from '../../src/modele/essais/sons';

const MELODIE = 3;
const BUILD = join(import.meta.dirname, '../../../build');
/** Une chaîne change le niveau d'un son d'au plus tant, en LU : au-delà, c'est un autre mixage. */
const [BAISSE, HAUSSE] = [-7, 5] as const;
/** « ATELIER_BANC=14 » : ce qui a servi à régler les recettes, une minute. */
const GRAINES = Number(process.env['ATELIER_BANC'] ?? 5);

it('une chaîne tirée garde à peu près le niveau du son, sur un son de chaque famille', () => {
  const familles = [...new Set(index.map((x) => x.famille))];
  const sons = familles.flatMap((f) => index.filter((x) => x.famille === f && x.ds === '').slice(0, 1));
  const cas = sons.flatMap(({ id, famille }, i) => {
    const fichier = sonDUsine(id);
    const nu: FichierSon = { ...fichier, effets: fichier.effets.map(() => null) };
    const tranche = famille === 'kits' ? BATTERIE : MELODIE;
    const p = appliquer(projetNeuf(''), chargerSon(projetNeuf(''), tranche, id, nu)).projet;
    return Array.from({ length: GRAINES }, (_, k) => {
      const graine = 1000 * i + k;
      const x = oreille.jeter(p, 'effets', { section: 0, tranche, graine });
      const effets = x === null ? [] : (appliquer(p, x.operation).projet.pistes[tranche]?.effets ?? []);
      return { id, nu, effets, mots: effets.flatMap((e) => (e === null ? [] : [e.sorte])).join(' ') };
    });
  });
  const mesures = mesurer([...sons.map(({ id }) => cas.find((c) => c.id === id)?.nu as FichierSon), ...cas.map((c) => ({ ...c.nu, effets: c.effets }))]); // prettier-ignore
  const lignes = cas.map((c, i) => {
    const ecart = (mesures[sons.length + i]?.lufs ?? -99) - (mesures[sons.findIndex((s) => s.id === c.id)]?.lufs ?? 0);
    return { ecart, dit: `${ecart.toFixed(1).padStart(6)} LU  ${c.id.padEnd(28)} ${c.mots}  ${JSON.stringify(c.effets.filter((e) => e !== null).map((e) => e.reglages))}` }; // prettier-ignore
  });
  mkdirSync(BUILD, { recursive: true });
  writeFileSync(join(BUILD, 'compose-oreille.txt'), lignes.toSorted((a, b) => a.ecart - b.ecart).map((l) => l.dit).join('\n')); // prettier-ignore
  for (const { ecart, dit } of lignes) {
    expect(ecart, dit).toBeGreaterThan(BAISSE);
    expect(ecart, dit).toBeLessThan(HAUSSE);
  }
}, 180_000);

it('ARRANGE, rendu : sous le BUILD, le kit se tait sept mesures, puis roule de plus en plus fort jusqu’au DROP', async () => {
  // Un kick sur le temps.
  const pas = Array.from({ length: 16 }, (_, k) => pasDe(k % 4 === 0 ? { 'frappe.actif': 1 } : {}));
  let p = appliquer(projetNeuf(''), { op: 'poser_pas', tranche: BATTERIE, rang: 0, pas }).projet;
  const forme = oreille.arranger(p, 0);
  if (forme === null) throw new Error('rien à arranger');
  p = appliquer(p, forme.operation).projet;
  // Le kit seul, à sec.
  for (const tranche of p.places)
    if (tranche !== BATTERIE) p = appliquer(p, { op: 'regler', adresse: { tranche, rang: 0, id: 'tranche.muet' }, valeur: 1 }).projet; // prettier-ignore
  const ou = join(BUILD, `compose-oreille-${process.pid}.wav`);
  try {
    await new Promise<void>((ok, non) => {
      const e = execFile(join(BUILD, 'moteur', 'atelier-moteur'), ['--rendre', '-', ou, '--messages', '--format', '32', '--deroule'], (erreur) => (erreur === null ? ok() : non(new Error(erreur.message)))); // prettier-ignore
      e.stdin?.end(Buffer.concat(compiler(p).map((m) => coder(m))));
    });
    const octets = readFileSync(ou);
    let o = 12;
    while (octets.toString('latin1', o, o + 4) !== 'data') o += 8 + octets.readUInt32LE(o + 4);
    const son = new Float32Array(new Uint8Array(octets.subarray(o + 8, o + 8 + octets.readUInt32LE(o + 4))).buffer);
    const tempo = p.morceau.reglages['morceau.tempo'] ?? 120;
    const temps = (2 * 48_000 * 60) / Number(tempo);
    /** La force du son sur ce temps du morceau. */
    const force = (k: number): number => {
      const l = son.subarray(Math.round(k * temps), Math.round((k + 1) * temps));
      return Math.sqrt(l.reduce((a, x) => a + x * x, 0) / l.length);
    };
    // (Le premier temps garde la queue de ce qui précède.)
    for (let k = 8 * 4 + 1; k < 15 * 4; k++) expect(force(k), `temps ${k}`).toBeLessThan(1e-4);
    const roule = [60, 61, 62, 63].map(force);
    expect(roule[0]).toBeGreaterThan(1e-3);
    expect(roule).toEqual(roule.toSorted((a, b) => a - b));
    expect(force(64)).toBeGreaterThan(1e-2);
  } finally {
    rmSync(ou, { force: true });
  }
}, 120_000);
