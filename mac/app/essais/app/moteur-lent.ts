#!/usr/bin/env -S node --experimental-transform-types --no-warnings
// Le vrai moteur, vu d'une machine lente : pour trouver ici, sans charger ce Mac, les essais qui ne passent que sur un Mac
// rapide. Le son ne change pas : seul ce que le moteur en dit arrive mal.
//
//   ATELIER_AUTRE_MOTEUR=$PWD/essais/app/moteur-lent.ts ATELIER_ESSAIS=app npx vitest run essais/app/<un essai>
//
// Une machine de GitHub peint sans carte graphique, sur trois cœurs. Il y arrive deux choses, que ce programme refait au hasard,
// entre l'app et atelier-moteur, qu'il lance lui-même :
//
//   des relevés perdus    le fil du moteur qui parle n'a pas eu la main : au lieu de trente relevés par seconde, il n'en dit
//                         qu'un, le plus frais (ses niveaux comptent tout le temps passé) ;
//   des relevés en retard l'app n'a pas lu : ils arrivent d'un coup, dans l'ordre, les plus vieux d'abord. La prise pleine, les
//                         suivants se jettent, et le dernier de chaque sorte vient après.
//
// Le reste (une réponse, une note jouée, un refus) attend aussi, et ne se perd jamais. Ce que dit l'app passe tout de suite.
//
//   LENT_PAUSE=120   ce que dure une pause, en moyenne, en millisecondes ; autant de temps libre entre deux
//   LENT_FIGE=12     une longue pause (une à deux secondes) toutes les tant de secondes, en moyenne ; 0 : jamais
//   LENT_GRAINE=1    la suite des pauses
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createConnection, createServer, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { coder, CODES, decoder, Decoupeur, type Niveau } from '../../src/gen/protocole.ts';
import { tirage } from '../tirage.ts';

const MOTEUR = join(import.meta.dirname, '..', '..', '..', 'build', 'moteur', 'atelier-moteur');
const PAUSE = Number(process.env['LENT_PAUSE'] ?? 120);
const FIGE = Number(process.env['LENT_FIGE'] ?? 12) * 1000;
/** Ce que gardent la prise (8 Ko) et Node, qui a lu un paquet d'avance (64 Ko). */
const PRISE = 72 * 1024;
/** Ce que le moteur redit trente fois par seconde (« envoyer_si_libre », moteur/src/lien/moteur.cpp). */
const RELEVES: ReadonlySet<number> = new Set(
  (
    [
      ...(['position', 'deroule', 'voix', 'voix_suite', 'charge', 'largeur', 'modulations', 'sondes'] as const),
      ...(['niveaux', 'niveaux_suite', 'niveaux_futs', 'baisses', 'baisses_suite'] as const),
      ...(['spectres', 'spectres_suite', 'spectre_effets'] as const),
    ] as const
  ).map((nom) => CODES[nom]),
);
/** De quelle sorte est ce relevé ; null : ce n'en est pas un. Les fûts ont un message par kit. */
function sorteDe(corps: Uint8Array): string | null {
  const code = new DataView(corps.buffer, corps.byteOffset).getUint16(0, true);
  if (!RELEVES.has(code)) return null;
  return code === CODES.niveaux_futs ? `${code} ${corps[2] ?? 0}` : `${code}`;
}
/** Deux relevés que le moteur n'aurait dits qu'en un : le second, et les niveaux des deux ensemble. */
function fondre(avant: Uint8Array, apres: Uint8Array): Uint8Array {
  const [a, b] = [decoder(avant), decoder(apres)];
  const rms = (x: number, y: number): number => 10 * Math.log10((10 ** (x / 10) + 10 ** (y / 10)) / 2);
  const ensemble = (x: readonly Niveau[], y: readonly Niveau[]): Niveau[] =>
    y.map((n, t) => ({
      crete_g: Math.max(n.crete_g, x[t]?.crete_g ?? -200),
      crete_d: Math.max(n.crete_d, x[t]?.crete_d ?? -200),
      rms_g: rms(n.rms_g, x[t]?.rms_g ?? -200),
      rms_d: rms(n.rms_d, x[t]?.rms_d ?? -200),
    }));
  const plusHauts = (x: readonly number[], y: readonly number[]): number[] =>
    y.map((v, i) => Math.max(v, x[i] ?? -200));
  if (a.type === 'niveaux' && b.type === 'niveaux')
    return coder({ ...b, tranches: ensemble(a.tranches, b.tranches), futs: plusHauts(a.futs, b.futs) }).slice(4);
  if (a.type === 'niveaux_suite' && b.type === 'niveaux_suite')
    return coder({ ...b, tranches: ensemble(a.tranches, b.tranches) }).slice(4);
  if (a.type === 'niveaux_futs' && b.type === 'niveaux_futs')
    return coder({ ...b, futs: plusHauts(a.futs, b.futs) }).slice(4);
  return apres;
}

