// TakoTakt Atelier : pour le Safari d'un iPad resté à iOS 12, dire la même chose par des chemins courts.
//
// Son moteur lit bien « const [x, y] = p » et « for (const p of liste) », mais il passe chaque fois par un itérateur et par
// des objets qu'il jette aussitôt. Les dessins du Pupitre sont faits de cela, des dizaines de milliers de fois par image.
// Ici, un tableau se lit par ses rangs : le programme dit la même chose, les dessins ne changent pas d'un mot.
//
//   const [x, y] = f(p);              const _1$ = f(p), x = _1$[0], y = _1$[1];
//   const [x, y] = [a, b];            const x = a, y = b;
//   [a, b] = [b, a];                  { const _1$ = b, _2$ = a; a = _1$; b = _2$; }
//   liste.map(([x, y]) => x + y)      liste.map((_1$) => { let x = _1$[0], y = _1$[1]; return x + y; })
//   for (const p of liste) …          for (let _1$ = 0, _2$ = _liste(liste); _1$ < _2$.length; _1$++) { const p = _2$[_1$]; … }
//   Math.hypot(x, y)                  _longueur(x, y), une racine : l'original accepte tout, et prend dix fois le temps
//
// Ce qui se lit ainsi doit être un tableau. Une boucle accepte aussi le reste (un Map, un Set, un texte) : « _liste » en fait
// un tableau d'abord. essais/app/aquarium-page.test.ts compare chaque dessin à celui de la mini-fenêtre, qui n'y passe pas.
import { parse } from 'acorn';

const LISTE = '_liste';
const LONGUEUR = '_longueur';
/** Ce que le programme appelle à la place, écrit à son début s'il s'en sert. */
const AIDES = {
  [LISTE]: `const ${LISTE} = (e) => (Array.isArray(e) ? e : Array.from(e));\n`,
  [LONGUEUR]: `const ${LONGUEUR} = (x, y) => Math.sqrt(x * x + y * y);\n`,
};

