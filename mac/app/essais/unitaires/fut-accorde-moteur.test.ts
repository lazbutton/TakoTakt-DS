// TUNE TO KEY devant le vrai moteur : des kicks de la DS, seuls, avant et après, en fa. La hauteur se mesure sur ce qui sort, une
// fois la chute passée : elle est à moins de dix centièmes de demi-ton de 43,65 Hz. À écouter : mac/build/ecoute/s8-*.wav.
//
//   npx vitest run essais/unitaires/fut-accorde-moteur
import { execFile } from 'node:child_process';
import { appendFileSync, copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';
import { reglage, type IdReglage } from '../../src/gen/registre';
import { accorderAuMorceau } from '../../src/interface/bras/sound/couches';
import {
  appliquer,
  auMorceau,
  compiler,
  joueTelQuel,
  prendreUnFut,
  projetNeuf,
  sonsDuFut,
  valeurDe,
  type Operation,
  type Projet,
} from '../../src/modele';

const BUILD = join(import.meta.dirname, '..', '..', '..', 'build');
const MOTEUR = join(BUILD, 'moteur', 'atelier-moteur');
const DOSSIER = join(BUILD, `fut-accorde-${process.pid}`);
const ECOUTE = join(BUILD, 'ecoute');
const RELEVE = join(BUILD, 'fut-accorde.txt');
mkdirSync(DOSSIER, { recursive: true });
mkdirSync(ECOUTE, { recursive: true });
rmSync(RELEVE, { force: true });
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

const [KIT, KICK, FA] = [4, 0, 43.653529];
const FREQUENCE = 48_000;
const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce<Projet>((q, o) => appliquer(q, o).projet, p);

/** Un seul kick par mesure, à 60 : rien ne recouvre sa queue. */
function unKick(nom: string): Projet {
  const son = sonsDuFut(KICK).find((s) => s.sorte === 'modele' && s.nom === nom);
  if (son === undefined) throw new Error(`pas de kick « ${nom} »`);
  const p = projetNeuf('kick');
  const au = (id: IdReglage, valeur: number): Operation => ({ op: 'regler', adresse: auMorceau(id), valeur });
  const q = faire(
    p,
    au('morceau.tempo', 60),
    au('morceau.tonique', reglage('morceau.tonique').choix.indexOf('F')),
    ...p.places.filter((t) => t !== KIT).map((tranche): Operation => ({ op: 'retirer_piste', tranche })),
  );
  return faire(q, prendreUnFut(q, KIT, KICK, son), {
    op: 'poser_pas',
    tranche: KIT,
    rang: 0,
    pas: [{ reglages: { 'frappe.actif': 1 }, verrous: {} }],
  });
}
async function rendre(p: Projet, nom: string): Promise<{ readonly ou: string; readonly son: Float32Array }> {
  const ou = join(DOSSIER, `${nom}.wav`);
  await new Promise<void>((ok, non) => {
    const options = ['--rendre', '-', ou, '--messages', '--format', '32', '--mesures', '1'];
    const e = execFile(MOTEUR, options, (erreur) => (erreur === null ? ok() : non(new Error(erreur.message))));
    e.stdin?.end(Buffer.concat(compiler(p).map((m) => coder(m))));
  });
  const octets = readFileSync(ou);
  let o = 12;
  while (octets.toString('latin1', o, o + 4) !== 'data') o += 8 + octets.readUInt32LE(o + 4);
  const deux = new Float32Array(new Uint8Array(octets.subarray(o + 8, o + 8 + octets.readUInt32LE(o + 4))).buffer);
  return { ou, son: deux.filter((_, i) => i % 2 === 0) };
}

/** La hauteur du grave entre ces deux instants, en ms : deux passe-bas, puis la pente de la phase, d'une montée par zéro à
 * l'autre, chacune placée entre deux trames. */
function hauteur(son: Float32Array, de: number, a: number): number {
  const k = 1 - Math.exp((-2 * Math.PI * 90) / FREQUENCE);
  const [z, montees] = [[0, 0, 0, 0], [] as number[]];
  let avant = 0;
  for (let i = 0; i < (a * FREQUENCE) / 1000 && i < son.length; i++) {
    let x = son[i] ?? 0;
    for (let n = 0; n < z.length; n++) x = z[n] = (z[n] ?? 0) + k * (x - (z[n] ?? 0));
    if (avant < 0 && x >= 0 && i >= (de * FREQUENCE) / 1000) montees.push(i - x / (x - avant));
    avant = x;
  }
  const n = montees.length - 1;
  if (n < 3) throw new Error(`${n + 1} montées seulement`);
  // La droite qui passe au mieux par toutes.
  const m = n / 2;
  const moyenne = montees.reduce((s, x) => s + x, 0) / (n + 1);
  const haut = montees.reduce((s, x, i) => s + (i - m) * (x - moyenne), 0);
  const bas = montees.reduce((s, _, i) => s + (i - m) ** 2, 0);
  return FREQUENCE / (haut / bas);
}
const demiTons = (a: number, b: number): number => 12 * Math.log2(a / b);

describe('TUNE TO KEY, en fa', () => {
  it.each([
    ['Round', 'rond'],
    ['808', '808'],
    ['Hard', 'dur'],
    ['909', '909'],
    ['Teuf', 'teuf'],
  ])('%s : 43,65 Hz à moins de dix centièmes de demi-ton', async (nom, fichier) => {
    const p = unKick(nom);
    expect(joueTelQuel(p.pistes[KIT]?.futs[KICK]?.reglages ?? {})).toBe(true);
    const o = accorderAuMorceau(p, KIT, KICK)?.operation;
    if (!o) throw new Error('rien à accorder');
    const [avant, apres] = await Promise.all([rendre(p, `${fichier}-avant`), rendre(faire(p, o), `${fichier}-apres`)]);
    copyFileSync(avant.ou, join(ECOUTE, `s8-kick-${fichier}-avant.wav`));
    copyFileSync(apres.ou, join(ECOUTE, `s8-kick-${fichier}-en-fa.wav`));
    // Un kick tombe vers sa note : à chaque « Drop time », il ne reste que 37 % du chemin. Six fois ce temps-là, et la chute
    // est passée ; jusqu'au bout de son déclin.
    const q = faire(p, o);
    const v = (id: IdReglage): number => valeurDe(q, { tranche: KIT, rang: KICK, id });
    const de = Math.max(120, 6 * v('fut_corps.vitesse'));
    const a = Math.min(de + 210, 0.95 * v('fut_corps.declin'));
    const [h0, h1] = [hauteur(avant.son, de, a), hauteur(apres.son, de, a)];
    const dit = `${nom} : ${h0.toFixed(2)} Hz avant, ${h1.toFixed(2)} Hz après, de ${Math.round(de)} à ${Math.round(a)} ms, à ${demiTons(h1, FA).toFixed(3)} demi-ton du fa`; // prettier-ignore
    appendFileSync(RELEVE, `${dit}\n`);
    expect(Math.abs(demiTons(h1, FA)), dit).toBeLessThan(0.1);
  });
});
