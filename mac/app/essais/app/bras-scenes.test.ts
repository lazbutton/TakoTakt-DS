// SCENES de l'iPhone debout devant le vrai moteur (S530), sous de vrais doigts : une ligne, une case, l'une par-dessus
// l'autre, chacune à la mesure annoncée et rien au morceau ; garder ce qu'on entend ; ce que la feuille d'une scène écrit ;
// quatre mille gestes au hasard, en jouant ; les photos.
// Les photos : mac/build/bras-photos/scenes-…
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { Operation, Projet } from '../../src/modele';
import { ETAT, hasard, IPHONES, ouvrirLesBras, toutFermerLesCoques, type Bilan, type BrasOuverts, type IPhone } from './bras'; // prettier-ignore
import { morceau } from './bras-hasard';
import { ACCORDS, ARPEGE, auMorceauDe, BASSE, BATTERIE, laDemoReprise, projetFait, regle } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'bras-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BrasOuverts, nom: string): Promise<void> =>
  copyFileSync(await b.photo(nom), join(PHOTOS, `scenes-${nom}.png`));
const plaintes = (b: BrasOuverts): string[] => b.journal().split('\n').filter((l) => /bras, |Error|erreur/i.test(l)); // prettier-ignore

/** Le morceau de la planche : six scènes, sept bras, une mesure par lettre. « court » : des scènes de deux mesures. */
const PLANCHE = [
  ['Intro', 8, 'C..AA..'],
  ['Verse', 16, 'ACAA..A'],
  ['Break', 8, '...BAA.'],
  ['Drop', 16, 'BAB.A.B'],
  ['Peak', 16, 'BBBABBB'],
  ['Outro', 8, 'CC.A...'],
] as const;
/** Ses tranches, dans l'ordre des places de la planche : la batterie d'abord. */
const TRANCHES = [BATTERIE, BASSE, ACCORDS, 3, ARPEGE, 8, 9] as const;
const NOMS = ['Kit', 'Bass', 'Stab', 'Pad', 'Arp', 'Lead', 'Perc'] as const;
const IDS = ['batterie', 'basse', 'accords', 'melodie', 'arpege', 'piste6', 'piste7'] as const;
function planche(mesures: number | null = null, scenes: number = PLANCHE.length): Projet {
  const lettres: Operation[] = TRANCHES.filter((t) => t !== BATTERIE).flatMap((t) => [
    regle(t, 'motif.longueur', 16),
    ...[1, 2, 3].flatMap((v) => [0, 4 + v, 8, 10 + v].map((k) => regle(t, 'pas.actif', 1, v * 16 + k))),
  ]);
  return projetFait(laDemoReprise(), [
    { op: 'ajouter_piste', sorte: 'melodie' },
    { op: 'ajouter_piste', sorte: 'melodie' },
    ...TRANCHES.map((tranche, i): Operation => ({
      op: 'nommer',
      cible: { quoi: 'piste', tranche },
      nom: NOMS[i] ?? '',
    })),
    ...TRANCHES.map((tranche, i): Operation => ({ op: 'deplacer_piste', tranche, place: i + 1 })),
    regle(BATTERIE, 'motif.longueur', 16),
    ...lettres,
    auMorceauDe('morceau.nb_scenes', scenes),
    ...Array.from({ length: scenes }, (_, k) => PLANCHE[k % PLANCHE.length] ?? PLANCHE[0]).flatMap(
      ([nom, cycle, dit], rang): Operation[] => [
        { op: 'nommer', cible: { quoi: 'scene', rang }, nom },
        auMorceauDe('scene.cycle', mesures ?? cycle, rang),
        ...IDS.flatMap((id, i): Operation[] => {
          const v = 'ABCD'.indexOf(dit[i] ?? '');
          return v < 0
            ? [auMorceauDe(`scene.${id}`, 0, rang)]
            : [auMorceauDe(`scene.${id}`, 1, rang), auMorceauDe(`scene.variation_${id}`, v + 1, rang)];
        }),
      ],
    ),
  ]);
}
async function ouvrir(nom: string, projet: Projet, iphone: IPhone = IPHONES.pro, finesse = 2): Promise<BrasOuverts> {
  const b = await ouvrirLesBras(nom, iphone, { projet, finesse });
  await b.toucher('LIVE');
  return b;
}

