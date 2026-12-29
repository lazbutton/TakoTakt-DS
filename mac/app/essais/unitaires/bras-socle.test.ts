// Le socle de l'iPhone debout (S501), sans écran : où va chaque chose, ce que font les doigts, les pas d'une ligne, les
// accords de la gamme, et deux règles du code. Devant le vrai moteur : essais/app/bras-socle.test.ts.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { aUneSeptieme, lesDegres } from '../../src/interface/bras/accords';
import { Doigts, forceDe, sousLePoint, TENIR, type Cible } from '../../src/interface/bras/doigts';
import { brasSous } from '../../src/interface/bras/pages/tracks/page';
import { pasDeLaMesure } from '../../src/interface/bras/pages/tracks/pas';
import { DOIGT, LARGE, mettreEnPage, type Ecran } from '../../src/interface/bras/place';
import { estUnIPhone } from '../../src/interface/bras/poser';
import { miniature } from '../../src/interface/etat/vues';
import { auMorceau, lesPistes } from '../../src/modele';
import { laDemoReprise, projetFait } from '../app/parcours';

const TAILLES: Record<string, Ecran> = {
  '393 × 852': { l: 393, h: 852, haut: 59, bas: 34 },
  '375 × 667': { l: 375, h: 667, haut: 20, bas: 0 },
  '430 × 932': { l: 430, h: 932, haut: 59, bas: 34 },
};
/** Ce que demandent les pages de la maquette (« besoins » d'app.js) ; les pads ont besoin de 58 pour leurs 44 points. */
const DEMANDES = [
  { page: 272, bande: 0, rail: false },
  { page: 190, bande: 0, rail: true },
  { page: 150, bande: 58, rail: true },
  { page: 172, bande: 58, rail: true },
  { page: 226, bande: 0, rail: true },
  { page: 196, bande: 58, rail: false },
  { page: 206, bande: 46, rail: false },
];

describe('où va chaque chose', () => {
  for (const [nom, e] of Object.entries(TAILLES))
    it(`à ${nom}, tout tient entre les marges sûres, dans l'ordre, sans se couvrir`, () => {
      for (const b of DEMANDES) {
        const p = mettreEnPage(e, b);
        const rangs = [p.haut, p.dessin, p.charniere, p.rail, p.page, p.bande, p.onglets].filter((r) => r.h > 0);
        let bas = 0;
        for (const r of rangs) {
          expect(r.y).toBeGreaterThanOrEqual(bas - 1e-6);
          bas = r.y + r.h;
        }
        expect((p.y0 + bas) * p.s).toBeCloseTo(e.h - e.bas, 6);
        expect(p.y0 * p.s).toBeCloseTo(e.haut, 6);
        // D'un bord à l'autre.
        expect(p.x0 * p.s).toBeGreaterThanOrEqual(-1e-6);
        expect((p.x0 + LARGE) * p.s).toBeLessThanOrEqual(e.l + 1e-6);
        expect(p.dessin.x + 128 * p.dessin.z).toBeLessThanOrEqual(LARGE);
        for (const r of [p.charniere, p.onglets, ...(b.rail ? [p.rail] : [])])
          expect(r.h * p.s).toBeGreaterThanOrEqual(DOIGT - 1e-6);
        // Le dessin cède avant la page ; sur le plus petit, la page peut manquer d'un peu.
        expect(p.page.h).toBeGreaterThan(b.page * (nom === '375 × 667' ? 0.85 : 0.98));
      }
    });
  it('à 393 × 852, TRACKS est à la place de sa planche', () => {
    const p = mettreEnPage(TAILLES['393 × 852'] as Ecran, DEMANDES[0] as (typeof DEMANDES)[number]);
    // Relevé sur mac/maquettes/bras/bras.png, à deux pixels par point : COMPO est au milieu de la charnière, à 616.
    expect((p.y0 + p.charniere.y + p.charniere.h / 2) * p.s * 2).toBeCloseTo(616, -1);
    expect((p.y0 + p.onglets.y + p.onglets.h / 2) * p.s * 2).toBeCloseTo(1580, -1);
    expect(p.dessin.z).toBeCloseTo(1.9375, 2);
  });
});

