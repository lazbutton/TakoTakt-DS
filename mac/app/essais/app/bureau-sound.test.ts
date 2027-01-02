// Tout le son (S620), à la place des notes de COMPOSE (S825), devant le vrai moteur, sous une vraie souris : aller d'une étape à l'autre ; choisir un effet, le ranger, le
// changer, l'éteindre, l'ôter, chaque geste un seul « défaire », et ce qui le visait le suit ; les fûts d'un kit ; les
// effets à côté des notes ; des gestes au hasard ; ce que coûte une image. Les photos : mac/build/bureau-photos/sound-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { reglage, type IdReglage } from '../../src/gen/registre';
import { ICI, ouvrirLeBureau, SUR_LE_MOT, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { chopDuFichier, sonDuFichier } from '../../src/interface/bras/fichiers/loi';
import { chargerSon, PAS_PAR_VARIATION, prendreUnFut, versBase64, type Projet } from '../../src/modele';
import { MENU } from '../../src/interface/textes/compose-aide';
import { DEUX_SINUS } from './bras-sinus';
import { BUILD, enTrames, s } from './parcours';
import { MESURER } from './vitesse';

/** Le bord d’une section, sur la carte, se tire : plus étroit que 24 points à dessein. */
const BORD = /^bord \d+$/;

const PHOTOS = join(BUILD, '..', 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  // Le fondu d'une page à l'autre fini, et la souris ailleurs.
  await b.souris('mouseMoved', 4, 4, { button: 'none' });
  await new Promise((ok) => setTimeout(ok, 220));
  await b.image();
  copyFileSync(await b.photo(`sound-${nom}`), join(PHOTOS, `sound-${nom}.png`));
};
afterEach(toutFermer);

const A = `${ICI}.atelier`;
const SON = `${ICI}.son`;
const [BASSE, KIT] = [1, 4];
const pistes = (b: BureauOuvert): Promise<string> =>
  b.app.page(`JSON.stringify(${A}.projet.pistes, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)`);
const croix = (b: BureauOuvert): Promise<string | null> => b.app.page(`${ICI}.bureau.croix`);
const etape = (b: BureauOuvert): Promise<string> => b.app.page(`${SON}.etape`);
/** Ses effets, dans l'ordre de l'écran. */
const effets = (b: BureauOuvert, tranche = BASSE): Promise<string[]> =>
  b.app.page(`${A}.projet.pistes[${tranche}].effets.filter((e) => e).map((e) => e.sorte)`);
const noms = async (b: BureauOuvert): Promise<string[]> => (await b.cibles()).map((q) => q.nom);
const cadres = (b: BureauOuvert): Promise<number> =>
  b.app.page(`(() => { const e = ${ICI}.ecran; e.rangees = ''; e.image(); return e.toile.cadres; })()`);
/** Tout le son, à la place des notes de COMPOSE. */
const versLeSon = async (b: BureauOuvert): Promise<void> => {
  await b.app.page(`(${ICI}.bureau.aller('compose'), ${ICI}.son.ouvrir())`);
  await b.image();
};
/** Les notes revenues, par le mot au bout de la chaîne. */
const auxNotes = (b: BureauOuvert): Promise<void> => b.cliquer('rendre les notes');
/** Dans tout le son, sur ce bras, sans aucun effet. */
async function dansSound(b: BureauOuvert, tranche: number): Promise<void> {
  await b.app.page(`(() => { const a = ${A}; ${ICI}.bureau.choisir(${tranche});
    a.projet.pistes[${tranche}].effets.forEach((e, i) => e && a.faire({ op: 'poser_effet', tranche: ${tranche}, emplacement: i, effet: null })); })()`);
  await versLeSon(b);
}

describe('la chaîne', () => {
  it('les étapes et leurs pages ; il y a toujours un réglage choisi, et un seul cadre', async () => {
    const b = await ouvrirLeBureau('sound-etapes');
    await dansSound(b, BASSE);
    const tout = await pistes(b);
    for (const [e, pages] of [
      ['filtre', 2],
      ['env', 3],
      ['lfo', 4],
      ['osc', 4],
    ] as const)
      // prettier-ignore
      for (let k = 1; k <= pages; k++) {
        await b.cliquer(`étape ${e}`);
        await b.cliquer(`page ${k}`);
        expect([await etape(b), await croix(b), await cadres(b)], `${e} ${k}`).toEqual([e, expect.any(String), 1]);
        const lignes = (await noms(b)).filter((n) => n.startsWith('réglage '));
        expect(lignes.length, `${e} ${k}`).toBeGreaterThan(4);
        expect(lignes).toContain(`réglage ${await croix(b)}`);
        expect([await b.hors(), await b.petites(BORD)], `${e} ${k}`).toEqual([[], []]);
      }
    // Regarder n'a rien écrit. Les flèches passent d'une étape à l'autre.
    expect(await pistes(b)).toBe(tout);
    await b.frapper('ArrowRight');
    expect(await etape(b)).toBe('filtre');
    await b.frapper('ArrowLeft');
    expect(await etape(b)).toBe('osc');
    expect(await b.plaintes()).toEqual([]);
  });

  it('un effet se choisit, se range, se change, s’éteint, s’ôte : un « défaire » chacun, et son LFO le suit', async () => {
    const b = await ouvrirLeBureau('sound-effets');
    await dansSound(b, BASSE);
    for (const sorte of ['distorsion', 'echo', 'chorus']) {
      const avant = await pistes(b);
      await b.cliquer('un effet de plus');
      await b.cliquer(`prendre ${sorte}`);
      const apres = await pistes(b);
      await b.cliquer('défaire');
      expect(await pistes(b)).toBe(avant);
      await b.cliquer('refaire');
      expect(await pistes(b)).toBe(apres);
      await b.cliquer(`étape fx${(await effets(b)).length - 1}`);
    }
    expect(await effets(b)).toEqual(['distorsion', 'echo', 'chorus']);
    // Un nouveau se pose juste après celui où l'on est. Le nom se tape, Entrée prend.
    await b.cliquer('étape fx0');
    await b.cliquer('un effet de plus');
    for (const lettre of 'bit') await b.frapper(lettre);
    await b.image();
    expect((await noms(b)).filter((n) => n.startsWith('prendre '))).toEqual(['prendre bits']);
    await b.frapper('Enter');
    await b.image();
    expect([await effets(b), await etape(b)]).toEqual([['distorsion', 'bits', 'echo', 'chorus'], 'fx1']);

    // Un LFO mène l'écho ; on le tire en tête, en jouant.
    const cible = `${A}.projet.pistes[${BASSE}].son.fils[30].cible`;
    await b.app.page(`${A}.faire({ op: 'poser_fil', tranche: ${BASSE}, rang: 30, fil: { source: 'lfo1', cible: 'echo.retour@2', reglages: { 'fil.quantite': 40 } } })`); // prettier-ignore
    await b.cliquer('lecture');
    await b.cliquer('étape fx2');
    await b.cliquer('réglage echo.retour@2');
    const avant = await pistes(b);
    const [de, vers] = [await b.ou('étape fx2'), await b.ou('étape fx0')];
    await b.tirer('étape fx2', vers.mx - de.mx, 0);
    expect([await effets(b), await etape(b), await croix(b)]).toEqual([['echo', 'distorsion', 'bits', 'chorus'], 'fx0', 'echo.retour@0']); // prettier-ignore
    expect(await b.app.page(cible)).toBe('echo.retour');
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(avant);

    // SWAP le change à sa place ; TURN OFF, puis un double clic, l'éteignent et le rallument ; REMOVE l'ôte.
    await b.cliquer('étape fx1');
    await b.cliquer('changer');
    await b.cliquer('prendre reverbe');
    expect(await effets(b)).toEqual(['distorsion', 'reverbe', 'echo', 'chorus']);
    const actif = { tranche: BASSE, rang: 1, id: 'emplacement.actif' } as const;
    await b.cliquer('allumer');
    expect(await b.valeur(actif)).toBe(0);
    await b.cliquer('étape fx1', { fois: 2 });
    expect(await b.valeur(actif)).toBe(1);
    await b.cliquer('ôter');
    expect([await effets(b), await etape(b)]).toEqual([['distorsion', 'echo', 'chorus'], 'fx0']);
    expect(await b.app.page(cible)).toBe('echo.retour@2');
    // CANCEL et Échap ne changent rien ; un autre bras referme le choix.
    const ici = await pistes(b);
    await b.cliquer('un effet de plus');
    await b.cliquer('CANCEL');
    await b.cliquer('un effet de plus');
    await b.frapper('Escape');
    await b.cliquer('un effet de plus');
    await b.cliquer('ligne 5');
    expect([await b.app.page(`${SON}.choix`), await etape(b), await pistes(b)]).toEqual([null, 'fut', ici]);
    expect(await b.plaintes()).toEqual([]);
  });

  it('huit effets : la chaîne est pleine, + s’en va, tout se touche encore', async () => {
    const b = await ouvrirLeBureau('sound-huit', TAILLES.petite);
    await dansSound(b, BASSE);
    for (const sorte of ['egaliseur', 'bits', 'pli', 'echo', 'reverbe', 'chorus', 'phaser', 'limiteur']) {
      await b.cliquer('un effet de plus');
      await b.cliquer(`prendre ${sorte}`);
    }
    expect(await noms(b)).not.toContain('un effet de plus');
    expect([await b.hors(), await b.petites(BORD)]).toEqual([[], []]);
    await photo(b, 'petite-huit');
    await auxNotes(b);
    expect(await noms(b)).not.toContain('un effet de plus');
    expect([await b.hors(), await b.petites(BORD)]).toEqual([[], []]);
    await photo(b, 'petite-huit-compo');
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('un kit', () => {
  it('ses huit fûts se choisissent, le même réglage suit ; son niveau et sa place', async () => {
    const b = await ouvrirLeBureau('sound-kit');
    await dansSound(b, KIT);
    expect(await etape(b)).toBe('fut');
    await b.cliquer('réglage fut_huit.declin@0');
    for (const [f, nom] of [
      [3, 'Open'],
      [1, 'Snare'],
      [7, 'Ride'],
    ] as const) {
      // prettier-ignore
      await b.cliquer(`fût ${nom}`);
      expect([await b.app.page(`${ICI}.futs.choisi`), await croix(b)]).toEqual([f, `fut_huit.declin@${f}`]);
      const tout = await pistes(b);
      await b.tirer(`réglage fut_huit.declin@${f}`, -40, 0);
      expect(await pistes(b)).not.toBe(tout);
      await b.cliquer('défaire');
      expect(await pistes(b)).toBe(tout);
    }
    const niveau = (await noms(b)).find((n) => /^réglage fut.*volume@7$/.test(n)) ?? '';
    const tout = await pistes(b);
    await b.tirer(niveau, -40, 0);
    expect(await pistes(b)).not.toBe(tout);
    await b.cliquer('défaire');
    await b.cliquer('étape kit');
    await b.tirer('réglage macro.valeur@5', -40, 0);
    expect(await pistes(b)).not.toBe(tout);
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
    expect([await b.hors(), await b.petites(BORD), await b.plaintes()]).toEqual([[], [], []]);
  });
});

describe('le jeu d’un fût, et RUMBLE', () => {
  it('sept pas contre onze à deux fûts, LATE, CHOKE, les quatre de RUMBLE, dans la petite fenêtre', async () => {
    const b = await ouvrirLeBureau('sound-jeu-du-fut', TAILLES.petite);
    await dansSound(b, KIT);
    const tout = await pistes(b);
    const de = (rang: number, id: IdReglage): Promise<number> => b.valeur({ tranche: KIT, rang, id });
    for (const [f, nom, pas] of [
      [0, 'Kick', 7],
      [2, 'Hat', 11],
    ] as const) {
      await b.cliquer(`fût ${nom}`);
      const loops = `réglage fut_jeu.longueur@${f}`;
      for (let i = 0; i < 12 && (await de(f, 'fut_jeu.longueur')) !== pas; i++) {
        const ecart = pas - (await de(f, 'fut_jeu.longueur'));
        await b.tirer(loops, Math.sign(ecart) * (3 + 4 * Math.abs(ecart)), 0);
      }
      await photo(b, `loops-${nom}`);
    }
    expect([await de(0, 'fut_jeu.longueur'), await de(2, 'fut_jeu.longueur')]).toEqual([7, 11]);
    await b.tirer('réglage fut_jeu.decalage@2', 40, 0);
    expect(await de(2, 'fut_jeu.decalage')).toBeGreaterThan(0);
    const groupe = await de(2, 'fut.groupe');
    await b.tirer('réglage fut.groupe@2', groupe === 0 ? 60 : -60, 0);
    expect(await de(2, 'fut.groupe')).not.toBe(groupe);
    await photo(b, 'late-choke');
    expect([await b.hors(), await b.petites(BORD)]).toEqual([[], []]);

    await b.cliquer('étape kit');
    await photo(b, 'rumble-muet');
    await b.tirer('réglage grondement.quantite@0', 60, 0);
    for (const nom of ['coupure', 'duree', 'creux'] as const) {
      const avant = await de(0, `grondement.${nom}`);
      await b.tirer(`réglage grondement.${nom}@0`, -30, 0);
      expect(await de(0, `grondement.${nom}`), nom).toBeLessThan(avant);
    }
    await photo(b, 'rumble');
    // Deux clics le rendent à son départ.
    await b.cliquer('réglage grondement.creux@0', { ...SUR_LE_MOT, fois: 2 });
    expect(await de(0, 'grondement.creux')).toBe(100);
    expect([await b.hors(), await b.petites(BORD), await b.plaintes()]).toEqual([[], [], []]);
    // Tout défaire rend le kit tel qu'on l'a trouvé.
    for (let i = 0; i < 60 && (await pistes(b)) !== tout; i++) await b.app.page(`${A}.annuler()`);
    expect(await pistes(b)).toBe(tout);
  });

  it('RATE d’un LFO calé : ses dix-neuf divisions, un clic chacune ; les deux côtés de l’écho', async () => {
    const b = await ouvrirLeBureau('sound-rate', TAILLES.petite);
    await dansSound(b, BASSE);
    await b.cliquer('étape lfo');
    await b.cliquer('page 1');
    const a = { tranche: BASSE, rang: 0, id: 'lfo1.synchro' } as const;
    await b.app.page(`${A}.regler(${s(a)}, 1)`);
    await b.image();
    const { choix } = reglage('lfo1.division');
    const lues = new Set<string>();
    await b.cliquer('réglage lfo1.division@0');
    for (let i = 0; i < choix.length; i++) {
      await b.cliquer('réglage lfo1.division@0');
      const ici = choix[await b.valeur({ ...a, id: 'lfo1.division' })] ?? '';
      lues.add(ici);
      if (['16 bars', '5/16', '1/8 T'].includes(ici)) await photo(b, `rate-${ici.replace(/\W/g, '-')}`);
    }
    expect([...lues].toSorted()).toEqual([...choix].toSorted());
    await b.cliquer('un effet de plus');
    await b.cliquer('prendre echo');
    await b.cliquer('étape fx0');
    await b.cliquer('réglage echo.droite@0');
    await b.cliquer('réglage echo.droite@0');
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'echo.droite' })).toBe(1);
    await b.tirer('réglage echo.ecart@0', 40, 0);
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'echo.ecart' })).toBeGreaterThan(0);
    await photo(b, 'echo-deux-cotes');
    expect([await b.hors(), await b.petites(BORD), await b.plaintes()]).toEqual([[], [], []]);
  });
});

