// Pour les essais de Varier et de Croiser : les sons d'usine, ce qui rendrait un son invalide, et leur intensité mesurée
// par le vrai moteur.
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { adresseValide, reglage, reglageNomme, SOURCES, versNorme } from '../../gen/registre';
import { ecrireFichierSon, lireCible, lireFichierSon, lireIndex, type FichierSon, type Reglages } from '../index';

const MAC = join(import.meta.dirname, '..', '..', '..', '..');
const SONS = join(MAC, 'sons');
const MOTEUR = join(MAC, 'build', 'moteur', 'atelier-moteur');

export const index = lireIndex(readFileSync(join(SONS, 'index.json'), 'utf8'));
/** Les instruments (pas les kits), et parmi eux ceux de la DS et leur version poussée, que d'autres sons ne changent pas. */
export const INSTRUMENTS = index.filter((s) => s.famille !== 'kits');
export const DE_LA_DS = INSTRUMENTS.filter((s) => s.ds !== '');

const lus = new Map<string, FichierSon>();
export function sonDUsine(id: string): FichierSon {
  let s = lus.get(id);
  if (s === undefined) lus.set(id, (s = lireFichierSon(readFileSync(join(SONS, `${id}.json`)))));
  return s;
}

/** Ce qui ne va pas dans ces réglages : inconnus, hors de leur course, un choix qui n'existe pas. */
function fautesDesReglages(v: Reglages, ou: string, portee: (id: string) => boolean): string[] {
  return Object.entries(v).flatMap(([id, x]) => {
    const r = reglageNomme(id);
    if (r === undefined || !portee(id)) return [`${ou} : ${id} n'a rien à y faire`];
    if (typeof x !== 'number' || !Number.isFinite(x) || x < r.min || x > r.max) return [`${ou} : ${id} = ${String(x)}`];
    if (r.genre !== 'continu' && !Number.isInteger(x)) return [`${ou} : ${id} = ${x}, pas un entier`];
    if (r.genre === 'choix' && r.choix[x] === undefined) return [`${ou} : ${id} = ${x}, pas un choix`];
    return versNorme(r, x) >= 0 && versNorme(r, x) <= 1 ? [] : [`${ou} : ${id} hors de sa jauge`];
  });
}

/** Tout ce qui rendrait ce son invalide ; vide : il est bon. */
export function fautesDuSon(s: FichierSon): string[] {
  const de =
    (...portees: string[]) =>
    (id: string): boolean =>
      portees.includes(reglageNomme(id)?.portee ?? '');
  const module =
    (nom: string) =>
    (id: string): boolean =>
      [nom, 'emplacement'].includes(reglageNomme(id)?.module ?? '');
  const texte = ecrireFichierSon(s);
  const relu = lireFichierSon(texte);
  return [
    ...(ecrireFichierSon(relu) === texte ? [] : ['relu puis réécrit, il change']),
    ...fautesDesReglages(s.son.reglages, 'son', (id) => de('son')(id) || id.startsWith('suiveur.')),
    ...fautesDesReglages(s.tranche, 'tranche', (id) => id.startsWith('tranche.envoi_')),
    ...(s.futs ?? []).flatMap((f, i) => fautesDesReglages(f, `fût ${i}`, de('fut'))),
    ...(s.futs === null || s.futs.length === 8 ? [] : ['pas huit fûts']),
    ...s.effets.flatMap((e, i) => (e === null ? [] : fautesDesReglages(e.reglages, `effet ${i}`, module(e.sorte)))),
    ...(s.effets.length === 8 ? [] : [`${s.effets.length} emplacements`]),
    ...s.son.macros.flatMap((m, i) => fautesDesReglages(m.reglages, `macro ${i + 1}`, de('macro'))),
    ...s.son.fils.flatMap((f, i) => {
      if (f === null) return [];
      const { id, rang } = lireCible(f.cible);
      const r = reglageNomme(id);
      return [
        ...fautesDesReglages(f.reglages, `fil ${i}`, de('fil')),
        ...(SOURCES.some((x) => x.id === f.source) ? [] : [`fil ${i} : source ${f.source}`]),
        ...(r?.seModule === true && adresseValide(r, s.futs === null ? 0 : 4, rang)
          ? []
          : [`fil ${i} : cible ${f.cible}`]),
        ...(r?.portee !== 'effet' || s.effets[rang]?.sorte === r.module ? [] : [`fil ${i} : ${f.cible} n'y est pas`]),
      ];
    }),
  ];
}

