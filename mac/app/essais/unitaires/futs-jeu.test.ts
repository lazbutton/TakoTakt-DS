// Ce que joue un kit (src/modele/futs/jeu.ts) : la loi d'Energy et de Fill, la longueur d'un fût, « Write it ».
//
// contrats/vecteurs/futs/jeu.json : huit kits, et ce qu'on en entend à chaque énergie de −50 à +50 et sous chaque fill,
// en empreintes. Le moteur rend les mêmes (moteur/essais/sequence/futs.cpp). REFAIRE=1 les réécrit : seulement si la loi
// change, et des deux côtés.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { NOMBRES } from '../../src/gen/registre';
import {
  appliquer,
  BATTERIE,
  ecrireLEnergie,
  energieDuKit,
  fillDeLaMesure,
  fillTenu,
  futsDeLaScene,
  jeuDuKit,
  pasDe,
  projetNeuf,
  tranchePour,
  type Contexte,
  type JeuDuKit,
  type Operation,
  type Projet,
  PAS_PAR_MOITIE,
} from '../../src/modele';

const VECTEURS = fileURLToPath(new URL('../../../contrats/vecteurs/futs/jeu.json', import.meta.url));

/** Une frappe : son pas, sa vélocité, ses coups. */
type Frappe = readonly [k: number, velocite: number, coups: number];
interface Cas {
  readonly nom: string;
  readonly division: number;
  readonly longueur: number;
  readonly longueurs: readonly number[];
  /** Les fûts que la scène fait jouer, un bit par fût : eux seuls comptent, et s'entendent. */
  readonly comptent: number;
  /** La variation que joue le kit (motif.depart) ; absente : la première. */
  readonly variation?: number;
  readonly futs: readonly (readonly Frappe[])[];
  /** L'empreinte de ce qu'on entend, à −50, −49… +50. */
  readonly energies: readonly number[];
  /** Et sous chaque fill, tenu, à l'énergie 0. */
  readonly fills: readonly number[];
}

