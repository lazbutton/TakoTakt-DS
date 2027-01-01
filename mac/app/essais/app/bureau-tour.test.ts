// Le tour de la nouvelle fenêtre (S660), aux six tailles : les quatre lieux et toutes les feuilles, chaque page, chaque sorte de
// bras. Aucun mot coupé ni posé sur un autre, aucune cible hors de la fenêtre ou sous 24 points, une image sous 4 ms. Le morceau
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
/** Les cases d'une grille échappent aux 24 points (« Les règles de l'écran »). */
const GRILLE = /^(grille|fûts|force|ruban|touche |case )/;
const etats: Etat[] = [
  ...[0, 1, 2, 3, 4].map((i) => ({ nom: `COMPO ${i + 1}`, faire: `${B}.aller('compo'); ${choisir(i)}` })),
  { nom: 'COMPO, un pas qui roule', faire: `${B}.aller('compo'); ${choisir(1)}; ${A}.regler({ tranche: ${A}.places[1], rang: 0, id: 'pas.roulement' }, 3); ${ICI}.ecriture.prendre([0])` }, // prettier-ignore
  { nom: 'COMPO des notes prises', faire: `${B}.aller('compo'); ${choisir(3)}; ${ICI}.ecriture.prendre([0, 3, 6])` },
  ...(['motif', 'morceau', 'accord'] as const).map((x) => ({ nom: `COMPO, ${x}`, faire: `${B}.aller('compo'); ${choisir(0)}; ${ICI}.cote.montrer(${s(x)})` })), // prettier-ignore
  ...[0, 1, 2, 3].map((k) => ({ nom: `SOUND OSC ${k + 1}`, faire: `${B}.aller('sound'); ${choisir(0)}; ${ICI}.son.aller('osc', ${k})` })), // prettier-ignore
  ...[0, 1].map((k) => ({ nom: `SOUND FILTER ${k + 1}`, faire: `${B}.aller('sound'); ${choisir(0)}; ${ICI}.son.aller('filtre', ${k})` })), // prettier-ignore
  ...[0, 1, 2].map((k) => ({ nom: `SOUND ENV ${k + 1}`, faire: `${B}.aller('sound'); ${choisir(0)}; ${ICI}.son.aller('env', ${k})` })), // prettier-ignore
  { nom: 'SOUND LFO', faire: `${B}.aller('sound'); ${choisir(0)}; ${ICI}.son.aller('lfo', 0)` },
  { nom: 'SOUND KIT', faire: `${B}.aller('sound'); ${choisir(4)}; ${ICI}.son.aller('kit')` },
  { nom: 'SOUND HIT', faire: `${B}.aller('sound'); ${choisir(4)}; ${ICI}.son.aller('fut', 0)` },
  ...[1, 2, 3, 4].map((k) => ({ nom: `SOUND HIT, sa couche ${k}`, faire: `${B}.aller('sound'); ${choisir(4)}; ${ICI}.son.aller('fut', ${k})` })), // prettier-ignore
  { nom: 'SOUND + un effet', faire: `${B}.aller('sound'); ${choisir(0)}; ${ICI}.son.aller('osc', 0); ${ICI}.son.choisir('ajouter')` }, // prettier-ignore
  ...EFFETS.map((e) => ({ nom: `SOUND ${e}`, faire: `${B}.aller('sound'); ${choisir(1)}; ${A}.faire({ op: 'poser_effet', tranche: ${A}.places[1], emplacement: 0, effet: ${s(neuf(1, e))} }, 7); ${ICI}.son.aller('fx0')` })), // prettier-ignore
  ...[5, 6, 7].map((t) => ({
    nom: `SOUND du bus ${t}`,
    faire: `${ICI}.son.ouvrirLeBus(${t}); ${ICI}.son.aller('bus')`,
  })),
  { nom: 'SOUND du bus 7, + un effet', faire: `${ICI}.son.ouvrirLeBus(7); ${ICI}.son.choisir('ajouter')` },
  ...[0, 5, 6, 7].map((t) => ({ nom: `MIX ${t}`, faire: `${B}.aller('mix'); ${ICI}.mix.choisir(${t})` })),
  {
    nom: 'LIVE, une scène attend',
    faire: `${B}.aller('live'); ${choisir(0)}; ${A}.demandee === null && ${A}.lancerScene(5)`,
  },
  { nom: 'LIVE', faire: `${B}.aller('live'); ${choisir(0)}` },
  ...['type', 'neuf', 'songs', 'ds', 'midi', 'export'].map((f) => ({ nom: f, faire: `${B}.aller('compo'); ${choisir(0)}; ${B}.ouvrir(${s(f)})` })), // prettier-ignore
  { nom: 'la banque', faire: `${B}.aller('compo'); ${choisir(0)}; ${B}.ouvrir('banque')` },
  { nom: 'la banque des kits', faire: `${B}.aller('compo'); ${choisir(4)}; ${B}.ouvrir('banque')` },
  // FILES, sur un kit : KITS y ramène.
  { nom: 'les fichiers d’un kit', faire: `${B}.aller('compo'); ${choisir(4)}; ${B}.ouvrir('banque'); ${ICI}.ecran.image(); ${ICI}.ecran.cibles.find((q) => q.nom === 'FILES').faire()` }, // prettier-ignore
];

describe('le tour, aux six tailles', () => {
  it('rien ne déborde, rien n’est trop petit, une image tient en 4 ms', { timeout: 600_000 }, async () => {
    const b: BureauOuvert = await ouvrirLeBureau('bureau-tour', TAILLES[2] as [number, number], {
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
        for (const x of r.cibles.filter((q) => !GRILLE.test(q))) dits.push(`${ou} : ${x}`);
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
    const lents = images.filter(([, ms]) => ms > borne).map(([ou, ms]) => `${ou} : ${ms} ms, pour ${borne.toFixed(1)}`);
    const t = [
      `tout redessiner, au pire : ${pireTout.join(' : ')} ms`,
      `une image, au pire : ${pireImage.join(' : ')} ms, pour ${borne.toFixed(1)}`,
      `l’étalon : ${milieu(etalons).toFixed(2)} ms`,
      ...reprises.map((x) => `remesurée : ${x}`),
    ];
    console.log(t.join('\n'));
    writeFileSync(join(BUILD, 'bureau-tour.txt'), `${[...t, ...lents, ...dits].join('\n')}\n`);
    expect(await b.plaintes()).toEqual([]);
    expect(dits).toEqual([]);
    expect(lents).toEqual([]);
  });
});
