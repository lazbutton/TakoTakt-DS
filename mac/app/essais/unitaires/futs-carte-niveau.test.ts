// Le niveau le long de la carte des sons (S312), avec les ondes du vrai moteur : en glissant d'un son à l'autre, il ne
// saute jamais de plus de 3 dB. Pour les huit fûts : de chaque son au suivant, de gauche à droite, puis une diagonale, par
// pas d'un centième de la carte. Le relevé : mac/build/futs-carte-niveau.txt.
//
//   npx vitest run essais/unitaires/futs-carte-niveau
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, it } from 'vitest';

import { coder, decoder, Decoupeur, VERSION_PROTOCOLE, type MsgFutOndeLire } from '../../src/gen/protocole';
import { reglage } from '../../src/gen/registre';
import { FUTS } from '../../src/interface/textes/futs';
import { valeursDuFut } from '../../src/interface/etat/ondes.svelte';
import {
  ecartSurLaCarte,
  niveler,
  reglageDuNiveau,
  sonALaPlace,
  sonsDuFut,
  valeurParmi,
  type Reglages,
} from '../../src/modele';

const BUILD = join(import.meta.dirname, '..', '..', '..', 'build');
const PAS = 0.01;
const PAQUET = 2000;

/** L'énergie que rend le moteur de chacun de ces sons, frappé à fond. */
async function energies(sons: readonly { readonly fut: number; readonly reglages: Reglages }[]): Promise<number[]> {
  const dossier = mkdtempSync(join(tmpdir(), 'futs-'));
  const prise = join(dossier, 'm');
  const secret = randomBytes(16).toString('hex');
  const moteur = spawn(join(BUILD, 'moteur', 'atelier-moteur'), ['--prise', prise, '--sans-son']);
  try {
    moteur.stdin.write(`${secret}\n`);
    await new Promise<void>((ok, non) => {
      moteur.once('exit', () => non(new Error('le moteur est parti')));
      moteur.stdout.once('data', () => ok());
    });
    const s = connect(prise);
    const l = new Array<number>(sons.length).fill(NaN);
    let reste = sons.length;
    await new Promise<void>((ok, non) => {
      // Le moteur n'en garde que 4 096 en attente, les plus neuves (batterie/ondes.cpp) : par paquets.
      let parties = 0;
      const demander = (): void => {
        for (const [k, { fut, reglages }] of sons.slice(parties, parties + PAQUET).entries()) {
          const i = parties + k;
          const m: MsgFutOndeLire = {
            ...{ type: 'fut_onde_lire', jeton: i, cle: i, fut, couche: 0, velocite: 127, colonnes: 1, duree: 0 },
            ...{ tranche: 255, reglages: valeursDuFut(reglages) },
          };
          s.write(coder(m));
        }
        parties += PAQUET;
      };
      const decoupeur = new Decoupeur();
      s.on('error', non);
      s.on('data', (o: Buffer) => {
        for (const corps of decoupeur.ajouter(o)) {
          const m = decoder(corps);
          // Rien ne part avant qu'il ait salué : il ferme à qui parle trop tôt.
          if (m.type === 'bonjour_retour') demander();
          if (m.type !== 'fut_onde') continue;
          l[m.jeton] = m.energie;
          if (--reste === 0) ok();
          else if (sons.length - reste === parties) demander();
        }
      });
      s.write(coder({ type: 'bonjour', protocole: VERSION_PROTOCOLE, secret, app: 'essai' }));
    });
    s.destroy();
    return l;
  } finally {
    moteur.kill();
    rmSync(dossier, { recursive: true, force: true });
  }
}

const enDb = (e: number): number => 10 * Math.log10(Math.max(e, 1e-12));

it('glisser sur la carte : jamais plus de 3 dB d’un point au suivant', async () => {
  const points = Array.from({ length: 8 }, (_, f) => {
    const sons = [...sonsDuFut(f)].sort((a, b) => a.x - b.x);
    const etapes = [...sons, { x: 0.02, y: 0.02 }, { x: 0.98, y: 0.98 }];
    return etapes.slice(1).flatMap((b, i) => {
      const a = etapes[i] ?? b;
      const n = Math.max(Math.ceil(ecartSurLaCarte(a, b) / PAS), 1);
      return Array.from({ length: n }, (_x, k) => ({
        x: a.x + ((b.x - a.x) * k) / n,
        y: a.y + ((b.y - a.y) * k) / n,
      }));
    });
  }).flatMap((l, f) =>
    l.flatMap((p) => ((la) => (la === null ? [] : [{ ...p, fut: f, ...la }]))(sonALaPlace(f, p.x, p.y))),
  );
  // Deux moteurs, un par moitié.
  const sons = points.map((p) => ({ fut: p.fut, reglages: p.son.reglages }));
  const milieu = sons.length >> 1;
  const rendues = (await Promise.all([energies(sons.slice(0, milieu)), energies(sons.slice(milieu))])).flat();

  const lignes: string[] = [];
  const pires: number[] = [];
  for (let f = 0; f < 8; f++) {
    const siens = points.flatMap((p, i) => (p.fut === f ? [{ ...p, rendue: rendues[i] ?? 0 }] : []));
    // On part d'un son comme en a un kit : le milieu des seize.
    const depart = [...sonsDuFut(f)].sort((a, b) => a.energie - b.energie)[8]?.energie ?? 0;
    let avant: number | null = null;
    let [saut, tenu, ou, courts] = [0, 0, '', 0];
    for (const { son, parts, rendue, x, y } of siens) {
      const id = reglage(reglageDuNiveau(son.reglages));
      // Ce que pose panneau.svelte.ts : un son d'après son énergie, un mélange d'après celle que le moteur vient de dire.
      const pose = niveler(son.reglages, parts.length === 1 ? son.energie : rendue, depart);
      // Le volume vient après tout le reste, au carré.
      const db = enDb(rendue * (valeurParmi(pose, id) / valeurParmi(son.reglages, id)) ** 4);
      const s = avant === null ? 0 : Math.abs(db - avant);
      if (s > saut) [saut, ou] = [s, `${x.toFixed(2)}, ${y.toFixed(2)} : ${parts.map((q) => `${q.son.nom} ${q.son.de} ${(100 * q.part).toFixed(0)} %`).join(' + ')}`]; // prettier-ignore
      if (valeurParmi(pose, id) >= id.max) courts++;
      tenu = Math.max(tenu, Math.abs(db - enDb(depart)));
      avant = db;
    }
    pires.push(saut);
    lignes.push(`${FUTS.nom(f)} : ${siens.length} points, saut ${saut.toFixed(1)} dB, écart au niveau tenu ${tenu.toFixed(1)} dB, ${courts} au bout de leur volume (${ou})`); // prettier-ignore
  }
  writeFileSync(join(BUILD, 'futs-carte-niveau.txt'), lignes.join('\n') + '\n');
  expect(Math.max(...pires), lignes.join('\n')).toBeLessThanOrEqual(3);
}, 600_000); // 640 sons sur la carte : des milliers de points
