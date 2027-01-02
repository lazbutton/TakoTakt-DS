// Le fichier .atelier : relu et réécrit à l'identique, ce qu'on ne connaît pas gardé, l'abîmé refusé.
import { describe, expect, it } from 'vitest';

import { coder } from '../gen/protocole';
import { REGLAGES } from '../gen/registre';
import { importe, lireVecteur, projetPlein, vecteurs } from './essais/exemples';
import { Hasard } from './essais/hasard';
import {
  appliquer,
  aUnKit,
  BATTERIE,
  compiler,
  ecrireProjet,
  ecrireSon,
  empreinteDe,
  ErreurProjet,
  lireProjet,
  lireSon,
  migrer,
  projetNeuf,
  PROJET_NU,
  TAILLE_MAX,
  TRANCHES_DE_PISTE,
  valeurDe,
  VERSION_PROJET,
  type CodeErreurProjet,
  type Json,
} from './index';

const fichier = (plus: Record<string, unknown>): string =>
  JSON.stringify({ format: 'takotakt-atelier', version: VERSION_PROJET, ...plus });
/** Un fichier de la première version : ses pistes n'y disent pas leur adresse. */
const premier = (plus: Record<string, unknown>): string => fichier({ version: 1, ...plus });
/** Un fichier de cette seule piste. */
const unePiste = (piste: Record<string, unknown>): string => fichier({ pistes: [{ adresse: 0, ...piste }] });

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
    const p = lireProjet(unePiste({ pas: [{ verrous: { 'filtre1.coupure@0': 900 } }] }));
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
  it.each(fichiers)('%s se relit, et se réécrit à l’identique, ou comme sa migration', (f) => {
    // Un projet s'écrit dans la plus ancienne version qui sache le lire : la 1 est traduite, la 2 le reste tant
    // qu'aucune autre piste que la batterie n'est un kit, et qu'aucun emplacement ne porte un plugin (plugins.test.ts).
    const attendu = lireVecteur(`projets/${f.replace(/^v1_/, 'v2_')}`);
    expect(ecrireProjet(lireProjet(lireVecteur(`projets/${f}`)))).toBe(attendu);
  });
  it('un fichier de la version 3 a un kit de plus : sans lui, il s’écrirait en version 2', () => {
    const lesTrois = fichiers.filter((f) => f.startsWith('v3_'));
    expect(lesTrois).not.toHaveLength(0);
    for (const f of lesTrois) {
      const p = lireProjet(lireVecteur(`projets/${f}`));
      const kits = p.places.filter((t) => t !== BATTERIE && aUnKit(p, t));
      expect(kits).not.toHaveLength(0);
      const sans = kits.reduce((q, tranche) => appliquer(q, { op: 'retirer_piste', tranche }).projet, p);
      expect(ecrireProjet(sans)).toContain('"version": 2,');
    }
  });

  // Relevé avec le code de la version 1, avant que la 2 existe : le nombre de messages, et l'empreinte de leurs octets.
  it.each([
    ['importe', 9, '132aea787ebde260'],
    ['neuf', 6, 'b173f3095364204e'],
    ['plein', 20, '15471e310c9934b1'],
  ])('v1_%s fait envoyer au moteur les mêmes octets qu’au temps de la version 1', (f, combien, empreinte) => {
    for (const v of [1, 2]) {
      const m = compiler(lireProjet(lireVecteur(`projets/v${v}_${f}.atelier`)));
      expect(m).toHaveLength(combien);
      expect(empreinteDe(Uint8Array.from(m.flatMap((x) => [...coder(x)])))).toBe(empreinte);
    }
  });
});