/** Note tout ce que le moteur dit de la lecture : il est seul à savoir quand une chose est partie. */
const noter = (b: BrasOuverts): Promise<unknown> =>
  b.page(`(() => { window.dits = []; const { magasin, atelier } = ${ETAT}; magasin.entendre((m) => {
    if (m.type === 'position') window.dits.push({ pas: m.pas_morceau, scene: m.scene, v: magasin.variations?.jouent.slice() ?? [], jouent: [...atelier.quiJouent] });
  }); return true; })()`);
/** Le premier pas du morceau où ceci est vrai d'une position « d ». */
const premier = (b: BrasOuverts, quoi: string): Promise<number> =>
  b.attendre<number>(quoi, `(window.dits.find((d) => ${quoi})?.pas ?? -1) + 1`).then((x) => x - 1);
/** Où l'on en est : la barre de mesure qui vient, en pas. Attend le début d'une mesure, pour qu'une demande y tienne. */
const laBarre = async (b: BrasOuverts): Promise<number> => {
  await b.attendre(
    'un début de mesure',
    `(({ pas_morceau: p }) => p % 16 > 1 && p % 16 < 6)(${ETAT}.magasin.position)`,
  );
  return b.page(`(Math.floor(${ETAT}.magasin.position.pas_morceau / 16) + 1) * 16`);
};
/** À la barre, à ce que tarde la télémétrie près. */
const ALaBarre = (pas: number, barre: number): void => {
  expect(pas).toBeGreaterThanOrEqual(barre - 0.5);
  expect(pas).toBeLessThan(barre + 2);
};
const [DEMANDEE, ATTENDENT] = [`${ETAT}.atelier.demandee`, `${ETAT}.magasin.variations.attendent`];

