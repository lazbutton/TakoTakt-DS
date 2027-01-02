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
 * deux mesures, quatre motifs, et OUTRO joue celui d'INTRO. La batterie se tait dans BREAK. */
function cinqSections(): Projet {
  const note = (n: number): Operation => ({ op: 'poser_pas', tranche: BASSE, rang: 32 * n, pas: [pasDe({ 'pas.actif': 1, 'pas.degre': n })] }); // prettier-ignore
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
    // (Sa phrase de quatre mesures ne laisserait à la mélodie la place que de deux motifs.)
    regle(MELODIE, 'motif.longueur', 16),
    regle(BASSE, 'motif.longueur', 32),
    ...[0, 1, 2, 3].map(note),
    ...[0, 1, 2, 3, 0].map((v, s) => auMorceauDe(laVariation(BASSE), 2 * v + 1, s)),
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
    await b.cliquer('4 mesures');
    expect(await mots(b)).toBe('NO ROOM FOR 4 BARS · 4 PATTERNS TO KEEP');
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
