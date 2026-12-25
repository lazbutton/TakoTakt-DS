// L'écran en anglais, seconde moitié (S205) : ce qui se lit dans les vingt fichiers de textes de la fiche, et dans les
// messages de principal/ et de modele/, n'a ni lettre accentuée ni mot de gauche du glossaire (mac/PLAN-SIMPLE.md).
// Les chaînes se lisent dans le source : une phrase derrière une fonction compte comme une autre.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import ts from 'typescript-6';
import { describe, expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '..', '..', 'src');

const TEXTES = [
  'textes',
  'depart',
  'importer-apercu',
  'exporter',
  'reglages',
  'reglages-grille',
  'claviers',
  'manettes',
  'manettes-pages',
  'compo-manettes',
  'compo-manettes-pages',
  'menus',
  'coque',
  'charge',
  'garde',
  'recus',
  'sons',
  'sons-feuille',
  'sons-complet',
  'sonotheque',
];

/** La colonne de gauche du glossaire, sans accent : les accentués tombent avec les lettres accentuées. Ceux qui sont
 * aussi de l'anglais (« source », « progression », « echo », « solo ») n'y sont pas. */
const GAUCHE = [
  'morceau',
  'morceaux',
  'piste',
  'pistes',
  'accords',
  'basse',
  'batterie',
  'nouveau',
  'reprendre',
  'importer',
  'ouvrir',
  'enregistrer',
  'exporter',
  'lire',
  'garder',
  'changer',
  'varier',
  'croiser',
  'idees',
  'doubler',
  'vider',
  'motif',
  'pas',
  'humain',
  'mesure',
  'mesures',
  'mixage',
  'replier',
  'majeur',
  'mineur',
  'pano',
  'largeur',
  'couper',
  'rendre',
  'nappes',
  'claviers',
  'solos',
  'cloches',
  'bruitages',
  'voix',
  'mes sons',
  'doux',
  'sombre',
  'brillant',
  'large',
  'sale',
  'bois',
  'souffle',
  'reglages',
  'controleurs',
  'oui',
  'non',
  'libre',
  'cale',
  'ensuite',
  'renvers',
  'distorsion',
  'pli',
  'anneau',
  'exciteur',
  'resonateur',
  'compresseur',
  'porte',
  'pompe',
  'limiteur',
  'caisse',
  'charley',
  'ouvert',
  'sculpter',
  'essentiel',
  'filtres',
  'mouvement',
  'effets',
  'onde',
  'scie',
  'carre',
  'unisson',
  'bruit',
  'jeu',
  'glisse',
  'coupure',
  'suivi',
  'satur',
  'attaque',
  'palier',
  'courbe',
  'boucle',
  'forme',
  'vitesse',
  'montee',
  'lissage',
  'fil',
  'lier',
  'fort',
  'moyen',
  'roulement',
  'gel',
  'hachoir',
  'infini',
];

/** Des mots de la langue : une phrase oubliée en français les porte, un identifiant non. */
const FRANCAIS =
  /\b(le|la|les|un|une|des|du|et|pour|avec|sans|est|sont|qui|que|dans|tu|ton|ta|tes|ce|cette|ses|rien|aucun|aucune)\b/i;

const ACCENT = /[À-ÖØ-öø-ÿŒœ]/;

/** Le chemin du dossier de la carte de la DS : c'est son nom, pas un mot de l'écran. */
const PERMIS = new Set(['takotakt / projets']);

/** Les noms qu'un projet de la version 1 donne à ses pistes : ils sont écrits dans le fichier, et un morceau d'avant ne
 * change pas sous l'utilisateur (modele/lire.ts, PISTES_V1). */
const NOMS_D_AVANT = new Set(['Accords', 'Basse', 'Arpège', 'Mélodie', 'Batterie']);

/** Les chaînes qui se lisent : ni un import, ni une clé, ni ce qu'on compare, ni un type. */
function chaines(chemin: string): string[] {
  const source = ts.createSourceFile(chemin, readFileSync(chemin, 'utf8'), ts.ScriptTarget.Latest, true);
  const vues: string[] = [];
  const voir = (n: ts.Node): void => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n) || ts.isLiteralTypeNode(n)) return;
    if (ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) {
      const p = n.parent;
      const cle = (ts.isPropertyAssignment(p) && p.name === n) || ts.isElementAccessExpression(p);
      const compare =
        ts.isBinaryExpression(p) &&
        (p.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken ||
          p.operatorToken.kind === ts.SyntaxKind.ExclamationEqualsEqualsToken);
      if (!cle && !compare && n.text !== '') vues.push(n.text);
    }
    ts.forEachChild(n, voir);
  };
  voir(source);
  return vues;
}

const motDeGauche = (t: string): string | undefined => GAUCHE.find((m) => new RegExp(`\\b${m}\\b`, 'i').test(t));

describe('les vingt fichiers de textes', () => {
  for (const nom of TEXTES) {
    it(`${nom}.ts se lit en anglais`, () => {
      const lues = chaines(join(SRC, 'interface', 'textes', `${nom}.ts`)).filter((t) => !PERMIS.has(t));
      expect(lues.filter((t) => ACCENT.test(t))).toEqual([]);
      expect(lues.flatMap((t) => (motDeGauche(t) ? [`${motDeGauche(t)} : ${t}`] : []))).toEqual([]);
      expect(lues.filter((t) => FRANCAIS.test(t))).toEqual([]);
    });
  }
});

describe('les refus et les messages de principal/ et de modele/', () => {
  const de = (dossier: string): string[] =>
    readdirSync(join(SRC, dossier))
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'macros.ts')
      .map((f) => join(SRC, dossier, f));

  it('se lisent en anglais', () => {
    const lues = [...de('principal'), ...de('modele')].flatMap((f) => chaines(f));
    expect(lues.filter((t) => ACCENT.test(t) && !NOMS_D_AVANT.has(t))).toEqual([]);
    expect(lues.filter((t) => t.includes(' ') && FRANCAIS.test(t))).toEqual([]);
  });

  it('la page se dit en anglais', () => {
    for (const page of ['index.html', 'galerie/index.html']) {
      expect(readFileSync(join(SRC, 'interface', page), 'utf8')).toContain('<html lang="en">');
    }
  });
});
