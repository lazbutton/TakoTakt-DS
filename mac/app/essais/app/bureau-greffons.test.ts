// Les plugins dans tout le son de COMPOSE (S622, S825), devant le vrai moteur et sous une vraie souris, avec les plugins d'essai du dépôt, les seuls qui
// se chargent : les chercher, en poser un, sa fenêtre, le bouton qu'on y tourne qui vient dans les huit, le régler, l'éteindre,
// le changer, l'ôter ; un synthé à la place de nos voix ; là où il manque, rien ne se perd. Aucun plugin de la machine n'est
// regardé, aucune fenêtre ne se voit. Les photos : mac/build/bureau-photos/greffons-…
import { copyFileSync, cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { appliquer, idDeLaPlace, pasDe, projetNeuf, SYNTHE, type Operation, type Projet } from '../../src/modele';
import { etatDuGain, GAIN, MONO, preset } from '../unitaires/plugin-gain';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { hasard, type Bilan } from './bureau-hasard';
import { MOTEUR } from './lancer';
import { MELODIE, s } from './parcours';
import { MESURER } from './vitesse';

/** Le bord d’une section, sur la carte, se tire : plus étroit que 24 points à dessein. */
const BORD = /^bord \d+$/;

afterEach(toutFermer);

const PLUGINS = join(dirname(MOTEUR), 'plugins');
const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = join(BUILD, 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await b.app.page('new Promise((ok) => setTimeout(ok, 250))');
  copyFileSync(await b.photo(nom), join(PHOTOS, `greffons-${nom}.png`));
};
const A = `${ICI}.atelier`;
const P = `${A}.plugins`;
const BOUTONS = { id: '54414B4F4553534149424F5500000001', nom: 'Essai Buttons', editeur: 'TakoTakt' } as const;
/** Le numéro du bouton de ce rang chez « Essai Buttons ». */
const numero = (r: number): number => 0x40000000 + r * 7919;
const lui = (tranche = MELODIE, rang = 0): string => (rang === SYNTHE ? `${A}.projet.pistes[${tranche}].synthe` : `${A}.projet.pistes[${tranche}].effets[${rang}]`); // prettier-ignore
const noms = async (b: BureauOuvert): Promise<string[]> => (await b.cibles()).map((q) => q.nom);
const morceau = (b: BureauOuvert): Promise<string> =>
  b.app
    .page(`(() => { const r = (x) => Array.isArray(x) ? x.map(r) : x !== null && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, r(x[k])])) : x;
    const { ecran, ...p } = ${A}.projet; return JSON.stringify(r(p)); })()`);

function depart(...plus: Operation[]): Projet {
  const pas = Array.from({ length: 16 }, (_, i) => pasDe(i % 4 === 0 ? { 'pas.actif': 1, 'pas.note': 60 } : {}));
  return [{ op: 'poser_pas', tranche: MELODIE, rang: 0, pas } as Operation, ...plus].reduce(
    (p, o) => appliquer(p, o).projet,
    projetNeuf('Plug-ins'),
  );
}
const poser = (plugin: { id: string; nom: string; editeur: string }, etat = ''): Operation => ({
  op: 'poser_effet',
  tranche: MELODIE,
  emplacement: 0,
  effet: { sorte: 'plugin', reglages: {}, plugin: { ...plugin, etat } },
});
/** « Éssai Gain », dont la case se coche d'elle-même (moteur/essais/plugins/vst3/vue.h). */
const etatQuiTourne = (): string => preset(GAIN.id, new Uint8Array(new Float64Array([0.5, 0, 0.015]).buffer));
let n = 0;
async function ouvrir(
  nom: string,
  projet: Projet,
  dossiers: string[],
  taille: readonly [number, number] = TAILLES.portable,
): Promise<BureauOuvert> {
  // prettier-ignore
  const la = join(BUILD, 'essais-app', `greffons-${process.pid}-${++n}`);
  rmSync(la, { recursive: true, force: true });
  const [garde, icloud] = [join(la, 'garde'), join(la, 'icloud')];
  for (const d of [garde, icloud]) mkdirSync(d, { recursive: true });
  const env = { ATELIER_PLUGINS: dossiers.join(':'), ATELIER_PLUGINS_GARDE: garde, ATELIER_DOSSIER: icloud };
  const b = await ouvrirLeBureau(nom, taille, { projet, env });
  await b.app.page(`(${ICI}.bureau.choisir(${MELODIE}), ${ICI}.bureau.aller('compose'), ${ICI}.son.ouvrir())`);
  await b.image();
  return b;
}
const TOUS = ['essai', 'synthes', 'boutons'].map((d) => join(PLUGINS, d));
const sain = async (b: BureauOuvert): Promise<void> => {
  expect(await b.hors()).toEqual([]);
  expect(await b.petites(BORD)).toEqual([]);
  expect(await b.plaintes()).toEqual([]);
};
/** Ce que tient chaque place, par numéro de bouton ; null : rien. */
const tenus = (b: BureauOuvert, rang = 0): Promise<(number | null)[]> =>
  b.app.page(`Array.from({ length: 8 }, (_, k) => ${lui(MELODIE, rang)}?.plugin.boutons?.[k]?.bouton ?? null)`);
const la = (b: BureauOuvert, id: string, rang = 0): Promise<unknown> =>
  b.attendre('il est là', `${P}.etat(${MELODIE}, ${rang}, ${s(id)}) === 'la'`);

describe('un effet', () => {
  it('le chercher, le poser : il est dans la chaîne, sa fenêtre s’ouvre ; TURN OFF, SWAP, REMOVE ; et tout se défait', async () => {
    const b = await ouvrir('greffons-poser', depart(), TOUS);
    const tout = await morceau(b);
    await b.cliquer('un effet de plus');
    await b.cliquer('PLUG-INS');
    await b.attendre('la liste', `${P}.liste?.cherche === 0 && ${P}.liste.trouves.length === 3`);
    await b.image();
    await photo(b, 'liste');
    await sain(b);
    const vus = (await noms(b)).filter((x) => x.startsWith('prendre '));
    // Le synthé n'est pas un effet.
    expect(vus.toSorted()).toEqual([`prendre ${BOUTONS.nom}`, `prendre ${MONO.nom}`, `prendre ${GAIN.nom}`].toSorted());
    // Taper cherche ; Entrée prend le premier.
    for (const c of 'gain') await b.frapper(c);
    expect((await noms(b)).filter((x) => x.startsWith('prendre '))).toEqual([`prendre ${GAIN.nom}`]);
    await b.frapper('Enter');
    await la(b, GAIN.id);
    expect(await b.app.page(`${lui()}.plugin.nom`)).toBe(GAIN.nom);
    await b.attendre('sa fenêtre', `${P}.ouverte(${MELODIE}, 0)`);
    await b.image();
    await photo(b, 'pose');
    await sain(b);
    await b.cliquer('allumer');
    expect(await b.valeur({ tranche: MELODIE, rang: 0, id: 'emplacement.actif' })).toBe(0);
    await b.cliquer('changer');
    await b.attendre('la liste', `${P}.liste?.cherche === 0`);
    await b.image();
    await b.cliquer(`prendre ${MONO.nom}`);
    await la(b, MONO.id);
    expect(await b.app.page(`${A}.projet.pistes[${MELODIE}].effets.filter((e) => e !== null).length`)).toBe(1);
    await b.cliquer('ôter');
    expect(await b.app.page(`${lui()}`)).toBe(null);
    await b.app.page(`(() => { for (let k = 0; k < 50 && ${A}.aAnnuler !== null; k++) ${A}.annuler(); })()`);
    expect(await morceau(b)).toBe(tout);
    await b.sansReproche();
  });

  it('le bouton qu’on tourne dans sa fenêtre vient dans les huit ; il s’y règle, et le plugin le suit', async () => {
    // Sa case se coche toute seule, un vingtième de seconde après l'ouverture : comme une main dans sa fenêtre.
    const b = await ouvrir('greffons-tourner', depart(poser(GAIN, etatQuiTourne())), TOUS);
    await b.cliquer('étape fx0');
    await la(b, GAIN.id);
    expect(await tenus(b)).toEqual([null, null, null, null, null, null, null, null]);
    await b.image();
    await photo(b, 'vide');
    // Une place vide ne se touche pas.
    expect((await noms(b)).filter((x) => x.startsWith('réglage plugin.'))).toEqual([]);
    await b.cliquer('OPEN WINDOW');
    await b.attendre('il est venu', `${lui()}.plugin.boutons?.[0]?.bouton === 0`);
    const gain = { tranche: MELODIE, rang: 0, id: idDeLaPlace(0) } as const;
    expect(await b.valeur(gain)).toBe(0.25);
    await b.attendre('sa case', `${ICI}.ecran.cibles.some((q) => q.nom === 'réglage plugin.bouton1@0')`);
    await photo(b, 'tourne');
    await sain(b);
    // Ce qu'on a tourné chez lui est au morceau, et le moteur n'a plus rien à en dire.
    await b.attendre('son état', `${lui()}.plugin.etat !== ${s(etatQuiTourne())}`);
    await b.app.page('new Promise((ok) => setTimeout(ok, 1000))');
    // D'ici, il se règle comme tout le reste.
    await b.tirer('réglage plugin.bouton1@0', 30, 0);
    const v = await b.valeur(gain);
    expect(v).toBeGreaterThan(0.4);
    await b.cliquer('défaire');
    expect(await b.valeur(gain)).toBe(0.25);
    await b.sansReproche();
  });

  it('dix boutons tournés : les huit derniers, moins celui qu’un pas mène ; un choix avance d’un cran à chaque clic', async () => {
    const b = await ouvrir('greffons-dix', depart(poser(BOUTONS)), TOUS, TAILLES.petite);
    await b.cliquer('étape fx0');
    await la(b, BOUTONS.id);
    /** Ce que le moteur dirait si on le tournait dans sa fenêtre ; sa valeur, elle, se lit chez le vrai plugin. */
    const tourner = async (rang: number, attendu: number): Promise<void> => {
      const m = { type: 'plugin_tourne', tranche: MELODIE, emplacement: 0, id: BOUTONS.id, bouton: numero(rang), nom: `Partial ${rang}`, unite: '', defaut: 0, crans: 0, valeur: 0, texte: '', geste: 1, place: 255 }; // prettier-ignore
      await b.app.page(`${P}.prendre(${s(m)})`);
      await b.attendre(`le bouton ${rang}`, `${lui()}.plugin.boutons?.[${attendu}]?.bouton === ${numero(rang)}`);
    };
    for (let k = 0; k < 8; k++) await tourner([0, 1, 10, 11, 12, 13, 14, 15][k] ?? 0, k);
    await b.app.page(`${A}.faire({ op: 'verrouiller', tranche: ${MELODIE}, pas: 0, cible: 'plugin.bouton1@0', valeur: 0.5 })`); // prettier-ignore
    // La première est menée par un pas : c'est la deuxième qui cède, puis la troisième.
    await tourner(16, 1);
    await tourner(17, 2);
    expect(await tenus(b)).toEqual([0, 16, 17, 11, 12, 13, 14, 15].map(numero));
    await b.app.page(`(${P}.lacher(${MELODIE}, 0, 7), 0)`);
    await tourner(1, 7);
    await b.attendre('ses cinq positions', `${P}.places(${MELODIE}, 0, ${lui()})[7]?.crans === 4`);
    await b.image();
    await photo(b, 'huit');
    await sain(b);
    const mode = { tranche: MELODIE, rang: 0, id: idDeLaPlace(7) } as const;
    await b.cliquer('réglage plugin.bouton8@0');
    await b.cliquer('réglage plugin.bouton8@0');
    expect(await b.valeur(mode)).toBe(0.25);
    await b.cliquer('réglage plugin.bouton8@0');
    expect(await b.valeur(mode)).toBe(0.5);
    await b.sansReproche();
  });
});

describe('aux autres tailles', () => {
  for (const nom of ['moyenne', 'grande'] as const)
    it(`${nom} : tout tient, et une image tient dans son temps`, async () => {
      const b = await ouvrir(`greffons-${nom}`, depart(poser(BOUTONS)), TOUS, TAILLES[nom]);
      await b.cliquer('étape fx0');
      await la(b, BOUTONS.id);
      for (const [k, r] of [0, 1, 10].entries())
        await b.app.page(
          `${P}.tenir(${MELODIE}, 0, { bouton: ${numero(r)}, nom: 'Knob ${r}' }, ${k}).then(() => null)`,
        );
      await b.cliquer('lecture');
      await b.image();
      await photo(b, nom);
      await sain(b);
      const cout = await b.app.page<Record<string, number>>(`(async () => {
        const e = ${ICI}.ecran, tout = ${MESURER}(e)(() => { e.rangees = ''; }), [n, c] = [e.images, e.cout];
        await new Promise((ok) => setTimeout(ok, 1500));
        return { tout, 'en lecture': +((e.cout - c) / (e.images - n)).toFixed(2) };
      })()`);
      writeFileSync(join(BUILD, `bureau-greffons-vitesse-${nom}.txt`), `${s(cout)} ms\n`);
      expect(cout['tout']).toBeLessThan(16);
    });
});

describe('un synthé', () => {
  it('à la place de nos voix : il joue le bras, SWAP le change, REMOVE rend les nôtres', async () => {
    const b = await ouvrir('greffons-synthe', depart(), TOUS);
    const tout = await morceau(b);
    await b.cliquer('étape osc');
    await b.cliquer('un synthé');
    await b.attendre('la liste', `${P}.liste?.cherche === 0 && ${P}.synthes.length > 0`);
    await b.image();
    await photo(b, 'synthes');
    await sain(b);
    await b.cliquer('prendre Essai Synth');
    const id = await b.app.page<string>(`${lui(MELODIE, SYNTHE)}.plugin.id`);
    await la(b, id, SYNTHE);
    await b.image();
    expect((await noms(b)).filter((x) => x.startsWith('étape ')).slice(0, 2)).toEqual(['étape synthe', 'étape lfo']);
    // Celui-là n'a pas de fenêtre : la pieuvre le dit, sans parler d'échec.
    await photo(b, 'synthe');
    await sain(b);
    await b.cliquer('lecture');
    await b.attendre('il sonne', `${ICI}.battement.direct.niveaux[${MELODIE}] > 0.1`);
    await b.cliquer('lecture');
    await b.cliquer('ôter');
    expect(await b.app.page(`${lui(MELODIE, SYNTHE)} === undefined`)).toBe(true);
    await b.app.page(`(() => { for (let k = 0; k < 50 && ${A}.aAnnuler !== null; k++) ${A}.annuler(); })()`);
    expect(await morceau(b)).toBe(tout);
    await b.sansReproche();
  });
});

describe('PRINT', () => {
  const I = `${A}.impressions`;
  it('un bras s’imprime pendant qu’il joue ; changé depuis, il le dit ; s’écouter, se refaire, s’ôter, se défaire', async () => {
    const b = await ouvrir('greffons-imprimer', depart(), TOUS, TAILLES.petite);
    // Rien à imprimer d'un bras qui n'a pas de plugin.
    expect(await noms(b)).not.toContain('imprimer');
    await b.cliquer('étape osc');
    await b.cliquer('un synthé');
    await b.attendre('la liste', `${P}.liste?.cherche === 0 && ${P}.synthes.length > 0`);
    await b.image();
    await b.cliquer('prendre Essai Synth');
    const id = await b.app.page<string>(`${lui(MELODIE, SYNTHE)}.plugin.id`);
    await la(b, id, SYNTHE);
    await b.app.page('new Promise((ok) => setTimeout(ok, 2500))');
    await b.cliquer('lecture');
    await photo(b, 'imprimer-avant');
    await sain(b);
    const etat = `${I}.etat(${MELODIE})`;
    // L'arrêter en route : le morceau n'a pas changé.
    const tout = await morceau(b);
    await b.cliquer('imprimer');
    await b.cliquer('arrêter l’impression');
    await b.attendre('arrêtée', `${I}.enCours === null`);
    expect(await morceau(b)).toBe(tout);
    await b.cliquer('imprimer');
    await photo(b, 'imprimer-pendant');
    await b.attendre('imprimé', `${etat} !== null && ${I}.enCours === null`);
    expect(await b.app.page(`${A}.joue`)).toBe(true);
    await photo(b, 'imprimer-apres');
    await sain(b);
    // Le comparer, puis revenir.
    await b.cliquer('écouter l’imprimé');
    expect(await b.app.page(`${I}.joue(${MELODIE})`)).toBe(true);
    await photo(b, 'imprimer-ecoute');
    await b.cliquer('écouter l’imprimé');
    expect(await b.app.page(`${I}.joue(${MELODIE})`)).toBe(false);
    // Une note de plus : il n'est plus à jour. Une scène lui fait jouer B, qui n'y est pas.
    await b.app
      .page(`(${A}.regler({ tranche: ${MELODIE}, rang: 5, id: 'pas.actif' }, 1), ${A}.regler({ tranche: ${MELODIE}, rang: 20, id: 'pas.actif' }, 1),
      ${A}.regler({ tranche: 255, rang: 0, id: 'scene.variation_melodie' }, 2))`);
    await b.image();
    expect(await b.app.page(etat)).toMatchObject({ perime: true, manque: [1] });
    await photo(b, 'imprimer-change');
    await sain(b);
    await b.cliquer('imprimer');
    await b.attendre('refait', `${etat}?.perime === false && ${I}.enCours === null`);
    expect(await b.app.page(etat)).toMatchObject({ manque: [] });
    await b.cliquer('ôter l’imprimé');
    expect(await b.app.page(etat)).toBe(null);
    await b.cliquer('défaire');
    expect(await b.app.page(etat)).toMatchObject({ perime: false });
    await b.sansReproche();
  });

  it('l’iPhone lit un bras imprimé : la pieuvre ne dit que « PRINTED », et PHONE aussi ; défaire ne dit rien', async () => {
    const b = await ouvrir('greffons-iphone', depart(poser(GAIN, etatDuGain(0.5))), TOUS);
    await b.app.page(`void (() => { window.dits = []; const { briques } = ${ICI}, passer = briques.passer.bind(briques);
      briques.passer = (d, e, ...x) => { const oui = passer(d, e, ...x); if (oui) window.dits.push(e?.quoi); return oui; }; })()`);
    await b.cliquer('étape fx0');
    await la(b, GAIN.id);
    // Un effet en plugin s'ouvre là-bas ; imprimé aussi (LUE_PAR_L_IPHONE).
    await b.app.page('new Promise((ok) => setTimeout(ok, 500))');
    expect(await b.app.page('window.dits')).toEqual([]);
    await b.cliquer('imprimer');
    await b.attendre('imprimé', 'window.dits.length === 1');
    await b.app.page('new Promise((ok) => setTimeout(ok, 3500))');
    expect(await b.app.page('window.dits')).toEqual(['PRINTED']);
    await photo(b, 'imprime-sur-iphone');
    await sain(b);
    await b.cliquer('défaire');
    await b.cliquer('refaire');
    await b.app.page('new Promise((ok) => setTimeout(ok, 3500))');
    expect(await b.app.page('window.dits.length')).toBe(1);
    await b.sansReproche();
  });

  it('un kit ne s’imprime pas : c’est écrit à sa place', async () => {
    const [KIT, dessus] = [4, { ...poser(GAIN, etatDuGain(0.5)), tranche: 4 } as Operation];
    const b = await ouvrir('greffons-imprimer-kit', depart(dessus), TOUS);
    await b.app.page(`${ICI}.bureau.choisir(${KIT})`);
    await b.attendre('il est là', `${P}.etat(${KIT}, 0, ${s(GAIN.id)}) === 'la'`);
    await b.image();
    expect(await b.app.page(`${I}.avant(${KIT}).pourquoi`)).toBe('kit');
    expect(await noms(b)).not.toContain('imprimer');
    await photo(b, 'imprimer-kit');
    await sain(b);
    await b.sansReproche();
  });
});

describe('sur un autre Mac', () => {
  it('il manque : l’écran le dit, rien ne se perd ; une fois là, SCAN AGAIN le rend', async () => {
    const mien = join(BUILD, 'essais-app', `greffons-mien-${process.pid}`);
    rmSync(mien, { recursive: true, force: true });
    mkdirSync(mien, { recursive: true });
    const b = await ouvrir('greffons-manque', depart(poser(GAIN, etatDuGain(0.25))), [mien]);
    await b.cliquer('étape fx0');
    await b.attendre('il manque', `${P}.etat(${MELODIE}, 0, ${s(GAIN.id)}) === 'manque'`);
    await b.image();
    await photo(b, 'manque');
    await sain(b);
    const avant = await morceau(b);
    cpSync(join(PLUGINS, 'essai'), mien, { recursive: true });
    await b.cliquer('SCAN AGAIN');
    await la(b, GAIN.id);
    expect(await morceau(b)).toBe(avant);
  });
});

describe('des gestes au hasard', () => {
  it('trois mille dans tout le son, un plugin dans la chaîne, sans erreur', async () => {
    const b = await ouvrir('greffons-hasard', depart(poser(BOUTONS)), TOUS);
    await b.cliquer('étape fx0');
    await la(b, BOUTONS.id);
    const r = await b.app.page<Bilan>(hasard(Number(process.env['BUREAU_GRAINE'] ?? 91), 3000));
    expect(r.erreurs).toEqual([]);
    expect(r.dehors).toEqual([]);
    expect(await b.plaintes()).toEqual([]);
  });
});