const args = process.argv.slice(2);
const ici = args.indexOf('--prise');
if (ici < 0) process.exit(spawnSync(MOTEUR, args, { stdio: 'inherit' }).status ?? 1);

const hasard = tirage(Number(process.env['LENT_GRAINE'] ?? 1));
/** Une durée tirée au hasard, de cette moyenne. */
const duree = (moyenne: number): number => -moyenne * Math.log(1 - hasard());

const chemin = args[ici + 1] ?? '';
const dossier = mkdtempSync(join(tmpdir(), 'lent-'));
const saPrise = join(dossier, 'prise');
const moteur = spawn(MOTEUR, args.with(ici + 1, saPrise), { stdio: ['pipe', 'pipe', 'inherit'] });
function finir(code: number): never {
  moteur.kill('SIGKILL');
  rmSync(dossier, { recursive: true, force: true });
  rmSync(chemin, { force: true });
  process.exit(code);
}
moteur.once('exit', (code) => finir(code ?? 1));
process.on('SIGTERM', () => finir(0));
process.stdin.on('end', () => finir(0));
process.stdin.pipe(moteur.stdin);

/** Entre l'app et le moteur : ce qui vient de lui attend la fin de la pause. */
function relier(app: Socket, lui: Socket): void {
  const decoupeur = new Decoupeur();
  let pause: 'perdus' | 'en retard' | null = null;
  let attend: { readonly sorte: string | null; readonly corps: Uint8Array }[] = [];
  let poids = 0;
  /** En retard, la prise pleine : le dernier de chaque sorte. */
  const derniers = new Map<string, Uint8Array>();
  const passer = (corps: Uint8Array): void => {
    const trame = new Uint8Array(4 + corps.length);
    new DataView(trame.buffer).setUint32(0, corps.length, true);
    trame.set(corps, 4);
    app.write(trame);
  };
  const garder = (corps: Uint8Array): void => {
    const sorte = sorteDe(corps);
    if (sorte === null) return void attend.push({ sorte, corps });
    if (pause === 'perdus') {
      const avant = attend.find((x) => x.sorte === sorte);
      attend = attend.filter((x) => x !== avant);
      return void attend.push({ sorte, corps: avant === undefined ? corps : fondre(avant.corps, corps) });
    }
    poids += corps.length;
    if (poids <= PRISE) attend.push({ sorte, corps });
    else derniers.set(sorte, corps);
  };
  const reprendre = (): void => {
    pause = null;
    for (const { corps } of attend) passer(corps);
    for (const corps of derniers.values()) passer(corps);
    attend = [];
    derniers.clear();
    poids = 0;
  };
  let figer = FIGE > 0 ? duree(FIGE) : Infinity;
  const tour = (): void => {
    const libre = duree(PAUSE);
    setTimeout(() => {
      pause = hasard() < 0.5 ? 'perdus' : 'en retard';
      const longue = figer <= libre;
      const ms = longue ? 1000 + 1000 * hasard() : duree(PAUSE);
      figer = longue ? duree(FIGE) : figer - libre - ms;
      setTimeout(() => {
        reprendre();
        tour();
      }, ms);
    }, libre);
  };
  tour();
  lui.on('data', (d: Buffer) => {
    for (const corps of decoupeur.ajouter(new Uint8Array(d))) (pause === null ? passer : garder)(corps);
  });
  app.on('data', (d: Buffer) => lui.write(d));
  for (const bout of [app, lui]) bout.on('error', () => undefined);
  app.on('close', () => lui.end());
  lui.on('close', () => app.end());
}

let dit = '';
moteur.stdout.on('data', (d: Buffer) => {
  const avant = dit.includes('pret\n');
  dit += d.toString('latin1');
  if (avant || !dit.includes('pret\n')) return;
  createServer((app) => relier(app, createConnection(saPrise))).listen(chemin, () => process.stdout.write('pret\n'));
});