describe('jouer', () => {
  it('une ligne, une case, l’une par-dessus l’autre : à la mesure, et rien au morceau', async () => {
    const b = await ouvrir('scenes-jouer', planche());
    const neuf = await morceau(b);
    await b.toucher('scène 2');
    await b.toucher('lecture');
    await noter(b);

    // Une ligne : la scène part à la barre qui vient, avec ses lettres.
    let barre = await laBarre(b);
    await b.toucher('scène 4');
    await b.attendre('DROP attend', `${DEMANDEE} === 3`);
    ALaBarre(await premier(b, 'd.scene === 3 && d.v[0] === 1'), barre);

    // Une case : ce bras seul. La basse, de A (DROP) à C (OUTRO) ; les autres ne bougent pas.
    barre = await laBarre(b);
    await b.toucher('case 6.2');
    await b.attendre('la basse attend', `${ATTENDENT}[1] === 2`);
    ALaBarre(await premier(b, 'd.scene === 3 && d.v[1] === 2'), barre);
    expect(await b.page(`${ETAT}.magasin.variations.jouent`)).toEqual([1, 2, 0, 0, 1, 0, 1, 0]);
    await b.image();
    await photo(b, 'case-ailleurs');

    // Redemandée, elle n'attend plus ; la ligne non plus.
    await laBarre(b);
    await b.toucher('case 1.1');
    await b.attendre('le kit attend', `${ATTENDENT}[4] === 2`);
    await b.toucher('case 1.1');
    await b.attendre('il n’attend plus', `${ATTENDENT}[4] === 255`);
    await b.toucher('scène 5');
    await b.attendre('PEAK attend', `${DEMANDEE} === 4`);
    await b.toucher('scène 5');
    await b.attendre('elle n’attend plus', `${DEMANDEE} === null`);
    // La même lettre, sur une autre ligne : l'attente change de case, elle ne s'annule pas.
    await laBarre(b);
    await b.toucher('case 1.1');
    await b.attendre('le kit attend', `${ATTENDENT}[4] === 2`);
    await b.toucher('case 6.1');
    await b.page('new Promise((ok) => setTimeout(ok, 150))');
    expect(await b.page(`${ATTENDENT}[4]`)).toBe(2);
    await b.toucher('case 6.1');
    await b.attendre('il n’attend plus', `${ATTENDENT}[4] === 255`);

    await b.page('window.dits.length = 0');
    // Une case, puis une ligne : la ligne l'emporte. Une ligne, puis une case : elles partent ensemble, la case l'emporte.
    barre = await laBarre(b);
    await b.toucher('case 5.2');
    await b.toucher('scène 2');
    await b.attendre('VERSE attend seule', `${DEMANDEE} === 1 && ${ATTENDENT}[1] === 255`);
    ALaBarre(await premier(b, 'd.scene === 1'), barre);
    await b.attendre('ce qu’elle dit', `${ETAT}.magasin.variations.jouent[1] === 2`);
    await b.page('window.dits.length = 0');
    barre = await laBarre(b);
    await b.toucher('scène 5');
    await b.toucher('case 4.2');
    await b.attendre('les deux attendent', `${DEMANDEE} === 4 && ${ATTENDENT}[1] === 0`);
    ALaBarre(await premier(b, 'd.scene === 4'), barre);
    await b.attendre('la case l’emporte', `${ETAT}.magasin.variations.jouent[1] === 0`);
    expect(await b.page(`${ETAT}.magasin.variations.jouent`)).toEqual([1, 0, 1, 0, 1, 1, 1, 0]);

    expect(await morceau(b)).toBe(neuf);
    expect((await b.cibles()).some((q) => q.nom === 'défaire')).toBe(false);

    // Garder : la scène dit désormais ce qu'on entend. Un « défaire » la rend.
    await b.toucher('KEEP');
    expect(await b.valeur({ tranche: 255, rang: 4, id: 'scene.variation_basse' })).toBe(1);
    expect(await b.valeur({ tranche: 255, rang: 4, id: 'scene.accords' })).toBe(1);
    expect((await b.cibles()).some((q) => q.nom === 'KEEP')).toBe(false);
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    await b.toucher('lecture');
    expect(plaintes(b)).toEqual([]);
  });

  it('un bras seul se tait, un bras que la scène tait entre : à la mesure, et on l’entend', async () => {
    const b = await ouvrir('scenes-seul', planche());
    const neuf = await morceau(b);
    const LEAD = 8;
    /** Ce que le moteur dit en sortir, le plus fort depuis qu'on le demande, pendant une mesure. */
    const niveau = (t: number): Promise<number> =>
      b.page(`(async () => { const { magasin } = ${ETAT}; let fort = -200, fin = false;
        const de = magasin.position.pas_morceau;
        const ouir = magasin.entendre((m) => {
          const n = m.type === 'niveaux' ? m.tranches[${t}] : m.type === 'niveaux_suite' ? m.tranches[${t} - 8] : undefined;
          if (n !== undefined) fort = Math.max(fort, n.crete_g, n.crete_d);
          if (m.type === 'position' && m.pas_morceau > de + 16) fin = true; });
        while (!fin) await new Promise((ok) => setTimeout(ok, 20));
        ouir(); return fort; })()`);
    await b.toucher('scène 2');
    await b.toucher('lecture');
    await noter(b);
    // VERSE tait le chant ; PEAK lui donne B. Il entre seul.
    let barre = await laBarre(b);
    await b.toucher('case 5.6');
    const attend = await b.attendre<{ quoi: number; mesure: number }>('il attend', `${ETAT}.atelier.caseEnAttente(${LEAD})`); // prettier-ignore
    expect(attend).toEqual({ quoi: 1, mesure: barre / 16 });
    ALaBarre(await premier(b, `d.jouent[${LEAD}] && d.v[5] === 1`), barre);
    // BREAK tait la batterie. Elle sort seule, et VERSE continue.
    barre = await laBarre(b);
    await b.toucher('case 3.1');
    expect(await b.attendre('elle attend', `${ETAT}.atelier.caseEnAttente(${BATTERIE})`)).toEqual({ quoi: 'rien', mesure: barre / 16 }); // prettier-ignore
    await b.image();
    await photo(b, 'se-tait');
    ALaBarre(await premier(b, `d.pas > ${barre - 1} && !d.jouent[${BATTERIE}]`), barre);
    expect(await b.page(`${ETAT}.atelier.quiJouent.filter(Boolean).length`)).toBe(5);
    await b.image();
    await photo(b, 'seul');
    // La mesure qui vient, pour que la queue de la batterie soit finie.
    await laBarre(b);
    const [chant, batterie] = [await niveau(LEAD), await niveau(BATTERIE)];
    expect(chant, `chant ${chant}, batterie ${batterie}`).toBeGreaterThan(-50);
    expect(batterie, `chant ${chant}, batterie ${batterie}`).toBeLessThan(-80);
    // Sa case dans la scène qu'on entend la rend.
    barre = await laBarre(b);
    await b.toucher('case 2.1');
    ALaBarre(await premier(b, `d.pas > ${barre - 1} && d.jouent[${BATTERIE}]`), barre);
    // Redemandée, elle s'annule.
    await laBarre(b);
    await b.toucher('case 3.1');
    await b.attendre('elle attend', `${ETAT}.atelier.caseEnAttente(${BATTERIE})?.quoi === 'rien'`);
    await b.toucher('case 3.1');
    await b.attendre('elle n’attend plus', `${ETAT}.atelier.caseEnAttente(${BATTERIE}) === null`);
    // Une scène attend ; la case de celle qu'on entend y garde ce bras : DROP tait le Pad, il reste.
    await b.page('window.dits.length = 0');
    barre = await laBarre(b);
    await b.toucher('scène 4');
    // Le moteur l'a entendue : touchée avant qu'il le dise, la case croirait que ce bras fait déjà ce qu'elle demande.
    await b.attendre('elle attend', `${DEMANDEE} === 3`);
    await b.toucher('case 2.4');
    ALaBarre(await premier(b, 'd.scene === 3'), barre);
    await b.attendre('le Pad reste', `${ETAT}.atelier.quiJouent[3] === true && ${ETAT}.magasin.variations.jouent[3] === 0`); // prettier-ignore
    expect(await morceau(b)).toBe(neuf);
    // KEEP l'écrit dans DROP.
    await b.toucher('KEEP');
    expect(await b.valeur({ tranche: 255, rang: 3, id: 'scene.melodie' })).toBe(1);
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
  });

  it('tourner le téléphone garde ce qui attend', async () => {
    const b = await ouvrir('scenes-tourner', planche());
    await b.toucher('scène 2');
    await b.toucher('lecture');
    await noter(b);
    const barre = await laBarre(b);
    await b.toucher('scène 5');
    await b.toucher('case 4.2');
    await b.tourner(true);
    await b.attendre('couché', 'window.spectacleOuvert !== undefined');
    await b.tourner(false);
    await b.attendre('debout', `${ETAT}?.ecran.images > 0`);
    ALaBarre(await premier(b, 'd.scene === 4'), barre);
    await b.attendre('la case aussi', `${ETAT}.magasin.variations.jouent[1] === 0`);
    expect(plaintes(b)).toEqual([]);
  });
});

