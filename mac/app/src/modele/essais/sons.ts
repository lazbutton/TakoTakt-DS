// Pour les essais de Varier et de Croiser : les sons d'usine, ce qui rendrait un son invalide, et leur intensité mesurée
// par le vrai moteur.
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { reglage, reglageNomme, SOURCES, versNorme } from '../../gen/registre';
import {
  aSaPlace,
  ecrireFichierSon,
  lireCible,
  lireFichierSon,
  lireIndex,
  type FichierSon,
  type Json,
  type Reglages,
} from '../index';
import { geler } from './exemples';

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

// ---- Des sons écrits ici. Ceux de mac/sons se refont dès que le moteur ou l'import change : un essai qui attend une
// valeur précise la prend d'un son qu'il a écrit, jamais d'un fichier d'usine.

/** Un son : ce qu'il dit, et rien d'autre. */
export const ecrit = (contenu: Record<string, Json>): FichierSon =>
  geler(
    lireFichierSon(JSON.stringify({ format: 'takotakt-son', version: 1, nom: 'x', famille: 'nappes', ...contenu })),
  );
export const regle = (reglages: Record<string, Json>, reste: Record<string, Json> = {}): FichierSon =>
  ecrit({ son: { reglages, ...reste } });
/** Un fil, et une macro au repos. */
export const fil = (source: string, cible: string, quantite: number, reste: Record<string, Json> = {}): Json => ({
  source,
  cible,
  reglages: { 'fil.quantite': quantite, ...reste },
});
export const macro = (nom: string, valeur = 0): Json => ({ nom, reglages: { 'macro.valeur': valeur } });

/** Une nappe comme l'import en rend : un second oscillateur muet, des temps sous la milliseconde, un unisson de voix
 * entières. */