/** Quatre touches de 31 de large, une noire sur la deuxième, un curseur, un bouton, une surface. */
function clavier() {
  const dit: string[] = [];
  const minuteries: (() => void)[] = [];
  const touche = (nom: string, x: number, l = 31, h = 60): Cible => ({
    nom,
    x,
    y: 100,
    l,
    h,
    tenir: () => {
      dit.push(`+${nom}`);
      return () => dit.push(`-${nom}`);
    },
  });
  const cibles: Cible[] = [
    ...['a', 'b', 'c', 'd'].map((n, i) => touche(n, i * 31)),
    touche('noire', 22, 19, 36),
    {
      nom: 'curseur',
      x: 0,
      y: 0,
      l: 100,
      h: 30,
      valeur: () => 50,
      faire: () => dit.push('touché'),
      long: () => dit.push('tenu'),
      glisser: (d, v0, g) => dit.push(`${v0}${d >= 0 ? '+' : ''}${d.toFixed(1)} n${g.numero}`),
      lacher: () => dit.push('lâché'),
    },
    { nom: 'bouton', x: 100, y: 0, l: 30, h: 30, faire: () => dit.push('bouton') },
    {
      nom: 'surface',
      x: 0,
      y: 40,
      l: 100,
      h: 50,
      suivre: (x, y, debut, n) => dit.push(`${debut ? 'pose' : 'suit'} ${x} ${y} n${n}`),
      lacher: (annule) => dit.push(annule ? 'surface reprise' : 'surface lâchée'),
    },
  ];
  let geste = 0;
  const doigts = new Doigts({
    trouver: (x, y) => sousLePoint(cibles, x, y),
    nouveauGeste: () => ++geste,
    echelle: () => 1,
    attendre: (faire, ms) => {
      expect(ms).toBe(TENIR);
      return minuteries.push(faire) - 1;
    },
    renoncer: (i) => (minuteries[i as number] = () => undefined),
  });
  return { doigts, dit, tenirAssez: () => minuteries.forEach((f) => f()) };
}

describe('les doigts', () => {
  it('toucher, tenir, glisser : une seule des trois', () => {
    const { doigts, dit, tenirAssez } = clavier();
    doigts.poser(1, 10, 10);
    doigts.bouger(1, 13, 11);
    doigts.lever(1);
    expect(dit.splice(0)).toEqual(['touché', 'lâché']);
    doigts.poser(1, 10, 10);
    tenirAssez();
    doigts.lever(1);
    expect(dit.splice(0)).toEqual(['tenu', 'lâché']);
    doigts.poser(1, 10, 10);
    doigts.bouger(1, 16, 10);
    doigts.bouger(1, 30, 10);
    doigts.bouger(1, 30, 5);
    tenirAssez();
    doigts.lever(1);
    // Il part d'où il était : les cinq points du seuil ne le font pas sauter. Un geste, un numéro.
    expect(dit.splice(0)).toEqual(['50+1.0 n1', '50+15.0 n1', '50+20.0 n1', 'lâché']);
  });
  it('un bouton quitté de loin ne se fait pas', () => {
    const { doigts, dit } = clavier();
    doigts.poser(1, 110, 10);
    doigts.bouger(1, 110, 60);
    doigts.lever(1);
    expect(dit).toEqual([]);
  });
  it('une surface se suit dès la pose, sous un même numéro', () => {
    const { doigts, dit } = clavier();
    doigts.poser(1, 10, 50);
    doigts.bouger(1, 11, 50);
    doigts.lever(1);
    expect(dit).toEqual(['pose 10 50 n1', 'suit 11 50 n1', 'surface lâchée']);
  });
  it('trois doigts jouent ensemble, et chacun lâche la sienne', () => {
    const { doigts, dit } = clavier();
    doigts.poser(1, 5, 150);
    doigts.poser(2, 75, 150);
    doigts.poser(3, 110, 150);
    expect(doigts.tenues).toEqual(['a', 'c', 'd']);
    doigts.lever(2);
    doigts.lever(1);
    doigts.lever(3);
    expect(dit).toEqual(['+a', '+c', '+d', '-c', '-a', '-d']);
    expect(doigts.nombre).toBe(0);
  });
  it('en glissant, il prend la suivante avant de lâcher la sienne, et ne tremble pas sur un bord', () => {
    const { doigts, dit } = clavier();
    doigts.poser(1, 80, 150);
    doigts.bouger(1, 94, 150);
    expect(dit).toEqual(['+c']);
    doigts.bouger(1, 98, 150);
    expect(dit.splice(0)).toEqual(['+c', '+d', '-c']);
    // Hors des touches, il garde la sienne.
    doigts.bouger(1, 98, 300);
    doigts.lever(1);
    expect(dit.splice(0)).toEqual(['-d']);
    // Une noire est posée sur sa blanche : on y entre franchement, on en sort franchement.
    doigts.poser(1, 10, 120);
    doigts.bouger(1, 23, 120);
    expect(dit).toEqual(['+a']);
    doigts.bouger(1, 27, 120);
    expect(dit.splice(0)).toEqual(['+a', '+noire', '-a']);
    doigts.bouger(1, 20, 120);
    expect(dit).toEqual([]);
    doigts.bouger(1, 15, 120);
    expect(dit).toEqual(['+a', '-noire']);
  });
  it('un geste interrompu lâche tout et ne fait rien', () => {
    const { doigts, dit, tenirAssez } = clavier();
    doigts.poser(1, 5, 150);
    doigts.poser(2, 110, 10);
    doigts.poser(3, 10, 10);
    doigts.poser(4, 10, 50);
    doigts.toutLever();
    tenirAssez();
    doigts.lever(2);
    expect(dit).toEqual(['+a', 'pose 10 50 n1', '-a', 'lâché', 'surface reprise']);
    // Un numéro qui se repose sans s'être levé ne laisse pas la première note tenue.
    dit.length = 0;
    doigts.poser(1, 5, 150);
    doigts.poser(1, 75, 150);
    doigts.lever(1);
    expect(dit).toEqual(['+a', '-a', '+c', '-c']);
  });
  it('ce qu’elle réglait s’en est allé : le geste se perd, les autres doigts continuent', () => {
    const dit: string[] = [];
    const parti: Cible = {
      nom: 'parti',
      x: 0,
      y: 0,
      l: 30,
      h: 30,
      glisser: () => {
        throw new Error('ôté');
      },
      lacher: () => dit.push('lâché'),
    };
    const doigts = new Doigts({
      trouver: () => parti,
      nouveauGeste: () => 1,
      echelle: () => 1,
      faire: (geste) => {
        try {
          return geste();
        } catch {
          return null;
        }
      },
    });
    doigts.poser(1, 5, 5);
    doigts.bouger(1, 25, 5);
    doigts.lever(1);
    expect([dit, doigts.nombre]).toEqual([['lâché'], 0]);
  });
  it('plus bas sur la touche, plus fort', () => {
    const q: Cible = { nom: 'x', x: 0, y: 100, l: 30, h: 50 };
    expect([forceDe(q, 100), forceDe(q, 145), forceDe(q, 150)]).toEqual([30, 127, 127]);
  });
});