describe('écrire', () => {
  it('la feuille d’une scène : une lettre, OFF, sa longueur, la doubler, l’ôter ; une de plus', async () => {
    const b = await ouvrir('scenes-ecrire', planche());
    const neuf = await morceau(b);
    const dit = (id: 'scene.basse' | 'scene.variation_basse' | 'scene.cycle', rang: number): Promise<number> =>
      b.valeur({ tranche: 255, rang, id });
    const nb = (): Promise<number> => b.valeur({ tranche: 255, rang: 0, id: 'morceau.nb_scenes' });
    // À l'arrêt, une case ouvre la feuille de sa scène.
    await b.toucher('case 3.2');
    await b.toucher('dit 2.D');
    expect([await dit('scene.basse', 2), await dit('scene.variation_basse', 2)]).toEqual([1, 4]);
    await b.toucher('dit 2.OFF');
    expect(await dit('scene.basse', 2)).toBe(0);
    await b.toucher('mesures');
    expect(await dit('scene.cycle', 2)).toBe(16);
    await b.glisser('mesures', 0, 30);
    expect(await dit('scene.cycle', 2)).toBeLessThan(16);
    await b.toucher('scène d’après');
    await b.toucher('dit 2.OFF');
    expect(await dit('scene.basse', 3)).toBe(0);
    await b.toucher('COPY');
    expect([await nb(), await dit('scene.basse', 4), await dit('scene.cycle', 4)]).toEqual([7, 0, 16]);
    await b.toucher('REMOVE');
    expect([await nb(), await dit('scene.basse', 4)]).toEqual([6, 1]);
    await b.toucher('une scène de plus');
    expect(await nb()).toBe(7);
    // D, OFF, la longueur deux fois, OFF, doubler, ôter, ajouter.
    for (let i = 0; i < 8; i++) await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect((await b.cibles()).some((q) => q.nom === 'défaire')).toBe(false);
    expect(plaintes(b)).toEqual([]);
  });

  it('la nommer, la déplacer, son énergie, quand part une scène : un geste, un « défaire »', async () => {
    const b = await ouvrir('scenes-regler', planche());
    const neuf = await morceau(b);
    const noms = (): Promise<string[]> => b.page(`${ETAT}.atelier.projet.morceau.scenes.slice(0, 6).map((s) => s.nom)`);
    await b.tenir('scène 2');
    await b.toucher('nommer la scène');
    await b.commande('Input.insertText', { text: 'Rain' });
    for (const type of ['keyDown', 'keyUp'])
      await b.commande('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await b.image();
    expect(await noms()).toEqual(['Intro', 'Rain', 'Break', 'Drop', 'Peak', 'Outro']);
    // Deux places plus loin : elle emmène ses lettres, et la feuille la suit.
    await b.glisser('réglage place', 60);
    const la = (await noms()).indexOf('Rain');
    expect(la).toBeGreaterThan(1);
    expect(await b.valeur({ tranche: 255, rang: la, id: 'scene.variation_basse' })).toBe(3);
    await b.toucher('dit 2.D');
    expect(await b.valeur({ tranche: 255, rang: la, id: 'scene.variation_basse' })).toBe(4);
    await b.glisser('réglage scene.energie', 50);
    expect(await b.valeur({ tranche: 255, rang: la, id: 'scene.energie' })).toBeGreaterThan(3);
    await b.glisser('réglage morceau.depart', 40);
    expect(await b.valeur({ tranche: 255, rang: 0, id: 'morceau.depart' })).toBeGreaterThan(0);
    for (let i = 0; i < 5; i++) await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
  });

  it('LOOP reste sur la scène qui joue ; éteint, le morceau continue ; une scène lancée passe devant', async () => {
    const b = await ouvrir('scenes-loop', planche(2));
    await noter(b);
    await b.toucher('LOOP');
    await b.toucher('lecture');
    const senties = b.vibrations();
    // Deux mesures par scène : sans LOOP, on serait à la troisième.
    await b.attendre('cinq mesures', `${ETAT}.magasin.position?.pas_morceau > 82`);
    expect(await b.page(`[...new Set(window.dits.map((d) => d.scene))]`)).toEqual([0]);
    // Personne n'a rien demandé : la scène qui repart ne se sent pas.
    expect(b.vibrations()).toBe(senties);
    await b.toucher('scène 5');
    await b.attendre('PEAK joue', `window.dits.at(-1).scene === 4`);
    await b.page('window.dits.length = 0');
    await b.page('new Promise((ok) => setTimeout(ok, 6000))');
    expect(await b.page(`[...new Set(window.dits.map((d) => d.scene))]`)).toEqual([4]);
    await b.toucher('LOOP');
    await b.attendre('la suivante', `window.dits.at(-1).scene === 5`);
    expect(plaintes(b)).toEqual([]);
  });

  it('LOOP allumé tient, le téléphone couché puis relevé ; l’app derrière, puis devant', async () => {
    const b = await ouvrir('scenes-loop-tourne', planche(1));
    await noter(b);
    await b.toucher('LOOP');
    await b.toucher('lecture');
    await b.attendre('un tour', `${ETAT}.magasin.position?.pas_morceau > 20`);
    const tour = `new Promise((ok) => setTimeout(ok, 4500))`;
    await b.tourner(true);
    await b.attendre('le spectacle', 'window.spectacleOuvert !== undefined');
    await b.page(tour);
    // Ce que fait le système quand on quitte l'app : derrière, puis devant, et debout.
    await b.vie('derriere');
    await b.page(tour);
    await b.vie('devant');
    await b.tourner(false);
    await b.attendre('les bras', `${ETAT} !== undefined`);
    await b.page(tour);
    expect(await b.page(`[...new Set(window.dits.map((d) => d.scene))]`)).toEqual([0]);
    await b.toucher('LOOP');
    await b.attendre('la suivante', `window.dits.at(-1).scene === 1`);
    expect(plaintes(b)).toEqual([]);
  });

  it('en jouant, ce qu’on écrit dans la scène qu’on entend s’entend, même sous une lettre lancée', async () => {
    const b = await ouvrir('scenes-ecrire-en-jouant', planche());
    await b.toucher('scène 4');
    await b.toucher('lecture');
    // À l'arrêt déjà, le moteur dit les lettres de la scène d'où il partira : c'est la lecture qu'on attend.
    await b.attendre('elle joue', `${ETAT}.atelier.joue && ${ETAT}.magasin.variations?.jouent[4] === 1`);
    await b.toucher('case 6.2');
    await b.attendre('la basse joue C', `${ETAT}.magasin.variations.jouent[1] === 2`);
    await b.tenir('scène 4');
    await b.toucher('dit 2.D');
    await b.attendre('elle joue D', `${ETAT}.magasin.variations.jouent[1] === 3`);
    expect(await b.page(`${ATTENDENT}[1]`)).toBe(255);
    expect(plaintes(b)).toEqual([]);
  });
});

describe('seize scènes', () => {
  for (const nom of ['pro', 'petit'] as const)
    it(`on les feuillette ; leur tempo, leur son à elles, leurs huit lettres, à ${IPHONES[nom].l} × ${IPHONES[nom].h}`, async () => {
      const b = await ouvrir(`scenes-seize-${nom}`, planche(null, 16), IPHONES[nom], 3);
      const neuf = await morceau(b);
      const noms = async (): Promise<string[]> => (await b.cibles()).map((q) => q.nom);
      expect(await noms()).toContain('scène 1');
      expect(await b.petites()).toEqual(expect.not.arrayContaining(['scène 1', 'les autres scènes']));
      await b.toucher('les autres scènes');
      expect(await noms()).not.toContain('scène 1');
      await b.glisser('case 9.1', 0, 80);
      for (let i = 0; i < 4 && !(await noms()).includes('scène 1'); i++) await b.toucher('les autres scènes');
      for (let i = 0; i < 4 && !(await noms()).includes('scène 10'); i++) await b.toucher('les autres scènes');
      await b.tenir('scène 10');
      const dit = (id: 'scene.variation_basse' | 'scene.tempo'): Promise<number> =>
        b.valeur({ tranche: 255, rang: 9, id });
      await b.toucher('E–H');
      await b.toucher('dit 2.F');
      expect(await dit('scene.variation_basse')).toBe(6);
      await b.glisser('réglage scene.tempo', 90);
      expect(await dit('scene.tempo')).toBeGreaterThanOrEqual(40);
      await photo(b, `feuille-seize-${nom}`);
      expect(await b.hors()).toEqual([]);

      // Son son : ce qu'on tourne ici n'est qu'à elle.
      const basse = await b.valeur({ tranche: BASSE, rang: 0, id: 'filtre1.coupure' });
      const retenu = (): Promise<number | null> =>
        b.page(`${ETAT}.atelier.projet.morceau.scenes[9].sons?.[${BASSE}]?.['filtre1.coupure'] ?? null`);
      await b.toucher('SOUND');
      await b.toucher('bras 2');
      await b.toucher('groupe filtre');
      await b.glisser('réglage filtre1.coupure@0', -60);
      expect(await retenu()).not.toBeNull();
      expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'filtre1.coupure' })).toBe(basse);
      await photo(b, `scene-son-${nom}`);
      expect(await b.hors()).toEqual([]);
      expect(await b.petites()).toEqual([]);
      await b.toucher('GIVE BACK');
      expect(await retenu()).toBeNull();
      await b.toucher('défaire');
      expect(await retenu()).not.toBeNull();
      await b.toucher('DONE');
      await b.toucher('DONE');
      for (let i = 0; i < 4 && !(await noms()).includes('scène 10'); i++) await b.toucher('les autres scènes');
      await photo(b, `page-seize-${nom}`);
      for (let i = 0; i < 6 && (await noms()).includes('défaire'); i++) await b.toucher('défaire');
      expect(await morceau(b)).toBe(neuf);
      expect(plaintes(b)).toEqual([]);
    });
});

