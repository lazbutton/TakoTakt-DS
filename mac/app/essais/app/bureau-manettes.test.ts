// Les contrôleurs dans la fenêtre du Mac (S632) : l'app entière, le vrai moteur, deux faux appareils (faux-ports.ts). Les
// parcours de l'ancienne fenêtre (compo-parcours-duo.test.ts, compo-duo.test.ts), dans celle-ci : ce qu'on fait des pads, des
// molettes, des faders est ce que ferait la souris ; seul le panneau de droite suit la main. Aucun vrai port ne s'ouvre.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { appliquer, valeurDe, type Operation, type Projet } from '../../src/modele';
import { apc, minilab, type Envoi, type Qui } from '../unitaires/duo';
import { avecShift, lacher, lampeADroite, lampeDeLaPlace, pad, place, tenant, tenir } from '../unitaires/duo-compo';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { attendreUnFait, fauxPorts, type FauxPorts } from './faux-ports';
import { BUILD, laDemoReprise, s } from './parcours';

afterEach(toutFermer);
const PHOTOS = join(BUILD, '..', 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });

const [ACCORDS, BASSE, MELODIE, KIT, SIXIEME] = [0, 1, 3, 4, 8] as const;
const A = `${ICI}.atelier`;
const faire = (p: Projet, ...l: Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const vide = (...pistes: number[]): Projet => faire(laDemoReprise(), ...pistes.map((tranche): Operation => ({ op: 'vider_motif', tranche }))); // prettier-ignore

interface Duo extends BureauOuvert {
  readonly faux: FauxPorts;
  jouer(...l: readonly Envoi[]): Promise<void>;
  projetLu(): Promise<Projet>;
  dit<T>(quoi: string): Promise<T>;
  photoDe(nom: string): Promise<void>;
}
async function ouvrir(nom: string, projet: Projet, taille: readonly [number, number] = TAILLES.portable): Promise<Duo> {
  const faux = fauxPorts(`bureau-${nom}`);
  const b = await ouvrirLeBureau(`manettes-${nom}`, taille, { projet, env: faux.env });
  const brancher = async (...qui: readonly Qui[]): Promise<void> => {
    faux.brancher(...qui);
    await attendreUnFait('les lumières', () => faux.lampes().apc.size > 0 && faux.lampes().minilab.size > 0);
  };
  await attendreUnFait('les ports ouverts', () => faux.dits().some((x) => x.quoi === 'ouvert'));
  await brancher('apc', 'minilab');
  return {
    ...b,
    faux,
    // Un repère à la fin de la file : quand il est joué, tout ce qui précède est arrivé à la page.
    async jouer(...l) {
      const avant = faux.dits().filter((x) => x.quoi === 'joue').length;
      faux.jouer(...l);
      await attendreUnFait('joués', () => faux.dits().filter((x) => x.quoi === 'joue').length >= avant + l.length);
      await new Promise((ok) => setTimeout(ok, 120));
      await b.image();
    },
    projetLu: () => b.app.page(`${A}.projet`),
    dit: (quoi) => b.app.page(quoi),
    async photoDe(photo) {
      await b.image();
      copyFileSync(await b.photo(`manettes-${photo}`), join(PHOTOS, `manettes-${photo}.png`));
    },
  };
}
const v = (p: Projet, tranche: number, rang: number, id: Parameters<typeof valeurDe>[1]['id']): number =>
  valeurDe(p, { tranche, rang, id });
const joues = (p: Projet, t: number): number[] =>
  Array.from({ length: 64 }, (_, k) => k).filter((k) => v(p, t, k, 'pas.actif') === 1);
const ou = `[${ICI}.bureau.lieu, ${ICI}.bureau.feuille]`;

describe('écrire', () => {
  it('un pad écrit dans la variation qu’on entend ; une touche, une molette dessus ; un geste, un défaire', async () => {
    const p = faire(vide(MELODIE), { op: 'regler', adresse: { tranche: MELODIE, rang: 0, id: 'motif.depart' }, valeur: 2 }, { op: 'regler', adresse: { tranche: MELODIE, rang: 0, id: 'motif.longueur' }, valeur: 16 }); // prettier-ignore
    const d = await ouvrir('ecrire', p);
    await d.jouer(...place(4));
    expect(await d.dit(`${A}.piste`)).toBe(MELODIE);
    const avant = await d.dit(ou);
    await d.jouer(...pad(7, 2));
    // C : ses pas sont les 32 à 47 de la piste.
    expect(joues(await d.projetLu(), MELODIE)).toEqual([34]);
    // La grille le montre là où on l'entend.
    expect(await d.dit(`${ICI}.ecriture.notes.map((x) => x.k)`)).toEqual([2]);

    // Un pad tenu : une touche donne la note, une molette verrouille.
    await d.jouer(apc.pad(7, 5), minilab.touche(67, 90), minilab.touche(67, 0), minilab.molette(0, 60), minilab.molette(0, 80), apc.lever(7, 5)); // prettier-ignore
    let q = await d.projetLu();
    expect(joues(q, MELODIE)).toEqual([34, 37]);
    expect(v(q, MELODIE, 37, 'pas.velocite')).toBe(90);
    expect(Object.keys(q.pistes[MELODIE]?.pas[37]?.verrous ?? {})).toHaveLength(1);
    await d.jouer(...tenant('CLIP STOP'));
    q = await d.projetLu();
    expect(joues(q, MELODIE), 'tout le pas s’en va d’un défaire').toEqual([34]);

    // SELECT : deux pas, une molette pour les deux.
    await d.jouer(...pad(7, 6));
    await d.jouer(tenir('SELECT'), ...pad(7, 2), ...pad(7, 6), minilab.molette(1, 40), minilab.molette(1, 70), lacher('SELECT')); // prettier-ignore
    q = await d.projetLu();
    expect([34, 38].map((k) => Object.keys(q.pistes[MELODIE]?.pas[k]?.verrous ?? {}).length)).toEqual([1, 1]);
    // Au bout de la phrase, la page d'après la double : D était vide, elle la redit ; A et B ne bougent pas.
    await d.jouer(...avecShift('►'), ...avecShift('►'));
    q = await d.projetLu();
    expect(v(q, MELODIE, 0, 'motif.longueur')).toBe(32);
    expect(joues(q, MELODIE)).toEqual([34, 38, 50, 54]);
    await d.jouer(...pad(7, 1));
    expect(joues(await d.projetLu(), MELODIE), 'le pad 2 de la troisième page').toContain(49);
    // Vider ne vide que ce qu'on entend.
    await d.jouer(tenir('CLIP STOP'), ...place(4), lacher('CLIP STOP'));
    expect(joues(await d.projetLu(), MELODIE)).toEqual([]);
    // Rien d'autre n'a bougé à l'écran.
    expect(await d.dit(ou)).toEqual(avant);
    expect(await d.plaintes()).toEqual([]);
  });

  it('un kit : un pad pose et choisit son fût, une molette règle ce fût et le panneau le suit', async () => {
    const d = await ouvrir('kit', laDemoReprise());
    await d.jouer(...place(5));
    const p = await d.projetLu();
    const la = v(p, KIT, 64 + 3, 'frappe.actif');
    await d.jouer(...pad(1, 3));
    expect(v(await d.projetLu(), KIT, 64 + 3, 'frappe.actif')).toBe(1 - la);
    expect(await d.dit(`${ICI}.futs.choisi`)).toBe(1);
    await d.jouer(minilab.molette(3, 50), minilab.molette(3, 90));
    const croix = await d.dit<string>(`${ICI}.bureau.croix`);
    expect(croix).toMatch(/^fut_huit\..*@1$/);
    await d.photoDe('kit');
    expect(await d.plaintes()).toEqual([]);
  });
});

describe('régler', () => {
  it('le panneau de droite suit la molette ; ni le lieu ni le bras ne changent ; aucune machine n’est nommée', async () => {
    const d = await ouvrir('regler', laDemoReprise());
    await d.jouer(...place(2));
    for (const lieu of ['COMPO', 'SOUND', 'MIX', 'LIVE']) {
      await d.cliquer(lieu);
      const avant = await d.dit(ou);
      const valeur = v(await d.projetLu(), BASSE, 4, 'macro.valeur');
      await d.jouer(minilab.molette(4, 30), minilab.molette(4, 60), minilab.molette(4, lieu === 'SOUND' ? 20 : 90));
      expect(v(await d.projetLu(), BASSE, 4, 'macro.valeur'), lieu).not.toBe(valeur);
      expect(await d.dit(ou), lieu).toEqual(avant);
      expect(await d.dit(`${A}.piste`)).toBe(BASSE);
      if (lieu === 'COMPO') {
        expect(await d.dit(`${ICI}.bureau.croix`)).toBe('macro.valeur@4');
        await d.photoDe('molette');
      }
    }
    // Les faders : pris au passage, chacun son bras, et le général.
    const volume = v(await d.projetLu(), ACCORDS, 0, 'tranche.volume');
    await d.jouer(...[127, 100, 60, 20].map((x) => apc.fader(0, x)));
    expect(v(await d.projetLu(), ACCORDS, 0, 'tranche.volume')).toBeLessThan(volume);
    // Ce qu'on annonce d'eux.
    d.faux.brancher('apc');
    await d.attendre('l’annonce', `${A}.annonce !== null`);
    expect(await d.dit(`${A}.annonce.texte`)).toBe('Controller unplugged');
    expect(await d.plaintes()).toEqual([]);
  });
});

it('d’un morceau vide au live, aux contrôleurs seuls : écrire, ajouter un bras, le jouer, le garder, lancer', async () => {
  const d = await ouvrir('parcours', vide(ACCORDS, BASSE, 2, MELODIE), TAILLES.grande);
  await d.jouer(...tenant('STOP ALL'));
  await d.attendre('la lecture', `${A}.joue`);
  await d.jouer(...place(2), ...pad(5, 0), ...pad(5, 3));
  expect(joues(await d.projetLu(), BASSE)).toEqual([0, 3]);

  // Une place libre : ADD A TRACK, le type choisi se voit ; la molette passe au suivant, l'appui le prend.
  await d.jouer(...place(6));
  expect(await d.dit(ou)).toEqual(['compo', 'neuf']);
  await d.photoDe('neuf');
  await d.jouer(minilab.pousser(), minilab.pousser(false));
  await d.attendre('le bras', `${A}.places.length === 6`);
  expect(await d.dit(`[${A}.piste, ${ICI}.bureau.feuille]`)).toEqual([SIXIEME, null]);

  // On le joue, REC ARM le garde.
  const kit = await d.dit<boolean>(`${A}.kit`);
  await d.jouer(minilab.touche(67, 100));
  await d.jouer(minilab.touche(67, 0));
  await attendreUnFait('de quoi garder', () => d.faux.lampes().apc.has(lampeADroite('REC ARM')));
  await d.jouer(...tenant('REC ARM'));
  expect(kit).toBe(false);
  expect(joues(await d.projetLu(), SIXIEME)).toHaveLength(1);

  // Live : une case lance ce bras seul, sans rien écrire ; à l'arrêt, elle écrit.
  await d.jouer(minilab.shiftPad(4));
  expect(await d.dit(ou)).toEqual(['live', null]);
  const ecrit = s((await d.projetLu()).morceau);
  await d.jouer(...pad(0, 1));
  expect(s((await d.projetLu()).morceau)).toBe(ecrit);
  await d.photoDe('live');
  // Une place, en bas : ce bras se tait.
  await d.jouer(...place(2));
  expect(v(await d.projetLu(), BASSE, 0, 'tranche.muet')).toBe(1);
  await d.jouer(...place(2));
  await d.jouer(...avecShift('STOP ALL'));
  await d.attendre('l’arrêt', `!${A}.joue`);
  const muettes = s((await d.projetLu()).morceau);
  await d.jouer(...pad(0, 1));
  expect(s((await d.projetLu()).morceau)).not.toBe(muettes);
  // Un bouton de droite lance sa scène, et la lecture.
  await d.jouer(apc.droite(0));
  await d.attendre('la lecture', `${A}.joue`);
  expect([await d.plaintes(), await d.hors()]).toEqual([[], []]);
}, 120_000);

describe('MIDI', () => {
  for (const t of ['petite', 'portable', 'grande'] as const)
    it(`la page à ${TAILLES[t].join(' × ')} : des numéros, une lueur, et l’on coupe ce qu’on veut`, async () => {
      const d = await ouvrir(`midi-${t}`, laDemoReprise(), TAILLES[t]);
      await d.app.demander({ faire: 'menu', id: 'controleurs' });
      await d.attendre('la page', `${ICI}.bureau.feuille === 'midi'`);
      await d.image();
      expect(await d.dit(`[document.querySelector('.fenetre.modes'), document.body.innerText.match(/apc|minilab/i)]`)).toEqual([null, null]); // prettier-ignore
      expect([await d.hors(), await d.petites()]).toEqual([[], []]);
      d.faux.jouer(apc.fader(0, 40), apc.fader(0, 41));
      await d.attendre('la lueur', `${ICI}.midi.luit(${ICI}.midi.entrees[0])`);
      expect(await d.dit(`${ICI}.midi.luit(${ICI}.midi.entrees[1])`)).toBe(false);
      await d.photoDe(`midi-${t}`);
      await d.attendre('elle s’éteint', `!${ICI}.midi.luit(${ICI}.midi.entrees[0])`);
      if (t !== 'petite') return;

      // Coupé, il ne fait plus rien et s'éteint ; rendu, il s'allume.
      await d.cliquer('entrée 1 non');
      await attendreUnFait('éteint', () => d.faux.lampes().apc.size === 0);
      const avant = s(await d.projetLu());
      await d.jouer(...place(2), ...pad(3, 3));
      expect(s(await d.projetLu())).toBe(avant);
      await d.cliquer('entrée 1 oui');
      await attendreUnFait('allumé', () => d.faux.lampes().apc.has(lampeDeLaPlace(1)));
      // L'horloge part vers une sortie, et revient.
      await d.cliquer('OUTPUT 2');
      expect(await d.dit(`${A}.valeur({ tranche: 255, rang: 0, id: 'morceau.envoi_horloge' })`)).toBe(1);
      await d.cliquer('NOWHERE');
      expect(await d.dit(`${A}.valeur({ tranche: 255, rang: 0, id: 'morceau.envoi_horloge' })`)).toBe(0);
      await d.frapper('Escape');
      await d.image();
      expect(await d.dit(`${ICI}.bureau.feuille`)).toBe(null);
      // Les réglages, ouverts d'ici, n'ont pas la page qui nomme les ports.
      await d.app.demander({ faire: 'menu', id: 'reglages' });
      await d.attendre('les réglages', `document.querySelector('.fenetre.modes') !== null`);
      expect(await d.dit(`document.querySelector('.fenetre.modes').innerText.match(/apc|minilab|MIDI/i)`)).toBe(null);
      expect(await d.plaintes()).toEqual([]);
    });
});

it('trois mille messages au hasard, dans les quatre lieux, et débranchés en plein geste', async () => {
  const d = await ouvrir('hasard', laDemoReprise());
  let g = Number(process.env['BUREAU_GRAINE'] ?? 7);
  const al = (n: number): number => {
    g = (g + 0x6d2b79f5) | 0;
    let t = Math.imul(g ^ (g >>> 15), 1 | g);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  };
  const un = (): Envoi => {
    const quoi: (() => Envoi)[] = [
      () => apc.pad(al(8), al(8)),
      () => apc.lever(al(8), al(8)),
      () => apc.droite(al(8)),
      () => ['apc-c', [0x80, 0x70 + al(8), 0]],
      () => apc.bas(al(8)),
      () => ['apc-c', [0x80, 0x64 + al(8), 0]],
      () => apc.shift(al(3) === 0),
      () => apc.fader(al(9), al(128)),
      () => minilab.molette(al(8), al(128)),
      () => minilab.fader(al(4), al(128)),
      () => minilab.pad(al(2) === 0 ? 'A' : 'B', al(8)),
      () => minilab.lever(al(2) === 0 ? 'A' : 'B', al(8)),
      () => minilab.centrale(al(2) === 0 ? 1 : -1),
      () => minilab.pousser(al(2) === 0),
      () => minilab.shiftPad(4 + al(5)),
      () => minilab.touche(40 + al(40), al(2) * 90),
    ];
    return (quoi[al(quoi.length)] ?? (() => apc.shift(false)))();
  };
  const lieux = ['COMPO', 'SOUND', 'MIX', 'LIVE'];
  for (let tour = 0; tour < 12; tour++) {
    if ((await d.dit(`${ICI}.bureau.feuille`)) === null) await d.cliquer(lieux[tour % 4] ?? 'COMPO');
    await d.jouer(...Array.from({ length: 250 }, un));
    if (tour % 4 === 3) {
      d.faux.brancher();
      await d.attendre('débranchés', `${A}.claviers.ports.entrees.length === 0`);
      d.faux.brancher('apc', 'minilab');
      await attendreUnFait('rebranchés', () => d.faux.lampes().apc.size > 0);
    }
    expect(await d.plaintes(), `au tour ${tour}`).toEqual([]);
    expect(await d.dit(`${A}.magasin.moteur.etat`)).toBe('pret');
  }
  // Débranchés, ils ne tiennent plus rien.
  d.faux.brancher();
  await d.attendre('débranchés', `${A}.claviers.ports.entrees.length === 0`);
  await d.image();
  expect(await d.hors()).toEqual([]);
}, 180_000);