describe('les couches d’un fût, et TUNE TO KEY', () => {
  it('un kick de la DS, couche par couche, dans la petite fenêtre ; « défaire » le rend tel quel', async () => {
    const b = await ouvrirLeBureau('sound-couches', TAILLES.petite);
    await dansSound(b, KIT);
    await b.cliquer('fût Kick');
    const tout = await pistes(b);
    const de = (id: IdReglage): Promise<number> => b.valeur({ tranche: KIT, rang: 0, id });
    expect(await de('fut.couches')).toBe(0);
    // Par page : ce qui monte sa couche, puis un autre de ses réglages. Un « défaire » par geste.
    const gestes: [page: number, nom: string, id: IdReglage, d: number][] = [
      [2, 'body', 'fut_corps.chute', -25],
      [2, 'body', 'fut_corps.declin', 30],
      [3, 'snap', 'fut_claque.niveau', 40],
      [3, 'snap', 'fut_claque.hauteur', -20],
      [4, 'noise', 'fut_bruit.niveau', 35],
      [4, 'noise', 'fut_bruit.coupure', 20],
      [5, 'color', 'fut_couleur.saturation', 30],
      [5, 'color', 'fut_couleur.graves', 20],
    ];
    const etats = [tout];
    for (const [page, nom, id, d] of gestes) {
      await b.cliquer(`page ${page}`);
      if (/niveau|chute|saturation/.test(id)) await photo(b, `couches-${nom}-avant`);
      const avant = await de(id);
      await b.tirer(`réglage ${id}@0`, d, 0);
      expect(Math.sign((await de(id)) - avant), id).toBe(id === 'fut_corps.chute' || d > 0 ? Math.sign(d) : -1);
      etats.push(await pistes(b));
      await photo(b, `couches-${nom}`);
      expect([await b.hors(), await b.petites(BORD)], nom).toEqual([[], []]);
    }
    expect(await de('fut.couches')).toBe(1);
    // Un double clic rend ce que le son avait.
    await b.cliquer('page 2');
    await b.cliquer('réglage fut_corps.declin@0', { ...SUR_LE_MOT, fois: 2 });
    expect(await de('fut_corps.declin')).toBeCloseTo(285, 0);
    await b.cliquer('défaire');
    for (const etat of etats.toReversed()) {
      expect(await pistes(b)).toBe(etat);
      if (etat !== tout) await b.cliquer('défaire');
    }
    expect(await b.plaintes()).toEqual([]);
  });

  it('TUNE TO KEY : en fa, 43,65 Hz, d’un clic et d’un « défaire » ; éteint pour un charley', async () => {
    const b = await ouvrirLeBureau('sound-accorder', TAILLES.petite);
    await dansSound(b, KIT);
    await b.app.page(`${A}.regler({ tranche: 255, rang: 0, id: 'morceau.tonique' }, 5)`);
    await b.cliquer('fût Kick');
    await b.cliquer('page 2');
    const tout = await pistes(b);
    await photo(b, 'accorder-avant');
    await b.cliquer('accorder au morceau');
    expect(await b.valeur({ tranche: KIT, rang: 0, id: 'fut_corps.accord' })).toBeCloseTo(43.654, 2);
    await photo(b, 'accorder');
    expect([await b.hors(), await b.petites(BORD)]).toEqual([[], []]);
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
    await b.cliquer('fût Hat');
    expect(await noms(b)).not.toContain('accorder au morceau');
    await photo(b, 'accorder-charley');
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('un fût qui joue un fichier (S724)', () => {
  it('START, END, WAY dans la petite fenêtre : ils se règlent à la souris, un « défaire » chacun', async () => {
    const b = await ouvrirLeBureau('sound-coupes', TAILLES.petite);
    await dansSound(b, KIT);
    await b.cliquer('fût Snare');
    const octets = new Uint8Array(44_100);
    for (let i = 0; i < 22_050; i++) octets[2 * i + 1] = (Math.sin(i / 9) * 100 * (1 - i / 22_050)) & 255;
    const op = prendreUnFut(await b.app.page<Projet>(`${A}.projet`), KIT, 1, {
      nom: 'clac',
      sorte: 'sample',
      de: '',
      reglages: { 'fut.couches': 1, 'fut_echantillon.actif': 1 },
      echantillon: { nom: 'clac', frequence: 44_100, canaux: 1, octets: versBase64(octets) },
    });
    await b.app.page(`${A}.faire(${JSON.stringify(op)})`);
    await b.image();
    // Ses coupes ont leur page, la dernière.
    await b.cliquer('page 6');
    const tout = await pistes(b);
    const v = (id: string): Promise<number> =>
      b.app.page(`${A}.valeur({ tranche: ${KIT}, rang: 1, id: 'fut_echantillon.${id}' })`);
    await b.tirer('réglage fut_echantillon.debut@1', 30, 0);
    await photo(b, 'coupes');
    expect(await v('debut')).toBeGreaterThan(0);
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
    await b.tirer('réglage fut_echantillon.fin@1', -30, 0);
    expect(await v('fin')).toBeLessThan(100);
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
    expect([await b.hors(), await b.petites(BORD), await b.plaintes()]).toEqual([[], [], []]);
  });
});

describe('un fichier lu par grains (S751)', () => {
  it('READ, puis PLACE dans la petite fenêtre, à la souris ; un « défaire » chacun', async () => {
    const b = await ouvrirLeBureau('sound-grains', TAILLES.petite);
    await dansSound(b, BASSE);
    const F = 44_100;
    const v = Float32Array.from(
      { length: F },
      (_, i) => 0.6 * Math.sin((2 * Math.PI * 220 * i) / F) * Math.exp(-i / F),
    );
    const { son } = sonDuFichier({ frequence: F, voies: [v] }, 'La', 'basse');
    const p = await b.app.page<Projet>(`${A}.projet`);
    await b.app.page(`${A}.faire(${JSON.stringify(chargerSon(p, BASSE, 'fichiers/Samples/La.wav', son))})`);
    await b.image();
    await b.cliquer('étape osc');
    await b.cliquer('page 5');
    const tout = await pistes(b);
    const dit = (id: string): Promise<number> => b.app.page(`${A}.valeur({ tranche: ${BASSE}, rang: 0, id: '${id}' })`);
    await b.tirer('réglage nuage.lecture@0', 60, 0);
    expect(await dit('nuage.lecture')).toBe(1);
    const enGrains = await pistes(b);
    await b.tirer('réglage nuage.place@0', 30, 0);
    expect(await dit('nuage.place')).toBeGreaterThan(5);
    await photo(b, 'grains');
    expect([await b.hors(), await b.petites(BORD), await b.plaintes()]).toEqual([[], [], []]);
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(enGrains);
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
  });
});

describe('ce que le Lab tire d’un fichier (S752)', () => {
  it('MAKE, puis PLUCK, TALK, PAD ou TAPE : un sample de plus, les effets restent ; un seul « défaire »', async () => {
    const b = await ouvrirLeBureau('sound-faire', TAILLES.petite);
    await dansSound(b, BASSE);
    const F = 44_100;
    const v = Float32Array.from(
      { length: 2 * F },
      (_, i) => 0.6 * Math.sin((2 * Math.PI * 220 * i) / F) * Math.min(1, i / 400) * Math.exp(-i / F),
    );
    const { son } = sonDuFichier({ frequence: F, voies: [v] }, 'La', 'basse');
    const p = await b.app.page<Projet>(`${A}.projet`);
    await b.app.page(`${A}.faire(${JSON.stringify(chargerSon(p, BASSE, 'fichiers/Samples/La.wav', son))})`);
    await b.image();
    await b.cliquer('un effet de plus');
    await b.cliquer('prendre chorus');
    await b.cliquer('étape osc');
    const [tout, avant] = [await pistes(b), await effets(b)];
    expect(avant).toContain('chorus');
    const piste = `${A}.projet.pistes[${BASSE}]`;
    for (const type of ['pluck', 'talk', 'pad', 'tape']) {
      await b.cliquer(`faire ${type}`);
      await b.attendre(type, `${piste}.son.sample.nom === 'La ${type}'`, 30_000);
      expect([await b.app.page(`${piste}.son.origine`), await effets(b)]).toEqual([`lab/${type}`, avant]);
      await b.image();
      if (type === 'pluck') await photo(b, 'fait-pluck');
      expect([await b.hors(), await b.petites(BORD), await b.plaintes()]).toEqual([[], [], []]);
      await b.cliquer('défaire');
      expect(await pistes(b)).toBe(tout);
    }
    await photo(b, 'faire');
  });
});

describe('un son découpé sur l’iPhone (S725)', () => {
  it('le Mac l’ouvre, choisit une tranche et emmène sa coupe ; un seul « défaire »', async () => {
    const b = await ouvrirLeBureau('sound-decoupe', TAILLES.petite);
    await dansSound(b, BASSE);
    const [tempo, F] = [120, 44_100];
    const v = Float32Array.from({ length: 2 * F }, (_, i) => {
      const u = (i / F) % 0.25;
      return 0.6 * Math.sin(2 * Math.PI * 500 * u) * Math.exp(-u * 40);
    });
    const { son, pas } = chopDuFichier({ frequence: F, voies: [v] }, 'Break', tempo, { tempo, temps: null });
    const p = await b.app.page<Projet>(`${A}.projet`);
    const operations = [chargerSon(p, BASSE, 'fichiers/Loops/Break.wav//4+0', son), { op: 'poser_pas', tranche: BASSE, rang: 0, pas }]; // prettier-ignore
    await b.app.page(`${A}.faire(${JSON.stringify({ op: 'ensemble', nom: 'x', operations })})`);
    await b.image();
    await b.cliquer('étape osc');
    const tout = await pistes(b);
    await b.cliquer('réglage tranche');
    await b.tirer('réglage tranche', 30, 0);
    expect(await pistes(b)).toBe(tout);
    await b.tirer('réglage coupe', 12, 0);
    await new Promise((ok) => setTimeout(ok, 300));
    await photo(b, 'decoupe');
    expect(await pistes(b)).not.toBe(tout);
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
    expect([await b.hors(), await b.petites(BORD), await b.plaintes()]).toEqual([[], [], []]);
  });
});

describe('à côté des notes', () => {
  it('ALL SETTINGS mène à tout le son ; un effet s’y allume, s’y dose, s’y ajoute', async () => {
    const b = await ouvrirLeBureau('sound-compo');
    await dansSound(b, BASSE);
    /** Où l'on est : COMPOSE, et ce qu'il montre au milieu. */
    const ou = (): Promise<string> => b.app.page(`${ICI}.bureau.lieu + ' ' + ${ICI}.compose.etage`);
    await auxNotes(b);
    await b.cliquer('un effet de plus');
    expect([await ou(), await b.app.page(`${SON}.choix`)]).toEqual(['compose son', 'ajouter']);
    await b.cliquer('prendre echo');
    await auxNotes(b);
    const dose = { tranche: BASSE, rang: 0, id: 'echo.melange' } as const;
    const avant = await b.valeur(dose);
    await b.tirer('dose de l’effet 0', avant > 50 ? -50 : 50, 0);
    expect(Math.abs((await b.valeur(dose)) - avant)).toBeGreaterThan(20);
    await b.cliquer('défaire');
    expect(await b.valeur(dose)).toBe(avant);
    await b.cliquer('allumer l’effet 0');
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'emplacement.actif' })).toBe(0);
    await b.cliquer('finir l’effet 0');
    expect([await ou(), await etape(b)]).toEqual(['compose son', 'fx0']);
    await auxNotes(b);
    await b.cliquer('tous les réglages');
    expect(await ou()).toBe('compose son');
    expect(await b.plaintes()).toEqual([]);
  });
});

/** Des gestes au hasard dans tout le son seul : ses étapes, ses effets, ses réglages, les bras, les fûts. */
const auHasard = (combien: number): string => `(async () => {
  const { ecran, atelier, bureau, son } = ${ICI}, erreurs = [], vues = new Set();
  let g = ${Number(process.env['BUREAU_GRAINE'] ?? 6200)}, t = 3e7;
  // Mulberry32 : l'ancien tirage, trop grand pour un nombre de JavaScript, se répétait au bout de dix mille.
  const al = () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const dire = console.error;
  console.error = (...x) => { erreurs.push(x.map((y) => y?.stack ?? String(y)).join(' ').slice(0, 400)); };
  addEventListener('error', (e) => erreurs.push(String(e.message)));
  addEventListener('unhandledrejection', (e) => erreurs.push(String(e.reason?.stack ?? e.reason).slice(0, 400)));
  let n = 0;
  for (; n < ${combien} && erreurs.length === 0; n++) {
    ecran.image(); t += 40 + al() * 500;
    if (bureau.lieu !== 'compose') bureau.aller('compose');
    if (!son.visible) son.ouvrir();
    if (bureau.feuille !== null) bureau.fermer();
    if (al() < 0.03) bureau.choisir(atelier.places[Math.floor(al() * atelier.places.length)]);
    ecran.image();
    vues.add(son.etape + son.page + (son.choix ?? ''));
    const C = ecran.cibles.filter((q) => /^(réglage|le dessin|étape|page|un effet|prendre|allumer|changer|ôter|fût|CANCEL|défaire|refaire|bouge|but|délier|mener|lier|pas à|CLEAR|comparer|ACCEPT)/.test(q.nom));
    const q = C[Math.floor(al() * C.length)], maj = { maj: al() < 0.2, alt: false, cmd: false };
    const [x, y] = [q.x + al() * q.l, q.y + al() * q.h];
    ecran.survoler({ x, y });
    if (al() < 0.1) for (let i = 0; i < 4; i++) ecran.souris.rouler(x, y, 0, (al() - 0.5) * 200, t + i, maj);
    else for (let f = al() < 0.25 ? 2 : 1; f > 0; f--) {
      ecran.souris.appuyer(x, y, t += 60, maj);
      if (al() < 0.5) for (let k = 0; k < 4; k++) { ecran.souris.bouger(x + (al() - 0.5) * 400, y + (al() - 0.5) * 100, maj); if (al() < 0.3) ecran.image(); }
      ecran.souris.lacher(al() < 0.05);
    }
    ecran.image();
    if (ecran.toile.cadres > 1) erreurs.push('deux cadres : ' + q.nom);
    if (n % 20 === 0) await new Promise((ok) => setTimeout(ok, 0));
  }
  // Tout se défait : le morceau d'avant.
  while (atelier.aAnnuler !== null) atelier.annuler();
  console.error = dire;
  return { n, erreurs, vues: vues.size, moteur: ${ICI}.magasin.moteur.etat };
})()`;
it(
  'trois mille gestes au hasard, en lecture ; tout défait, le morceau est celui du départ',
  { timeout: 300_000 },
  async () => {
    const b = await ouvrirLeBureau('sound-hasard');
    const tout = await pistes(b);
    await b.cliquer('lecture');
    const r = await b.app.page<{ n: number; erreurs: string[]; vues: number; moteur: string }>(auHasard(3000));
    expect(r.erreurs).toEqual([]);
    expect([r.n, r.moteur]).toEqual([3000, 'pret']);
    expect(r.vues).toBeGreaterThan(20);
    expect(await pistes(b)).toBe(tout);
    expect(await b.plaintes()).toEqual([]);
  },
);

describe('ce qui fait bouger (S621)', () => {
  /** Ce que le moteur reçoit de ce morceau : les mêmes messages rendent les mêmes octets. */
  const trames = async (b: BureauOuvert): Promise<Buffer> =>
    enTrames(JSON.parse(await b.app.page<string>(`JSON.stringify(${A}.projet)`)) as Projet);

  it('un clic relie, tirer dose, un clic délie ; défaire rend les mêmes octets', async () => {
    const b = await ouvrirLeBureau('sound-relier');
    await dansSound(b, BASSE);
    await b.cliquer('étape filtre');
    const [tout, octets] = [await pistes(b), await trames(b)];
    const fil = (source: string): Promise<number | null> =>
      b.app.page(`${A}.projet.pistes[${BASSE}].son.fils.find((f) => f?.source === ${s(source)} && f.cible === 'filtre1.coupure')?.reglages['fil.quantite'] ?? null`); // prettier-ignore
    for (const source of ['lfo1', 'lfo4', 'env_mod', 'suiveur', 'velocite']) {
      expect(await fil(source), source).toBe(null);
      await b.cliquer(`bouge ${source}`);
      expect(await fil(source), source).toBe(source === 'suiveur' ? -25 : 25);
      await b.cliquer(`bouge ${source}`);
      expect(await pistes(b), source).toBe(tout);
      // Tiré sans être relié : le même geste relie et dose, et ne fait qu'un « défaire ».
      await b.tirer(`bouge ${source}`, -60, 0);
      expect(await fil(source), source).toBeLessThan(-15);
      await b.cliquer('défaire');
      expect(await pistes(b), source).toBe(tout);
      expect((await trames(b)).equals(octets), source).toBe(true);
    }
    expect(await b.plaintes()).toEqual([]);
  });

  it('MOVE A SETTING : on clique le réglage, où qu’il soit ; la liste le dose et l’ôte', async () => {
    const b = await ouvrirLeBureau('sound-mener');
    await dansSound(b, BASSE);
    await b.cliquer('un effet de plus');
    await b.cliquer('prendre echo');
    await b.cliquer('étape lfo');
    await b.cliquer('page 3');
    const tout = await pistes(b);
    await b.cliquer('mener un réglage');
    expect([await etape(b), await cadres(b)]).toEqual(['osc', 0]);
    // Rien ne s'y règle : on y choisit. Échap y renonce, et l'on revient au LFO.
    // Le panneau de droite de COMPOSE garde ses huit molettes (« à droite, ») : il n'est pas de ce qu'on choisit.
    const regle = (n: string): boolean => n.startsWith('réglage ') && !n.startsWith('réglage à droite, ');
    expect((await noms(b)).filter((n) => regle(n) || n === 'le dessin du réglage')).toEqual([]);
    await b.frapper('Escape');
    await b.image();
    expect([await etape(b), await b.app.page(`${SON}.page`), await pistes(b)]).toEqual(['lfo', 2, tout]);
    await b.cliquer('mener un réglage');
    await b.cliquer('étape fx0');
    await b.cliquer('lier echo.retour@0');
    expect([await etape(b), await b.app.page(`${SON}.page`)]).toEqual(['lfo', 2]);
    const q = `${A}.projet.pistes[${BASSE}].son.fils.find((f) => f?.source === 'lfo3')?.reglages['fil.quantite'] ?? null`;
    expect(await b.app.page(q)).toBe(25);
    const but = (await noms(b)).find((n) => n.startsWith('but ')) ?? '';
    await b.tirer(but, 70, 0);
    expect(await b.app.page(q)).toBeGreaterThan(40);
    await b.cliquer(but.replace('but', 'délier'));
    expect(await b.app.page(q)).toBe(null);
    for (let i = 0; i < 3; i++) await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
    expect([await b.hors(), await b.petites(BORD), await b.plaintes()]).toEqual([[], [], []]);
  });

  it('pas à pas : on peint d’un trait, un seul « défaire » ; le bouton droit rend une note, CLEAR les rend toutes', async () => {
    const b = await ouvrirLeBureau('sound-ruban');
    await dansSound(b, BASSE);
    await b.cliquer('étape filtre');
    const tout = await pistes(b);
    const verrous = (cible: string, t = BASSE): Promise<number> =>
      b.app.page(`(() => { const q = ${A}.projet.pistes[${t}]; return [...q.pas, ...q.futs.flatMap((f) => f.frappes)].filter((x) => ${s(cible)} in x.verrous).length; })()`); // prettier-ignore
    await b.tirer('pas à pas', 500, -12, { ou: [0.02, 0.6] });
    const n = await verrous('filtre1.coupure');
    expect(n).toBeGreaterThan(5);
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
    await b.cliquer('refaire');
    await b.auMenu('pas à pas', MENU.viderLePas, { ou: [0.02, 0.6] });
    expect(await verrous('filtre1.coupure')).toBe(n - 1);
    await b.cliquer('CLEAR');
    expect(await verrous('filtre1.coupure')).toBe(0);
    // COMPOSE a écrit dans la copie qu'il a faite du motif pour la section : elle reste, sans plus rien de peint, égale au
    // motif d'où elle vient ; le reste du morceau n'a pas bougé.
    const sansVerrous = await pistes(b);
    type Bras = readonly { readonly pas: unknown[] }[];
    const avant = JSON.parse(tout) as Bras;
    const apres = JSON.parse(sansVerrous) as Bras;
    const depart = await b.app.page<number>(`${ICI}.ecriture.vue.depart`);
    expect(depart).toBeGreaterThan(0);
    const copie = [depart * PAS_PAR_VARIATION, (depart + 1) * PAS_PAR_VARIATION] as const;
    expect(apres[BASSE]?.pas.slice(...copie)).toEqual(avant[BASSE]?.pas.slice(0, PAS_PAR_VARIATION));
    apres[BASSE]?.pas.splice(copie[0], PAS_PAR_VARIATION, ...(avant[BASSE]?.pas.slice(...copie) ?? []));
    expect(apres).toEqual(avant);
    // Un réglage qui ne va pas aux pas : la force. Un fût d'un kit : ses coups à lui.
    await b.cliquer('réglage filtre1.type@0');
    await b.cliquer('pas à pas', { ou: [0.02, 0.8] });
    expect(await pistes(b)).not.toBe(sansVerrous);
    await dansSound(b, KIT);
    await b.cliquer('fût Hat');
    await b.cliquer('réglage fut_huit.declin@2');
    await b.tirer('pas à pas', 500, 10, { ou: [0.02, 0.4] });
    expect(await verrous('fut_huit.declin@2', KIT)).toBeGreaterThan(3);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('comparer', () => {
  it('le son d’avant tant qu’on tient, rien au morceau ; ACCEPT fait de celui-ci le nouvel avant', async () => {
    const b = await ouvrirLeBureau('sound-comparer');
    await b.app.page(`${ICI}.bureau.choisir(${BASSE})`);
    await versLeSon(b);
    expect(await noms(b)).not.toContain('comparer');
    await b.cliquer('étape filtre');
    const avant = await b.valeur({ tranche: BASSE, rang: 0, id: 'filtre1.coupure' });
    await b.tirer('réglage filtre1.coupure@0', 40, 0);
    await b.cliquer('un effet de plus');
    await b.cliquer('prendre bits');
    const [projet, defaire] = [await pistes(b), await b.app.page(`JSON.stringify(${A}.aAnnuler)`)];
    const q = await b.ou('comparer');
    await b.souris('mousePressed', q.mx, q.my);
    await b.attendre('le son d’avant', `${A}.essai !== null`);
    const entendu = `${A}.essai.pistes[${BASSE}]`;
    expect(await b.app.page(`${entendu}.son.reglages['filtre1.coupure']`)).toBe(avant);
    expect(await b.app.page(`${entendu}.effets.some((e) => e?.sorte === 'bits')`)).toBe(false);
    expect([await pistes(b), await b.app.page(`JSON.stringify(${A}.aAnnuler)`)]).toEqual([projet, defaire]);
    await b.souris('mouseReleased', q.mx, q.my);
    await b.attendre('le sien', `${A}.essai === null`);
    expect(await pistes(b)).toBe(projet);
    // Où l'on était n'a pas bougé.
    expect(await etape(b)).toMatch(/^fx/);
    await b.cliquer('ACCEPT');
    expect(await noms(b)).not.toContain('comparer');
    expect(await pistes(b)).toBe(projet);
    // Un double clic rend désormais la valeur qu'on vient d'accepter.
    await b.cliquer('étape filtre');
    const ici = await b.valeur({ tranche: BASSE, rang: 0, id: 'filtre1.coupure' });
    await b.tirer('réglage filtre1.coupure@0', -30, 0);
    await b.cliquer('réglage filtre1.coupure@0', { ...SUR_LE_MOT, fois: 2 });
    expect(await b.valeur({ tranche: BASSE, rang: 0, id: 'filtre1.coupure' })).toBe(ici);
    expect(await b.plaintes()).toEqual([]);
  });

  it('un bras qui change de type n’a plus de son d’avant, dans un sens, dans l’autre et en défaisant', async () => {
    const b = await ouvrirLeBureau('sound-comparer-type');
    // Un son sans origine, comme celui d'un morceau de la DS : rien d'autre que son type ne dit que ce n'est plus le même.
    await b.app.page(`(() => { const a = ${A}, p = a.projet.pistes[${BASSE}];
      a.faire({ op: 'poser_son', tranche: ${BASSE}, son: { ...p.son, origine: '' } }); ${ICI}.bureau.choisir(${BASSE}); })()`); // prettier-ignore
    await versLeSon(b);
    const changer = (sorte: string): Promise<unknown> =>
      b.app.page(`(${A}.faire({ op: 'changer_sorte', tranche: ${BASSE}, sorte: ${s(sorte)} }), 0)`);
    const kit = (): Promise<boolean> => b.app.page(`${A}.estUnKit(${BASSE})`);
    /** Touche à son son, puis compare : c'est bien un son de ce type-là qui revient. */
    const toucherEtComparer = async (): Promise<void> => {
      await b.image();
      const reglage = (await noms(b)).find((n) => /^réglage (fut_huit\.accord|osc1\.demi_tons)@/.test(n)) ?? '';
      await b.tirer(reglage, 40, 0);
      const q = await b.ou('comparer');
      await b.souris('mousePressed', q.mx, q.my);
      await b.attendre('le son d’avant', `${A}.essai !== null`);
      await b.souris('mouseReleased', q.mx, q.my);
      await b.attendre('le sien', `${A}.essai === null`);
      expect(await b.plaintes()).toEqual([]);
    };
    await toucherEtComparer();
    for (const [sorte, enKit] of [
      ['batterie', true],
      ['melodie', false],
    ] as const) {
      // prettier-ignore
      await changer(sorte);
      await b.image();
      expect([await kit(), (await noms(b)).includes('comparer')], sorte).toEqual([enKit, false]);
      await toucherEtComparer();
    }
    // En défaisant : il redevient un kit, puis un instrument. Tenu à chaque pas, il ne se plaint jamais.
    for (let i = 0; i < 8; i++) {
      if (!(await noms(b)).includes('défaire')) break;
      await b.cliquer('défaire');
      if ((await noms(b)).includes('comparer')) {
        const q = await b.ou('comparer');
        await b.souris('mousePressed', q.mx, q.my);
        await new Promise((ok) => setTimeout(ok, 120));
        await b.souris('mouseReleased', q.mx, q.my);
        await new Promise((ok) => setTimeout(ok, 120));
      }
      expect(await b.plaintes(), `défaire ${i}`).toEqual([]);
    }
    expect(await kit()).toBe(false);
  });

  it('sous une note tenue, il ne claque pas', async () => {
    const b = await ouvrirLeBureau('sound-comparer-clic', TAILLES.portable, { projet: DEUX_SINUS });
    await b.app.page(`${A}.regler({ tranche: 3, rang: 0, id: 'tranche.muet' }, 1)`);
    await b.app.page(`${ICI}.bureau.choisir(${BASSE})`);
    // Le même sinus, une quinte plus haut et plus fort : rien au-dessus de 3,5 kHz, d'un côté comme de l'autre.
    await b.app.page(`(${A}.regler({ tranche: ${BASSE}, rang: 0, id: 'osc1.demi_tons' }, 7), ${A}.regler({ tranche: ${BASSE}, rang: 0, id: 'melange.osc1' }, 60))`); // prettier-ignore
    await versLeSon(b);
    // L'Intro, la section qu'on voit d'abord, tait la basse : c'est le Refrain qu'on écoute.
    await b.app.page(`(${ICI}.compose.choisir(2), 0)`);
    await b.cliquer('lecture');
    await b.attendre('elle joue', `${ICI}.battement.direct.pas > 8`);
    await b.sonne(BASSE);
    await b.app.page(`(() => { window.S = [];
      window.atelier.moteur.recevoir((lot) => { for (const m of lot) if (m.type === 'spectres') window.S.push(Math.max(...m.tranches[7].points.slice(48))); });
      window.fin = ${A}.regards.ajouter({ spectres: true }); })()`);
    const pire = async (faire: () => Promise<unknown>): Promise<number> => {
      await b.app.page('void (window.S = [])');
      await faire();
      await b.attendre('de quoi entendre', 'window.S.length > 30');
      return b.app.page('Math.max(...window.S)');
    };
    const calme = await pire(async () => new Promise((ok) => setTimeout(ok, 400)));
    const q = await b.ou('comparer');
    const pendant = await pire(async () => {
      for (let i = 0; i < 8; i++) {
        await b.souris('mousePressed', q.mx, q.my);
        await b.attendre('le son d’avant', `${A}.essai !== null`);
        await new Promise((ok) => setTimeout(ok, 90 + 13 * i));
        await b.souris('mouseReleased', q.mx, q.my);
        await b.attendre('le sien', `${A}.essai === null`);
        await new Promise((ok) => setTimeout(ok, 90 + 7 * i));
      }
    });
    // Le même changement sans baisser le bras : ce que la mesure sait voir.
    const nu = await pire(async () => {
      for (let i = 0; i < 6; i++) {
        await b.app.page(
          `${A}.essayer({ op: 'regler', adresse: { tranche: ${BASSE}, rang: 0, id: 'osc1.onde' }, valeur: ${i % 2 === 0 ? 2 : 3} })`,
        );
        await new Promise((ok) => setTimeout(ok, 80));
        await b.app.page(`${A}.finirEssai()`);
        await new Promise((ok) => setTimeout(ok, 80));
      }
    });
    writeFileSync(join(BUILD, '..', 'bureau-sound-comparer.txt'), `au-dessus de 3,5 kHz : au repos ${calme.toFixed(1)} dB, en comparant huit fois ${pendant.toFixed(1)} dB ; une autre onde, sans baisser le bras : ${nu.toFixed(1)} dB\n`); // prettier-ignore
    expect(pendant).toBeLessThan(-70);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('à l’œil', () => {
  for (const t of ['petite', 'portable', 'grande'] as const)
    it(`les photos à ${TAILLES[t].join(' × ')}, et ce que coûte une image`, async () => {
      const b = await ouvrirLeBureau(`sound-photos-${t}`, TAILLES[t], { finesse: 2 });
      await dansSound(b, BASSE);
      for (const sorte of ['distorsion', 'echo', 'reverbe']) {
        await b.cliquer('un effet de plus');
        if (sorte === 'echo') await photo(b, `${t}-choix`);
        await b.cliquer(`prendre ${sorte}`);
      }
      await photo(b, `${t}-effet`);
      await b.cliquer('étape filtre');
      await b.cliquer('bouge lfo2');
      await b.tirer('pas à pas', 200, -20, { ou: [0.1, 0.7] });
      await photo(b, `${t}-filtre`);
      if (t === 'portable')
        for (const e of ['osc', 'env', 'lfo']) {
          await b.cliquer(`étape ${e}`);
          await photo(b, `${t}-${e}`);
        }
      expect([await b.hors(), await b.petites(BORD)]).toEqual([[], []]);
      await b.cliquer('lecture');
      await b.attendre('elle avance', `${ICI}.battement.direct.pas > 6`);
      await photo(b, `${t}-joue`);
      const cout = await b.app.page<Record<string, number>>(`(() => {
        const e = ${ICI}.ecran, dit = {};
        const mesurer = ${MESURER}(e);
        dit['en lecture'] = mesurer(() => {});
        dit['en réglant, en lecture'] = mesurer((i) => ${A}.regler({ tranche: ${BASSE}, rang: 0, id: 'filtre1.coupure' }, 200 + 50 * (i % 50), 9e8));
        dit['tout'] = mesurer(() => { e.rangees = ''; });
        ${SON}.choisir('ajouter');
        dit['le choix, en lecture'] = mesurer(() => {});
        for (const [z, [n, c]] of Object.entries(e.releve)) dit[z] = +(c / n).toFixed(2);
        return dit;
      })()`);
      writeFileSync(join(BUILD, '..', `bureau-sound-image-${t}.txt`), `${s(cout)} ms, à ${TAILLES[t].join(' × ')}, deux pixels par point\n`); // prettier-ignore
      // La visée est 4 ms ; l'essai laisse de la marge à une machine chargée, le relevé dit le vrai chiffre.
      expect(cout['en réglant, en lecture']).toBeLessThan(16);
      await b.cliquer('lecture');
      await b.app.page(`${SON}.fermer()`);
      await b.app.page(`(${ICI}.bureau.choisir(${KIT}), 0)`);
      await photo(b, `${t}-fut`);
      await b.cliquer('étape kit');
      await photo(b, `${t}-kit`);
      await auxNotes(b);
      await photo(b, `${t}-compo-kit`);
      expect(await b.plaintes()).toEqual([]);
    });
});
