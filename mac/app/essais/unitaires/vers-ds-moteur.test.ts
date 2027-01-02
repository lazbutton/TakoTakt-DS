// Du morceau au .sds, et retour (S643) : la DS, l'import, l'app, le moteur. Ce que la DS sait en revient à l'octet près ; ce
// qu'elle ne sait pas se dit.
import { execFile, execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { coder, decoder } from '../../src/gen/protocole';
import { reglage, type IdReglage } from '../../src/gen/registre';
import { notesDe } from '../../src/interface/etat/accords';
import {
  appliquer,
  attraper,
  avecLesMacrosDOffice,
  choixDOffice,
  compiler,
  ecritDuBras,
  empreinteDuBras,
  estUneBoucle,
  importerProjet,
  impulsionsDuBras,
  lesPistes,
  lireSonLab,
  projetAImprimer,
  projetNeuf,
  SANS_PLUGIN,
  sonsNommes,
  valeurDe,
  versBase64,
  versDs,
  type Adresse,
  type BoucleImprimee,
  type ChoixDs,
  type Operation,
  type Projet,
  type ReponseVersDs,
} from '../../src/modele';
import { Hasard } from '../../src/modele/essais/hasard';
import {
  accordsDeLaDs,
  accordsDeLAtelier,
  desProgressionsAuHasard,
  type ProjetDs,
} from '../../src/modele/essais/progressions';

const RACINE = join(import.meta.dirname, '..', '..', '..', '..');
const MAC = join(RACINE, 'mac');
const MOTEUR = join(MAC, 'build', 'moteur', 'atelier-moteur');
const DOSSIER = join(MAC, 'build', 'essais-app', `vers-ds-${process.pid}`);
const IMPORT = join(MAC, 'contrats', 'vecteurs', 'import');
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

/** Où sont, dans un .sds de la version 10, ses scènes, et les noms de ses samples (projet_t). */
const SCENES = 2720;
const NOMS_DES_SAMPLES = [[2848, 2976], [3360, 3488], [3492, 3588]] as const; // prettier-ignore

let n = 0;
const dossier = (): string => {
  const d = join(DOSSIER, String(++n));
  mkdirSync(d, { recursive: true });
  return d;
};
/** Le morceau d'un .sds, tel que l'app l'ouvre : par sa carte, avec les sons du Lab qu'on y trouve. */
function ouvrir(sds: Uint8Array, sons: Readonly<Record<string, Uint8Array>> = {}): Projet {
  const ou = join(dossier(), 'x.sds');
  writeFileSync(ou, sds);
  return importerProjet(vidage(ou), sds, sons);
}
const vidage = (chemin: string): string => execFileSync(MOTEUR, ['--importer', chemin], { encoding: 'utf8' });

interface Ecrit {
  readonly reponse: ReponseVersDs;
  readonly sds: Buffer;
  readonly sons: Readonly<Record<string, Buffer>>;
  readonly ou: string;
}
function ecrire(p: Projet, choix?: ChoixDs): Ecrit {
  const ou = dossier();
  const reponse = JSON.parse(
    execFileSync(MOTEUR, ['--vers-ds', '-', ou], { input: versDs(p, choix).demande, encoding: 'utf8' }),
  ) as ReponseVersDs;
  const sons = readdirSync(join(ou, 'sons')).map((f) => [f.replace('.son', ''), readFileSync(join(ou, 'sons', f))]);
  return { reponse, sds: readFileSync(join(ou, 'projets', `${reponse.fichier ?? ''}.sds`)), sons: Object.fromEntries(sons) as Ecrit['sons'], ou }; // prettier-ignore
}

describe('les accords de chaque scène (S841)', () => {
  const PERSONNE: ChoixDs = [null, null, null, null, null];
  const lancer = (args: readonly string[], entree = ''): Promise<string> =>
    new Promise((ok, non) => {
      const p = execFile(MOTEUR, args, { encoding: 'utf8', maxBuffer: 1 << 26 }, (e, sortie) => (e ? non(e) : ok(sortie))); // prettier-ignore
      p.stdin?.end(entree);
    });
  /** À la DS, puis au retour ; rend la version qu'il y a fallu. */
  async function aller(i: number, p: Projet): Promise<number> {
    const ou = dossier();
    const { demande, version } = versDs(p, PERSONNE);
    const reponse = JSON.parse(await lancer(['--vers-ds', '-', ou], demande)) as ReponseVersDs;
    const chemin = join(ou, 'projets', 'tide.sds');
    const sds = readFileSync(chemin);
    expect([i, reponse.corrige, sds.readUInt16LE(4), sds.length]).toEqual([i, 0, version, version === 10 ? 3632 : 4312]); // prettier-ignore
    // Ce que la DS en joue, d'après son propre code qui le relit ; et ce que l'Atelier joue de ce qui en revient.
    const dit = await lancer(['--importer', chemin]);
    const [attendu, revenu] = [accordsDeLAtelier(p), importerProjet(dit, sds)];
    expect([i, accordsDeLaDs(JSON.parse(dit) as ProjetDs)]).toEqual([i, attendu]);
    expect([i, accordsDeLAtelier(revenu)]).toEqual([i, attendu]);
    rmSync(ou, { recursive: true });
    // Un second aller ne change plus un octet.
    if (i % 10 === 0) {
      const encore = ecrire(revenu);
      expect([i, encore.reponse.pareil, encore.sds.equals(sds)]).toEqual([i, 1, true]);
      rmSync(encore.ou, { recursive: true });
    }
    return version;
  }
  it('la scène où était la DS devient la section qu’on montre ; ôtée ici, la DS repart de la première', () => {
    const SCENE = 4311;
    const p = ouvrir(readFileSync(join(IMPORT, 'progressions.sds')));
    expect(p.ecran['compose.section']).toBe(1);
    // Regarder une autre section n'écrit rien à la DS.
    const ailleurs = ecrire({ ...p, ecran: { ...p.ecran, 'compose.section': 3 } });
    expect([ailleurs.reponse.pareil, ailleurs.sds[SCENE]]).toEqual([1, 1]);
    const une = (nombre: number): Projet => appliquer(p, { op: 'regler', adresse: { tranche: 255, rang: 0, id: 'morceau.nb_scenes' }, valeur: nombre }).projet; // prettier-ignore
    expect([2, 1].map((x) => ecrire(une(x))).map((e) => [e.reponse.corrige, e.sds[SCENE]])).toEqual([[0, 1], [0, 0]]); // prettier-ignore
  });
  it(
    'mille morceaux au hasard vont à la DS et en reviennent, le même accord à chaque temps',
    { timeout: 300_000 },
    async () => {
      const h = new Hasard(1841);
      const morceaux = Array.from({ length: 1000 }, () => desProgressionsAuHasard(h));
      const versions: number[] = [];
      // Deux programmes de front.
      await Promise.all(
        [0, 1].map(async (de) => {
          for (const [i, p] of morceaux.entries()) if (i % 2 === de) versions.push(await aller(i, p));
        }),
      );
      const neufs = versions.filter((v) => v === 11).length;
      expect([versions.length, neufs > 500, neufs < 950]).toEqual([1000, true, true]);
    },
  );
});

describe('ce que la DS sait en revient à l’octet près', () => {
  const morceaux = [
    ...['demo.sds', 'samples.sds', 'progressions.sds'].map((f) => join(IMPORT, f)),
    ...['red_blue.sds', 'moon_and_it_went_like.sds'].map((f) => join(RACINE, 'morceaux', f)),
    ...['demo_v9.sds', 'projet_v8.sds'].map((f) => join(RACINE, 'essais', 'references', f)),
  ];
  it.each(morceaux.map((m) => [m.replace(/.*\//, ''), m] as const))('%s', (_, chemin) => {
    const sds = readFileSync(chemin);
    const essai = readFileSync(join(IMPORT, 'essai.son'));
    const noms = sonsNommes(JSON.parse(vidage(chemin)));
    for (const sons of [{}, Object.fromEntries(noms.map((x) => [x, essai]))]) {
      // Tel que l'app l'ouvre : ses huit molettes, et les effets qu'elles posent, dorment.
      const p = avecLesMacrosDOffice(ouvrir(sds, sons));
      const { bras, morceau } = versDs(p);
      expect([morceau, bras.map((b) => [b.tranche, b.place, b.sort, b.pertes])]).toEqual([[], [0, 1, 2, 3, 4].map((t) => [t, t, 'tel_quel', []])]); // prettier-ignore
      const e = ecrire(p);
      expect(e.reponse).toMatchObject({ pareil: 1, corrige: 0, baisse: 0 });
      if (sds.readUInt16LE(4) >= 10) expect(e.sds.equals(sds)).toBe(true);
      expect(Object.keys(e.sons).sort()).toEqual(Object.keys(sons).sort());
    }
  });

  it('les trente et une sortes d’accord vont à la DS et en reviennent, les mêmes notes', () => {
    const sortes = reglage('accord.qualite').choix.length;
    const demo = readFileSync(join(IMPORT, 'demo.sds'));
    // Seize accords par morceau : deux morceaux les portent toutes.
    for (const premiere of [0, sortes - 16]) {
      let p = avecLesMacrosDOffice(ouvrir(demo));
      const regler = (id: IdReglage, valeur: number, rang = 0): void => {
        p = appliquer(p, { op: 'regler', adresse: { tranche: 255, rang, id }, valeur }).projet;
      };
      regler('morceau.nb_accords', 16);
      for (let k = 0; k < 16; k++) {
        const valeurs = [(k * 5) % 12, premiere + k, k % 4, k % 4, (k % 3) - 1, 4];
        const ids = ['fondamentale', 'qualite', 'renversement', 'voicing', 'octave', 'duree'] as const;
        for (const [i, id] of ids.entries()) regler(`accord.${id}`, valeurs[i] ?? 0, k);
      }
      const e = ecrire(p);
      expect(e.reponse).toMatchObject({ corrige: 0 });
      expect([versDs(p).morceau, versDs(p).bras.flatMap((b) => b.pertes)]).toEqual([[], []]);
      const revenu = ouvrir(e.sds);
      expect(revenu.morceau.accords.slice(0, 16).map(notesDe)).toEqual(p.morceau.accords.slice(0, 16).map(notesDe));
      const encore = ecrire(avecLesMacrosDOffice(revenu));
      expect([encore.reponse.pareil, encore.sds.equals(e.sds)]).toEqual([1, true]);
    }
  });

  it('quarante projets au hasard, tout ce qu’un projet peut porter', { timeout: 120_000 }, () => {
    // Des octets quelconques, que le jeu remet dans leurs bornes en les relisant : tout champ, tout réglage.
    let graine = 643;
    const hasard = (): number => (graine = (Math.imul(graine, 1103515245) + 12345) >>> 0) >>> 16;
    const deux = ['demo.sds', 'progressions.sds'].map((f) => readFileSync(join(IMPORT, f)));
    for (let i = 0; i < 40; i++) {
      const sds = Buffer.from(deux[(i >> 1) % 2] ?? Buffer.alloc(0));
      for (let k = 32; k < sds.length; k++) if (hasard() % 3 !== 0) sds[k] = hasard() & 255;
      // (Des octets quelconques ne font pas un nom : ceux des samples restent vides, les scènes en ont un.)
      for (const [de, a] of NOMS_DES_SAMPLES) sds.fill(0, de, a);
      for (let s = 0; s < 8; s++)
        sds.fill(65 + s, SCENES + 16 * s, SCENES + 16 * s + 11).fill(0, SCENES + 16 * s + 11, SCENES + 16 * s + 12);
      const p = i % 2 === 0 ? ouvrir(sds) : avecLesMacrosDOffice(ouvrir(sds));
      const { reponse } = ecrire(p);
      expect([i, reponse.pareil, reponse.corrige]).toEqual([i, 1, 0]);
    }
  });
});

/** Les octets d'un nuage que cet essai nomme (source/coeur/grain.h). */
const [G_GEL, G_FORME, G_FENETRE_DE, G_FENETRE_A] = [5, 10, 11, 12] as const;
/** Ses poussées : le LFO et l'enveloppe sur la place, le LFO sur la taille, la vélocité. Gelé, la place n'en suit pas deux. */
const POUSSEES = [17, 18, 19, 20] as const;
describe('un nuage (S751)', () => {
  it('un bouton tourné ici, tous les autres octets de son bloc y retournent', { timeout: 60_000 }, () => {
    let graine = 751;
    const hasard = (n: number): number => ((graine = (Math.imul(graine, 1103515245) + 12345) >>> 0) >>> 16) % (n + 1);
    const base = readFileSync(join(IMPORT, 'samples.sds'));
    const essai = readFileSync(join(IMPORT, 'essai.son'));
    const grains = (sds: Uint8Array): readonly number[] => {
      const ou = join(dossier(), 'x.sds');
      writeFileSync(ou, sds);
      return (JSON.parse(vidage(ou)) as { grains: number[][] }).grains[1] ?? [];
    };
    const ici = base.indexOf(Buffer.from(grains(base)));
    expect(ici).toBeGreaterThan(0);
    for (let i = 0; i < 16; i++) {
      const sds = Buffer.from(base);
      for (let k = 1; k < 32; k++) sds[ici + k] = hasard(255);
      const avant = grains(sds);
      const p = ouvrir(sds, { essai });
      expect(valeurDe(p, { tranche: 1, rang: 0, id: 'nuage.lecture' })).toBe(1);
      const q = appliquer(p, {
        op: 'regler',
        adresse: { tranche: 1, rang: 0, id: 'nuage.forme' },
        valeur: ((avant[G_FORME] ?? 0) + 1) % 4,
      }).projet;
      const e = ecrire(q);
      const attendu = avant.map((x, k) => (k === G_FORME ? (x + 1) % 4 : x));
      // La fenêtre se dit dans l'ordre.
      const [a, b] = [attendu[G_FENETRE_DE] ?? 0, attendu[G_FENETRE_A] ?? 0];
      attendu.splice(G_FENETRE_DE, 2, Math.min(a, b), Math.max(a, b));
      // Une poussée à fond vers le bas : 1 comme 0.
      for (const k of POUSSEES) if (attendu[k] === 0 && (attendu[G_GEL] === 0 || k === 18 || k === 20)) attendu[k] = 1;
      expect(grains(e.sds), String(i)).toEqual(attendu);
    }
  });
});

// --- Un morceau né dans l'Atelier -------------------------------------------------------------------

/** Ce qu'un WAV en virgule flottante dit de fort à chaque double croche, à 120 : la racine de la puissance, en dB. */
function parPas(wav: Buffer, combien: number): number[] {
  const debut = wav.indexOf('data') + 8;
  const n = 48_000 / 8;
  return Array.from({ length: combien }, (_, k) => {
    let somme = 0;
    for (let i = k * n; i < (k + 1) * n; i++)
      for (const c of [0, 4]) somme += (wav.length > debut + 8 * i + 8 ? wav.readFloatLE(debut + 8 * i + c) : 0) ** 2;
    return 10 * Math.log10(somme / (2 * n) + 1e-10);
  });
}
const rendre = (args: readonly string[], ou: string, entree?: Buffer): Buffer => {
  execFileSync(MOTEUR, ['--rendre', ...args, '--format', '32', '--mesures', '4'], entree === undefined ? {} : { input: entree }); // prettier-ignore
  return readFileSync(ou);
};
/** Une piste du morceau, par l'Atelier, telle qu'un appareil sans plugin l'entend ; puis par la console de la DS. */
function lesDeux(p: Projet, tranche: number, e: Ecrit): readonly [number[], number[]] {
  const seule = lesPistes(p).reduce((q, x) => appliquer(q, { op: 'regler', adresse: { tranche: x.tranche, rang: 0, id: 'tranche.muet' }, valeur: x.tranche === tranche ? 0 : 1 }).projet, p); // prettier-ignore
  const [ici, la] = [join(e.ou, 'ici.wav'), join(e.ou, 'la.wav')];
  const messages = Buffer.concat(compiler(seule, SANS_PLUGIN).map((m) => coder(m)));
  return [
    parPas(rendre(['-', ici, '--messages'], ici, messages), 64),
    parPas(rendre([join(e.ou, 'projets', `${e.reponse.fichier ?? ''}.sds`), la, '--ds', '--sons', join(e.ou, 'sons')], la), 64), // prettier-ignore
  ];
}
/** L'écart de niveau de chaque pas qu'on entend, une fois rendu ce que le morceau a baissé. */
const ecarts = ([ici, la]: readonly [number[], number[]], baisse = 0): number[] => {
  const fort = Math.max(...ici);
  return ici.flatMap((x, i) => (x > fort - 25 ? [(la[i] ?? -100) + baisse - x] : []));
};

/** Quatre mesures d'accords, un par mesure ; une piste en croches. */
function morceau(): Projet {
  const regler = (tranche: number, id: Adresse['id'], valeur: number, rang = 0): Operation => ({ op: 'regler', adresse: { tranche, rang, id }, valeur }); // prettier-ignore
  const pas = Array.from({ length: 64 }, (_, i) => ({ reglages: i % 2 === 0 ? { 'pas.actif': 1, 'pas.duree': 2, 'pas.velocite': i % 8 === 0 ? 120 : 70 } : {}, verrous: {} })); // prettier-ignore
  return [
    regler(255, 'morceau.nb_accords', 4),
    ...[0, 9, 5, 0].map((fond, k) => regler(255, 'accord.fondamentale', fond, k)),
    regler(0, 'tranche.volume', -12),
    regler(0, 'env_ampli.declin', 180),
    regler(0, 'env_ampli.maintien', 10),
    { op: 'poser_pas', tranche: 0, rang: 0, pas } as Operation,
  ].reduce((q, o) => appliquer(q, o).projet, projetNeuf('Moon'));
}
/** Ses accords, imprimés par le moteur, comme l'app le lui demande. */
function imprimer(p: Projet, tranche: number): Projet {
  const ou = join(dossier(), 'boucles');
  const args = [
    '--tranche',
    String(tranche),
    '--impulsions',
    String(impulsionsDuBras(p, tranche)),
    '--variations',
    '0',
  ];
  execFileSync(MOTEUR, ['--imprimer', '-', ou, ...args], { input: Buffer.concat(compiler(projetAImprimer(p, tranche)).map((m) => coder(m))) }); // prettier-ignore
  const trames = readFileSync(ou);
  const boucles: BoucleImprimee[] = [];
  for (let i = 0; i < trames.length; i += 4 + trames.readUInt32LE(i)) {
    const m = decoder(trames.subarray(i + 4, i + 4 + trames.readUInt32LE(i)));
    if (m.type === 'piste_imprimee') boucles.push({ variation: m.variation, impulsions: m.impulsions, trames: m.trames, tete: m.tete, gain: m.gain, octets: versBase64(m.octets) }); // prettier-ignore
  }
  return appliquer(p, {
    op: 'imprimer',
    tranche,
    imprime: { cle: empreinteDuBras(p, tranche), ecrit: ecritDuBras(p, tranche), boucles },
  }).projet;
}
const plugin: Operation = { op: 'poser_effet', tranche: 0, emplacement: 0, effet: { sorte: 'plugin', reglages: {}, plugin: { id: 'A'.repeat(32), nom: 'X', editeur: 'Y', etat: '' } } }; // prettier-ignore

describe('un morceau né dans l’Atelier', { timeout: 60_000 }, () => {
  it('ses accords y jouent les mêmes pas, au même niveau', () => {
    const p = morceau();
    const e = ecrire(p, choixDOffice(p));
    expect(e.reponse).toMatchObject({ fichier: 'moon', corrige: 0 });
    expect(e.sons).toEqual({});
    const v = JSON.parse(vidage(join(e.ou, 'projets', 'moon.sds'))) as { pistes: { pas: { on: number; vel: number; duree: number }[] }[]; tempo: number }; // prettier-ignore
    expect(v.pistes[0]?.pas.map((s) => [s.on, s.on * s.vel, s.on * s.duree]).slice(0, 5)).toEqual([[1, 120, 2], [0, 0, 0], [1, 70, 2], [0, 0, 0], [1, 70, 2]]); // prettier-ignore
    // À chaque note, puis entre elles, où le son s'éteint : la DS a sa façon d'y descendre.
    const [ici, la] = lesDeux(p, 0, e);
    const [notes, queues] = [0, 1].map((k) => ecarts([ici.filter((_, i) => i % 2 === k), la.filter((_, i) => i % 2 === k)], e.reponse.baisse)); // prettier-ignore
    console.info(`accords : à ${Math.max(...(notes ?? []).map(Math.abs)).toFixed(1)} dB près, ${Math.max(...(queues ?? []).map(Math.abs)).toFixed(1)} entre les notes, tout baissé de ${e.reponse.baisse ?? 0} dB`); // prettier-ignore
    expect([notes?.length, queues?.length]).toEqual([32, 32]);
    expect(Math.max(...(notes ?? []).map(Math.abs))).toBeLessThan(2);
    expect(Math.max(...(queues ?? []).map(Math.abs))).toBeLessThan(4);
  });

  it.each([
    ['la mélodie', 3, [0, 1, 2]],
    ['la basse, qui dit ses notes par degrés', 1, [0, 2, 3]],
  ] as const)('un bras imprimé devient un son du Lab, joué par %s', (_, place, vides) => {
    const p = appliquer(imprimer(morceau(), 0), plugin).projet;
    const bras = { tranche: 0, variation: 0, imprime: true };
    const e = ecrire(
      p,
      Array.from({ length: 5 }, (_x, k) => (k === place ? bras : null)),
    );
    expect(e.reponse.pistes?.map((x) => x?.sample ?? null).map((x) => x !== null)).toEqual([0, 1, 2, 3].map((k) => !(vides as readonly number[]).includes(k))); // prettier-ignore
    expect(Object.keys(e.sons)).toHaveLength(1);
    // Quatre mesures, quatre zones : lues par le code de l'app comme par celui du jeu.
    const son = lireSonLab(Object.values(e.sons)[0] ?? new Uint8Array());
    expect([son?.zones.length, son?.frequence]).toEqual([4, 32_728]);
    const d = ecarts(lesDeux(p, 0, e), e.reponse.baisse);
    console.info(`imprimé, place ${place} : de ${Math.min(...d).toFixed(1)} à ${Math.max(...d).toFixed(1)} dB, ${e.reponse.poids ?? 0} octets, tout baissé de ${e.reponse.baisse ?? 0} dB`); // prettier-ignore
    expect(Math.max(...d.map(Math.abs))).toBeLessThan(1);
  });

  it.each([1, 2] as const)('une boucle attrapée aussi, %i canal ou deux', (canaux) => {
    const [frequence, gain] = [48_000, 2];
    const tranches = Array.from({ length: 8 }, (_, k) => {
      const o = new DataView(new ArrayBuffer(2 * canaux * 24_048));
      for (let i = 0; i < 24_048; i++)
        for (let c = 0; c < canaux; c++)
          o.setInt16(2 * (i * canaux + c), Math.round(12_000 * Math.sin((i * (k + 6 + c)) / 40)), true);
      return versBase64(new Uint8Array(o.buffer));
    });
    let p = projetNeuf('Moon');
    p = appliquer(p, { op: 'retirer_piste', tranche: 3 }).projet;
    p = appliquer(p, attraper(p, { mesures: 2, mesure: 0, tempo: 120, frequence, canaux, gain, tranches })).projet;
    const { tranche } = lesPistes(p).find((x) => estUneBoucle(p, x.tranche)) ?? { tranche: -1 };
    expect(versDs(p).bras.at(-1)).toEqual({ tranche, place: 3, sort: 'imprime', pertes: [] });
    const e = ecrire(p);
    const d = ecarts(lesDeux(p, tranche, e), e.reponse.baisse);
    console.info(`boucle : de ${Math.min(...d).toFixed(1)} à ${Math.max(...d).toFixed(1)} dB`);
    expect(Math.max(...d.map(Math.abs))).toBeLessThan(1);
  });

  it('un fût de l’Atelier part en sample ; trop lourd, le morceau s’allège', () => {
    const frappe = { reglages: { 'frappe.actif': 1, 'frappe.velocite': 110 }, verrous: {} };
    const pose = (fut: number, i: number): Operation => ({
      op: 'poser_pas',
      tranche: 4,
      rang: fut * 64 + i,
      pas: [frappe],
    });
    const modele: Operation = { op: 'regler', adresse: { tranche: 4, rang: 0, id: 'fut.modele' }, valeur: 5 };
    const p = [pose(0, 0), pose(0, 8), pose(1, 4), pose(2, 2), modele].reduce(
      (q, o) => appliquer(q, o).projet,
      projetNeuf('Moon'),
    );
    const e = ecrire(p);
    expect(Object.keys(e.sons)).toHaveLength(1);
    expect(Object.keys(e.sons)[0]).toMatch(/^moon_kick_[0-9a-f]{5}$/);
    const d = ecarts(lesDeux(p, 4, e), e.reponse.baisse);
    console.info(`batterie : de ${Math.min(...d).toFixed(1)} à ${Math.max(...d).toFixed(1)} dB`);
    expect(Math.max(...d.map(Math.abs))).toBeLessThan(1.5);
    // Le même morceau donne les mêmes octets : la DS n'a pas deux fois le même son.
    expect(Object.keys(ecrire(p).sons)).toEqual(Object.keys(e.sons));
  });
});