describe('les migrations', () => {
  it('de 1 à 2 : cinq pistes, dans l’ordre et sous les noms d’alors, même si le fichier en écrivait moins', () => {
    for (const pistes of [undefined, [], [{}, null, { son: { nom: 'Chœur' } }]]) {
      const p = lireProjet(premier({ pistes }));
      expect(p.places).toEqual([0, 1, 2, 3, 4]);
      expect(p.pistes.map((x) => x.nom)).toEqual(['Accords', 'Basse', 'Arpège', 'Mélodie', 'Batterie']);
      expect(p.pistes.map((x) => x.teinte)).toEqual(['rose', 'bleu', 'vert', 'violet', 'cyan']);
      expect(p.pistes[2]?.son.nom).toBe(pistes?.[2]?.son?.nom ?? '');
      expect(p.pistes[4]?.futs).toHaveLength(8);
    }
  });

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
    ['vide', '', 'illisible', 'damaged or incomplete'],
    ['pas du JSON', 'SYDS\u0007', 'illisible', 'damaged or incomplete'],
    ['pas de l’UTF-8', new Uint8Array([0x7b, 0xff, 0x7d]), 'illisible', 'damaged or incomplete'],
    ['trop gros', ' '.repeat(TAILLE_MAX + 1), 'illisible', 'too big'],
    ['un autre JSON', '[1, 2]', 'format', 'not a TakoTakt Atelier song'],
    ['un nombre', '12', 'format', 'not a TakoTakt Atelier song'],
    ['l’import de la DS', '{"format": "takotakt-ds", "version": 7}', 'format', 'not a TakoTakt Atelier song'],
    [
      'une version plus récente',
      fichier({ version: VERSION_PROJET + 1, pistes: 'autrement' }),
      'version',
      'newer version',
    ],
    ['une version absurde', fichier({ version: 0 }), 'version', 'can’t be read'],
    ['une version en texte', fichier({ version: '1' }), 'version', 'can’t be read'],
    [
      'un réglage en texte',
      fichier({ morceau: { reglages: { 'morceau.tempo': '120' } } }),
      'contenu',
      'morceau.reglages.morceau.tempo',
    ],
    ['un nombre infini', fichier({ app: { x: 1 } }).replace('"x":1', '"x":1e999'), 'contenu', 'app.x'],
    ['une clé piégée', fichier({ app: { x: 1 } }).replace('"x"', '"__proto__"'), 'contenu', 'forbidden'],
    [
      'trop de pas',
      unePiste({ pas: Array.from({ length: 129 }, () => ({})) }),
      'contenu',
      'pistes[0].pas: 129 items, 128 at most',
    ],
    ['six pistes en version 1', premier({ pistes: [{}, {}, {}, {}, {}, {}] }), 'contenu', '6 items, 5 at most'],
    ['des pistes qui n’en sont pas, en version 1', premier({ pistes: { a: 1 } }), 'contenu', 'pistes'],
    ['une piste qui n’en est pas une, en version 1', premier({ pistes: [{}, 3] }), 'contenu', 'pistes[1]'],
    ['des fûts à la basse, en version 1', premier({ pistes: [{}, { futs: [] }] }), 'contenu', 'pistes[1].futs'],
    ['des pistes en vrac', fichier({ pistes: { 0: {} } }), 'contenu', 'pistes'],
    [
      'une piste de trop',
      fichier({ pistes: Array.from({ length: TRANCHES_DE_PISTE.length + 1 }, () => ({})) }),
      'contenu',
      `${TRANCHES_DE_PISTE.length} at most`,
    ],
    ['une piste sans adresse', fichier({ pistes: [{ adresse: 1 }, {}] }), 'contenu', 'pistes[1].adresse'],
    ['une piste à la place d’un retour', fichier({ pistes: [{ adresse: 5 }] }), 'contenu', 'pistes[0].adresse'],
    ['une adresse en texte', fichier({ pistes: [{ adresse: '1' }] }), 'contenu', 'pistes[0].adresse'],
    [
      'deux pistes à la même adresse',
      fichier({ pistes: [{ adresse: 1 }, { adresse: 1 }] }),
      'contenu',
      'pistes[1].adresse',
    ],
    ['un nom qui n’en est pas un', unePiste({ nom: 3 }), 'contenu', 'pistes[0].nom'],
    ['une teinte qui n’en est pas une', unePiste({ teinte: {} }), 'contenu', 'pistes[0].teinte'],
    ['des fûts à une piste', unePiste({ futs: [] }), 'contenu', 'pistes[0].futs'],
    [
      'des pas à un kit de plus',
      unePiste({ reglages: { 'piste.sorte': 1 }, pas: [] }),
      'contenu',
      'pistes[0].pas: a kit keeps its steps in its drums',
    ],
    [
      'neuf fûts à un kit de plus',
      unePiste({ reglages: { 'piste.sorte': 1 }, futs: Array.from({ length: 9 }, () => ({})) }),
      'contenu',
      '9 items, 8 at most',
    ],
    ['des pas à la batterie', unePiste({ adresse: BATTERIE, pas: [] }), 'contenu', 'pistes[0].pas'],
    ['un effet sans sorte', fichier({ general: { effets: [{}] } }), 'contenu', 'general.effets[0].sorte'],
    ['un fil sans cible', unePiste({ son: { fils: [{ source: 'lfo1' }] } }), 'contenu', 'pistes[0].son.fils[0].cible'],
    [
      'un dessin à rebours',
      unePiste({
        son: {
          dessins: {
            lfo1: [
              [0.5, 0, 0],
              [0.2, 0, 0],
            ],
          },
        },
      }),
      'contenu',
      'in order',
    ],
    ['un .sds abîmé', fichier({ origine: { ds: 'x.sds', sds: '???' } }), 'contenu', 'origine.sds'],
    [
      'un gouffre',
      fichier({ ecran: { x: 0 } }).replace('"x":0', `"x":${'['.repeat(5000)}${']'.repeat(5000)}`),
      'contenu',
      'too many levels',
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
      const abime = {
        ...(remplacer(plein, h.un([0.002, 0.01, 0.05])) as object),
        format: plein.format,
        version: h.un([1, VERSION_PROJET]),
      };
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
