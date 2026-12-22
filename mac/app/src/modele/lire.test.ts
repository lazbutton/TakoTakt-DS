// Le fichier .atelier : relu et réécrit à l'identique, ce qu'on ne connaît pas gardé, l'abîmé refusé.
import { describe, expect, it } from 'vitest';

import { REGLAGES } from '../gen/registre';
import { importe, lireVecteur, projetPlein, vecteurs } from './essais/exemples';
import { Hasard } from './essais/hasard';
import {
  compiler,
  ecrireProjet,
  ecrireSon,
  ErreurProjet,
  lireProjet,
  lireSon,
  migrer,
  projetNeuf,
  PROJET_NU,
  TAILLE_MAX,
  valeurDe,
  VERSION_PROJET,
  type CodeErreurProjet,
  type Json,
} from './index';

const fichier = (plus: Record<string, unknown>): string =>
  JSON.stringify({ format: 'takotakt-atelier', version: 1, ...plus });

/** L'erreur que lève la lecture ; tout autre chose qu'une ErreurProjet fait échouer l'essai. */
function refus(contenu: string | Uint8Array): ErreurProjet {
  try {
    lireProjet(contenu);
  } catch (e) {
    if (e instanceof ErreurProjet) return e;
    throw e;
  }
  throw new Error('le fichier a été accepté');
}

describe('un projet relu', () => {
  it.each([
    ['nu', PROJET_NU],
    ['neuf', projetNeuf('Été')],
    ['plein', projetPlein()],
    ['importé', importe()],
  ])('puis réécrit est identique, octet pour octet : %s', (_, p) => {
    const texte = ecrireProjet(p);
    const relu = lireProjet(texte);
    expect(ecrireProjet(relu)).toBe(texte);
    expect(relu).toEqual(p);
    expect(ecrireProjet(lireProjet(new TextEncoder().encode(texte)))).toBe(texte);
    expect(ecrireProjet(lireProjet('\ufeff' + JSON.stringify(JSON.parse(texte))))).toBe(texte);
  });

  it('garde tel quel ce que cette version ne connaît pas', () => {
    const relu = JSON.parse(ecrireProjet(projetPlein())) as Record<string, Json>;
    expect(relu).toMatchObject({
      humeur: { du: 'futur' },
      morceau: { reglages: { 'morceau.groove': 'demain' } },
      pistes: [
        {
          son: { reglages: { 'osc9.onde': 2 }, fils: [{}, null, {}, { source: 'capteur' }, { source: 'velocite' }] },
          pas: [{}, {}, { 'pas.futur': [1, 2], note_de_travail: 'à revoir', verrous: { 'osc9.onde': 1 } }],
          effets: [{}, null, {}, { sorte: 'granulateur', reglages: { 'granulateur.taille': 3 } }],
        },
        {},
        {},
        {},
        {},
      ],
    });
  });

  it('n’écrit que ce qui s’écarte des valeurs par défaut', () => {
    const tout = Object.fromEntries(REGLAGES.filter((r) => r.portee === 'morceau').map((r) => [r.id, r.defaut]));
    expect(ecrireProjet(lireProjet(fichier({ morceau: { reglages: tout } })))).toBe(ecrireProjet(PROJET_NU));
  });

  it('garde une valeur hors des bornes, mais ne la joue pas', () => {
    const p = lireProjet(fichier({ morceau: { reglages: { 'morceau.tempo': 999 } } }));
    expect(ecrireProjet(p)).toContain('999');
    expect(valeurDe(p, { tranche: 255, rang: 0, id: 'morceau.tempo' })).toBe(240);
    expect(compiler(p)).toContainEqual(expect.objectContaining({ type: 'reglage', valeur: 240 }));
  });

  it('écrit les verrous et les cibles d’une seule façon', () => {
    const p = lireProjet(fichier({ pistes: [{ pas: [{ verrous: { 'filtre1.coupure@0': 900 } }] }] }));
    expect(p.pistes[0]?.pas[0]?.verrous).toEqual({ 'filtre1.coupure': 900 });
  });

  it('rend un son seul comme dans son projet', () => {
    const son = projetPlein().pistes[0]?.son;
    if (son === undefined) throw new Error('pas de son');
    expect(lireSon(ecrireSon(son))).toEqual(son);
  });
});

describe('les vecteurs des versions passées', () => {
  const fichiers = vecteurs('projets', '.atelier');
  it('couvrent chaque version', () => {
    const versions = fichiers.map((f) => (JSON.parse(lireVecteur(`projets/${f}`)) as { version: number }).version);
    expect(new Set(versions)).toEqual(new Set(Array.from({ length: VERSION_PROJET }, (_, i) => i + 1)));
  });
  it.each(fichiers)('%s se relit, et se réécrit à l’identique', (f) => {
    const texte = lireVecteur(`projets/${f}`);
    expect(ecrireProjet(lireProjet(texte))).toBe(texte);
  });
});

describe('les migrations', () => {
  it('passent d’une version à l’autre, dans l’ordre', () => {
    const migrations = new Map([
      [1, (o: Readonly<Record<string, Json>>) => ({ ...o, nom: `${String(o.nom)} deux` })],
      [2, (o: Readonly<Record<string, Json>>) => ({ ...o, nom: `${String(o.nom)} trois` })],
    ]);
    expect(migrer({ version: 1, nom: 'un' }, 3, migrations)).toEqual({ version: 3, nom: 'un deux trois' });
    expect(migrer({ version: 3, nom: 'un' }, 3, migrations)).toEqual({ version: 3, nom: 'un' });
    expect(() => migrer({ version: 1 }, 3, new Map())).toThrow(ErreurProjet);
  });
});