const NAPPE = {
  'ampli.volume': 18,
  'env_ampli.attaque': 230,
  'env_ampli.palier': 0.2,
  'env_ampli.declin': 820,
  'env_ampli.maintien': 87,
  'env_ampli.relache': 1200,
  'env_filtre.attaque': 0.02,
  'env_filtre.declin': 0.85,
  'filtre1.type': 8,
  'filtre1.coupure': 900,
  'filtre1.reso': 55,
  'filtre1.env': 3,
  'filtre1.suivi': 39,
  'lfo1.vitesse': 3.5,
  'melange.bruit': 5,
  'melange.bruit_sorte': 3,
  'melange.unisson': 1,
  'osc1.unisson': 3,
  'osc1.ecart': 21,
  'osc1.stereo': 100,
  'osc2.unisson': 3,
};
const VIBRE = [fil('lfo1', 'osc1.fin', 0.4, { 'fil.sens': 1 }), fil('lfo1', 'filtre1.coupure', 2.5, { 'fil.sens': 1 })];
export const nappe = ecrit({
  nom: 'Nappe',
  caracteres: ['doux'],
  ds: 'Nappe',
  son: {
    reglages: NAPPE,
    fils: [...VIBRE, fil('macro1', 'filtre1.coupure', 50, { 'fil.decalage': -50 }), fil('macro2', 'melange.bruit', 35)],
    macros: [macro('Brillance', 50), macro('Souffle')],
  },
  tranche: { 'tranche.envoi_echo': 39 },
});
/** La même, poussée : un troisième oscillateur que son LFO anime, trois effets, ses macros à elle. */
export const riche = ecrit({
  nom: 'Nappe',
  caracteres: ['doux', 'large'],
  ds: 'Nappe',
  pousse_de: 'nappes/nappe',
  son: {
    reglages: {
      ...NAPPE,
      'lfo3.vitesse': 0.13,
      'melange.osc3': 40,
      'osc3.demi_tons': 12,
      'osc3.onde': 5,
      'osc3.position': 20,
      'osc3.unisson': 5,
      'osc3.ecart': 11,
      'osc3.stereo': 100,
    },
    fils: [
      ...VIBRE,
      fil('lfo3', 'osc3.position', 12, { 'fil.sens': 1 }),
      fil('macro1', 'filtre1.coupure', 50, { 'fil.decalage': -50 }),
      fil('macro2', 'melange.osc3', 40),
      fil('macro3', 'reverbe.melange@2', 50),
    ],
    macros: [macro('Brillance', 50), macro('Halo'), macro('Espace')],
  },
  effets: [
    { sorte: 'exciteur', reglages: { 'exciteur.quantite': 20 } },
    { sorte: 'largeur', reglages: { 'largeur.largeur': 134, 'largeur.sortie': 1.5 } },
    { sorte: 'reverbe', reglages: { 'reverbe.duree': 2400, 'reverbe.melange': 20 } },
  ],
  tranche: { 'tranche.envoi_echo': 39 },
});
/** Une basse : un effet de plus que la nappe, devant les trois mêmes. */
export const basse = ecrit({
  nom: 'Basse',
  famille: 'basses',
  note: 36,
  son: {
    reglages: {
      'ampli.volume': 14,
      'env_ampli.declin': 300,
      'env_ampli.maintien': 80,
      'filtre1.type': 7,
      'filtre1.coupure': 400,
      'filtre1.env': 12,
      'filtre1.saturation': 25,
      'melange.jeu': 2,
      'melange.osc1': 60,
      'melange.osc2': 50,
      'melange.sub': 40,
      'osc2.fin': 9,
    },
    fils: [fil('macro3', 'reverbe.melange@3', 50)],
    macros: [macro('Brillance'), macro('Grain'), macro('Espace')],
  },
  effets: [
    { sorte: 'saturation', reglages: { 'saturation.sortie': -6, 'saturation.melange': 20 } },
    { sorte: 'exciteur', reglages: { 'exciteur.frequence': 1000 } },
    { sorte: 'largeur', reglages: { 'largeur.graves': 1, 'largeur.sortie': 1 } },
    { sorte: 'reverbe', reglages: { 'reverbe.lieu': 0, 'reverbe.duree': 600, 'reverbe.melange': 10 } },
  ],
});
/** Un orgue : rien que des oscillateurs. */
export const orgue = ecrit({
  nom: 'Orgue',
  famille: 'solos',
  son: {
    reglages: {
      'ampli.volume': 12,
      'melange.osc1': 70,
      'melange.osc2': 40,
      'osc1.onde': 3,
      'osc2.onde': 3,
      'osc2.demi_tons': 12,
    },
  },
});
const lame = ecrit({
  nom: 'Lame',
  famille: 'claviers',
  son: {
    reglages: {
      'ampli.volume': 40,
      'env_ampli.declin': 1500,
      'env_ampli.maintien': 0,
      'env_filtre.declin': 400,
      'env_filtre.maintien': 0,
      'melange.mode': 2,
      'melange.fm': 4,
      'melange.osc1': 80,
      'osc1.onde': 3,
      'osc2.onde': 3,
      'osc2.demi_tons': 12,
    },
    fils: [fil('env_filtre', 'melange.fm', 15)],
  },
});
const voix = ecrit({
  nom: 'Voix',
  famille: 'voix',
  son: {
    reglages: {
      'ampli.volume': 25,
      'env_ampli.attaque': 80,
      'filtre1.coupure': 1700,
      'filtre2.actif': 1,
      'filtre2.type': 6,
      'filtre2.voyelle': 60,
      'filtre2.melange': 85,
      'melange.osc1': 70,
      'melange.bruit': 3,
      'melange.bruit_sorte': 1,
      'osc1.unisson': 3,
      'osc1.ecart': 12,
      'osc1.stereo': 90,
    },
  },
});
export const charley = ecrit({
  nom: 'Charley',
  famille: 'percussions',
  son: {
    reglages: {
      'ampli.volume': 50,
      'env_ampli.declin': 60,
      'env_ampli.maintien': 0,
      'env_ampli.relache': 40,
      'filtre1.type': 9,
      'filtre1.coupure': 4200,
      'filtre1.reso': 16,
      'melange.osc1': 100,
      'melange.bruit_sorte': 3,
      'osc1.onde': 4,
    },
  },
});
const caisse = ecrit({
  nom: 'Grosse caisse',
  famille: 'percussions',
  note: 36,
  son: {
    reglages: {
      'ampli.volume': 40,
      'env_ampli.declin': 220,
      'env_ampli.maintien': 0,
      'env_filtre.declin': 65,
      'env_filtre.maintien': 0,
      'filtre1.type': 7,
      'filtre1.coupure': 9000,
      'filtre1.saturation': 30,
      'melange.osc1': 90,
      'osc1.onde': 3,
    },
    fils: [fil('env_filtre', 'osc1.fin', 60)],
  },
});
/** Un de chaque sorte : de quoi mesurer sans dépendre de ce que sont les sons d'usine aujourd'hui. */
export const ECRITS: readonly FichierSon[] = [nappe, riche, basse, orgue, lame, voix, charley, caisse];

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
        ...(r?.seModule === true && aSaPlace(r, s.futs === null ? 0 : 4, rang, s.futs !== null)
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

/** Combien de sons mesurer, tirés de ceux d'usine : une douzaine ; « ATELIER_BANC=1000 npx vitest run src/modele/croiser » en fait mille. */
export const A_MESURER = Number(process.env.ATELIER_BANC ?? 12);
/** D'autres tirages : de quoi faire mille par paquets (ATELIER_BANC=250, ATELIER_GRAINE=1, 2, 3, 4). */
export const GRAINE = Number(process.env.ATELIER_GRAINE ?? 0);
/** Une demi-seconde de calcul par son, sur une machine chargée. */
export const PATIENCE = 90_000 + 3_000 * A_MESURER;
export const VISEE_LU = 3;

export interface Jugement {
  /** Ce qui sort de la visée, dit. */
  readonly hors: readonly string[];
  /** En LU. */
  readonly moyenne: number;
  readonly ecartType: number;
}
/** Note ce qu'a donné un banc (mac/build/banc-varier-croiser.txt), et rend ce qu'il vaut. */
export function juger(
  quoi: string,
  faits: readonly { readonly nom: string; readonly vise: number; readonly v: FichierSon }[],
): Jugement {
  const mesures = mesurer(faits.map((f) => f.v));
  const pires = faits
    .map(({ nom, vise }, i) => ({ nom, ecart: (mesures[i]?.lufs ?? -200) - vise, crete: mesures[i]?.crete ?? 0 }))
    .sort((a, b) => Math.abs(b.ecart) - Math.abs(a.ecart));
  const dit = (x: number): string => x.toFixed(2).replace('.', ',');
  const moyenne = pires.reduce((n, f) => n + f.ecart, 0) / pires.length;
  const ecartType = Math.sqrt(pires.reduce((n, f) => n + (f.ecart - moyenne) ** 2, 0) / pires.length);
  const hors = pires.filter((f) => Math.abs(f.ecart) > VISEE_LU).map((f) => `${dit(f.ecart)} LU : ${f.nom}`);
  if (process.env.ATELIER_BANC !== undefined) {
    const hautes = pires.filter((f) => f.crete > 0).length;
    const lignes = pires.slice(0, 8).map((f) => `  ${dit(f.ecart)} LU  ${f.nom}\n`);
    appendFileSync(
      join(MAC, 'build', 'banc-varier-croiser.txt'),
      `${quoi}, graine ${GRAINE} : ${pires.length} sons, ${hors.length} hors de ±${VISEE_LU} LU, moyenne ${dit(moyenne)}, ` +
        `écart-type ${dit(ecartType)}, ${hautes} crêtes au-dessus de 0 dB\n${lignes.join('')}`,
    );
  }
  return { hors, moyenne, ecartType };
}

/** Un réglage du son, défaut compris. */
export const valeur = (v: Reglages, id: Parameters<typeof reglage>[0]): number => {
  const x = v[id];
  return typeof x === 'number' ? x : reglage(id).defaut;
};
