// Les deux contrôleurs dans la fenêtre à deux modes (S111) : l'app entière, le vrai moteur, et deux faux appareils
// (compo-duo.ts, faux-ports.ts). Chaque geste des planches compo/CompoDuo, CompoApc et CompoMinilab, d'un pad jusqu'à ce
// qui s'entend, dans les deux modes ; débrancher et changer de fenêtre en plein geste ; ce que montre l'écran aux trois
// tailles et dans la plus petite. Les mêmes sans écran, action par action : essais/unitaires/compo-manettes.test.ts.
import { afterEach, describe, expect, it } from 'vitest';

import { reglage, type IdReglage } from '../../src/gen/registre';
import { COMPO_MANETTES } from '../../src/interface/textes/compo-manettes';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { appliquer, valeurDe, type Projet } from '../../src/modele';
import { apc, minilab, type Envoi } from '../unitaires/duo';
import { avecShift, lampeADroite, lampeDeLaPlace, lacher, pad, place, tenant, tenir } from '../unitaires/duo-compo';
import { GRAND, HORS_D_ATTEINTE, morceauCompo, MOYEN, PORTABLE } from './compo';
import { ecrit, ouvrirCompoDuo, regle_, type CompoDuo } from './compo-duo';
import type { Arrive } from './faux-ports';
import {
  ACCORDS,
  ARPEGE,
  auMorceauDe,
  BASSE,
  BATTERIE,
  GENERAL,
  MELODIE,
  projetFait,
  regle,
  s,
  toutFermer,
} from './parcours';

afterEach(toutFermer);

const ACIDE = 8;
const LIRE = tenant('STOP ALL');
const TOUTES = [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE, ACIDE];

/** Le morceau des planches, dont ces pistes n'ont plus une note. */
const vide = (...pistes: number[]): Projet =>
  pistes.reduce((p, tranche) => appliquer(p, { op: 'vider_motif', tranche }).projet, morceauCompo());
/** « Refrain », où tout joue, dure ; les autres scènes aussi : rien ne passe tout seul à la suivante. */
const quiDure = (): Projet => projetFait(morceauCompo(), [0, 1, 2, 3, 4, 5].map((k) => auMorceauDe('scene.cycle', 64, k))); // prettier-ignore
const dose = (geste: number, valeur?: number) => (m: Arrive): boolean =>
  m.type === 'live_dose' && m.geste === geste && (valeur === undefined || m.dose === valeur); // prettier-ignore
const ditLaScene = (scene: number) => (m: Arrive): boolean =>
  (m.type === 'scene' || m.type === 'lire_deroule') && m.scene === scene; // prettier-ignore

/** Rien ne s'y juge : la machine est chargée, tout s'y dit. */
function direLesRetards(quoi: string, l: readonly number[]): void {
  const [pire, milieu] = [Math.max(...l), l.toSorted((a, b) => a - b)[Math.floor(l.length / 2)] ?? 0];
  console.log(`${quoi}, ${l.length} fois : ${pire.toFixed(1)} ms au pire, ${milieu.toFixed(1)} au milieu`);
}
const auMode = (d: CompoDuo, mode: string): Promise<unknown> =>
  d.attendre(`le mode ${mode}`, `document.querySelector('.fenetre.modes').dataset.mode === ${s(mode)}`);
/** La piste choisie : à l'écran, sur l'APC, au MiniLab. */
async function choisie(d: CompoDuo, n: number, nom: string): Promise<void> {
  await d.jusqua(`${nom} partout`, () => {
    const l = d.lampes();
    const seule = [1, 2, 3, 4, 5, 6, 7, 8].every((k) => l.apc.has(lampeDeLaPlace(k)) === (k === n));
    return seule && l.ecran.includes(nom);
  });
}
/** La piste que jouent les claviers, d'après ce que l'app a dit au moteur. */
function surLeClavier(d: CompoDuo): number {
  const m = d.faux.arrives().findLast((x) => x.type === 'midi_piste');
  return m?.type === 'midi_piste' ? m.tranche : -1;
}
async function lire(d: CompoDuo): Promise<void> {
  d.jouer(...LIRE);
  await d.attendre('la lecture', 'window.ici?.lecture === 1');
}
const pasDe = (p: Projet, tranche: number, rang: number, id: IdReglage): number => valeurDe(p, { tranche, rang, id });

