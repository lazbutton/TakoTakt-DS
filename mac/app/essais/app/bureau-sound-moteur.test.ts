// SOUND (S620, S621) hors ligne, dans le vrai moteur : chaque réglage que l'iPhone n'a pas (les enveloppes entières, tous
// ceux d'un effet, le niveau et la place d'un fût), et chaque source de MOVED BY, change le son qu'il rend. Le relevé :
// mac/build/bureau-sound-moteur.txt.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { casesDeLEffet, EFFETS } from '../../src/interface/bras/sound/chaine';
import { nomme } from '../../src/interface/bureau/panneaux/reglage/groupe';
import { oter } from '../../src/interface/bureau/sound/effets';
import { groupeDe, pagesDe, pris, type Etape } from '../../src/interface/bureau/sound/etapes';
import { relier, sourcesDe } from '../../src/interface/bureau/sound/liens';
import { neuf } from '../../src/interface/etabli/pieces/chaine/loi';
import { passerEnCouches } from '../../src/interface/ecrans/batterie/fut';
import { appliquer, avecLesMacros, lesPistes, type Operation, type Projet } from '../../src/modele';
import { MOTEUR } from './lancer';
import { BUILD, enTrames, laDemoReprise } from './parcours';

const [BASSE, KIT] = [1, 4];
const faire = (p: Projet, o: Operation | null): Projet => (o === null ? p : appliquer(p, avecLesMacros(p, o)).projet);
const regler = (p: Projet, tranche: number, id: IdReglage, valeur: number, rang = 0): Projet =>
  faire(p, { op: 'regler', adresse: { tranche, rang, id }, valeur });

const DOSSIER = join(BUILD, `bureau-sound-${process.pid}`);
let rendus = 0;
async function rendre(projet: Projet): Promise<Float32Array> {
  mkdirSync(DOSSIER, { recursive: true });
  const fichier = join(DOSSIER, `${++rendus}.wav`);
  const moteur = spawn(MOTEUR, ['--rendre', '-', fichier, '--messages', '--format', '32', '--mesures', '1'], { stdio: ['pipe', 'ignore', 'pipe'] }); // prettier-ignore
  let plaintes = '';
  moteur.stderr.on('data', (d: Buffer) => (plaintes += d.toString()));
  moteur.stdin.end(enTrames(projet));
  const code = await new Promise<number | null>((ok, non) => void moteur.on('error', non).on('close', ok));
  expect([code, plaintes]).toEqual([0, '']);
  const b = readFileSync(fichier);
  rmSync(fichier);
  let o = 12;
  while (b.toString('latin1', o, o + 4) !== 'data') o += 8 + b.readUInt32LE(o + 4);
  return new Float32Array(new Uint8Array(b.subarray(o + 8, o + 8 + b.readUInt32LE(o + 4))).buffer);
}
function ecart(a: Float32Array, b: Float32Array): number {
  let [e, n] = [0, 1e-20];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    e += ((a[i] ?? 0) - (b[i] ?? 0)) ** 2;
    n += (a[i] ?? 0) ** 2;
  }
  return 10 * Math.log10(e / n);
}
/** La basse seule, ses effets ôtés ; la batterie reste, muette, pour ce qui l'écoute. */
function depart(tranche: number): Projet {
  let p = laDemoReprise();
  for (const x of lesPistes(p))
    if (x.tranche !== tranche && x.tranche !== KIT) p = faire(p, { op: 'retirer_piste', tranche: x.tranche });
  for (const i of pris(p, tranche)) p = faire(p, oter(tranche, i));
  if (tranche !== KIT) return regler(p, KIT, 'tranche.volume', -100);
  for (let f = 0; f < 8; f++) p = faire(p, passerEnCouches(KIT, f, p.pistes[KIT]?.futs[f]?.reglages ?? {}));
  return p;
}
const SEULE = depart(BASSE);

/** Un effet neuf ne fait parfois rien encore : de quoi l'entendre, pour que ses autres réglages y changent quelque chose. */
const EN_MARCHE: Readonly<Record<string, readonly (readonly [string, number])[]>> = {
  egaliseur: [['bande1_gain', 12], ['bande2_gain', -12], ['bande3_gain', 12], ['bande4_gain', 12]],
  exciteur: [['quantite', 80], ['graves', 80]],
  bits: [['bits', 6], ['frequence', 6000]],
  pli: [['gain', 24], ['biais', 40]],
  largeur: [['largeur', 160], ['graves', 1]],
  tremolo: [['forme', 2], ['profondeur', 100], ['synchro', 1]],
  vibrato: [['forme', 2], ['profondeur', 100]],
  fx_filtre: [['profondeur', 60], ['coupure', 900]],
  limiteur: [['gain', 18]],
  saturation: [['gain', 24]],
  distorsion: [['gain', 24]],
}; // prettier-ignore
/** Ce qu'un rendu hors ligne ne peut pas montrer. */
const MUETS: readonly (readonly [RegExp, string])[] = [
  [/qualite$/, 'un export prend toujours la plus fine'],
  [/gel\./, 'FREEZE se tient à la main : gelé dès le départ, il ne garde que du silence'],
  [/rotatif\.(rapide|elan)$/, 'ils ne s’entendent qu’à FAST, ou en y passant'],
];

