// Écrire dans une section de COMPOSE (S824), devant le vrai moteur et sous une vraie souris : la section qu'on montre, qu'on
// l'entende ou non ; son motif qui devient le sien au premier geste ; ce que la ligne sous la grille en dit ; et ce que cela
// coûte. Les lois et les cinq mille gestes, sans fenêtre : essais/unitaires/compose-ecrire.test.ts. Les photos :
// mac/build/compose-photos/. « node outils/construire.mjs » avant.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import {
  appliquer,
  longueurDuFut,
  longueurDuMotif,
  pasDe,
  pasEcrit,
  reglageDeScene,
  tourDe,
  TRANCHES_DE_PISTE,
  variationDeScene,
  variationJouee,
  type Operation,
  type Pas,
  type Projet,
} from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { hasard, type Bilan } from './bureau-hasard';
import { ARPEGE, auMorceauDe, BASSE, BATTERIE, laDemoReprise, MELODIE, regle } from './parcours';
import { MESURER } from './vitesse';

const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = join(BUILD, 'compose-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo(`ecrire-${nom}`), join(PHOTOS, `ecrire-${nom}.png`));

afterEach(toutFermer);

const A = `${ICI}.atelier`;
const C = `${ICI}.compose`;
const NOMS = ['INTRO', 'VERSE', 'DROP', 'BREAK', 'OUTRO'] as const;
const laVariation = (tranche: number): IdReglage => {
  const id = variationDeScene(tranche);
  if (id === null) throw new Error('pas un bras');
  return id;
};
/** La démo, cinq sections, la quatrième de huit mesures, qui jouent toutes la même chose ; la basse, elle, a pris toutes les lettres :
 * quatre mesures, quatre motifs, et OUTRO joue celui d'INTRO. La batterie se tait dans BREAK. */
function cinqSections(): Projet {
  const note = (n: number): Operation => ({ op: 'poser_pas', tranche: BASSE, rang: 64 * n, pas: [pasDe({ 'pas.actif': 1, 'pas.degre': n })] }); // prettier-ignore
  return [
    auMorceauDe('morceau.nb_scenes', NOMS.length),
    auMorceauDe('morceau.depart', 0),
    auMorceauDe('morceau.tempo', 160),
    ...[1, 1, 2, 8, 1].map((mesures, s) => auMorceauDe('scene.cycle', mesures, s)),
    // Les scènes de la démo coupent des bras et disent des lettres : celles-ci jouent tout, depuis A.
    ...NOMS.flatMap((_, s) =>
      [0, BASSE, ARPEGE, MELODIE, BATTERIE].flatMap((t) => [
        auMorceauDe(reglageDeScene(t) ?? laVariation(t), 1, s),
        auMorceauDe(laVariation(t), 1, s),
      ]),
    ),
    ...NOMS.map((nom, rang): Operation => ({ op: 'nommer', cible: { quoi: 'scene', rang }, nom })),
    // (Sa phrase de quatre mesures ne laisserait à la mélodie la place que de quatre motifs.)
    regle(MELODIE, 'motif.longueur', 16),
    regle(BASSE, 'motif.longueur', 64),
    ...[0, 1, 2, 3].map(note),
    ...[0, 1, 2, 3, 0].map((v, s) => auMorceauDe(laVariation(BASSE), 4 * v + 1, s)),
    auMorceauDe('scene.batterie', 0, 3),
  ].reduce((p, o) => appliquer(p, o).projet, laDemoReprise());
}
const projet = (b: BureauOuvert): Promise<Projet> => b.app.page<Projet>(`JSON.parse(JSON.stringify(${A}.projet))`);
/** Ce que les autres sections jouent de ce bras : sa lettre, et les pas que lit chacune de ses boucles, à l'octet près. */
const jouent = (p: Projet, tranche: number, sauf: number): string =>
  JSON.stringify(
    NOMS.flatMap((_, s) => {
      const piste = p.pistes[tranche];
      if (s === sauf || piste === undefined) return [];
      const de = variationJouee(p, tranche, s);
      const lus = (l: readonly Pas[], pas: number, tour: number): (Pas | undefined)[] =>
        Array.from({ length: pas }, (_, k) => l[pasEcrit(de, k, tour)]);
      const futs = piste.futs.map((f, i) => lus(f.frappes, longueurDuFut(piste, i), tourDe(piste, i)));
      return [[de, lus(piste.pas, longueurDuMotif(piste), tourDe(piste)), futs]];
    }),
  );
/** Les mots que la toile écrit dans cette zone. */
const mots = (b: BureauOuvert, zone = 'de qui est ce motif'): Promise<string> =>
  b.app.page<string>(`(() => {
    const e = ${ICI}.ecran, T = e.toile, dits = [];
    const [zoneDe, finir] = [T.zone, T.crayon.finir];
    let ici = '';
    T.zone = function (q, air, faire) { ici = q.nom; return zoneDe.call(T, q, air, faire); };
    T.crayon.finir = function () { if (ici === ${JSON.stringify(zone)}) for (const m of T.crayon.textes) dits.push(String(m.s).trim()); return finir.call(T.crayon); };
    try { e.rangees = ''; e.image(); } finally { T.zone = zoneDe; T.crayon.finir = finir; }
    return dits.filter((x) => x !== '').join(' ');
  })()`);
const montrer = async (b: BureauOuvert, section: number, tranche: number): Promise<void> => {
  await b.app.page(`(${C}.choisir(${section}, ${tranche}), null)`);
  await b.image();
};
/** Un pas vide de la phrase, et sa place dans la grille. */
const unPasVide = async (b: BureauOuvert, depuis = 0): Promise<readonly [number, number]> => {
  const [k, n] = await b.app.page<[number, number]>(`(() => {
    const e = ${ICI}.ecriture, pris = new Set(e.notes.flatMap((x) => Array.from({ length: Math.ceil(x.duree) + 1 }, (_, i) => x.k + i)));
    return [Array.from({ length: e.vue.n }, (_, k) => k).find((k) => k >= ${depuis} && !pris.has(k)) ?? 0, e.vue.n];
  })()`);
  return [(k + 0.5) / n, 0.45];
};
/** Les bords des sections, sur la carte, sont fins exprès : ils se tirent le long d'une ligne (S820).
 * « serrees » : dans la plus petite fenêtre, M et S d'un fût font la hauteur de sa ligne, que la place de COMPOSE promet à
 * seize unités ; les vingt-quatre points n'y tiennent pas huit fois. Ailleurs, rien n'y échappe. */
async function sansTravers(b: BureauOuvert, serrees = false): Promise<void> {
  expect(await b.hors()).toEqual([]);
  const petites = await b.petites(/^(grille|fûts|hauteurs|forces|bord \d)$/);
  expect(serrees ? petites.filter((x) => !/^(couper|seul) fût \d 2\d\.\d × 2\d/.test(x)) : petites).toEqual([]);
  expect(await b.plaintes()).toEqual([]);
}

describe('une section copiée', () => {
  it('son motif devient le sien au premier geste ; l’original ne bouge pas, et un « défaire » par geste', async () => {
    const b = await ouvrirLeBureau('compose-ecrire', TAILLES.portable, { lieu: 'compose', projet: cinqSections() });
    await montrer(b, 2, MELODIE);
    const avant = await projet(b);
    expect(await mots(b)).toBe('SAME AS INTRO + VERSE + BREAK + OUTRO · WRITE HERE AND IT BECOMES ITS OWN');
    // (L'ouverture passe de COMPO à COMPOSE en fondu.)
    await new Promise((ok) => setTimeout(ok, 500));
    await photo(b, 'partage-1440x900');

    // Un seul geste, de l'appui au lâcher : il pose la note, puis l'allonge, dans la lettre qu'il vient de prendre.
    const ou = await unPasVide(b);
    await b.tirer('grille', 60, 0, { ou });
    const apres = await projet(b);
    expect(jouent(apres, MELODIE, 2)).toBe(jouent(avant, MELODIE, 2));
    expect(variationJouee(apres, MELODIE, 2)).not.toBe(variationJouee(avant, MELODIE, 2));
    expect(await mots(b)).toMatch(/^ITS OWN NOW/);
    await photo(b, 'a-elle-1440x900');

    // ⌥ : la note tirée reste où elle est, sa copie suit.
    const combien = (): Promise<number> => b.app.page(`${ICI}.ecriture.notes.length`);
    const n = await combien();
    const pris = await b.app.page<[number, number, number]>(`(() => {
      const { ecran, ecriture: e } = ${ICI}, q = ecran.cibles.findLast((x) => x.nom === 'grille'), x = e.notes.find((y) => y.c === e.sel[0]);
      return [x.k, e.vue.n, q.l * ecran.place.s];
    })()`);
    const pas = pris[2] / pris[1];
    await b.tirer('grille', 3 * pas, 0, { ou: [(pris[0] + 0.2) / pris[1], 0.45], alt: true });
    expect([await combien(), jouent(await projet(b), MELODIE, 2)]).toEqual([n + 1, jouent(avant, MELODIE, 2)]);

    await b.cliquer('défaire');
    expect(await projet(b)).toEqual(apres);
    await b.cliquer('défaire');
    expect(await projet(b)).toEqual(avant);

    // Plus de place : la ligne dit qui change avant qu'on écrive ; et l'on écrit quand même.
    await montrer(b, 4, BASSE);
    expect(await mots(b)).toBe('ALSO CHANGES INTRO · NO ROOM FOR ITS OWN');
    await photo(b, 'plein-1440x900');
    await b.cliquer('grille', { ou: await unPasVide(b) });
    const q = await projet(b);
    expect([variationJouee(q, BASSE, 4), q.pistes[BASSE]?.pas]).not.toEqual([0, avant.pistes[BASSE]?.pas]);
    expect(await mots(b)).toMatch(/^ALSO CHANGES INTRO/);
    await b.cliquer('défaire');
    expect(await projet(b)).toEqual(avant);

    // Un bras qui se tait : un mot le rallume, et se défait.
    await montrer(b, 3, BATTERIE);
    expect(await mots(b)).toBe('SILENT IN BREAK PLAY IT HERE');
    await photo(b, 'muet-1440x900');
    await b.cliquer('rallumer le bras ici');
    expect([await b.valeur({ tranche: 255, rang: 3, id: 'scene.batterie' }), await mots(b)]).toEqual([1, expect.stringMatching(/^SAME AS/)]); // prettier-ignore
    await b.cliquer('défaire');
    // Une frappe aussi, sur un fût qui n'en a pas.
    await b.cliquer('grille', { ou: [0.345, 6.5 / 8] });
    expect(await b.valeur({ tranche: 255, rang: 3, id: 'scene.batterie' })).toBe(1);
    expect(jouent(await projet(b), BATTERIE, 3)).toBe(jouent(avant, BATTERIE, 3));
    await b.cliquer('défaire');
    expect(await projet(b)).toEqual(avant);

    // Les mesures, d'un clic dans la ligne : chaque section garde sa phrase, et la ligne le dit.
    await montrer(b, 2, BASSE);
    await b.cliquer('1 mesures');
    expect(await mots(b)).toMatch(/^(ALSO CHANGES [A-Z +]+ · )?1 BAR IN EVERY SECTION$/);
    await b.cliquer('défaire');
    await b.cliquer('8 mesures');
    expect(await mots(b)).toBe('NO ROOM FOR 8 BARS · 4 PATTERNS TO KEEP');
    expect(await projet(b)).toEqual(avant);

    // Une idée : rien n'est écrit avant qu'on la garde, et elle n'est qu'à cette section.
    await montrer(b, 1, MELODIE);
    await b.app.page(`(${ICI}.idee.demander(0), null)`);
    await b.image();
    expect([await b.app.page(`${ICI}.idee.tient`), await projet(b)]).toEqual([true, avant]);
    await b.app.page(`(${ICI}.idee.garder(), null)`);
    const idee = await projet(b);
    expect([jouent(idee, MELODIE, 1), variationJouee(idee, MELODIE, 1) > 0]).toEqual([jouent(avant, MELODIE, 1), true]);
    await b.cliquer('défaire');
    expect(await projet(b)).toEqual(avant);
    await sansTravers(b);
    await b.sansReproche();
  });

  it('pendant que le morceau joue : la section qu’on entend passe à son motif, celle qu’on n’entend pas s’écrit en silence', async () => {
    const b = await ouvrirLeBureau('compose-ecrire-joue', TAILLES.portable, {
      lieu: 'compose',
      projet: cinqSections(),
    });
    await montrer(b, 2, MELODIE);
    const dite = `${ICI}.magasin.variations?.jouent[${TRANCHES_DE_PISTE.indexOf(MELODIE)}]`;
    await b.cliquer('lecture');
    await b.attendre('DROP joue', `${ICI}.lecture.joue === 2 && ${ICI}.ecriture.sEntend`);
    await b.cliquer('grille', { ou: await unPasVide(b) });
    const lettre = variationJouee(await projet(b), MELODIE, 2);
    expect(lettre).not.toBe(0);
    await b.attendre('le moteur joue sa lettre', `${dite} === ${lettre}`);
    await b.attendre('la tête y passe', `${ICI}.ecriture.sEntend`);
    await photo(b, 'joue-1440x900');

    // En SONG, on en regarde une autre : elle s'écrit, et rien de ce qu'on entend ne change.
    await b.app.page(`(${ICI}.lecture.mode = 'song', null)`);
    await b.attendre('le morceau avance', `${ICI}.lecture.joue === 3`);
    await montrer(b, 1, MELODIE);
    expect(await b.app.page(`${ICI}.ecriture.sEntend`)).toBe(false);
    const avant = await projet(b);
    await b.cliquer('grille', { ou: await unPasVide(b) });
    // (BREAK dure huit mesures : la page n'a pas suivi le morceau ailleurs entre-temps.)
    expect([await b.app.page(`${C}.section`), await mots(b)]).toEqual([1, expect.stringMatching(/^ITS OWN NOW/)]);
    const apres = await projet(b);
    expect([variationJouee(apres, MELODIE, 1) === variationJouee(avant, MELODIE, 1), jouent(apres, MELODIE, 1)]).toEqual([false, jouent(avant, MELODIE, 1)]); // prettier-ignore
    await b.cliquer('lecture');
    expect(await b.plaintes()).toEqual([]);
    await b.sansReproche();
  });
});

it('en SONG, une valeur qu’on tape reste à sa section quand la barre passe ; la page l’attend, puis suit', async () => {
  const projetCourt = appliquer(cinqSections(), auMorceauDe('scene.cycle', 2, 3)).projet;
  const b = await ouvrirLeBureau('compose-ecrire-suit', TAILLES.portable, { lieu: 'compose', projet: projetCourt });
  const L = `${ICI}.lecture`;
  await b.app.page(`(${L}.mode = 'song', null)`);
  await montrer(b, 1, MELODIE);
  // Une note à elle, qu'on garde choisie.
  await b.cliquer('grille', { ou: await unPasVide(b) });
  const avant = await projet(b);
  const k = await b.app.page<number>(`${ICI}.ecriture.sel[0]`);
  await b.cliquer('lecture');
  await b.attendre('VERSE joue', `${L}.joue === 1`);
  // Un clic encadre VEL, Entrée ouvre son champ.
  await b.cliquer('réglage pas.velocite');
  await b.frapper('Enter');
  await b.attendre('un champ', `${ICI}.bureau.saisie !== null`);
  await b.attendre('DROP joue', `${L}.joue === 2`);
  await b.image();
  expect(await b.app.page(`${C}.section`)).toBe(1);
  await b.app.demander({ faire: 'commande', nom: 'Input.insertText', parametres: { text: '37' } });
  await b.image();
  await b.frapper('Enter');
  await b.attendre('la page suit', `${C}.section === ${L}.joue`);
  const apres = await projet(b);
  expect(jouent(apres, MELODIE, 1)).toBe(jouent(avant, MELODIE, 1));
  const de = variationJouee(apres, MELODIE, 1);
  expect(apres.pistes[MELODIE]?.pas[pasEcrit(de, k, 64)]?.reglages['pas.velocite']).toBe(37);

  // Une note qu'on tire : elle attend qu'on la lâche, et la note reste à DROP.
  const tenue = await projet(b);
  const [u, v] = await unPasVide(b);
  const q = await b.ou('grille');
  const [x, y] = [q.x + q.l * u, q.y + q.h * v];
  await b.souris('mouseMoved', x, y, { button: 'none' });
  await b.souris('mousePressed', x, y);
  await b.souris('mouseMoved', x + 60, y, { buttons: 1 });
  await b.attendre('BREAK joue', `${L}.joue === 3`);
  await b.image();
  expect(await b.app.page(`${C}.section`)).toBe(2);
  await b.souris('mouseMoved', x + 120, y, { buttons: 1 });
  await b.souris('mouseReleased', x + 120, y);
  await b.attendre('la page suit encore', `${C}.section === 3`);
  expect(jouent(await projet(b), MELODIE, 2)).toBe(jouent(tenue, MELODIE, 2));
  expect(jouent(await projet(b), MELODIE, 3)).not.toBe(jouent(tenue, MELODIE, 3));

  // Un menu ouvert : elle attend de même.
  const la = await b.app.page<number>(`${C}.section`);
  await b.cliquer('grille', { ou: await unPasVide(b), droit: true });
  await b.attendre('le menu', `${ICI}.ecran.cibles.some((q) => q.nom === 'menu, le fond')`);
  await b.attendre('la section d’après', `${L}.joue !== ${la} && ${L}.joue !== null`);
  await b.image();
  expect(await b.app.page(`${C}.section`)).toBe(la);
  await b.frapper('Escape');
  await b.attendre('elle suit', `${C}.section === ${L}.joue`);
  await b.cliquer('lecture');
  expect(await b.plaintes()).toEqual([]);
});

describe('la tête de lecture tombe sur ce qu’on entend', () => {
  /** INTRO, trois mesures où la mélodie se tait ; VERSE, deux mesures, et une seule note, au premier pas d'une phrase de deux.
   * Sans repartir, la phrase compte depuis le début du morceau : sa note tombe au milieu de VERSE. */
  const uneNote = (repart: number): Projet =>
    [
      auMorceauDe('morceau.nb_scenes', 2),
      auMorceauDe('morceau.tempo', 120),
      auMorceauDe('morceau.repart', repart),
      auMorceauDe('scene.cycle', 3, 0),
      auMorceauDe('scene.cycle', 2, 1),
      auMorceauDe('scene.melodie', 0, 0),
      auMorceauDe('scene.melodie', 1, 1),
      ...[0, 1].map((s) => auMorceauDe(laVariation(MELODIE), 1, s)),
      regle(MELODIE, 'motif.longueur', 32),
      { op: 'poser_pas', tranche: MELODIE, rang: 0, pas: Array.from({ length: 32 }, (_, k) => pasDe(k === 0 ? { 'pas.actif': 1, 'pas.note': 72 } : {})) } as const, // prettier-ignore
    ].reduce((p, o) => appliquer(p, o).projet, laDemoReprise());
  /** À chaque image : la place dans le morceau, la section qui joue, le niveau de la mélodie, et la tête lue sur la toile du
   * dessus, en pas de la phrase ; null : elle n'y est pas. Le trait le plus vif de la ligne du haut de la grille. */
  const RELEVER = `(() => {
    const e = ${ICI}.ecran, c = document.querySelector('canvas.dessus'), x = c.getContext('2d', { willReadFrequently: true });
    window.releves = [];
    const un = () => {
      const q = e.cibles.findLast((y) => y.nom === 'grille'), k = e.place.s * devicePixelRatio, pos = ${ICI}.magasin.position;
      if (q !== undefined && pos !== null && pos.lecture === 1) {
        const d = x.getImageData(Math.round(q.x * k), Math.round((q.y + 1.5) * k), Math.round(q.l * k), 1).data;
        let [la, vif] = [null, 60];
        for (let i = 0; i < d.length / 4; i++) if (d[4 * i + 3] > vif) [la, vif] = [i, d[4 * i + 3]];
        const pas = ${ICI}.battement.direct?.pas ?? pos.pas_morceau;
        window.releves.push({ pas, scene: pos.scene, db: Math.max(...(${A}.niveaux.tranches[${MELODIE}] ?? [-200])), tete: la === null ? null : (la / (d.length / 4)) * 32 });
      }
      window.releve = requestAnimationFrame(un);
    };
    un();
  })()`;
  interface Releve {
    readonly pas: number;
    readonly scene: number;
    readonly db: number;
    readonly tete: number | null;
  }
  it.each([
    [1, 48],
    [0, 64],
  ])('morceau.repart à %i : la note s’entend au pas %i, et la tête est alors au premier pas', async (repart, ou) => {
    const b = await ouvrirLeBureau(`compose-ecrire-tete-${repart}`, TAILLES.portable, { lieu: 'compose', projet: uneNote(repart) }); // prettier-ignore
    await b.app.page(`(${ICI}.lecture.mode = 'song', null)`);
    await montrer(b, 0, MELODIE);
    await b.app.page(`(${RELEVER}, null)`);
    await b.cliquer('lecture');
    await b.attendre('la fin de VERSE', `window.releves.at(-1)?.pas > 78`);
    const releves = await b.app.page<Releve[]>('(cancelAnimationFrame(window.releve), window.releves)');
    await b.cliquer('lecture');
    const dans = releves.filter((r) => r.scene === 1 && r.pas >= 48 && r.pas < 79);
    // Ce qu'on entend : la mélodie se taisait, et sonne. Le niveau arrive un peu après la place.
    const coup = dans.find((r) => r.db > -50)?.pas ?? -1;
    expect(coup).toBeGreaterThan(ou - 0.5);
    expect(coup).toBeLessThan(ou + 1.5);
    // Ce qu'on voit : la tête, d'un bout à l'autre de VERSE, est au pas de la phrase qui part de là.
    const vus = dans.flatMap((r) => (r.tete === null ? [] : [{ ...r, tete: r.tete }]));
    expect(vus.length).toBeGreaterThan(30);
    const ecart = (r: { pas: number; tete: number }): number => {
      const d = (((r.tete - (r.pas - ou)) % 32) + 48) % 32;
      return Math.abs(d - 16);
    };
    const pires = vus.toSorted((x, y) => ecart(y) - ecart(x)).slice(0, 3);
    expect(Math.max(...pires.map(ecart)), JSON.stringify(pires)).toBeLessThan(1);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('à l’œil', () => {
  it('trois tailles, une mélodie, des accords et un kit : rien de coupé, rien dehors ; une image sous 4 ms', async () => {
    const b = await ouvrirLeBureau('compose-ecrire-tailles', TAILLES.petite, {
      lieu: 'compose',
      projet: cinqSections(),
    });
    for (const taille of [TAILLES.petite, TAILLES.portable, TAILLES.grande]) {
      await b.aLaTaille(taille);
      for (const [nom, tranche] of [
        ['melodie', MELODIE],
        ['accords', 0],
        ['kit', BATTERIE],
      ] as const) {
        await montrer(b, 2, tranche);
        await photo(b, `${nom}-${taille.join('x')}`);
        await sansTravers(b, taille === TAILLES.petite && tranche === BATTERIE);
      }
    }
    // Ce que coûte une image en lecture, et le premier mouvement d'un geste, qui met tout un kit à part.
    await b.aLaTaille(TAILLES.grande, 2);
    await b.cliquer('lecture');
    await b.attendre('elle joue', `${ICI}.lecture.joue !== null`);
    const cout = await b.app.page<Record<string, number>>(`(() => {
      const e = ${ICI}.ecran, a = ${A}, c = ${C}, mesurer = ${MESURER}(e), dit = {};
      for (const [nom, t] of [['mélodie', ${MELODIE}], ['kit', ${BATTERIE}]]) {
        c.choisir(2, t); e.image();
        dit[nom + ', en lecture'] = mesurer(() => {});
        const q = e.cibles.findLast((x) => x.nom === 'grille'), temps = [];
        for (let i = 0; i < 20; i++) {
          const [x, y] = [q.x + q.l * 0.343, q.y + q.h * 0.3125], t0 = performance.now();
          e.souris.appuyer(x, y, 1e6 + i * 5000, { maj: false, alt: false, cmd: false }, false);
          e.souris.lacher(false); e.image();
          temps.push(performance.now() - t0);
          a.annuler(); e.image();
        }
        dit[nom + ', le premier geste'] = +temps.sort((x, y) => x - y)[10].toFixed(2);
      }
      return dit;
    })()`);
    writeFileSync(join(BUILD, 'compose-ecrire-image.txt'), `${JSON.stringify(cout)} ms, à 2560 × 1440, deux pixels par point\n`); // prettier-ignore
    for (const [nom, ms] of Object.entries(cout)) if (nom.endsWith('lecture')) expect(ms, nom).toBeLessThan(4);
    await b.cliquer('lecture');
    expect(await b.plaintes()).toEqual([]);
  });
});

it('huit cents gestes au hasard sur la page : rien ne lève, rien ne sort', async () => {
  const b = await ouvrirLeBureau('compose-ecrire-hasard', TAILLES.portable, {
    lieu: 'compose',
    projet: cinqSections(),
  });
  const bilan = await b.app.page<Bilan>(hasard(8, 800, 'grille'));
  expect([bilan.erreurs, bilan.dehors, bilan.moteur]).toEqual([[], [], 'pret']);
  expect(bilan.n).toBe(800);
});
