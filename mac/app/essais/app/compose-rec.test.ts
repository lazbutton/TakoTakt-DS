// REC et CAPTURE dans les sections de COMPOSE (S828), devant le vrai moteur : une prise de quatre mesures jouée à la souris dans
// la bande du bas ne change que DROP ; en SONG, chaque section garde ce qu'on y joue ; un bras lancé à la main revient à sa
// section quand on y écrit. Les lois, sans fenêtre : essais/unitaires/compose-rec.test.ts. Photos : mac/build/compose-photos/.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { variationJouee, type Projet } from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { cinqSections, DROP, joues, lesAutres, VERSE } from './compose-sections';
import { auMorceauDe, BUILD, MELODIE, regle, s } from './parcours';

afterEach(toutFermer);

const PHOTOS = join(BUILD, '..', 'compose-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo(`rec-${nom}`), join(PHOTOS, `rec-${nom}.png`));

const A = `${ICI}.atelier`;
/** Une double croche, en millisecondes : assez lente pour qu'une machine chargée n'en change pas une note. */
const PAS_MS = 160;
/** Sans la page où l'on est, que le morceau garde à part : elle ne se défait pas. */
const projet = (b: BureauOuvert): Promise<Projet> =>
  b.app.page<Projet>(`(() => { const { ecran, ...p } = ${A}.projet; return JSON.parse(JSON.stringify(p)); })()`);
const montrer = async (b: BureauOuvert, section: number): Promise<void> => {
  await b.app.page(`(${ICI}.compose.choisir(${section}, ${MELODIE}), null)`);
  await b.image();
};
/** Dans la page : où en est ce qu'on entend (« position » arrive par à-coups : la plus en avance est la plus vraie). */
const OUTILS = `(() => {
  const { magasin, ecran } = ${ICI};
  let vues = [];
  magasin.entendre((m) => {
    if (m.type !== 'position') return;
    const t = performance.now();
    vues = m.lecture === 0 ? [] : [...vues.filter(([quand]) => t - quand < 500), [t, m.pas_morceau - t / ${PAS_MS}]];
  });
  window.ou = () => Math.max(-Infinity, ...vues.map(([, z]) => z)) + performance.now() / ${PAS_MS};
  window.jusqua = async (pas) => { while (!(window.ou() >= pas)) await new Promise((ok) => setTimeout(ok, 1)); };
  /** La combientième blanche, tenue de « pas » en « fin ». */
  window.jouer = async (touche, pas, fin) => {
    await window.jusqua(pas);
    const q = ecran.cibles.filter((x) => /^touche [A-G]-?\\d$/.test(x.nom))[touche];
    ecran.souris.appuyer(q.x + q.l / 2, q.y + q.h * 0.85, performance.now(), { maj: false, alt: false, cmd: false }, false);
    await window.jusqua(fin);
    ecran.souris.lacher(false);
  };
})()`;
const jouer = (b: BureauOuvert, l: readonly (readonly [touche: number, pas: number, fin: number])[]): Promise<void> =>
  b.app.page(`(async () => { for (const x of ${s(l)}) await window.jouer(...x); })()`);
/** Le pas du morceau où a commencé cette section, une fois qu'on l'entend : lire part de sa place dans le morceau. */
const leDebut = (b: BureauOuvert, section: number): Promise<number> =>
  b.app.page(`(async () => {
    const { magasin, lecture } = ${ICI};
    while (!(lecture.joue === ${section} && window.ou() >= 16 * (magasin.tours?.depuis ?? 9999))) await new Promise((ok) => setTimeout(ok, 5));
    return 16 * magasin.tours.depuis;
  })()`);
const BLANCHES = [0, 2, 4, 5, 7, 9, 11, 12];

it('une prise de quatre mesures dans DROP ne change que DROP ; puis le morceau entier, et CAPTURE', async () => {
  const morceau = cinqSections(
    auMorceauDe('morceau.tempo', 15_000 / PAS_MS),
    { op: 'vider_motif', tranche: MELODIE },
    regle(MELODIE, 'motif.longueur', 64),
    regle(MELODIE, 'pas.actif', 1, 1),
  );
  const b = await ouvrirLeBureau('compose-rec', TAILLES.portable, { lieu: 'compose', projet: morceau });
  await b.app.page(OUTILS);
  await montrer(b, DROP);
  const avant = await projet(b);
  const base = await b.app.page<number>(`${ICI}.touches.premiere(${MELODIE})`);

  await b.cliquer('REC');
  await b.cliquer('lecture');
  await b.attendre('la prise', `${ICI}.prise.ouverte`);
  // La dernière, un rien avant la barre où DROP repart : c'est déjà son premier pas.
  const la = await leDebut(b, DROP);
  const prises = [
    [0, 4, 5.3],
    [2, 17.2, 19.3],
    [4, 33.8, 35.1],
    [7, 50, 53.2],
    [1, 63.75, 64.8],
  ] as const;
  await jouer(b, prises.map(([touche, de, a]) => [touche, la + de, la + a] as const)); // prettier-ignore
  await b.app.page(`window.jusqua(${la + 67})`);
  await photo(b, 'drop-1440x900');
  await b.cliquer('REC');
  await b.cliquer('lecture');
  const drop = await projet(b);
  expect(joues(drop, DROP)).toEqual(
    [[0, 1], [1, null], [4, 0], [17, 2], [34, 4], [50, 7]].map(([k, t]) => [k, t === null ? 60 : base + (BLANCHES[t ?? 0] ?? 0)]), // prettier-ignore
  );
  expect(lesAutres(drop, DROP, MELODIE)).toBe(lesAutres(avant, DROP, MELODIE));
  await b.cliquer('défaire');
  expect(await projet(b)).toEqual(avant);

  // D'une mesure, le bras a de la place pour un motif par section.
  await b.app.page(`(${A}.regler({ tranche: ${MELODIE}, rang: 0, id: 'motif.longueur' }, 16), null)`);
  const court = await projet(b);
  // SONG, depuis VERSE : une note dans elle, une dans DROP, que la page a rejointe ; CAPTURE les reprend toutes deux.
  await montrer(b, VERSE);
  await b.app.page(`(${ICI}.lecture.mode = 'song', null)`);
  await b.cliquer('lecture');
  const debut = await leDebut(b, VERSE);
  await jouer(b, [[0, debut + 10, debut + 11.3], [2, debut + 21, debut + 22.3]]); // prettier-ignore
  await b.attendre('DROP', `${ICI}.compose.section === ${DROP}`);
  await b.cliquer('lecture');
  await b.cliquer('CAPTURE');
  const deux = await projet(b);
  const de = (k: number): number => (joues(court, VERSE).some(([x]) => x === k) ? 0 : 1);
  expect([de(10), joues(deux, VERSE).map(([k]) => k), joues(deux, DROP).map(([k]) => k)]).toEqual([1, [1, 10], [1, 5]]);
  // INTRO, BREAK et OUTRO n'ont pas bougé.
  for (const k of [0, 3, 4]) expect(joues(deux, k)).toEqual(joues(court, k));
  await photo(b, 'song-1440x900');
  await b.cliquer('défaire');
  expect(await projet(b)).toEqual(court);
  expect([await b.hors(), await b.plaintes()]).toEqual([[], []]);
});

it('un bras lancé à la main joue autre chose que sa section ; y écrire le lui rend, à la mesure', async () => {
  const morceau = cinqSections(auMorceauDe('morceau.tempo', 180), regle(MELODIE, 'pas.actif', 1, 6 * 16 + 3));
  const b = await ouvrirLeBureau('compose-rec-case', TAILLES.portable, { lieu: 'compose', projet: morceau });
  await montrer(b, DROP);
  await b.cliquer('lecture');
  // (Le moteur ne le dit que quand cela change.)
  const joue = `(${ICI}.magasin.variations?.jouent[3] ?? 0)`;
  await b.attendre('DROP', `${ICI}.lecture.joue === ${DROP} && ${joue} === 0`);
  await b.app.page(`(${A}.lancerLaCase(${MELODIE}, 6), null)`);
  await b.attendre('la case', `${joue} === 6`);
  await b.cliquer('grille', { ou: [0.91, 0.45] });
  const sienne = variationJouee(await projet(b), MELODIE, DROP);
  expect(sienne).not.toBe(6);
  await b.attendre('sa lettre', `${joue} === ${sienne}`, 10_000);
  // Elle y reste : rien ne l'a redemandée, ni annulée.
  await b.cliquer('grille', { ou: [0.78, 0.45] });
  await new Promise((ok) => setTimeout(ok, 1800));
  expect(await b.app.page(`[${joue}, ${A}.caseEnAttente(${MELODIE})]`)).toEqual([sienne, null]);
  expect(await b.plaintes()).toEqual([]);
});
