// S204, l'écran en anglais, première moitié : dans les vingt-sept fichiers de textes de cette fiche, aucune chaîne ne
// porte une lettre accentuée ni un mot de gauche du glossaire de mac/PLAN-SIMPLE.md. Les commentaires et le code
// restent en français : on ne lit que les chaînes, par l'analyseur de TypeScript.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';
import ts from 'typescript-6';

const TEXTES = join(import.meta.dirname, '..', '..', 'src', 'interface', 'textes');

/** Les fichiers de la fiche (mac/PLAN-SIMPLE.md, S204). */
const FICHIERS = [
  'cadre',
  'fenetre',
  'modes',
  'composants',
  'compo-grille',
  'composer',
  'composer-complet',
  'compo-pistes',
  'compo-son',
  'compo-macros',
  'son',
  'compo-son-en-grand',
  'sculpter',
  'sculpter-source',
  'sculpter-mouvement',
  'sculpter-fut',
  'modulation',
  'effets',
  'batterie',
  'compo-kits',
  'mixer',
  'compo-mixage',
  'compo-sorties',
  'accords',
  'jouer',
  'jouer-complet',
  'compo-live',
];

/** La colonne de gauche du glossaire, sans les lettres accentuées (refusées de toute façon), puis des mots-outils du
 *  français qui ne sont pas des mots anglais : une phrase oubliée en contient un. */
const INTERDITS = [
  ...'morceau projet piste pistes accords basse batterie reprendre importer ouvrir enregistrer exporter lire'.split(
    ' ',
  ),
  ...'arreter garder changer varier croiser vider doubler mixage replier pano largeur couper nappes claviers'.split(
    ' ',
  ),
  ...'solos cloches bruitages voix doux sombre brillant large sale metal bois souffle controleurs sculpter'.split(' '),
  ...'onde scie carre sinus demi-tons fin torsion unisson ecart melange bruit jeu glisse coupure suivi satur'.split(
    ' ',
  ),
  ...'delai attaque palier maintien relache courbe boucle forme vitesse synchro montee lissage sens fil lier'.split(
    ' ',
  ),
  ...'force duree repeter motif humain mesure mesures mes pas tonalite majeur mineur accord renvers etale'.split(' '),
  ...'ensuite distorsion pli anneau egaliseur exciteur rotatif resonateur compresseur porte pompe limiteur'.split(' '),
  ...'caisse charley ouvert oui non libre cale general reverbe fils aucun aucune'.split(' '),
  ...'le la les un une des du au aux et est sur dans avec pour sans qui que sa son sons ses leur ne ce cette'.split(
    ' ',
  ),
  ...'fut futs effets filtres clic glisser'.split(' '),
];

/** Des identifiants, pas des textes : la première case d'une vue de la galerie est le nom d'une planche. */
const PERMIS: Readonly<Record<string, readonly string[]>> = { composants: ['Mixage', 'Importer'] };

/** Une chaîne d'un fichier : un littéral, ou le texte d'un gabarit. Les clés, les modules importés, les types et ce
 *  qu'on compare ne se lisent pas à l'écran. */
function chaines(nom: string): string[] {
  const source = ts.createSourceFile(
    `${nom}.ts`,
    readFileSync(join(TEXTES, `${nom}.ts`), 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const vues: string[] = [];
  const lire = (n: ts.Node): void => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n) || ts.isTypeNode(n)) return;
    if (ts.isPropertyAssignment(n) || ts.isPropertySignature(n)) {
      // La clé ne se lit pas ; la valeur, oui.
      if (ts.isPropertyAssignment(n)) lire(n.initializer);
      return;
    }
    if (ts.isElementAccessExpression(n)) {
      lire(n.expression);
      return;
    }
    if (
      ts.isStringLiteral(n) ||
      ts.isNoSubstitutionTemplateLiteral(n) ||
      ts.isTemplateHead(n) ||
      ts.isTemplateMiddle(n) ||
      ts.isTemplateTail(n)
    ) {
      vues.push(n.text);
    }
    n.forEachChild(lire);
  };
  lire(source);
  return vues;
}

const mots = (s: string): string[] => s.toLowerCase().match(/[\p{L}\p{M}]+(?:-[\p{L}]+)*/gu) ?? [];

describe.each(FICHIERS)('textes/%s.ts', (nom) => {
  const lues = chaines(nom).filter((s) => !(PERMIS[nom] ?? []).includes(s));

  it('n’a aucune lettre accentuée', () => {
    expect(lues.filter((s) => /\p{M}|[À-ÖØ-öø-ÿŒœ]/u.test(s.normalize('NFC').replace(/[×÷]/g, '')))).toEqual([]);
  });

  it('n’a aucun mot de gauche du glossaire', () => {
    const interdits = new Set(INTERDITS);
    expect(
      lues.flatMap((s) =>
        mots(s)
          .filter((m) => interdits.has(m))
          .map((m) => `${m} : « ${s} »`),
      ),
    ).toEqual([]);
  });
});
