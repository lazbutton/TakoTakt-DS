// Le tour de la nouvelle fenêtre (S660), aux six tailles : COMPOSE, MIX, LIVE et toutes les feuilles, chaque page, chaque sorte de
// bras ; puis l'ancienne page (S832). Aucun mot coupé ni posé sur un autre, aucune cible hors de la fenêtre ou sous 24 points, une image sous 4 ms. Le morceau
// est le pire qu'on puisse avoir : huit bras aux longs noms, huit scènes, des nombres à rallonge. Le relevé :
// mac/build/bureau-tour.txt ; les photos : mac/build/bureau-photos/tour-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { appliquer, auMorceau, pasDe, projetNeuf, type Operation, type Projet } from '../../src/modele';
import { EFFETS } from '../../src/interface/bras/sound/chaine';
import { neuf } from '../../src/interface/etabli/pieces/chaine/loi';
import { ICI, ouvrirLeBureau, toutFermer, type BureauOuvert } from './bureau';
import { DETECTEUR, type Releve } from './bureau-mots';
import { s } from './parcours';
import { lenteur, milieu } from './vitesse';

afterEach(toutFermer);

const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = join(BUILD, 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
/** Celles de la maquette, moins la plus petite, qu'une fenêtre ne prend pas ; et l'écran de l'utilisateur. */
const TAILLES: readonly (readonly [number, number])[] = [[1180, 760], [1280, 800], [1440, 900], [1531, 800], [1920, 1080], [2560, 1300]]; // prettier-ignore
const A = `${ICI}.atelier`;
const B = `${ICI}.bureau`;

function leMorceau(): Projet {
  const op: Operation[] = [
    { op: 'ajouter_piste', sorte: 'melodie' },
    { op: 'ajouter_piste', sorte: 'basse' },
    { op: 'ajouter_piste', sorte: 'arpege' },
    { op: 'regler', adresse: auMorceau('morceau.tempo'), valeur: 187.5 },
    { op: 'regler', adresse: auMorceau('morceau.nb_scenes'), valeur: 8 },
    { op: 'regler', adresse: auMorceau('morceau.depart'), valeur: 2 },
  ];
  const noms = ['Warm wide chords', 'Mammoth bass', 'Wandering arp', 'Whistling melody', 'Mammoth drums', 'Second melody', 'Wobbling bass', 'Morning arp']; // prettier-ignore
  let p = op.reduce((q, o) => appliquer(q, o).projet, projetNeuf('Mammoth warehouse at midnight'));
  const faire = (o: Operation): void => void (p = appliquer(p, o).projet);
  for (const [i, t] of p.places.entries()) {
    faire({ op: 'nommer', cible: { quoi: 'piste', tranche: t }, nom: noms[i] ?? '' });
    faire({ op: 'regler', adresse: { tranche: t, rang: 0, id: 'tranche.volume' }, valeur: -12.6 - i });
    if (t === 4) continue;
    const pas = Array.from({ length: 32 }, (_, k) => pasDe(k % 3 === 0 ? { 'pas.actif': 1, 'pas.note': 48 + (k % 12), 'pas.duree': 2 } : {})); // prettier-ignore
    faire({ op: 'poser_pas', tranche: t, rang: 0, pas });
    faire({ op: 'regler', adresse: { tranche: t, rang: 0, id: 'motif.longueur' }, valeur: 32 });
  }
  for (let k = 0; k < 64; k++) faire({ op: 'regler', adresse: { tranche: 4, rang: (k % 8) * 64 + (k % 16), id: 'frappe.actif' }, valeur: 1 }); // prettier-ignore
  for (let k = 0; k < 8; k++) {
    faire({ op: 'nommer', cible: { quoi: 'scene', rang: k }, nom: `Mammoth ${k + 1}` });
    faire({ op: 'regler', adresse: auMorceau('scene.cycle', k), valeur: 64 });
  }
  for (const [i, sorte] of ['reverbe', 'compresseur', 'resonateur', 'distorsion'].entries()) faire({ op: 'poser_effet', tranche: 0, emplacement: i, effet: neuf(0, sorte) }); // prettier-ignore
  for (let k = 1; k < 8; k++) faire({ op: 'inserer_accord', rang: k, accord: { 'accord.fondamentale': (k * 5) % 12, 'accord.qualite': k % 6, 'accord.duree': 4 } }); // prettier-ignore
  return p;
}
interface Etat {
  readonly nom: string;
  readonly faire: string;
  readonly sauf?: RegExp;
}
const choisir = (place: number): string => `${B}.choisir(${A}.places[${place}])`;
/** Les cases d'une grille échappent aux 24 points (« Les règles de l'écran »), et avec elles ce qui est large comme une durée : le
 * bord d'une section, qui se tire, un accord dans sa règle. */
const GRILLE = /^(grille|fûts|force|ruban|touche |case |bord |accord \d)/;
/** Huit fûts tiennent tout juste dans la plus petite fenêtre : leurs M et S y font une ligne de haut, vingt points (S805). */
const UN_FUT = /^(couper|seul) fût \d \d+\.\d × 2\d/;
/** COMPOSE, sur ce bras, les notes ou tout le son à l'écran ; ce qui s'y ouvrait se referme. */
const compose = (i: number, et = ''): string =>
  `for (let i = 0; i < 4; i++) ${ICI}.clavier.enfoncer(new KeyboardEvent('keydown', { key: 'Escape' })); ${B}.aller('compose'); ${ICI}.compose.banque = false; ${ICI}.compose.accord = null; ${ICI}.son.refermer(); ${choisir(i)}; ${et}`;
const leSon = (i: number, et: string): string => compose(i, `${ICI}.son.ouvrir(); ${et}`);
const cliquer = (nom: string): string =>
  `${ICI}.ecran.image(); ${ICI}.ecran.cibles.find((q) => q.nom === ${s(nom)}).faire()`;
/** PATTERN ou le dé, s'il n'est pas déjà ouvert. */
const deplier = (nom: string, temoin: string): string =>
  `${ICI}.ecran.image(); if (!${ICI}.ecran.cibles.some((q) => q.nom === ${s(temoin)})) { ${cliquer(nom)}; }`;
/** Un pas dont tous les réglages se montrent, celui qui roule compris. */
const roule = `${A}.regler({ tranche: ${A}.places[1], rang: 0, id: 'pas.roulement' }, 3); ${ICI}.ecriture.prendre([0])`;
const poserLEffet = (e: (typeof EFFETS)[number]): string =>
  `${A}.faire({ op: 'poser_effet', tranche: ${A}.places[1], emplacement: 0, effet: ${s(neuf(1, e))} }, 7); ${ICI}.son.aller('fx0')`;
const etapes = (en: (i: number, et: string) => string, ou: string): Etat[] => [
  ...[0, 1, 2, 3].map((k) => ({ nom: `${ou} OSC ${k + 1}`, faire: en(0, `${ICI}.son.aller('osc', ${k})`) })),
  ...[0, 1].map((k) => ({ nom: `${ou} FILTER ${k + 1}`, faire: en(0, `${ICI}.son.aller('filtre', ${k})`) })),
  ...[0, 1, 2].map((k) => ({ nom: `${ou} ENV ${k + 1}`, faire: en(0, `${ICI}.son.aller('env', ${k})`) })),
  { nom: `${ou} LFO`, faire: en(0, `${ICI}.son.aller('lfo', 0)`) },
  { nom: `${ou} KIT`, faire: en(4, `${ICI}.son.aller('kit')`) },
  ...[0, 1, 2, 3, 4].map((k) => ({ nom: `${ou} HIT, sa page ${k}`, faire: en(4, `${ICI}.son.aller('fut', ${k})`) })),
  { nom: `${ou} + un effet`, faire: en(0, `${ICI}.son.aller('osc', 0); ${ICI}.son.choisir('ajouter')`) },
  ...EFFETS.map((e) => ({ nom: `${ou} ${e}`, faire: en(1, poserLEffet(e)) })),
];
const bus = (ou: string): Etat[] => [
  ...[5, 6, 7].map((t) => ({
    nom: `${ou} du bus ${t}`,
    faire: `${ICI}.son.ouvrirLeBus(${t}); ${ICI}.son.aller('bus')`,
  })),
  { nom: `${ou} du bus 7, + un effet`, faire: `${ICI}.son.ouvrirLeBus(7); ${ICI}.son.choisir('ajouter')` },
];
/** COMPOSE, MIX, LIVE, et toutes les feuilles. */
const etats: Etat[] = [
  ...[0, 1, 2, 3, 4].map((i) => ({ nom: `COMPOSE ${i + 1}`, faire: compose(i) })),
  { nom: 'COMPOSE, un pas qui roule', faire: compose(1, roule) },
  { nom: 'COMPOSE, des notes prises', faire: compose(3, `${ICI}.ecriture.prendre([0, 3, 6])`) },
  { nom: 'COMPOSE, un accord ouvert', faire: compose(0, `${ICI}.compose.accord = 1`) },
  { nom: 'COMPOSE, la tonalité', faire: compose(0, cliquer('la tonalité, sous la barre')) },
  { nom: 'COMPOSE, PATTERN', faire: compose(2, deplier('PATTERN', 'le motif')) },
  { nom: 'COMPOSE, le dé', faire: compose(2, deplier('DICE', 'CLOSE')) },
  { nom: 'COMPOSE, la grille en grand', faire: compose(3, `${ICI}.compose.partage = 400`) },
  { nom: 'COMPOSE, la carte en grand', faire: compose(3, `${ICI}.compose.partage = -400`) },
  { nom: 'COMPOSE, la banque', faire: compose(0, `${ICI}.compose.partage = 0; ${ICI}.compose.banque = true`) },
  { nom: 'COMPOSE, la banque des kits', faire: compose(4, `${ICI}.compose.banque = true`) },
  ...etapes(leSon, 'COMPOSE, le son'),
  ...bus('COMPOSE, le son'),
  ...[0, 5, 6, 7].map((t) => ({ nom: `MIX ${t}`, faire: `${B}.aller('mix'); ${ICI}.mix.choisir(${t})` })),
  {
    nom: 'LIVE, une scène attend',
    faire: `${B}.aller('live'); ${choisir(0)}; ${A}.demandee === null && ${A}.lancerScene(5)`,
  },
  { nom: 'LIVE', faire: `${B}.aller('live'); ${choisir(0)}` },
  ...['type', 'neuf', 'songs', 'ds', 'midi', 'export'].map((f) => ({ nom: f, faire: compose(0, `${B}.ouvrir(${s(f)})`) })), // prettier-ignore
];
const compo = (i: number, et = ''): string => `${B}.aller('compo'); ${choisir(i)}; ${et}`;
/** L'ancienne page (View › Classic page), tant qu'elle est au menu : ses pièces sont celles de COMPOSE. */
const ancienne: Etat[] = [
  ...[0, 1, 2, 3, 4].map((i) => ({ nom: `COMPO ${i + 1}`, faire: compo(i) })),
  { nom: 'COMPO, un pas qui roule', faire: compo(1, roule) },
  { nom: 'COMPO des notes prises', faire: compo(3, `${ICI}.ecriture.prendre([0, 3, 6])`) },
  ...(['motif', 'morceau', 'accord'] as const).map((x) => ({ nom: `COMPO, ${x}`, faire: compo(0, `${ICI}.cote.montrer(${s(x)})`) })), // prettier-ignore
  ...etapes((i, et) => `${B}.aller('sound'); ${choisir(i)}; ${et}`, 'SOUND'),
  ...bus('SOUND'),
  { nom: 'la banque', faire: compo(0, `${B}.ouvrir('banque')`) },
  { nom: 'la banque des kits', faire: compo(4, `${B}.ouvrir('banque')`) },
  // FILES, sur un kit : KITS y ramène.
  { nom: 'les fichiers d’un kit', faire: compo(4, `${B}.ouvrir('banque'); ${cliquer('FILES')}`) },
];

/** Redessine chaque zone seule, à l'arrêt, et compte ce qui change hors de sa boîte, dans son air : ce serait le dessin d'une
 * voisine qu'elle efface. Une douzaine de pixels de bord ne se voient pas. */
const VOISINES = `window.effacements = () => {
  const e = ${ICI}.ecran, { canvas, k } = e.toile, c = canvas.getContext('2d'), dits = [];
  e.rangees = ''; e.image();
  for (const [nom, p] of [...e.posees]) {
    const { x, y, l, h, air = [0, 0, 0, 0], dessus } = p.z;
    if (dessus === true || air.every((a) => a === 0)) continue;
    const X = [x - air[0], x, x + l, x + l + air[2]].map((v) => Math.min(Math.max(Math.round(v * k), 0), canvas.width));
    const Y = [y - air[1], y, y + h, y + h + air[3]].map((v) => Math.min(Math.max(Math.round(v * k), 0), canvas.height));
    const [L, H] = [X[3] - X[0], Y[3] - Y[0]];
    if (L <= 0 || H <= 0) continue;
    const avant = c.getImageData(X[0], Y[0], L, H).data;
    p.sale = true; e.image();
    const apres = c.getImageData(X[0], Y[0], L, H).data;
    let n = 0;
    for (let v = 0; v < H; v++)
      for (let u = 0; u < L; u++) {
        if (u + X[0] >= X[1] && u + X[0] < X[2] && v + Y[0] >= Y[1] && v + Y[0] < Y[2]) continue;
        const i = 4 * (v * L + u);
        if ([0, 1, 2].some((q) => avant[i + q] - apres[i + q] > 32)) n++;
      }
    if (n > 12) { dits.push('« ' + nom + ' » efface ' + n + ' pixels à côté d’elle'); e.rangees = ''; e.image(); }
  }
  return dits;
}`;

describe('le tour, aux six tailles', () => {
  it('une zone qui se redessine seule n’efface rien de ses voisines', { timeout: 300_000 }, async () => {
    const b = await ouvrirLeBureau('bureau-voisines', [1440, 900], { projet: leMorceau() });
    await b.app.page(`(${VOISINES}, null)`);
    const dits: string[] = [];
    for (const taille of [
      [1180, 760],
      [1440, 900],
    ] as const) {
      await b.aLaTaille(taille);
      for (const { nom, faire } of etats) {
        const r = await b.app.page<string[]>(
          `(async () => { ${faire}; await new Promise((ok) => setTimeout(ok, 250)); return window.effacements(); })()`,
        );
        dits.push(...r.map((x) => `${taille.join(' × ')}, ${nom} : ${x}`));
      }
    }
    expect(dits).toEqual([]);
  });

  it.each([
    ['la fenêtre', etats, 'bureau-tour'],
    ['l’ancienne page', ancienne, 'bureau-tour-ancienne'],
  ] as const)(
    '%s : rien ne déborde, rien n’est trop petit, une image tient en 4 ms',
    { timeout: 900_000 },
    async (_, etats, nom) => {
      const b: BureauOuvert = await ouvrirLeBureau(nom, TAILLES[2] as [number, number], {
        projet: leMorceau(),
      });
      await b.app.page(`(${DETECTEUR}, null)`);
      await b.app.page(
        `(${A}.lire(), ${A}.fichier = { ...${A}.fichier, nom: 'Mammoth warehouse at midnight.atelier' }, null)`,
      );
      const relever = (faire: string): Promise<Releve> =>
        b.app.page<Releve>(`(async () => {
        ${faire};
        await new Promise((ok) => setTimeout(ok, 30));
        return window.releverLesMots();
      })()`);
      const dits: string[] = [];
      const images: (readonly [string, number])[] = [];
      const etalons: number[] = [];
      const reprises: string[] = [];
      let [pireTout, pireImage] = [
        ['', 0],
        ['', 0],
      ] as [[string, number], [string, number]];
      for (const taille of TAILLES) {
        await b.aLaTaille(taille);
        for (const { nom, faire } of etats) {
          const ou = `${taille.join(' × ')}, ${nom}`;
          const r = await relever(faire);
          // Le détecteur lui-même : un écran sans un mot ne prouverait rien.
          expect(r.combien, ou).toBeGreaterThan(5);
          for (const x of [...r.mots, ...r.cadres]) dits.push(`${ou} : ${x}`);
          for (const x of r.cibles.filter((q) => !GRILLE.test(q) && !UN_FUT.test(q))) dits.push(`${ou} : ${x}`);
          etalons.push(r.etalon);
          if (r.tout > pireTout[1]) pireTout = [ou, r.tout];
          // Un à-coup de la machine fait une mesure trop longue (au même écran, sur GitHub, de 4,5 à 7,4 ms) ; une image vraiment
          // lente le reste à chaque fois. Elle se remesure donc aussitôt, et pareil : à la fin du tour, la page irait plus vite.
          const mesures = [r.image];
          while (mesures.length < 6 && (mesures.at(-1) ?? 0) > 4) mesures.push((await relever(faire)).image);
          if (mesures.length > 1) reprises.push(`${ou} : ${mesures.join(', ')} ms`);
          const image = Math.min(...mesures);
          if (image > pireImage[1]) pireImage = [ou, image];
          images.push([ou, image]);
          if (process.env['PHOTOS'] === String(taille[0])) {
            await b.app.page('new Promise((ok) => setTimeout(ok, 400))');
            copyFileSync(await b.photo('tour'), join(PHOTOS, `tour-${taille[0]}-${nom.replace(/\W+/g, '-')}.png`)); // prettier-ignore
          }
        }
      }
      // Les quatre millisecondes valent sur le Mac ; une machine plus lente en a d'autant plus.
      const lente = lenteur(etalons);
      const borne = 4 * lente;
      const lents = images
        .filter(([, ms]) => ms > borne)
        .map(([ou, ms]) => `${ou} : ${ms} ms, pour ${borne.toFixed(1)}`);
      const t = [
        `tout redessiner, au pire : ${pireTout.join(' : ')} ms`,
        `une image, au pire : ${pireImage.join(' : ')} ms, pour ${borne.toFixed(1)}`,
        `l’étalon : ${milieu(etalons).toFixed(2)} ms`,
        ...reprises.map((x) => `remesurée : ${x}`),
      ];
      console.log(t.join('\n'));
      writeFileSync(join(BUILD, `${nom}.txt`), `${[...t, ...lents, ...dits].join('\n')}\n`);
      expect(await b.plaintes()).toEqual([]);
      expect(dits).toEqual([]);
      expect(lents).toEqual([]);
    },
  );
});