describe('des gestes au hasard', () => {
  for (const [i, nom] of (['pro', 'petit'] as const).entries())
    it(`4 000 sur SCENES, en jouant, à ${IPHONES[nom].l} × ${IPHONES[nom].h}`, async () => {
      const { h, bas } = IPHONES[nom];
      const b = await ouvrirLesBras(`scenes-hasard-${nom}`, IPHONES[nom], { finesse: 1, projet: planche(2, 16) });
      const r = await b.page<Bilan>(
        hasard(Number(process.env['BRAS_GRAINE'] ?? 11) + i, 4000, h - bas, 'scenes', true),
      );
      expect(r.erreurs).toEqual([]);
      expect(r.dehors).toEqual([]);
      expect([r.n, r.moteur]).toEqual([4000, 'pret']);
    });
});

describe('à l’œil', () => {
  for (const nom of ['pro', 'petit'] as const)
    it(`les planches, à ${IPHONES[nom].l} × ${IPHONES[nom].h}`, async () => {
      const b = await ouvrir(`scenes-photos-${nom}`, planche(), IPHONES[nom], 3);
      expect(await b.page(`${ETAT}.atelier.places`)).toEqual([...TRANCHES]);
      await photo(b, `arret-${nom}`);
      await b.toucher('scène 2');
      await b.toucher('lecture');
      await b.attendre('la première mesure', `${ETAT}.battement.direct.pas % 16 > 2`);
      await b.toucher('scène 4');
      await b.toucher('case 5.2');
      await b.attendre('elles attendent', `${ETAT}.atelier.demandee === 3 && ${ETAT}.magasin.variations.attendent[1] === 1`); // prettier-ignore
      await b.image();
      await photo(b, `${nom}`);
      expect(await b.hors()).toEqual([]);
      await b.tenir('scène 2');
      await photo(b, `feuille-${nom}`);
      expect(await b.hors()).toEqual([]);
      expect(await b.petites()).toEqual([]);
      expect(plaintes(b)).toEqual([]);
      const plein = await ouvrir(`scenes-plein-${nom}`, planche(null, 8), IPHONES[nom], 3);
      await photo(plein, `plein-${nom}`);
      expect(await plein.hors()).toEqual([]);
    });
});