export interface Mesure {
  readonly lufs: number;
  readonly crete: number;
}

/** L'intensité de ces sons sur la phrase qui mesure les sons d'usine (« atelier-moteur --intensites »). Le moteur relit
 * chacun à sa façon, plus stricte : un son qu'il refuse fait échouer. */
export function mesurer(sons: readonly FichierSon[]): readonly Mesure[] {
  const lignes = sons.map((s) => JSON.stringify(JSON.parse(ecrireFichierSon(s)))).join('\n');
  const dit = execFileSync(MOTEUR, ['--intensites', '--fils', '3'], {
    input: lignes,
    encoding: 'utf8',
    maxBuffer: 2 ** 26,
  });
  return dit
    .trimEnd()
    .split('\n')
    .map((l) => {
      const [lufs, crete] = l.split(' ').map(Number);
      if (lufs === undefined || crete === undefined || Number.isNaN(lufs)) throw new Error(l);
      return { lufs, crete };
    });
}

/** « ATELIER_ECOUTE=1 npx vitest run src/modele/varier src/modele/croiser » : de quoi juger à l'oreille. */
export const ECOUTER = process.env.ATELIER_ECOUTE !== undefined;
/** Écrit ces sons en WAV, sur la phrase des sons d'usine, dans mac/build/ecoute/<dossier>/<famille>/<nom>.wav. */
export function ecouter(dossier: string, sons: readonly (readonly [nom: string, s: FichierSon])[]): void {
  const vers = join(MAC, 'build', 'ecoute', dossier);
  const de = join(MAC, 'build', 'essais-unitaires', `${dossier}-${process.pid}`);
  for (const [nom, s] of sons) {
    mkdirSync(join(de, s.famille), { recursive: true });
    writeFileSync(join(de, s.famille, `${nom}.json`), ecrireFichierSon({ ...s, pousseDe: '' }));
  }
  execFileSync(MOTEUR, ['--ecouter-sons', de, vers]);
  rmSync(de, { recursive: true });
}

/** Combien de sons mesurer : quelques dizaines ; « ATELIER_BANC=1000 npx vitest run src/modele/croiser » en fait mille. */
export const A_MESURER = Number(process.env.ATELIER_BANC ?? 24);
/** D'autres tirages : de quoi faire mille par paquets (ATELIER_BANC=250, ATELIER_GRAINE=1, 2, 3, 4). */
export const GRAINE = Number(process.env.ATELIER_GRAINE ?? 0);
/** Une demi-seconde de calcul par son, sur une machine chargée. */
export const PATIENCE = 60_000 + 3_000 * A_MESURER;
export const VISEE_LU = 3;

/** Note ce qu'a donné un banc (mac/build/banc-varier-croiser.txt), et rend les sons hors de la visée. */
export function juger(
  quoi: string,
  faits: readonly { nom: string; ecart: number; crete: number }[],
): readonly string[] {
  const dit = (x: number): string => x.toFixed(2).replace('.', ',');
  const ecarts = faits.map((f) => f.ecart);
  const moyenne = ecarts.reduce((a, b) => a + b, 0) / ecarts.length;
  const type = Math.sqrt(ecarts.reduce((a, b) => a + (b - moyenne) ** 2, 0) / ecarts.length);
  const pires = [...faits].sort((a, b) => Math.abs(b.ecart) - Math.abs(a.ecart));
  if (process.env.ATELIER_BANC !== undefined) {
    const hautes = faits.filter((f) => f.crete > 0).length;
    const lignes = pires.slice(0, 8).map((f) => `  ${dit(f.ecart)} LU  ${f.nom}\n`);
    appendFileSync(
      join(MAC, 'build', 'banc-varier-croiser.txt'),
      `${quoi}, graine ${GRAINE} : ${faits.length} sons, moyenne ${dit(moyenne)} LU, écart-type ${dit(type)}, ` +
        `${hautes} crêtes au-dessus de 0 dB\n${lignes.join('')}`,
    );
  }
  return pires.filter((f) => Math.abs(f.ecart) > VISEE_LU).map((f) => `${dit(f.ecart)} LU : ${f.nom}`);
}

/** Un réglage du son, défaut compris. */
export const valeur = (v: Reglages, id: Parameters<typeof reglage>[0]): number => {
  const x = v[id];
  return typeof x === 'number' ? x : reglage(id).defaut;
};