/** Le programme, ses tableaux lus par leurs rangs. */
export function parRangs(code) {
  const arbre = parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
  /** Ce qui change : d'où à où, et par quoi. Rien ne se chevauche ; au même endroit, dans l'ordre où on l'a dit. */
  const changes = [];
  const changer = (de, a, par) => changes.push({ de, a, par, rang: changes.length });
  let noms = 0;
  const aides = new Set();
  const neuf = () => `_${++noms}$`;
  const texte = (n) => code.slice(n.start, n.end);

  /** Ce que donne chaque place d'un motif, lu dans « source » ; null : un motif qu'on laisse comme il est. */
  const lire = (motif, source) => {
    const suite = [];
    for (const [i, e] of motif.elements.entries()) {
      if (e === null) continue;
      if (e.type === 'RestElement') {
        if (e.argument.type !== 'Identifier') return null;
        suite.push([e.argument.name, `${source}.slice(${i})`]);
        continue;
      }
      const [cible, defaut] = e.type === 'AssignmentPattern' ? [e.left, e.right] : [e, null];
      let valeur = `${source}[${i}]`;
      if (defaut !== null) {
        const lu = neuf();
        suite.push([lu, valeur]);
        valeur = `${lu} === undefined ? ${texte(defaut)} : ${lu}`;
      }
      if (cible.type === 'ArrayPattern') {
        const dedans = neuf();
        const plus = lire(cible, dedans);
        if (plus === null) return null;
        suite.push([dedans, valeur], ...plus);
      } else if (cible.type === 'ObjectPattern' || cible.type === 'Identifier') suite.push([texte(cible), valeur]);
      else return null;
    }
    return suite;
  };
  const declarer = (suite) => suite.map(([nom, valeur]) => `${nom} = ${valeur}`).join(', ');

  /** « [a, b, c] », sans trou ni étalement, autant de places que le motif, et chaque place un simple nom. */
  const placePourPlace = (motif, valeur, accepte) =>
    valeur?.type === 'ArrayExpression' &&
    valeur.elements.length === motif.elements.length &&
    valeur.elements.length > 0 &&
    valeur.elements.every((e) => e !== null && e.type !== 'SpreadElement' && e.type !== 'SequenceExpression') &&
    motif.elements.every((e) => e !== null && accepte.includes(e.type));

  const declaration = (d) => {
    if (d.id.type !== 'ArrayPattern' || d.init === null || d.init === undefined) return;
    if (placePourPlace(d.id, d.init, ['Identifier'])) {
      const v = d.init.elements;
      d.id.elements.forEach((e, i) =>
        changer(i === 0 ? d.start : v[i - 1].end, v[i].start, `${i === 0 ? '' : ', '}${e.name} = `),
      );
      changer(v.at(-1).end, d.init.end, '');
      return;
    }
    const lu = neuf();
    const suite = lire(d.id, lu);
    if (suite === null) return;
    changer(d.id.start, d.id.end, lu);
    if (suite.length > 0) changer(d.end, d.end, `, ${declarer(suite)}`);
  };

  /** Une affectation à elle seule sur sa ligne. */
  const affectation = (s) => {
    const x = s.expression;
    if (x.type !== 'AssignmentExpression' || x.operator !== '=' || x.left.type !== 'ArrayPattern') return;
    const simples = ['Identifier', 'MemberExpression'];
    if (placePourPlace(x.left, x.right, simples)) {
      const v = x.right.elements;
      const lus = v.map(() => neuf());
      v.forEach((e, i) =>
        changer(i === 0 ? s.start : v[i - 1].end, e.start, `${i === 0 ? '{ const' : ','} ${lus[i]} = `),
      );
      changer(v.at(-1).end, s.end, `; ${x.left.elements.map((e, i) => `${texte(e)} = ${lus[i]};`).join(' ')} }`);
      return;
    }
    if (!x.left.elements.every((e) => e === null || simples.includes(e.type))) return;
    const lu = neuf();
    changer(s.start, x.right.start, `{ const ${lu} = `);
    const suite = x.left.elements.flatMap((e, i) => (e === null ? [] : [`${texte(e)} = ${lu}[${i}];`]));
    changer(x.right.end, s.end, `; ${suite.join(' ')} }`);
  };

  const boucle = (b) => {
    const { left: g, right: d, body: corps } = b;
    if (b.await || g.type !== 'VariableDeclaration' || d.type === 'SequenceExpression') return;
    const [i, l] = [neuf(), neuf()];
    const motif = g.declarations[0].id;
    let dit = `${g.kind} ${texte(motif)} = ${l}[${i}];`;
    if (motif.type === 'ArrayPattern') {
      const lu = neuf();
      const suite = lire(motif, lu);
      if (suite === null) return;
      dit = `${g.kind} ${declarer([[lu, `${l}[${i}]`], ...suite])};`;
    }
    aides.add(LISTE);
    changer(b.start, d.start, `for (let ${i} = 0, ${l} = ${LISTE}(`);
    changer(d.end, corps.start, `); ${i} < ${l}.length; ${i}++) { ${dit} `);
    changer(corps.end, corps.end, ' }');
  };

  const fonction = (f) => {
    const motifs = f.params.map((p) => (p.type === 'AssignmentPattern' ? p.left : p));
    if (!motifs.some((m) => m.type === 'ArrayPattern')) return;
    // Une valeur par défaut qui lit un nom du motif le veut avant le corps : on laisse alors tout comme c'est.
    const donnes = new Set(motifs.flatMap((m) => (m.type === 'ArrayPattern' ? nomsDe(m) : [])));
    if (f.params.some((p) => p.type === 'AssignmentPattern' && nomsDe(p.right).some((n) => donnes.has(n)))) return;
    const suites = [];
    const places = [];
    for (const m of motifs) {
      if (m.type !== 'ArrayPattern') continue;
      const lu = neuf();
      const suite = lire(m, lu);
      if (suite === null) return;
      places.push([m, lu]);
      suites.push(...suite);
    }
    for (const [m, lu] of places) changer(m.start, m.end, lu);
    if (suites.length === 0) return;
    const dit = `let ${declarer(suites)};`;
    if (f.body.type === 'BlockStatement') changer(f.body.start + 1, f.body.start + 1, ` ${dit}`);
    else {
      const fleche = code.indexOf('=>', f.params.at(-1).end) + 2;
      changer(fleche, fleche, ` { ${dit} return`);
      changer(f.end, f.end, '; }');
    }
  };

  const longueur = (a) => {
    const { callee: f, arguments: v } = a;
    if (f.type !== 'MemberExpression' || texte(f) !== 'Math.hypot') return;
    if (v.length !== 2 || v.some((e) => e.type === 'SpreadElement')) return;
    aides.add(LONGUEUR);
    changer(f.start, f.end, LONGUEUR);
  };

  visiter(arbre, (n) => {
    if (n.type === 'VariableDeclarator') declaration(n);
    else if (n.type === 'CallExpression') longueur(n);
    else if (n.type === 'ExpressionStatement') affectation(n);
    else if (n.type === 'ForOfStatement') boucle(n);
    else if (/^(ArrowFunctionExpression|FunctionExpression|FunctionDeclaration)$/.test(n.type)) fonction(n);
  });
  return [...aides].map((a) => AIDES[a]).join('') + poser(code, changes);
}

/** Tous les nœuds, du dehors au dedans. */
function visiter(n, faire) {
  faire(n);
  for (const cle in n) {
    const v = n[cle];
    if (Array.isArray(v)) {
      for (const e of v) if (typeof e?.type === 'string') visiter(e, faire);
    } else if (typeof v?.type === 'string') visiter(v, faire);
  }
}
/** Tous les noms écrits dans un bout de programme : plus qu'il n'en lit, jamais moins. */
function nomsDe(n) {
  const noms = [];
  visiter(n, (x) => {
    if (x.type === 'Identifier') noms.push(x.name);
  });
  return noms;
}
/** Les changements, posés d'un coup. Ceux qui finissent un nœud passent avant ceux qui en commencent un autre. */
function poser(code, changes) {
  changes.sort((a, b) => a.de - b.de || a.a - b.a || a.rang - b.rang);
  let fait = '';
  let ici = 0;
  for (const { de, a, par } of changes) {
    if (de < ici) throw new Error(`Deux changements au même endroit : ${code.slice(de, a)}`);
    fait += code.slice(ici, de) + par;
    ici = a;
  }
  return fait + code.slice(ici);
}