describe('un fichier refusé', { timeout: 120_000 }, () => {
  const cas: [string, string | Uint8Array, CodeErreurProjet, string][] = [
    ['vide', '', 'illisible', 'abîmé ou incomplet'],
    ['pas du JSON', 'SYDS\u0007', 'illisible', 'abîmé ou incomplet'],
    ['pas de l’UTF-8', new Uint8Array([0x7b, 0xff, 0x7d]), 'illisible', 'abîmé ou incomplet'],
    ['trop gros', ' '.repeat(TAILLE_MAX + 1), 'illisible', 'trop gros'],
    ['un autre JSON', '[1, 2]', 'format', 'pas un projet'],
    ['un nombre', '12', 'format', 'pas un projet'],
    ['l’import de la DS', '{"format": "takotakt-ds", "version": 7}', 'format', 'pas un projet'],
    ['une version plus récente', fichier({ version: 2, pistes: 'autrement' }), 'version', 'plus récente'],
    ['une version absurde', fichier({ version: 0 }), 'version', 'illisible'],
    ['une version en texte', fichier({ version: '1' }), 'version', 'illisible'],
    [
      'un réglage en texte',
      fichier({ morceau: { reglages: { 'morceau.tempo': '120' } } }),
      'contenu',
      'morceau.reglages.morceau.tempo',
    ],
    ['un nombre infini', fichier({ app: { x: 1 } }).replace('"x":1', '"x":1e999'), 'contenu', 'app.x'],
    ['une clé piégée', fichier({ app: { x: 1 } }).replace('"x"', '"__proto__"'), 'contenu', 'interdite'],
    [
      'trop de pas',
      fichier({ pistes: [{ pas: Array.from({ length: 65 }, () => ({})) }] }),
      'contenu',
      'pistes[0].pas : 65 éléments, 64 au plus',
    ],
    ['six pistes', fichier({ pistes: [{}, {}, {}, {}, {}, {}] }), 'contenu', 'pistes'],
    ['des fûts à la basse', fichier({ pistes: [{}, { futs: [] }] }), 'contenu', 'pistes[1].futs'],
    ['des pas à la batterie', fichier({ pistes: [{}, {}, {}, {}, { pas: [] }] }), 'contenu', 'pistes[4].pas'],
    ['un effet sans sorte', fichier({ general: { effets: [{}] } }), 'contenu', 'general.effets[0].sorte'],
    [
      'un fil sans cible',
      fichier({ pistes: [{ son: { fils: [{ source: 'lfo1' }] } }] }),
      'contenu',
      'pistes[0].son.fils[0].cible',
    ],
    [
      'un dessin à rebours',
      fichier({
        pistes: [
          {
            son: {
              dessins: {
                lfo1: [
                  [0.5, 0, 0],
                  [0.2, 0, 0],
                ],
              },
            },
          },
        ],
      }),
      'contenu',
      'dans l’ordre',
    ],
    ['un .sds abîmé', fichier({ origine: { ds: 'x.sds', sds: '???' } }), 'contenu', 'origine.sds'],
    [
      'un gouffre',
      fichier({ ecran: { x: 0 } }).replace('0', '['.repeat(5000) + ']'.repeat(5000)),
      'contenu',
      'trop de niveaux',
    ],
  ];
  it.each(cas)('%s', (_, contenu, code, dit) => {
    const e = refus(contenu);
    expect(e.code).toBe(code);
    expect(e.message).toContain(dit);
  });

  it('tronqué n’importe où', () => {
    const texte = ecrireProjet(projetPlein()).trimEnd();
    for (let n = 0; n < texte.length; n += 7) expect(refus(texte.slice(0, n)).code, `${n}`).toBe('illisible');
    expect(refus(texte.slice(0, -1)).code).toBe('illisible');
  });

  it('un octet changé : relu, ou refusé, jamais autre chose', () => {
    const h = new Hasard(4);
    const octets = new TextEncoder().encode(ecrireProjet(projetPlein()));
    const vus = { relus: 0, refuses: 0 };
    for (let i = 0; i < 2000; i++) {
      const abime = octets.with(h.entier(octets.length), h.entier(256));
      try {
        const p = lireProjet(abime);
        const texte = ecrireProjet(p);
        expect(ecrireProjet(lireProjet(texte))).toBe(texte);
        compiler(p);
        vus.relus++;
      } catch (e) {
        if (!(e instanceof ErreurProjet)) throw e;
        vus.refuses++;
      }
    }
    expect(vus.relus).toBeGreaterThan(100);
    expect(vus.refuses).toBeGreaterThan(100);
  });

  it('un morceau de l’arbre remplacé par n’importe quoi : relu, ou refusé', () => {
    const h = new Hasard(5);
    const n = [null, true, -1, 1e300, 'x', '', [], {}, [[]], [null], { x: null }, { nom: 3 }, [1, 'a', {}]];
    const remplacer = (v: unknown, p: number): unknown => {
      if (h.chance(p)) return h.un(n);
      if (Array.isArray(v)) return v.map((x) => remplacer(x, p));
      if (typeof v !== 'object' || v === null) return v;
      return Object.fromEntries(Object.entries(v).map(([c, x]) => [c, remplacer(x, p)]));
    };
    const plein = JSON.parse(ecrireProjet(projetPlein())) as Record<string, unknown>;
    for (let i = 0; i < 3000; i++) {
      const abime = { ...(remplacer(plein, h.un([0.002, 0.01, 0.05])) as object), format: plein.format, version: 1 };
      try {
        const p = lireProjet(JSON.stringify(abime));
        const texte = ecrireProjet(p);
        expect(ecrireProjet(lireProjet(texte))).toBe(texte);
        compiler(p);
      } catch (e) {
        if (!(e instanceof ErreurProjet)) throw e;
      }
    }
  });
});