const VIDE = [[], [], [], [], [], [], [], []] as const;
const SIGNES: Readonly<Record<string, number>> = { '#': 100, o: 72, '+': 45 };
/** Des mesures écrites, « | » entre deux ; elles se répètent jusqu'à 64 pas. */
const ligne = (l: string): Frappe[] => {
  const une = l.replaceAll('|', '');
  return Array.from({ length: PAS_PAR_MOITIE }, (_, k) => SIGNES[une[k % une.length] ?? '-']).flatMap((v, k) =>
    v === undefined ? [] : [[k, v, 1] as const],
  );
};
/** Le rythme des maquettes (outils/maquettes_batterie/musique.js). */
const MAQUETTES = [
  '#---#---#---#---|#---#---#---#---|#---#---#---#---|#---#---#---#-o-',
  '----#-------#---|----#-------#--+|----#-------#---|----#--+----#-o#',
  '-+-o-+-o-+-o-+-o',
  '--#---#---#---#-|--#---#---#---#-|--#---#---#---#-|--#---#---#-----',
  '------------o---|----------------|------------o---|----o-------#---',
  '---o------o-----|---o------o--o--|---o------o-----|---o--o---o--o--',
  '--o--+-o--+--o--',
  'o---o---o---o---',
].map(ligne);
/** Un kit au hasard, toujours le même (mulberry32). */
function auHasard(graine: number): Frappe[][] {
  let etat = graine >>> 0;
  const tirer = (n: number): number => {
    etat = (etat + 0x6d2b79f5) >>> 0;
    let t = etat;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
  return VIDE.map((_, f) =>
    Array.from({ length: PAS_PAR_MOITIE }, (_, k) => k).flatMap((k) =>
      tirer(8) < 1 + (f % 4) ? [[k, 1 + tirer(127), 1 + tirer(4)] as const] : [],
    ),
  );
}
const cas = (
  nom: string,
  futs: Cas['futs'],
  { division = 3, longueur = 64, longueurs = [0, 0, 0, 0, 0, 0, 0, 0], comptent = 255, variation }: Partial<Cas> = {},
): Omit<Cas, 'energies' | 'fills'> => ({
  nom,
  division,
  longueur,
  longueurs,
  comptent,
  ...(variation === undefined ? {} : { variation }),
  futs,
});
const LES_CAS = [
  cas('le rythme des maquettes', MAQUETTES, { longueurs: [0, 0, 16, 0, 0, 0, 12, 16] }),
  cas('le même en triples croches', MAQUETTES, { division: 4, longueurs: [0, 0, 32, 0, 0, 0, 12, 16] }),
  cas('le même en triolets', MAQUETTES, { division: 2, longueur: 48 }),
  cas('le même en croches', MAQUETTES, { division: 1, longueur: 32 }),
  cas('le même en noires', MAQUETTES, { division: 0, longueur: 16 }),
  cas('trois fûts, dont un vide sous sa boucle', [ligne('#---'), [[40, 90, 2]], ligne('-+-o'), [], [], [], [], []], {
    longueurs: [0, 32, 7, 5, 0, 0, 0, 0],
  }),
  cas('au hasard', auHasard(301), { longueurs: [0, 13, 0, 64, 1, 0, 24, 0] }),
  cas('au hasard, court', auHasard(77), { longueur: 24, longueurs: [48, 0, 0, 5, 0, 0, 0, 9] }),
  cas('l’Intro des maquettes : charley et perc seuls', MAQUETTES, {
    longueurs: [0, 0, 16, 0, 0, 0, 12, 16],
    comptent: 0b0100_0100,
  }),
  cas('au hasard, sans kick, ni clap, ni ride', auHasard(12), { comptent: 0b0110_1110 }),
  cas('au hasard, la variation C, deux mesures', auHasard(510), {
    longueur: 32,
    longueurs: [0, 0, 12, 0, 0, 64, 0, 7],
    variation: 2,
  }),
  cas('au hasard, la variation D en triolets', auHasard(511), { division: 2, longueur: 24, variation: 3 }),
];

const reglerA = (id: string, valeur: number, rang = 0, tranche = BATTERIE): Operation =>
  ({ op: 'regler', adresse: { tranche, rang, id }, valeur }) as Operation;
const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
function projetDe(c: Omit<Cas, 'energies' | 'fills'>): Projet {
  return faire(
    projetNeuf(''),
    reglerA('motif.division', c.division),
    reglerA('motif.longueur', c.longueur),
    reglerA('motif.depart', c.variation ?? 0),
    ...c.longueurs.map((n, f) => reglerA('fut_jeu.longueur', n, f)),
    ...c.futs.map((l, f): Operation => {
      const pas = Array.from({ length: PAS_PAR_MOITIE }, (_, k) => {
        const x = l.find(([ou]) => ou === k);
        return pasDe(x ? { 'frappe.actif': 1, 'frappe.velocite': x[1], 'frappe.roulement': x[2] } : {});
      });
      return { op: 'poser_pas', tranche: BATTERIE, rang: f * PAS_PAR_MOITIE, pas };
    }),
  );
}
const lesBits = (m: number): readonly boolean[] => Array.from({ length: NOMBRES.futs }, (_, f) => ((m >> f) & 1) === 1);
/** Ce qu'on entend, en un nombre (FNV-1a) : par fût et par pas, joue, vélocité, coups, hauteur. */
function empreinte(jeu: JeuDuKit, comptent = 255): number {
  let h = 0x811c9dc5;
  const octet = (v: number): void => {
    h = Math.imul(h ^ v, 0x01000193) >>> 0;
  };
  for (const [f, l] of jeu.futs.entries())
    for (const x of l) {
      const tu = x === null || x.genre === 'retire' || ((comptent >> f) & 1) === 0;
      for (const v of tu ? [0, 0, 0, 0] : [1, x.force, x.coups, x.tune + 64]) octet(v);
    }
  return h;
}
const ENERGIES = Array.from({ length: 101 }, (_, i) => i - 50);
const jeuA = (p: Projet, energie: number, contexte: Contexte = {}): JeuDuKit =>
  jeuDuKit(faire(p, reglerA('motif.energie', energie)), BATTERIE, contexte);

function empreintes(p: Projet, bits: number): Pick<Cas, 'energies' | 'fills'> {
  const comptent = lesBits(bits);
  return {
    energies: ENERGIES.map((e) => empreinte(jeuA(p, e, { comptent }), bits)),
    fills: [0, 1, 2, 3].map((r) => empreinte(jeuDuKit(p, BATTERIE, { comptent, fill: fillTenu(r) }), bits)),
  };
}

if (process.env['REFAIRE'] === '1') {
  const lignes = LES_CAS.map((c) => {
    const p = projetDe(c);
    const { energies, fills } = empreintes(p, c.comptent);
    const { futs, ...reste } = c;
    const tete = JSON.stringify(reste).slice(0, -1);
    return `    ${tete},\n     "futs": [\n${futs.map((l) => `       ${JSON.stringify(l)}`).join(',\n')}],\n     "energies": ${JSON.stringify(energies)},\n     "fills": ${JSON.stringify(fills)}}`;
  });
  writeFileSync(
    VECTEURS,
    `{\n  "quoi": "Ce que joue un kit sous Energy et sous Fill (S301). Une frappe : son pas, sa vélocité, ses coups. Les empreintes (FNV-1a, 32 bits) prennent quatre octets par pas, fût après fût, sur soixante-quatre pas : 1, la vélocité, les coups et la hauteur plus 64 ; quatre zéros s'il se tait. « comptent » : les fûts que la scène fait jouer, un bit par fût ; les autres se taisent, et leurs frappes ne pèsent sur aucune. L'énergie va de −50 à +50. Se refait par « REFAIRE=1 npx vitest run essais/unitaires/futs-jeu.test.ts ».",\n  "cas": [\n${lignes.join(',\n')}\n  ]\n}\n`,
  );
}
const lus = (JSON.parse(readFileSync(VECTEURS, 'utf8')) as { cas: Cas[] }).cas;

describe('la loi d’Energy et de Fill', () => {
  it.each(lus.map((c) => [c.nom, c] as const))('les vecteurs : %s', (_, c) => {
    const p = projetDe(c);
    const { energies, fills } = empreintes(p, c.comptent);
    expect(energies).toEqual(c.energies);
    expect(fills).toEqual(c.fills);
  });

  const [maquettes] = LES_CAS;
  const p = projetDe(maquettes ?? cas('', VIDE));
  const compte = (j: JeuDuKit, genre: string): number => j.futs.flat().filter((x) => x?.genre === genre).length;

  it('à 0, ce qui est écrit ; en dessous, de moins en moins ; au-dessus, de plus en plus', () => {
    const jeux = ENERGIES.map((e) => jeuA(p, e));
    expect(compte(jeuA(p, 0), 'ajoute') + compte(jeuA(p, 0), 'retire')).toBe(0);
    const tus = jeux.slice(0, 51).map((j) => compte(j, 'retire'));
    const venus = jeux.slice(50).map((j) => compte(j, 'ajoute'));
    expect(tus.every((n, i) => i === 0 || n <= (tus[i - 1] ?? 0))).toBe(true);
    expect(venus.every((n, i) => i === 0 || n >= (venus[i - 1] ?? 0))).toBe(true);
    // Tout en bas, il ne reste que le premier temps du kick ; tout en haut, un ride muet d'écriture n'aurait rien de plus.
    const reste = jeux[0]?.futs.flatMap((l, f) => l.flatMap((x, k) => (x?.genre === 'ecrit' ? [[f, k]] : [])));
    expect(reste).toEqual([[0, 0], [0, 16], [0, 32], [0, 48]]); // prettier-ignore
    expect(jeux[100]?.futs[7]?.some((x) => x?.genre === 'ajoute')).toBe(false);
    expect([jeux[100]?.futs[2]?.[7]?.coups, jeux[100]?.futs[2]?.[15]?.coups]).toEqual([2, 3]);
  });

  it('la piste, la scène et la main s’additionnent, bornées ensemble ; un autre kit n’a que sa piste', () => {
    const autre = tranchePour(p, 'batterie') ?? 0;
    const q = faire(p, reglerA('motif.energie', 20), reglerA('scene.energie', 10, 2, 255), {
      op: 'ajouter_piste',
      sorte: 'batterie',
    });
    expect(energieDuKit(q, BATTERIE)).toBe(20);
    expect(energieDuKit(q, BATTERIE, { scene: 2, main: -0.5 })).toBe(5);
    expect(energieDuKit(q, BATTERIE, { scene: 2, main: 1 })).toBe(50);
    expect(energieDuKit(faire(q, reglerA('motif.energie', -8, 0, autre)), autre, { scene: 2, main: 1 })).toBe(-8);
  });

  it('l’énergie ne compte que les fûts que la scène fait jouer : une intro de charley et de perc ne se tait pas', () => {
    const q = faire(p, ...[0, 1, 3, 4, 5, 7].map((f) => reglerA(`scene.fut${f + 1}`, 0, 0, 255)));
    const comptent = futsDeLaScene(q, 0);
    expect(comptent).toEqual(lesBits(0b0100_0100));
    const joues = (c: Contexte): number[] =>
      jeuA(q, -14, c).futs.map((l) => l.filter((x) => x?.genre === 'ecrit').length);
    expect([joues({})[2], joues({})[6]]).toEqual([0, 0]);
    const [, , charley = 0, , , , perc = 0] = joues({ comptent });
    expect(charley).toBeGreaterThan(10);
    expect(perc).toBeGreaterThan(5);
    // « Write it » n'écrit que ce qu'on entend : le kick, que la scène ne joue pas, garde son motif.
    const avant = faire(q, reglerA('motif.energie', -50));
    const apres = faire(avant, ecrireLEnergie(avant, BATTERIE, { comptent }) ?? reglerA('morceau.tempo', 1));
    const motif = (r: Projet, f: number): unknown => r.pistes[BATTERIE]?.futs[f]?.frappes;
    expect(motif(apres, 0)).toEqual(motif(q, 0));
    expect(motif(apres, 6)).not.toEqual(motif(q, 6));
  });

  it('une boucle plus courte redit ses pas, et le dit', () => {
    const l = jeuDuKit(p, BATTERIE).futs[6] ?? [];
    expect([l[2]?.redit, l[14]?.redit, l[14]?.pas]).toEqual([false, true, 2]);
  });

  it('un fill vient seul à la fin de sa mesure, les quatre à tour de rôle', () => {
    const q = faire(p, reglerA('motif.relance', 1));
    const venus = Array.from({ length: 20 }, (_, m) => fillDeLaMesure(q, BATTERIE, m, m)).flatMap((f, m) =>
      f === null ? [] : [[m, f.rang, f.debut, f.fin]],
    );
    expect(venus).toEqual([
      [3, 0, 56, 64],
      [7, 1, 56, 64],
      [11, 2, 56, 64],
      [15, 3, 56, 64],
      [19, 0, 56, 64],
    ]);
    expect(fillDeLaMesure(p, BATTERIE, 3, 3)).toBeNull();
    // Comptées du début de la scène : partie à la mesure 6, sa quatrième est la 9.
    expect(fillDeLaMesure(q, BATTERIE, 9, 3)).toMatchObject({ rang: 2, debut: 24, fin: 32 });
    const j = jeuDuKit(q, BATTERIE, { fill: fillDeLaMesure(q, BATTERIE, 3, 3) });
    expect(j.futs[1]?.slice(56).map((x) => [x?.genre, x?.force, x?.coups])).toEqual([
      ['fill', 50, 1],
      [undefined, undefined, undefined],
      ['fill', 60, 1],
      [undefined, undefined, undefined],
      ['fill', 70, 2],
      ['fill', 78, 2],
      ['fill', 88, 3],
      ['fill', 100, 4],
    ]);
    expect(j.futs[2]?.[57]?.genre).toBe('retire');
  });

  it('« Write it » : le motif joue ce qu’on entendait, l’énergie est à 0, et tout s’annule d’un coup', () => {
    expect(ecrireLEnergie(p, BATTERIE)).toBeNull();
    for (const e of [-50, -20, 7, 30, 50]) {
      const avant = faire(p, reglerA('motif.energie', e));
      const o = ecrireLEnergie(avant, BATTERIE);
      if (o === null) throw new Error('rien à écrire');
      const { projet, inverse } = appliquer(avant, o);
      expect(energieDuKit(projet, BATTERIE)).toBe(0);
      expect(empreinte(jeuDuKit(projet, BATTERIE))).toBe(empreinte(jeuDuKit(avant, BATTERIE)));
      expect(appliquer(projet, inverse).projet).toEqual(avant);
    }
    // La scène qui joue et la main s'écrivent avec elle, et ne s'appliquent pas une seconde fois.
    const avant = faire(p, reglerA('motif.energie', 45), reglerA('scene.energie', -14, 1, 255));
    const entendu = empreinte(jeuDuKit(avant, BATTERIE, { scene: 1, main: 0.1 }));
    const apres = faire(avant, ecrireLEnergie(avant, BATTERIE, { scene: 1, main: 0.1 }) ?? reglerA('morceau.tempo', 1));
    expect(empreinte(jeuDuKit(apres, BATTERIE, { scene: 1 }))).toBe(entendu);
  });
});