describe('ce que montre une ligne', () => {
  const p = laDemoReprise();
  it('ses seize pas sont ceux de la miniature du Mac, mesure par mesure', () => {
    for (const { tranche, piste } of lesPistes(p))
      for (let mesure = 0; mesure < 4; mesure++) {
        const m = miniature(piste, mesure * 16);
        const l = pasDeLaMesure(p.morceau, piste, tranche, mesure);
        expect(l).toHaveLength(16);
        // Les motifs de la démo sont en doubles croches ; au-delà de la fin du motif, la miniature ne dit plus rien.
        for (const [i, v] of m.velocites.entries()) if (v !== null) expect(l[i] === 0).toBe(v === 0);
      }
  });
  it('le doigt sur la pieuvre trouve le bras sous lui', () => {
    for (let n = 1; n <= 8; n++) {
      const ecart = n > 4 ? (n > 6 ? 102 : 98) / (n - 1) : 31;
      for (let i = 0; i < n; i++) expect(brasSous(64 + (i - (n - 1) / 2) * ecart, n)).toBe(i);
    }
    expect([brasSous(-20, 5), brasSous(300, 5), brasSous(64, 0)]).toEqual([0, 4, 0]);
  });
});

describe('les accords de la gamme', () => {
  const enDo = projetFait(laDemoReprise(), [
    { op: 'regler', adresse: auMorceau('morceau.tonique'), valeur: 0 },
    { op: 'regler', adresse: auMorceau('morceau.mode'), valeur: 0 },
  ]);
  it('en do majeur, les sept qu’on attend', () => {
    const l = lesDegres(enDo, 0, false);
    expect(l.map((d) => d.nom.replace(/m7b5|dim/i, 'dim'))).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim']);
    expect(l[0]?.notes.map((n) => n % 12)).toEqual([0, 4, 7]);
  });
  it('avec leur septième quand le morceau en a une', () => {
    expect(
      lesDegres(enDo, 0, true)[4]
        ?.notes.map((n) => n % 12)
        .sort(),
    ).toEqual([11, 2, 5, 7].sort());
    expect([aUneSeptieme({}), aUneSeptieme({ 'accord.qualite': 3 })]).toEqual([false, true]);
  });
});

describe('quelle interface', () => {
  it('un iPhone, jamais un iPad ni un Mac', () => {
    const tete = 'Mozilla/5.0 (';
    const queue = ') AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
    expect(estUnIPhone(`${tete}iPhone; CPU iPhone OS 17_0 like Mac OS X${queue}`)).toBe(true);
    expect(estUnIPhone(`${tete}iPad; CPU OS 17_0 like Mac OS X${queue}`)).toBe(false);
    expect(estUnIPhone(`${tete}Macintosh; Intel Mac OS X 10_15_7${queue}`)).toBe(false);
  });
});

describe('les règles du dossier', () => {
  const RACINE = join(import.meta.dirname, '../../src/interface/bras');
  const sources = readdirSync(RACINE, { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.(ts|svelte)$/.test(f))
    .map((f) => [f, readFileSync(join(RACINE, f), 'utf8')] as const);
  it('rien n’écrit au moteur sans passer par le morceau', () => {
    // « etagere.envoyer » est la feuille de partage du téléphone, pas un message.
    expect(sources.filter(([, s]) => /(?<!etagere)\.envoyer\(/.test(s)).map(([f]) => f)).toEqual([]);
  });
  it('aucune couleur écrite ailleurs que dans la toile et ses traits', () => {
    const couleur = /['"`]#[0-9a-f]{3,8}['"`]|\brgba?\(/i;
    const hors = sources.filter(([f, s]) => !/^(toile|traits)\.ts$/.test(f) && couleur.test(s));
    expect(hors.map(([f]) => f)).toEqual([]);
  });
});