interface Cas {
  readonly nom: string;
  readonly p: Projet;
  readonly q: Projet;
}
const cas: Cas[] = [];
function ajouter(
  nom: string,
  p: Projet,
  tranche: number,
  etape: Etape,
  garder: (id: string) => boolean,
  fut = 0,
): void {
  for (let page = 0; page < Math.max(1, pagesDe(p, tranche, etape).length); page++) {
    const g = groupeDe({ tranche, etape, page, fut }, p);
    for (const m0 of g.lire(p)) {
      if (m0 === null || !garder(m0.id)) continue;
      const id = m0.id.split('@')[0] ?? '';
      const m = nomme(g, p, m0.id);
      if (m === null || m.vain) continue;
      const vers = m.choix === null ? (m.place < 0.5 ? 0.9 : 0) : (m.place + 1) % m.choix;
      cas.push({ nom: `${nom} ${id}`, p, q: faire(p, m.ecrire(vers)) });
    }
  }
}
ajouter('enveloppe', SEULE, BASSE, 'env', (id) => /^env_(ampli|filtre)\.(delai|palier|courbe|boucle)/.test(id));
for (const sorte of EFFETS) {
  const pose = faire(SEULE, { op: 'poser_effet', tranche: BASSE, emplacement: 2, effet: neuf(BASSE, sorte) });
  const p = (EN_MARCHE[sorte] ?? []).reduce(
    (q, [nom, v]) => regler(q, BASSE, `${sorte}.${nom}` as IdReglage, v, 2),
    pose,
  );
  // Les quatre de son dessin sont ceux de l'iPhone, essayés là.
  const siens = new Set(casesDeLEffet(p, BASSE, 2).map((m) => m?.id));
  ajouter('', p, BASSE, 'fx2', (id) => !siens.has(id));
}
ajouter('fût', depart(KIT), KIT, 'fut', (id) => /volume|pano/.test(id));
// Ses couches, toutes en marche : un corps à deux sons, une claque, deux éclats de métal et de blanc, une couleur qui sature.
const EN_COUCHES: Readonly<Partial<Record<IdReglage, number>>> = {
  'fut.couches': 1,
  'fut_corps.second': 30,
  'fut_corps.fm': 20,
  'fut_claque.niveau': 60,
  'fut_bruit.niveau': 50,
  'fut_bruit.sorte': 2,
  'fut_bruit.mele': 30,
  'fut_bruit.eclats': 2,
  'fut_couleur.saturation': 30,
};
const EN_MARCHE_TOUTES = Object.entries(EN_COUCHES).reduce((q, [id, v]) => regler(q, KIT, id as IdReglage, v, 0), depart(KIT)); // prettier-ignore
ajouter('fût, ses couches,', EN_MARCHE_TOUTES, KIT, 'fut', (id) =>
  /^fut_(corps|claque|bruit|couleur)\.(?!volume|pano)/.test(id),
);
for (const [t, p] of [
  [BASSE, SEULE],
  [KIT, depart(KIT)],
] as const) {
  const f = faire(p, { op: 'poser_effet', tranche: t, emplacement: 0, effet: neuf(t, 'fx_filtre') });
  for (const s of sourcesDe(f, t)) cas.push({ nom: `bras ${t}, le filtre mené par ${s}`, p: f, q: faire(f, relier(f, t, s, 'fx_filtre.coupure', -60)) }); // prettier-ignore
}

const vus: string[] = [];
const trop: string[] = [];
const departs = new Map<string, Promise<Float32Array>>();
/** Quatre parts, pour qu'on sache laquelle traîne. */
it.each([0, 1, 2, 3])('part %i : chaque réglage change ce que rend le moteur', { timeout: 300_000 }, async (part) => {
  const miens = cas.filter((_, i) => i % 4 === part);
  let suivant = 0;
  const mener = async (): Promise<void> => {
    for (let c = miens[suivant++]; c !== undefined; c = miens[suivant++]) {
      const cle = JSON.stringify(c.p);
      const base = departs.get(cle) ?? rendre(c.p);
      departs.set(cle, base);
      const d = ecart(await base, await rendre(c.q));
      vus.push(`${c.nom} : ${d.toFixed(1)} dB`);
      if (d < -100 && !MUETS.some(([motif]) => motif.test(c.nom))) trop.push(`${c.nom} : ${d.toFixed(1)} dB`);
    }
  };
  await Promise.all([mener(), mener()]);
  expect(trop).toEqual([]);
});
afterAll(() => {
  rmSync(DOSSIER, { recursive: true, force: true });
  writeFileSync(join(BUILD, '..', 'bureau-sound-moteur.txt'), `${vus.toSorted().join('\n')}\n`);
});