describe('plus vite que le moteur ne répond', () => {
  /** Ces cibles l'une après l'autre dans la page, à cet écart en ms : deux pouces, ou un pad et un doigt. */
  const vite = (b: BrasOuverts, noms: readonly string[], ecart: number): Promise<unknown> =>
    b.page(`(async () => { const { ecran } = ${ETAT};
      for (const [i, nom] of ${JSON.stringify(noms)}.entries()) {
        if (i > 0 && ${ecart} > 0) await new Promise((ok) => setTimeout(ok, ${ecart}));
        const q = ecran.cibles.find((c) => c.nom === nom), [x, y] = [q.x + q.l / 2, q.y + q.h / 2];
        ecran.doigts.poser(1, x, y); ecran.doigts.lever(1); } })()`);

  it('arrêter puis relancer : elle joue', async () => {
    const b = await ouvrir('scenes-vite-lire', planche());
    await b.toucher('lecture');
    await b.attendre('elle joue', `${ETAT}.magasin.position?.lecture === 1`);
    for (const ecart of [0, 10, 20, 40, 60])
      for (let i = 0; i < 4; i++) {
        await vite(b, ['lecture', 'lecture'], ecart);
        await b.page('new Promise((ok) => setTimeout(ok, 350))');
        expect(await b.page(`${ETAT}.magasin.position.lecture`), `à ${ecart} ms`).toBe(1);
      }
    // Trois fois, elle s'arrête.
    await vite(b, ['lecture', 'lecture', 'lecture'], 15);
    await b.attendre('arrêtée', `${ETAT}.magasin.position.lecture === 0`);
    expect(plaintes(b)).toEqual([]);
  });

  it('une scène, puis une case : le bras garde la sienne ; la scène deux fois n’attend plus', async () => {
    const b = await ouvrir('scenes-vite-case', planche(2));
    await b.toucher('scène 2');
    await b.toucher('lecture');
    await b.attendre('elle joue', `${ETAT}.magasin.position?.lecture === 1 && ${ETAT}.magasin.jouent !== null`);
    // DROP tait le Pad ; la case de VERSE, touchée du même élan, l'y garde.
    await vite(b, ['scène 4', 'case 2.4'], 0);
    await b.attendre('DROP', `${ETAT}.magasin.position.scene === 3`, 30_000);
    // (Ce qui joue se dit un instant après la scène : trop tôt, on lirait encore VERSE.)
    await b.page('new Promise((ok) => setTimeout(ok, 500))');
    expect(await b.page(`[${ETAT}.magasin.position.scene, ${ETAT}.atelier.quiJouent[3]]`)).toEqual([3, true]);
    await vite(b, ['scène 5', 'scène 5'], 10);
    await b.page('new Promise((ok) => setTimeout(ok, 400))');
    expect(await b.page(`${ETAT}.atelier.demandee`)).toBe(null);
    expect(plaintes(b)).toEqual([]);
  });
});