describe('écrire', () => {
  it('Les pads : huit pas de la piste choisie ; deux pages, chaque pad s’entend, s’allume, s’annule', async () => {
    const d = await ouvrirCompoDuo('ecrire', PORTABLE, { projet: vide(BATTERIE) });
    d.jouer(...place(5));
    await choisie(d, 5, 'Batterie');
    await lire(d);
    await d.entendre(BATTERIE, false);
    for (const [r, c] of [[0, 0], [0, 4], [1, 4]] as const) await d.geste(pad(r, c), `le pas ${c}`, ecrit(BATTERIE)); // prettier-ignore
    direLesRetards('un pas posé d’un pad, ou retiré', d.retards.splice(0));
    d.jouer(...avecShift('►'));
    await d.attendre('les pas 9 à 16', `document.body.innerText.toUpperCase().includes('PAS 9 À 16')`);
    await d.geste(pad(0, 0), 'le pas 9', ecrit(BATTERIE));
    await d.entendre(BATTERIE, true);
    await d.jusqua(
      'un seul pad sur cette page',
      () => [...d.lampes().apc.keys()].filter((n) => n < 64).join() === '56',
    );
    const { projet } = await d.enregistrer();
    const frappes = [0, 1].map((f) => [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((k) => pasDe(projet, BATTERIE, f * 64 + k, 'frappe.actif') === 1)); // prettier-ignore
    expect(frappes).toEqual([[0, 4, 8], [4]]);
    // Un pad allumé se retire.
    await d.geste(pad(0, 0), 'le pas retiré', ecrit(BATTERIE));
    await d.annulerTout(5);
    await d.entendre(BATTERIE, false);
    await d.sansReproche();
  });

  it('Tenir un pas : jouer une note, tourner une molette ; une annulation. SELECT et des pads : tous ensemble', async () => {
    const d = await ouvrirCompoDuo('tenir', PORTABLE, { projet: vide(MELODIE) });
    d.jouer(...place(4), minilab.molette(0, 64));
    await choisie(d, 4, 'Melodie');
    await lire(d);
    await d.entendre(MELODIE, false);
    await d.geste([apc.pad(0, 0)], 'le pas posé', ecrit(MELODIE));
    await d.geste([minilab.touche(81, 90)], 'la note prise', ecrit(MELODIE));
    await d.geste([minilab.molette(0, 30)], 'le verrou', (m) => m.type === 'verrou' && m.tranche === MELODIE);
    await d.attendre('la molette 1 tenue', `document.querySelector('[data-zone="son"] .macros .tient') !== null`);
    await d.photo('tenir');
    d.jouer(minilab.touche(81, 0), apc.lever(0, 0));
    await d.entendre(MELODIE, true);
    const { projet } = await d.enregistrer();
    expect((['pas.actif', 'pas.note', 'pas.velocite'] as const).map((id) => pasDe(projet, MELODIE, 0, id))).toEqual([1, 81, 90]); // prettier-ignore
    expect(projet.pistes[MELODIE]?.pas[0]?.verrous).toHaveProperty('macro.valeur');
    await d.annulerTout(1);
    await d.entendre(MELODIE, false);

    for (const c of [0, 2, 4]) await d.geste(pad(3, c), `le pas ${c}`, ecrit(MELODIE));
    d.jouer(tenir('SELECT'), ...pad(3, 0), ...pad(3, 2), ...pad(3, 4));
    await d.attendre(
      'trois pas choisis',
      `document.querySelectorAll('[data-zone="grille"] .surface .cadre').length === 3`,
    );
    await d.photo('choisir');
    await d.geste([minilab.touche(76, 40)], 'la note des trois', ecrit(MELODIE));
    d.jouer(minilab.touche(76, 0), lacher('SELECT'));
    const trois = (await d.enregistrer()).projet;
    expect([0, 2, 4].map((k) => pasDe(trois, MELODIE, k, 'pas.velocite'))).toEqual([40, 40, 40]);
    await d.annulerTout(4);
    await d.sansReproche();
  });

  it('MUTE et un pad coupe son fût ; Shift et ►, ▲ : la page, l’octave ; NOTE joue la gamme', async () => {
    const d = await ouvrirCompoDuo('grille', PORTABLE, { projet: projetFait(vide(ACCORDS, BASSE, ARPEGE, MELODIE, ACIDE), [regle(BATTERIE, 'motif.longueur', 16)]) }); // prettier-ignore
    d.jouer(...place(5));
    await choisie(d, 5, 'Batterie');
    await lire(d);
    const fut = (n: number): string => `window.recus.filter((m) => m.type === 'niveaux').slice(-40).map((m) => m.futs[${n}])`; // prettier-ignore
    const bat = async (n: number, oui: boolean): Promise<void> => {
      await d.oublier();
      await d.attendre(`le fût ${n} ${oui ? 'bat' : 'se tait'}`, oui ? `Math.max(...${fut(n)}) > -60` : `(${fut(n)}).length === 40 && Math.max(...${fut(n)}) < -100`); // prettier-ignore
    };
    await bat(0, true);
    await d.geste(tenant('MUTE', ...pad(0, 1)), 'le Kick coupé', regle_('fut_jeu.muet', BATTERIE, 0));
    await bat(0, false);
    await bat(2, true);
    await d.annulerTout(1);
    await bat(0, true);
    // Au bout du motif, ► le double : la copie sonne pareil, et s'annule d'un coup.
    d.jouer(...avecShift('►'));
    await d.geste(avecShift('►'), 'le motif doublé', ecrit(BATTERIE));
    await d.attendre(
      'la mesure 2',
      `document.querySelector('[data-zone="grille"] .mesures .va.ici').innerText.trim() === '2'`,
    );
    await d.annulerTout(1);
    // L'arrêt ; la vue Notes : tenir tient, et les coins blancs de la grille se taisent.
    d.jouer(...LIRE);
    await d.attendre('l’arrêt', 'window.ici?.lecture === 0');
    d.jouer(...place(6), ...tenant('NOTE'));
    await d.jusqua('la gamme sur les pads', () => [...d.lampes().apc.keys()].filter((n) => n < 64).length > 50);
    await d.attendre(
      'aucun coin sur la grille',
      `document.querySelector('[data-zone="grille"] .surface .repere') === null`,
    );
    d.jouer(apc.pad(4, 2));
    await d.entendre(ACIDE, true);
    d.jouer(apc.lever(4, 2));
    await d.entendre(ACIDE, false);
    d.jouer(...tenant('DRUM'));
    await d.attendre(
      'les coins reviennent',
      `document.querySelector('[data-zone="grille"] .surface .repere') !== null`,
    );
    await d.rienAAnnuler();
    await d.sansReproche();
  });
});

describe('les pistes', () => {
  it('MUTE, SOLO, CLIP STOP tenus et une piste ; Shift et MUTE le garde ; sur une piste de plus aussi', async () => {
    const d = await ouvrirCompoDuo('pistes');
    await lire(d);
    for (const t of [BASSE, ACIDE]) await d.entendre(t, true);
    d.jouer(tenir('MUTE'), ...place(6), ...place(2));
    for (const t of [BASSE, ACIDE]) await d.entendre(t, false);
    await d.jusqua('les deux M en bas', () => [2, 6].every((n) => d.lampes().apc.has(lampeDeLaPlace(n))));
    await d.photo('couper');
    // MUTE toujours tenu : on les rend. Lâché, les boutons choisissent de nouveau.
    d.jouer(...place(6), ...place(2), lacher('MUTE'));
    for (const t of [BASSE, ACIDE]) await d.entendre(t, true);
    d.jouer(...tenant('SOLO', ...place(6)));
    await d.entendre(BASSE, false);
    await d.entendre(ACIDE, true);
    d.jouer(...tenant('SOLO', ...place(6)));
    await d.entendre(BASSE, true);
    // Gardé : d'un seul doigt, jusqu'à SELECT.
    d.jouer(...avecShift('MUTE'), ...place(6));
    await d.entendre(ACIDE, false);
    d.jouer(...place(6));
    await d.entendre(ACIDE, true);
    d.jouer(...tenant('SELECT'), ...place(6));
    await choisie(d, 6, 'Acide');
    await d.annulerTout(8);

    // Vider, puis retirer ; CLIP STOP seul annule, avec Shift il refait.
    d.jouer(...tenant('CLIP STOP', ...place(6)));
    await d.entendre(ACIDE, false);
    d.jouer(...tenant('CLIP STOP', ...place(6)));
    await d.attendre(
      'cinq pistes',
      `document.querySelector('[data-zone="pistes"] [data-place="6"] .choisir') === null`,
    );
    d.jouer(...tenant('CLIP STOP'), ...tenant('CLIP STOP'));
    await d.entendre(ACIDE, true);
    d.jouer(...avecShift('CLIP STOP'));
    await d.entendre(ACIDE, false);
    await d.annulerTout(1);
    await d.sansReproche();
  });

  it('Une piste de plus : une place libre, la molette choisit sa sorte, l’appui la crée, la molette ses sons', async () => {
    const d = await ouvrirCompoDuo('une-de-plus');
    await lire(d);
    d.jouer(...place(7));
    await d.attendre('la feuille', `document.querySelector('.nouvelle-piste') !== null`);
    await d.jusqua('la place 7 clignote', () => d.lampes().apc.get(lampeDeLaPlace(7))?.[1] === 2 && d.lampes().ecran.includes('Piste 7')); // prettier-ignore
    d.jouer(minilab.centrale(-1), minilab.centrale(-1), minilab.centrale(-1));
    await d.attendre('la Basse montrée, sous le focus', `document.querySelector('.nouvelle-piste .montree')?.dataset.sorte === 'basse' && document.activeElement?.dataset.sorte === 'basse'`); // prettier-ignore
    expect(await d.app.page(`document.querySelector('.nouvelle-piste').innerText.toUpperCase()`)).toContain(COMPO_MANETTES.sorte.toUpperCase()); // prettier-ignore
    await d.photo('sorte');
    d.jouer(minilab.pousser(), minilab.pousser(false));
    await d.attendre('la septième piste', `document.querySelector('[data-zone="pistes"] [data-place="7"] .choisir') !== null && document.querySelector('.nouvelle-piste') === null`); // prettier-ignore
    await d.jusqua('elle est choisie', () => d.lampes().apc.get(lampeDeLaPlace(7))?.[1] === 1);
    // Le clavier la joue aussitôt, et ● garde ce qu'on y a joué.
    await d.jusqua('le clavier sur elle', () => surLeClavier(d) === 9);
    await d.entendre(9, false);
    d.jouer(minilab.touche(40, 100));
    await d.attendre('elle s’entend', `window.toutes.slice(-5).some((l) => l[9] > -60)`);
    d.jouer(minilab.touche(40, 0));
    await d.jusqua('de quoi garder', () => d.lampes().apc.has(lampeADroite('REC ARM')));
    await d.geste(tenant('REC ARM'), 'gardé', ecrit(9));
    await d.entendre(9, true);
    // Son son : le suivant s'écoute sans s'écrire, l'appui le garde.
    const nom = d.lampes().ecran;
    await d.geste([minilab.centrale(1)], 'le son suivant', ecrit(9));
    await d.jusqua('son nom à l’écran du MiniLab', () => d.lampes().ecran !== nom);
    await d.photo('un-autre-son');
    d.jouer(minilab.pousser(), minilab.pousser(false));
    await d.releves(5);
    await d.annulerTout(3);
    await d.entendre(9, false);
    await d.sansReproche();
  });

  it('Les neuf faders : le volume de chaque place, le général ; panos, envois, macros ; il se reprend au passage', async () => {
    const d = await ouvrirCompoDuo('faders');
    await lire(d);
    await d.entendre(ACIDE, true);
    const la = d.faux.arrives().length;
    d.jouer(apc.fader(5, 127), apc.fader(5, 126));
    await d.releves(5);
    expect(d.faux.arrives().slice(la).filter(regle_('tranche.volume', ACIDE))).toEqual([]);
    const descendre = (k: number): Envoi[] => [127, 90, 40, 0].map((v) => apc.fader(k, v));
    await d.geste(descendre(5), 'le volume de l’Acide', regle_('tranche.volume', ACIDE));
    await d.attendre('le fader de la place 6 tenu', `document.querySelector('[data-zone="pistes"] [data-place="6"] .tient') !== null`); // prettier-ignore
    await d.photo('fader');
    await d.entendre(ACIDE, false);
    await d.annuler();
    await d.entendre(ACIDE, true);
    await d.geste(descendre(8), 'le général', regle_('tranche.volume', GENERAL));
    await d.entendre(GENERAL, false);
    await d.annuler();
    await d.entendre(GENERAL, true);
    d.jouer(...place(6));
    for (const [nom, id, k, rang] of [
      ['PAN', 'tranche.pano', 5, 0],
      ['SEND', 'tranche.envoi_echo', 5, 0],
      ['SEND', 'tranche.envoi_reverbe', 5, 0],
      ['DEVICE', 'macro.valeur', 2, 2],
    ] as const) {
      d.jouer(...avecShift(nom));
      await d.geste(descendre(k), id, regle_(id, ACIDE, rang));
      await d.annuler();
    }
    await d.annulerTout(0);
    // Une main qui balaie un fader pendant deux secondes, deux cents messages par seconde : l'app suit.
    d.jouer(...avecShift('VOLUME'), apc.fader(8, 127), apc.fader(8, 0));
    d.retards.length = 0;
    for (let i = 0; i < 40; i++) {
      const v = 20 + 2 * i;
      await d.geste([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => apc.fader(8, v + (k % 5))), `le balayage ${i}`, regle_('tranche.volume', GENERAL)); // prettier-ignore
    }
    direLesRetards('dix messages d’un fader', d.retards.splice(0));
    await d.annulerTout(1);
    await d.sansReproche();
  });
});

describe('le MiniLab', () => {
  it('Le clavier : la piste choisie, huit touches blanches pour huit fûts ; garder ; une autre piste ; le tempo', async () => {
    const d = await ouvrirCompoDuo('minilab', PORTABLE, { projet: vide(...TOUTES) });
    d.jouer(...place(6), minilab.shiftPad(6));
    await d.attendre('la lecture', 'window.ici?.lecture === 1 && window.ici.pas_morceau > 2');
    d.jouer(minilab.touche(45, 90));
    await d.attendre('l’Acide s’entend', `window.toutes.slice(-5).some((l) => l[${ACIDE}] > -60)`);
    d.jouer(minilab.touche(45, 0));
    await d.jusqua('de quoi garder', () => (d.lampes().minilab.get(0x5a)?.[0] ?? 0) > 60);
    await d.geste([minilab.shiftPad(7)], 'gardé', ecrit(ACIDE));
    await d.entendre(ACIDE, true);
    await d.annulerTout(1);
    d.jouer(minilab.centrale(-1, true));
    await choisie(d, 5, 'Batterie');
    await d.oublier();
    for (const [fut, note] of [60, 62, 64, 65, 67, 69, 71, 72].entries()) {
      d.jouer(minilab.touche(note, 110), minilab.touche(note, 0));
      await d.attendre(`le fût ${fut}`, `window.recus.some((m) => m.type === 'niveaux' && m.futs[${fut}] > -60)`);
    }
    d.jouer(minilab.shiftPad(5));
    await d.attendre('l’arrêt', 'window.ici?.lecture === 0');
    const [la, deja] = [d.faux.dits().length, d.faux.arrives().length];
    const tempo = (m: Arrive): boolean => m.type === 'reglage' && m.id === reglage('morceau.tempo').code;
    for (let i = 0; i < 4; i++) {
      d.jouer(minilab.shiftPad(8));
      if (i < 3) await new Promise((ok) => setTimeout(ok, 400));
    }
    await d.jusqua('le tempo', () => d.faux.arrives().slice(deja).some(tempo));
    const taps = d.faux.dits().slice(la).filter((x) => x.quoi === 'joue').map((x) => x.heure); // prettier-ignore
    const dit = d.faux.arrives().slice(deja).findLast(tempo);
    expect(dit?.type === 'reglage' ? dit.valeur : 0).toBeCloseTo(
      (60_000 * 3) / ((taps.at(-1) ?? 0) - (taps[0] ?? 0)),
      0,
    );
    await d.annulerTout(1);
    await d.sansReproche();
  });

  it('Le live, même en Compo : huit effets tant qu’on tient, les quatre faders, les scènes aux pads B', async () => {
    const d = await ouvrirCompoDuo('live-en-compo', PORTABLE, { projet: quiDure() });
    d.jouer(minilab.pad('B', 2), minilab.lever('B', 2));
    await d.entendre(BASSE, true);
    // Break : ni kick, ni la piste de la tranche 1.
    await d.geste([minilab.pad('A', 0)], 'Break', dose(4));
    await d.entendre(BASSE, false);
    await d.geste([minilab.lever('A', 0)], 'Break lâché', dose(4, 0));
    await d.entendre(BASSE, true);
    for (const k of [1, 2, 3, 4, 5, 6, 7]) {
      await d.geste([minilab.pad('A', k), minilab.pression(k, 127)], `l'effet ${k + 1} à fond`, dose(4 + k, 1));
      await d.geste([minilab.lever('A', k)], `l'effet ${k + 1} lâché`, dose(4 + k, 0));
    }
    for (const k of [0, 1, 2, 3]) {
      await d.geste([0, 60, 127].map((v) => minilab.fader(k, v)), `le fader ${k + 1}`, dose(k, 1)); // prettier-ignore
      await d.geste([60, 0].map((v) => minilab.fader(k, v)), `le fader ${k + 1} en bas`, dose(k, 0)); // prettier-ignore
    }
    await d.rienAAnnuler();
    await d.sansReproche();
  });
});

describe('Live', () => {
  it('Les pads : une rangée par scène, une colonne par place ; à droite, la scène ; en bas, couper d’un doigt', async () => {
    const d = await ouvrirCompoDuo('live', PORTABLE, { projet: quiDure() });
    d.jouer(minilab.shiftPad(4));
    await auMode(d, 'live');
    await d.geste([apc.droite(0)], 'l’Intro', ditLaScene(0));
    // L'Intro n'a pas de basse ; le Refrain a tout.
    await d.entendre(BATTERIE, true);
    await d.entendre(BASSE, false);
    await d.jusqua('l’Intro allumée', () => d.lampes().apc.get(0x70)?.[1] === 1);
    expect(d.lampes().apc.has(56 + 1)).toBe(false);
    d.jouer(...pad(0, 1));
    await d.entendre(BASSE, true);
    await d.jusqua('sa case allumée', () => d.lampes().apc.has(56 + 1));
    await d.photo('matrice');
    // Une piste de plus a sa colonne.
    d.jouer(...pad(0, 5));
    await d.entendre(ACIDE, false);
    await d.annulerTout(2);
    await d.entendre(BASSE, false);
    await d.entendre(ACIDE, true);
    await d.geste([apc.droite(2)], 'le Refrain', ditLaScene(2));
    await d.entendre(BASSE, true);
    d.jouer(...place(6), ...place(2));
    for (const t of [BASSE, ACIDE]) await d.entendre(t, false);
    await d.annulerTout(2);
    for (const t of [BASSE, ACIDE]) await d.entendre(t, true);
    // Sous Shift, ce qui est imprimé ; DRUM ramène en Compo.
    d.jouer(...avecShift('STOP ALL'));
    await d.attendre('l’arrêt', 'window.ici?.lecture === 0');
    d.jouer(...avecShift('DRUM'));
    await auMode(d, 'compo');
    await d.sansReproche();
  });
});

describe('partir et revenir', () => {
  it('débranchés en plein geste, tout se rend et se tait ; rebranchés, tout se rallume', async () => {
    const d = await ouvrirCompoDuo('debrancher', PORTABLE, { projet: vide(ACIDE) });
    await lire(d);
    await d.entendre(BASSE, true);
    d.jouer(...place(5));
    await choisie(d, 5, 'Batterie');
    const avant = d.lampes();
    await d.geste([minilab.pad('A', 0)], 'Break', dose(4));
    await d.entendre(BASSE, false);
    d.jouer(...place(6));
    await d.jusqua('le clavier sur l’Acide', () => surLeClavier(d) === ACIDE);
    // Shift, un pad de notes, une touche, un fader, un bouton de droite : tout est tenu.
    d.jouer(...tenant('NOTE'), apc.pad(4, 0), minilab.touche(50, 100), apc.fader(0, 127), apc.shift(), tenir('MUTE')); // prettier-ignore
    await d.entendre(ACIDE, true);
    await d.brancher();
    await d.entendre(BASSE, true);
    await d.entendre(ACIDE, false);
    const la = d.faux.arrives().length;
    d.jouer(apc.lever(4, 0), minilab.touche(50, 0), ...place(1));
    d.jouer(...place(1));
    await d.brancher('apc', 'minilab');
    expect(d.faux.arrives().slice(la).filter(dose(4))).toEqual([]);
    // Il revient sans Shift, ni MUTE, ni la vue Notes : les places se choisissent.
    d.jouer(...place(5));
    await choisie(d, 5, 'Batterie');
    // Le dernier lot de lumières peut être encore en route.
    await d.releves(10);
    expect(new Map(d.lampes().apc)).toEqual(new Map(avant.apc));
    await d.rienAAnnuler();
    await d.sansReproche();
  });

  it('changer de fenêtre en plein geste : rien ne reste tenu, chaque fenêtre a ses rôles et ses lumières', async () => {
    const d = await ouvrirCompoDuo('fenetres', PORTABLE, { projet: vide(MELODIE) });
    d.jouer(...place(4), ...tenant('NOTE'), apc.pad(4, 0), minilab.pad('A', 0));
    await d.entendre(MELODIE, true);
    await d.app.demander({ faire: 'menu', id: 'fenetre' });
    await d.attendre('la fenêtre d’aujourd’hui', `document.querySelector('.fenetre.modes') === null`);
    await d.entendre(MELODIE, false);
    await d.jusqua('Break rendu', () => dose(4, 0)(d.faux.arrives().findLast((m) => m.type === 'live_dose') as Arrive)); // prettier-ignore
    // Le bouton 6 du bas y est le Kick : l'écran montre la Batterie, aucune feuille ne s'ouvre.
    d.jouer(apc.bas(5));
    await d.jusqua('le Kick', () => d.lampes().apc.has(0x64 + 5) && d.lampes().ecran.includes('Batterie'));
    await d.app.demander({ faire: 'menu', id: 'fenetre' });
    await d.attendre('la fenêtre à deux modes', `document.querySelector('.fenetre.modes') !== null`);
    d.jouer(...place(6));
    await choisie(d, 6, 'Acide');
    await d.sansReproche();
  });
});

describe('à l’écran', () => {
  it('devant chaque tiroir et chaque feuille, un pad écrit, une molette règle, un fader mixe', async () => {
    const d = await ouvrirCompoDuo('tiroirs', PORTABLE, { projet: vide(MELODIE) });
    d.jouer(...place(4), minilab.molette(4, 64), apc.fader(1, 127));
    await choisie(d, 4, 'Melodie');
    let v = 64;
    const toutMarche = async (ou: string): Promise<void> => {
      v = v === 64 ? 40 : 64;
      await d.geste(pad(3, 1), `${ou} : le pas`, ecrit(MELODIE));
      await d.geste([minilab.molette(4, v)], `${ou} : la macro`, regle_('macro.valeur', MELODIE, 4));
      await d.geste([apc.fader(1, v === 64 ? 127 : 0)], `${ou} : le volume`, regle_('tranche.volume', BASSE));
      await d.photo(ou);
      await d.annulerTout(3);
    };
    for (const nom of ['son', 'mixage'] as const) {
      await d.tiroir(nom);
      await toutMarche(nom);
      await d.tiroir(null);
    }
    await d.app.page(`document.querySelector('[data-zone="grille"] .accords button').click()`);
    await d.attendre('les accords', `document.querySelector('section[data-tiroir="accords"]') !== null`);
    await toutMarche('accords');
    await d.tiroir(null);
    // Les pages Contrôleurs, encore celles d'aujourd'hui, s'ouvrent dans cette fenêtre sans lever, à chaque page.
    await d.app.demander({ faire: 'menu', id: 'controleurs' });
    await d.attendre('les contrôleurs', `document.querySelector('[data-feuille="manettes"]') !== null`);
    const pages = await d.app.page<number>(`document.querySelectorAll('[data-feuille] [role=radio], [data-feuille] [role=tab]').length`); // prettier-ignore
    expect(pages).toBeGreaterThan(3);
    for (let i = 0; i < pages; i++) {
      await d.app.page(
        `document.querySelectorAll('[data-feuille] [role=radio], [data-feuille] [role=tab]')[${i}]?.click()`,
      );
      await d.releves(1);
    }
    d.jouer(...place(6));
    await choisie(d, 6, 'Acide');
    await d.sansReproche();
  });

  it('à toutes les tailles : les repères sont là, rien ne sort, tout se touche', async () => {
    const d = await ouvrirCompoDuo('tailles');
    d.jouer(...place(4), apc.pad(3, 6), minilab.molette(0, 40), minilab.molette(0, 60));
    await choisie(d, 4, 'Melodie');
    const T = FENETRE.dock;
    for (const [nom, taille] of Object.entries({ PETITE: [1180, 760] as const, PORTABLE, MOYEN, GRAND })) {
      await d.aLaTaille(taille[0], taille[1]);
      const dits = await d.app.page<string[]>(`[...document.querySelectorAll('[data-zone="son"] .repere > span')].map((e) => e.innerText)`); // prettier-ignore
      expect(
        dits.map((x) => x.toLowerCase()),
        nom,
      ).toEqual([T.molette, T.molettes].map((x) => x.toLowerCase()));
      expect(await d.app.page(HORS_D_ATTEINTE), nom).toEqual([]);
      await d.photo(nom.toLowerCase());
    }
    await d.sansReproche();
  });
});
