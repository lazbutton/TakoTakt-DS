// Le duo à l'essai (S73) : l'app entière, le vrai moteur, et deux faux appareils écrits d'avance (faux-ports.ts). Chaque
// geste des planches Duo, Apc, Minilab, ComposerDuo et JouerDuo, d'un pad jusqu'à ce qui s'entend, puis son annulation ;
// ce que S71 avait calculé ou seulement lu ; et le temps d'un geste, en trames du moteur. Les rôles sans écran :
// src/modele/manettes/essais/ ; devant un faux moteur : grille-manettes.test.ts. Aucun port MIDI ne s'ouvre.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { reglage, type IdReglage } from '../../src/gen/registre';
import { CADRE } from '../../src/interface/textes/cadre';
import { appliquer, BATTERIE as LA_BATTERIE, valeurDe, type Projet } from '../../src/modele';
import { adieu, apc, LUMIERES, minilab, type Envoi } from '../unitaires/duo';
import { ouvrirLeDuo, type Arrive, type VraiDuo } from './faux-ports';
import { morceau } from './grille';
import { APP, lancerApp, MOTEUR, vivant } from './lancer';
import {
  ACCORDS,
  ARPEGE,
  auMorceauDe,
  BASSE,
  BATTERIE,
  GENERAL,
  MELODIE,
  projetFait,
  projetNu,
  regle,
  s,
  toutFermer,
} from './parcours';

afterEach(toutFermer);

/** Le rang d'un réglage dans le protocole. */
const code = (id: IdReglage): number => reglage(id).code;
const FREQUENCE = 48_000;

/** Le morceau des maquettes, dont ces pistes n'ont plus une note. */
function vide(...pistes: number[]): Projet {
  return pistes.reduce((p, tranche) => {
    const pas = Array.from({ length: tranche === LA_BATTERIE ? 512 : 64 }, () => ({ reglages: {}, verrous: {} }));
    return appliquer(p, { op: 'poser_pas', tranche, rang: 0, pas: pas as never }).projet;
  }, morceau());
}

const annulable = `window.elements(${s(CADRE.barre.annuler)}).some((b) => !b.disabled)`;
/** Annule, et vérifie qu'il ne reste rien à annuler. */
async function annulerTout(d: VraiDuo, fois: number): Promise<void> {
  for (let i = 0; i < fois; i++) {
    expect(await d.app.page(annulable), `l'annulation ${i + 1} sur ${fois}`).toBe(true);
    await d.annuler();
  }
  await d.attendre(`plus rien à annuler après ${fois}`, `!(${annulable})`);
}

/** Ce que mettent les gestes, d'un message de l'appareil à celui que l'app en fait, arrivé au moteur : en millisecondes de
 * l'horloge qui date le MIDI, et en trames d'une carte à 48 kHz. Rien ne s'y juge : la machine est chargée, tout s'y
 * dit. (Les trames que compte le moteur muet, elles, traînent dès qu'il saute un bloc.) */
const direLesRetards = (quoi: string, l: readonly number[]): void => {
  const [pire = 0, milieu = 0] = [Math.max(...l), l.toSorted((a, b) => a - b)[Math.floor(l.length / 2)]];
  const trames = (ms: number): number => Math.round((ms * FREQUENCE) / 1000);
  console.log(`${quoi}, ${l.length} fois : ${pire.toFixed(1)} ms au pire (${trames(pire)} trames), ${milieu.toFixed(1)} au milieu (${trames(milieu)})`); // prettier-ignore
};

/** Joue ce geste, attend le message qu'il fait partir, et rend les millisecondes entre les deux. */
async function geste(d: VraiDuo, l: readonly Envoi[], quoi: string, est: (m: Arrive) => boolean): Promise<number> {
  const [avant, joues] = [d.faux.arrives().length, d.faux.dits().length];
  d.jouer(...l);
  let m: Arrive | undefined;
  await d.jusqua(quoi, () => (m = d.faux.arrives().slice(avant).find(est)) !== undefined);
  const joue = d.faux.dits().slice(joues).filter((x) => x.quoi === 'joue').at(l.length - 1); // prettier-ignore
  return (m?.heure ?? NaN) - (joue?.heure ?? NaN);
}
const ecrit =
  (tranche: number) =>
  (m: Arrive): boolean =>
    (m.type === 'reglages' || m.type === 'reglage') && m.tranche === tranche;
const ditLaScene =
  (scene: number) =>
  (m: Arrive): boolean =>
    (m.type === 'scene' || m.type === 'lire_deroule') && m.scene === scene;
const dose = (geste_: number) => (m: Arrive) => m.type === 'live_dose' && m.geste === geste_;

const lire = [apc.shift(), apc.droite(7), apc.shift(false)] as const;
const shift = (e: Envoi): Envoi[] => [apc.shift(), e, apc.shift(false)];

/** Demande les spectres, et les range avec la place qu'on entendait. */
async function ecouter(d: VraiDuo): Promise<void> {
  await d.app.page(`(async () => {
    window.entendus = [];
    window.atelier.moteur.recevoir((lot) => {
      for (const m of lot) if (m.type === 'spectres') window.entendus.push({
        pas: window.ici?.lecture === 1 ? window.ici.pas_morceau : null, t: m.tranches.map((x) => [...x.points]) });
    });
    const { lancement } = await window.atelier.moteur.etat();
    await window.atelier.moteur.envoyer(lancement, [{ type: 'ecoute', sondes: 255, spectres: 1 }]);
  })()`);
}
/** La bande du spectre où tombe cette fréquence. */
const bande = (hz: number): number => Math.floor((64 * Math.log10(hz / 20)) / 3);
const hzDe = (note: number): number => 440 * 2 ** ((note - 69) / 12);
/** Attend que la note la plus forte de cette tranche soit celle-ci, dans n spectres neufs. */
async function entendreLaNote(d: VraiDuo, tranche: number, note: number, n = 3): Promise<void> {
  await d.app.page('window.entendus.length = 0');
  await d.attendre(
    `la note ${note} sur la tranche ${tranche}`,
    `window.entendus.filter(({ t }) => { const p = t[${tranche}]; const h = Math.max(...p);
      return h > -60 && Math.abs(p.indexOf(h) - ${bande(hzDe(note))}) <= 1; }).length >= ${n}`,
  );
}
/** Le plus fort d'une tranche entre deux fréquences, sur n spectres neufs, dans ces pas d'un motif de 16. */
async function fort(
  d: VraiDuo,
  tranche: number,
  hz: readonly [number, number],
  n = 40,
  pas = [0, 16],
): Promise<number> {
  await d.app.page('window.entendus.length = 0');
  return d.attendre<number>(
    `${n} spectres`,
    `((l) => l.length >= ${n} && Math.max(...l.map(({ t }) => Math.max(...t[${tranche}].slice(${bande(hz[0])}, ${bande(hz[1]) + 1})))))(
      window.entendus.filter((e) => e.pas !== null && e.pas % 16 >= ${pas[0]} && e.pas % 16 < ${pas[1]}))`,
  );
}

/** Une piste en sinus, les autres muettes : le spectre dit la note. */
const enSinus = (tranche: number) => [
  regle(tranche, 'osc1.onde', 3),
  regle(tranche, 'filtre1.actif', 0),
  regle(tranche, 'env_ampli.attaque', 5),
  regle(tranche, 'env_ampli.relache', 5),
];

describe('composer, avec le vrai moteur', () => {
  it('une mesure aux pads, deux pages : chaque pad s’entend, s’allume, et s’annule', async () => {
    const d = await ouvrirLeDuo('composer', { projet: vide(BATTERIE) });
    d.jouer(apc.bas(BATTERIE));
    await d.jusqua('la Batterie sur l’APC et sur l’écran du MiniLab', () => {
      const l = d.faux.lampes();
      return l.apc.has(0x64 + BATTERIE) && l.ecran.includes('Batterie');
    });
    d.jouer(...lire);
    await d.attendre('la lecture', 'window.ici?.lecture === 1');
    await d.tait(BATTERIE);
    // Kick sur les temps, Caisse sur 2 et 4 ; la page 2 pour la seconde moitié.
    const retards: number[] = [];
    const pads: readonly (readonly [page: number, rangee: number, colonne: number])[] = [
      [0, 0, 0], [0, 0, 4], [0, 1, 4], [1, 0, 0], [1, 0, 4], [1, 1, 4],
    ]; // prettier-ignore
    let page = 0;
    for (const [p, r, c] of pads) {
      if (p !== page) {
        d.jouer(apc.droite(p));
        await d.jusqua(`la page ${p}`, () => d.faux.lampes().apc.has(0x70 + p));
        page = p;
      }
      retards.push(await geste(d, [apc.pad(r, c)], `le pas ${p * 8 + c}`, ecrit(BATTERIE)));
      d.jouer(apc.lever(r, c));
    }
    await d.sonne(BATTERIE);
    await d.jusqua('les trois pads de la page', () =>
      [56, 60, 52].every((n) => (d.faux.lampes().apc.get(n)?.[1] ?? 3) !== 3),
    );
    await d.photo('mesure');
    const { projet } = await d.enregistrer();
    const frappes = [0, 1].map((fut) =>
      Array.from({ length: 16 }, (_, k) => k).filter(
        (k) => valeurDe(projet, { tranche: BATTERIE, rang: fut * 64 + k, id: 'frappe.actif' }) === 1,
      ),
    );
    expect(frappes).toEqual([
      [0, 4, 8, 12],
      [4, 12],
    ]);
    direLesRetards('un pas posé d’un pad', retards);
    // Un pad allumé se retire quand on le lâche.
    await geste(d, [apc.pad(1, 4), apc.lever(1, 4)], 'le pas retiré', ecrit(BATTERIE));
    await annulerTout(d, 7);
    await d.tait(BATTERIE);
    await d.sansReproche();
  });

  it('tenir un pas et jouer une touche : le pas prend sa note et sa force, et on l’entend ; une seule annulation', async () => {
    const d = await ouvrirLeDuo('tenir-jouer', {
      projet: projetNu(...enSinus(MELODIE), regle(MELODIE, 'motif.longueur', 16)),
    });
    await ecouter(d);
    d.jouer(apc.bas(MELODIE), ...lire);
    await d.attendre('la lecture', 'window.ici?.lecture === 1');
    await d.tait(MELODIE);
    await geste(d, [apc.pad(0, 0)], 'le pas posé', ecrit(MELODIE));
    await geste(d, [minilab.touche(81, 90)], 'la note prise', ecrit(MELODIE));
    d.jouer(minilab.touche(81, 0), apc.lever(0, 0));
    await entendreLaNote(d, MELODIE, 81);
    const { projet } = await d.enregistrer();
    const pas = (id: IdReglage): number => valeurDe(projet, { tranche: MELODIE, rang: 0, id });
    expect([pas('pas.actif'), pas('pas.note'), pas('pas.velocite')]).toEqual([1, 81, 90]);
    await annulerTout(d, 1);
    await d.tait(MELODIE);
    await d.sansReproche();
  });

  // Le bloc de la carte, celui de d'habitude et le plus grand des Réglages : la note attend le suivant.
  it.each([
    [48_000, 512],
    [44_100, 1024],
  ])(
    'le relâché attend la note, à %i Hz, par blocs de %i : jouée juste avant de lever le pad, elle est prise',
    async (frequence, bloc) => {
      const d = await ouvrirLeDuo(`releve-${bloc}`, {
      projet: projetNu(...enSinus(MELODIE), regle(MELODIE, 'motif.longueur', 16), regle(MELODIE, 'pas.actif', 1), regle(MELODIE, 'pas.note', 60)),
    }); // prettier-ignore
      await d.app.page(`window.atelier.moteur.etat().then(({ lancement }) =>
      window.atelier.moteur.envoyer(lancement, [{ type: 'sortie', id: '', frequence: ${frequence}, bloc: ${bloc} }]))`);
      d.jouer(apc.bas(MELODIE), ...lire);
      await d.attendre('la lecture', 'window.ici?.lecture === 1');
      // Ce que la page apprend, dans l'ordre : la note passe par la carte, le pad non.
      await d.app.page(`(() => {
      window.suite = [];
      window.atelier.moteur.recevoir((lot) => { for (const m of lot) {
        if (m.type === 'surface_midi' && m.entree === 'apc-c' && (m.message[0] & 0xf0) === 0x80 && m.message[1] < 64) window.suite.push('lever');
        if (m.type === 'note_jouee' && m.midi === 1 && m.velocite > 0) window.suite.push('note');
      } });
    })()`);
      /** La rangée du pas 0, comptée du haut ; −1 : le pas n'y est plus. */
      const rangee = (): number => {
        const l = d.faux.lampes().apc;
        return [0, 1, 2, 3, 4, 5, 6, 7].find((r) => l.has((7 - r) * 8)) ?? -1;
      };
      await d.jusqua('la note sur un pad', () => rangee() >= 0);
      for (let i = 0; i < 25; i++) {
        const r = rangee();
        const note = i % 2 === 0 ? 62 : 60;
        await geste(d, [apc.pad(r, 0), minilab.touche(note, 80), apc.lever(r, 0), minilab.touche(note, 0)], `la note ${i}`, ecrit(MELODIE)); // prettier-ignore
        await d.attendre(`le lever ${i}`, `window.suite.length === ${2 * (i + 1)}`);
        await d.jusqua(`le pas ${i} sur la rangée de sa note`, () => rangee() >= 0 && rangee() !== r);
        // À un autre moment du bloc et de la ronde.
        await new Promise((ok) => setTimeout(ok, (i * 7) % 40));
      }
      expect(await d.app.page('window.suite')).toEqual(Array.from({ length: 50 }, (_, i) => (i % 2 === 0 ? 'note' : 'lever'))); // prettier-ignore
      const { projet } = await d.enregistrer();
      const pas = (id: IdReglage): number => valeurDe(projet, { tranche: MELODIE, rang: 0, id });
      expect([pas('pas.actif'), pas('pas.note'), pas('pas.velocite')]).toEqual([1, 62, 80]);
      await d.sansReproche();
    },
  );

  it('tenir un pas et tourner une molette : le verrou ne vaut que pour ce pas, on l’entend, et il s’annule', async () => {
    // Le son de la planche, deux notes pareilles aux pas 0 et 8 ; sa première macro est « Brillance ».
    const d = await ouvrirLeDuo('tenir-tourner', {
      projet: projetFait(vide(ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE), [
        regle(MELODIE, 'motif.longueur', 16),
        ...[0, 8].flatMap((k) => [regle(MELODIE, 'pas.actif', 1, k), regle(MELODIE, 'pas.note', 59, k)]),
      ]),
    });
    await ecouter(d);
    d.jouer(apc.bas(MELODIE), ...lire);
    await d.sonne(MELODIE);
    const AIGUS = [2500, 12_000] as const;
    const brillance = async (): Promise<readonly [zero: number, huit: number]> => {
      await d.releves(40);
      return [await fort(d, MELODIE, AIGUS, 12, [1, 3]), await fort(d, MELODIE, AIGUS, 12, [9, 11])];
    };
    const avant = await brillance();
    expect(Math.abs(avant[0] - avant[1])).toBeLessThan(3);
    const rangee = [0, 1, 2, 3, 4, 5, 6, 7].find((r) => d.faux.lampes().apc.has((7 - r) * 8)) ?? 0;
    d.jouer(minilab.molette(0, 64));
    d.jouer(apc.pad(rangee, 0));
    await geste(d, [minilab.molette(0, 30), minilab.molette(0, 0)], 'le verrou', (m) => m.type === 'verrou' && m.tranche === MELODIE); // prettier-ignore
    d.jouer(apc.lever(rangee, 0));
    const tenu = await brillance();
    console.log(`Brillance, pas 0 et pas 8, en dB : ${s([avant, tenu].map((l) => l.map(Math.round)))}`);
    expect(tenu[0]).toBeLessThan(avant[0] - 6);
    expect(Math.abs(tenu[1] - avant[1])).toBeLessThan(3);
    await d.photo('verrou');
    await annulerTout(d, 1);
    expect(Math.abs((await brillance())[0] - avant[0])).toBeLessThan(3);
    // Sans pas tenu, la même molette règle le son entier.
    await geste(d, [minilab.molette(0, 64), minilab.molette(0, 20), minilab.molette(0, 0)], 'la macro', ecrit(MELODIE));
    const partout = await brillance();
    expect(Math.max(partout[0] - avant[0], partout[1] - avant[1])).toBeLessThan(-6);
    await annulerTout(d, 1);
    await d.sansReproche();
  });
});

/** « Refrain », où tout joue, dure ; les autres scènes aussi : rien ne passe tout seul à la suivante. */
const quiDure = (): Projet =>
  projetFait(
    morceau(),
    [0, 1, 2, 3, 4, 5].map((k) => auMorceauDe('scene.cycle', 64, k)),
  );
const moteurSurLaScene = (scene: number): string =>
  `window.recus.filter((m) => m.type === 'deroule').at(-1)?.scene === ${scene}`;

describe('jouer, avec le vrai moteur', () => {
  it('une scène d’un bouton de l’APC, d’un pad B du MiniLab ; une case de la matrice s’entend et s’annule', async () => {
    const d = await ouvrirLeDuo('scenes', { projet: quiDure() });
    d.jouer(minilab.shiftPad(4));
    await d.attendre('Jouer', `document.querySelector('.fenetre').dataset.lieu === 'jouer'`);
    // L'Intro n'a ni basse, ni mélodie ; le Refrain a tout ; le Pont n'a pas la basse.
    await geste(d, [apc.droite(0)], 'l’Intro', ditLaScene(0));
    await d.attendre('l’Intro', moteurSurLaScene(0));
    await d.sonne(BATTERIE);
    await d.tait(BASSE);
    const retards = [await geste(d, [apc.droite(2)], 'le Refrain', ditLaScene(2))];
    await d.attendre('le Refrain', moteurSurLaScene(2));
    await d.sonne(BASSE);
    await d.jusqua('le pad B du Refrain au plus fort', () => {
      const [, a = 0] = d.faux.lampes().minilab.get(0x44 + 2) ?? [];
      const [, b = 0] = d.faux.lampes().minilab.get(0x44 + 0) ?? [];
      return a > b;
    });
    retards.push(await geste(d, [minilab.pad('B', 3), minilab.lever('B', 3)], 'le Pont', ditLaScene(3)));
    await d.attendre('le Pont', moteurSurLaScene(3));
    await d.tait(BASSE);
    await d.photo('scenes');
    // Une scène qui n'existe pas : rien.
    const la = d.faux.arrives().length;
    d.jouer(minilab.pad('B', 7), minilab.lever('B', 7), apc.droite(7));

    // La case de la Basse, dans la scène qui joue.
    await geste(d, [apc.pad(3, 1), apc.lever(3, 1)], 'la Basse dans le Pont', (m) => m.type === 'reglage');
    expect(d.faux.arrives().slice(la).filter(ditLaScene(7))).toEqual([]);
    await d.sonne(BASSE);
    await d.jusqua('son pad allumé', () => d.faux.lampes().apc.has(4 * 8 + 1));
    await annulerTout(d, 1);
    await d.tait(BASSE);
    await d.jusqua('son pad éteint', () => !d.faux.lampes().apc.has(4 * 8 + 1));
    direLesRetards('une scène lancée', retards);
    await d.sansReproche();
  });

  it('le live : tenir, appuyer plus fort, lâcher ; les quatre faders ; les huit pads ; rien ne s’annule', async () => {
    const d = await ouvrirLeDuo('live', { projet: quiDure() });
    await ecouter(d);
    await d.lieu('jouer');
    d.jouer(apc.droite(2));
    await d.sonne(BASSE);
    const [KICK, AIGUS, SOMMET] = [[40, 75], [6000, 14_000], [14_000, 19_000]] as const; // prettier-ignore
    const doses = (g: number): number[] =>
      d.faux.arrives().flatMap((m) => (m.type === 'live_dose' && m.geste === g ? [m.dose] : []));
    const repos = { kick: await fort(d, GENERAL, KICK), aigus: await fort(d, GENERAL, AIGUS) };
    const entendre = async (hz: readonly [number, number]): Promise<number> => {
      await d.releves(30);
      return fort(d, GENERAL, hz);
    };

    // Break, tenu : ni kick, ni basse. La pression n'y ajoute rien.
    const retards = [await geste(d, [minilab.pad('A', 0)], 'Break', dose(4))];
    await d.tait(BASSE);
    expect(await entendre(KICK)).toBeLessThan(repos.kick - 15);
    await d.jusqua('son pad blanc', () => (d.faux.lampes().minilab.get(0x34) ?? []).every((c) => c > 100));
    retards.push(await geste(d, [minilab.lever('A', 0)], 'Break lâché', dose(4)));
    await d.sonne(BASSE);
    expect(doses(4)).toEqual([0.5, 0]);

    // Les Bits : 8 bits au repos du doigt, 4 à fond ; ce qu'ils ajoutent dans l'aigu grandit avec la pression.
    await geste(d, [minilab.pad('A', 4)], 'les Bits', dose(8));
    const pose = await entendre(SOMMET);
    const montee = [20, 40, 60, 80, 100, 120, 127];
    await geste(d, montee.map((v) => minilab.pression(4, v)), 'la pression', (m) => m.type === 'live_dose' && m.geste === 8 && m.dose === 1); // prettier-ignore
    const fond = await entendre(SOMMET);
    await d.photo('bits');
    await geste(d, [minilab.pression(4, 0), minilab.lever('A', 4)], 'les Bits lâchés', (m) => dose(8)(m) && m.type === 'live_dose' && m.dose === 0); // prettier-ignore
    const rendu = await entendre(AIGUS);
    console.log(`les aigus : ${s({ repos: repos.aigus, pose, fond, rendu })} dB`);
    expect(Math.abs(rendu - repos.aigus)).toBeLessThan(4);
    // De 0,5 à 1 sans revenir en arrière, puis le doigt s'allège et s'en va.
    const dites = doses(8);
    expect([dites[0], ...dites.slice(-3)]).toEqual([0.5, 1, 0.5, 0]);
    expect(dites.slice(0, -2)).toEqual(dites.slice(0, -2).toSorted((a, b) => a - b));
    expect(fond).toBeLessThan(pose - 10);

    // Les faders, du bas : Filtre ferme les aigus ; Écho, Réverbe, Distorsion partent aussi au moteur.
    const monter = [0, 40, 80, 127];
    for (const k of [0, 1, 2, 3]) {
      await geste(d, monter.map((v) => minilab.fader(k, v)), `le fader ${k + 1}`, (m) => m.type === 'live_dose' && m.geste === k && m.dose === 1); // prettier-ignore
      if (k === 0) expect(await entendre(AIGUS)).toBeLessThan(repos.aigus - 30);
      await geste(d, [...monter].reverse().map((v) => minilab.fader(k, v)), `le fader ${k + 1} en bas`, (m) => m.type === 'live_dose' && m.geste === k && m.dose === 0); // prettier-ignore
    }
    expect(await entendre(AIGUS)).toBeGreaterThan(repos.aigus - 4);
    // Les huit pads A : chacun prend son effet, aucun ne reste.
    for (const k of [0, 1, 2, 3, 4, 5, 6, 7]) {
      retards.push(await geste(d, [minilab.pad('A', k)], `l'effet ${k + 1}`, dose(4 + k)));
      await geste(d, [minilab.lever('A', k)], `l'effet ${k + 1} lâché`, (m) => dose(4 + k)(m) && m.type === 'live_dose' && m.dose === 0); // prettier-ignore
    }
    await d.attendre('plus aucun effet', `document.querySelector('button[data-effet][aria-pressed=true]') === null`);
    direLesRetards('un effet pris ou lâché', retards);
    expect(await d.app.page(annulable)).toBe(false);
    await d.sansReproche();
  });
});

/** Les réglages des contrôleurs tels que l'app les garde, changés avant qu'elle ne s'ouvre pour de bon : la page
 * Contrôleurs les écrit au même endroit. Rend le dossier des données où ils sont. */
async function avecCesReglages(nom: string, reglages: object): Promise<string> {
  const donnees = join(APP, '..', 'essais-app', `duo-donnees-${nom}-${process.pid}`);
  const app = lancerApp(`duo-reglages-${nom}`, { ATELIER_RESTE: '1', ATELIER_DONNEES: donnees });
  await app.resultat();
  await app.page(`localStorage.setItem('manettes', ${s(s({ reglages }))})`);
  await app.demander({ faire: 'fermer' }).catch(() => undefined);
  await app.fin;
  return donnees;
}

describe('la piste choisie', () => {
  it('liés, choisir sur l’un change l’autre, l’écran et le clavier', async () => {
    const d = await ouvrirLeDuo('lies', { projet: vide(ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE) });
    await d.lire();
    const partout = (piste: number, nom: string): Promise<void> =>
      d.jusqua(`${nom} partout`, () => {
        const l = d.faux.lampes();
        return l.apc.has(0x64 + piste) && !l.apc.has(0x64 + ((piste + 1) % 5)) && l.ecran.includes(nom);
      });
    d.jouer(apc.bas(BASSE));
    await partout(BASSE, 'Basse');
    await d.jusqua('le clavier sur la Basse', () => {
      const m = d.faux.arrives().findLast((x) => x.type === 'midi_piste');
      return m?.type === 'midi_piste' && m.tranche === BASSE;
    });
    d.jouer(minilab.touche(40, 100));
    await d.sonne(BASSE, 1);
    d.jouer(minilab.touche(40, 0));
    // De la molette du MiniLab, avec Shift : l'APC suit.
    d.jouer(minilab.centrale(1, true));
    await partout(ARPEGE, 'Arpege');
    await d.jusqua('le clavier sur l’Arpège', () => {
      const m = d.faux.arrives().findLast((x) => x.type === 'midi_piste');
      return m?.type === 'midi_piste' && m.tranche === ARPEGE;
    });
    await d.oublier();
    d.jouer(minilab.touche(60, 100));
    await d.sonne(ARPEGE, 1);
    d.jouer(minilab.touche(60, 0));
    // Kick, la sixième colonne : l'écran montre la Batterie.
    d.jouer(apc.bas(5));
    await d.jusqua('le Kick', () => d.faux.lampes().apc.has(0x64 + 5) && d.faux.lampes().ecran.includes('Batterie'));
    await d.tait(ARPEGE);
    expect(await d.app.page(annulable)).toBe(false);
    await d.sansReproche();
  });

  it('détachés, chacun garde la sienne : le clavier joue une piste pendant que les pads en écrivent une autre', async () => {
    const donnees = await avecCesReglages('detaches', { lies: false });
    const d = await ouvrirLeDuo('detaches', {
      projet: vide(ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE),
      env: { ATELIER_DONNEES: donnees },
    });
    await d.lire();
    const ecran = (nom: string): Promise<void> => d.jusqua(`${nom} au MiniLab`, () => d.faux.lampes().ecran.includes(nom)); // prettier-ignore
    d.jouer(minilab.centrale(1, true));
    await ecran('Basse');
    d.jouer(apc.bas(BATTERIE));
    await d.jusqua('la Batterie sur l’APC', () => d.faux.lampes().apc.has(0x64 + BATTERIE));
    await ecran('Basse');
    await geste(d, [apc.pad(0, 0), apc.lever(0, 0)], 'le kick', ecrit(BATTERIE));
    await d.sonne(BATTERIE);
    await d.oublier();
    d.jouer(minilab.touche(40, 100));
    await d.sonne(BASSE, 1);
    d.jouer(minilab.touche(40, 0));
    // Une molette règle la piste du MiniLab, pas celle de l'écran.
    await geste(d, [minilab.molette(1, 64), minilab.molette(1, 90)], 'la macro de la Basse', ecrit(BASSE));
    await annulerTout(d, 2);
    await d.tait(BATTERIE);
    await d.sansReproche();
  });
});

describe('le reste des planches', () => {
  it('l’APC et Shift : isoler, couper, les banques, les faders, la page, l’octave, les notes, arrêter', async () => {
    const d = await ouvrirLeDuo('shift', { projet: morceau() });
    d.jouer(apc.bas(BASSE), ...lire);
    await d.sonne(BASSE);
    await d.jusqua('la Basse', () => d.faux.lampes().apc.has(0x64 + BASSE));
    const regle_ = (id: IdReglage, tranche: number, rang = 0) => (m: Arrive): boolean =>
      m.type === 'reglage' && m.id === code(id) && m.tranche === tranche && m.rang === rang; // prettier-ignore

    await geste(d, shift(apc.droite(1)), 'la Basse isolée', regle_('tranche.solo', BASSE));
    await d.tait(BATTERIE);
    await d.sonne(BASSE);
    await d.annuler();
    await d.sonne(BATTERIE);
    await geste(d, shift(apc.droite(2)), 'la Basse coupée', regle_('tranche.muet', BASSE));
    await d.tait(BASSE);
    await d.annuler();
    await d.sonne(BASSE);

    // Un fader part du haut : rien tant qu'il n'est pas passé sur la valeur, puis il la mène jusqu'en bas.
    const la = d.faux.arrives().length;
    d.jouer(apc.fader(1, 127), apc.fader(1, 126));
    await d.releves(5);
    expect(d.faux.arrives().slice(la).filter(regle_('tranche.volume', BASSE))).toEqual([]);
    await geste(
      d,
      [80, 40, 10, 0].map((v) => apc.fader(1, v)),
      'le volume',
      regle_('tranche.volume', BASSE),
    );
    await d.tait(BASSE);
    await d.annuler();
    await d.sonne(BASSE);
    // Le neuvième : le général.
    await geste(
      d,
      [127, 60, 0].map((v) => apc.fader(8, v)),
      'le général',
      regle_('tranche.volume', GENERAL),
    );
    await d.tait(GENERAL);
    await d.annuler();
    await d.sonne(GENERAL);

    for (const [bouton, id, tranche, rang, k] of [
      [1, 'tranche.pano', BASSE, 0, 1],
      [2, 'tranche.envoi_echo', BASSE, 0, 1],
      [2, 'tranche.envoi_reverbe', BASSE, 0, 1],
      [3, 'macro.valeur', BASSE, 2, 2],
    ] as const) {
      d.jouer(...shift(apc.bas(bouton)));
      await geste(
        d,
        [127, 90, 40, 0].map((v) => apc.fader(k, v)),
        id,
        regle_(id, tranche, rang),
      );
      await d.annuler();
    }
    d.jouer(...shift(apc.bas(0)));
    await d.attendre('plus rien à annuler', `!(${annulable})`);

    // Page + et Page −, sur les pas.
    d.jouer(...shift(apc.bas(7)));
    await d.jusqua('la page 2', () => d.faux.lampes().apc.has(0x71));
    d.jouer(...shift(apc.bas(6)));
    await d.jusqua('la page 1', () => d.faux.lampes().apc.has(0x70));

    // Oct. + : la Mélodie montre une autre octave, ses pads changent.
    d.jouer(apc.bas(MELODIE));
    await d.jusqua('la Mélodie', () => d.faux.lampes().apc.has(0x64 + MELODIE) && d.faux.lampes().apc.has(4 * 8));
    d.jouer(...shift(apc.bas(4)));
    await d.jusqua('une octave plus haut', () => !d.faux.lampes().apc.has(4 * 8));
    d.jouer(...shift(apc.bas(5)));
    await d.jusqua('et retour', () => d.faux.lampes().apc.has(4 * 8));

    d.jouer(...lire);
    await d.attendre('l’arrêt', 'window.ici?.lecture === 0');
    // Les notes : les pads jouent la gamme, et tenir tient.
    await d.tait(MELODIE);
    d.jouer(...shift(apc.droite(6)));
    await d.jusqua('la gamme sur les pads', () => [...d.faux.lampes().apc.keys()].filter((n) => n < 64).length > 50);
    await d.photo('notes');
    await d.oublier();
    d.jouer(apc.pad(4, 2));
    await d.sonne(MELODIE, 10);
    d.jouer(apc.lever(4, 2));
    await d.tait(MELODIE);
    d.jouer(...shift(apc.droite(0)));
    await d.attendre('les scènes', `document.querySelector('.fenetre').dataset.lieu === 'jouer'`);
    d.jouer(...shift(apc.droite(5)));
    await d.attendre('les pas', `document.querySelector('.fenetre').dataset.lieu === 'composer'`);
    expect(await d.app.page(annulable)).toBe(false);
    await d.sansReproche();
  });

  it('l’APC sur un fût : son fader, le couper, l’isoler, un pas tenu qui en prend un autre ; et garder', async () => {
    const d = await ouvrirLeDuo('futs', { projet: vide(MELODIE) });
    const fut = (n: number): string => `window.recus.filter((m) => m.type === 'niveaux').slice(-40).map((m) => m.futs[${n}])`; // prettier-ignore
    const bat = async (n: number): Promise<void> => {
      await d.oublier();
      await d.attendre(`le fût ${n} bat`, `Math.max(...${fut(n)}) > -60`);
    };
    const muet = async (n: number): Promise<void> => {
      // Ce qui sonnait finit d'abord.
      await d.attendre(`le fût ${n} se tait`, `(${fut(n)}).length === 40 && Math.max(...${fut(n)}) < -100`);
    };
    d.jouer(apc.bas(5), ...lire);
    await d.jusqua('le Kick', () => d.faux.lampes().apc.has(0x64 + 5));
    await bat(0);
    await geste(d, shift(apc.droite(2)), 'le Kick coupé', ecrit(BATTERIE));
    await muet(0);
    await d.annuler();
    await bat(0);
    await geste(
      d,
      [127, 60, 0].map((v) => apc.fader(5, v)),
      'le fader du Kick',
      ecrit(BATTERIE),
    );
    await muet(0);
    await d.annuler();
    await bat(0);
    await geste(d, shift(apc.droite(1)), 'le Kick seul', ecrit(BATTERIE));
    await d.tait(BASSE);
    await muet(2);
    await bat(0);
    await annulerTout(d, 1);
    await d.sonne(BASSE);

    // Le premier pas du Kick tenu, on joue le Clap (la cinquième touche blanche) : il s'ajoute à ce pas.
    d.jouer(apc.pad(0, 0));
    await geste(d, [minilab.touche(67, 80)], 'le Clap sur ce pas', ecrit(BATTERIE));
    d.jouer(minilab.touche(67, 0), apc.lever(0, 0));
    const { projet } = await d.enregistrer();
    const pas = (rang: number, id: IdReglage): number => valeurDe(projet, { tranche: BATTERIE, rang, id });
    expect([pas(0, 'frappe.actif'), pas(4 * 64, 'frappe.actif'), pas(4 * 64, 'frappe.velocite')]).toEqual([1, 1, 80]);
    await annulerTout(d, 1);

    // Garder ●, de l'APC.
    d.jouer(apc.bas(MELODIE));
    await d.jusqua('la Mélodie', () => d.faux.lampes().ecran.includes('Melodie'));
    await d.tait(MELODIE);
    d.jouer(minilab.touche(71, 90));
    await d.sonne(MELODIE, 2);
    d.jouer(minilab.touche(71, 0));
    await d.jusqua('de quoi garder', () => (d.faux.lampes().minilab.get(0x5a)?.[0] ?? 0) > 60);
    await geste(d, shift(apc.droite(3)), 'gardé', ecrit(MELODIE));
    await annulerTout(d, 1);
    await d.sansReproche();
  });

  it('le MiniLab : jouer et garder, les huit fûts, le son d’à côté, lire, arrêter, taper le tempo', async () => {
    const d = await ouvrirLeDuo('minilab', { projet: vide(BASSE, MELODIE, BATTERIE) });
    d.jouer(apc.bas(MELODIE), minilab.shiftPad(6));
    await d.attendre('la lecture', 'window.ici?.lecture === 1 && window.ici.pas_morceau > 2');
    // Une phrase, puis ● : elle est dans les pas.
    await d.tait(MELODIE);
    d.jouer(minilab.touche(71, 90));
    await d.sonne(MELODIE, 2);
    d.jouer(minilab.touche(71, 0));
    await d.jusqua('de quoi garder', () => (d.faux.lampes().minilab.get(0x5a)?.[0] ?? 0) > 60);
    await geste(d, [minilab.shiftPad(7)], 'gardé', ecrit(MELODIE));
    const { projet } = await d.enregistrer();
    const notes = Array.from({ length: 64 }, (_, k) => k).filter(
      (k) => valeurDe(projet, { tranche: MELODIE, rang: k, id: 'pas.actif' }) === 1,
    );
    expect(notes.map((k) => valeurDe(projet, { tranche: MELODIE, rang: k, id: 'pas.note' }))).toEqual([71]);
    await annulerTout(d, 1);

    // Batterie choisie : à partir de C3, une touche blanche par fût.
    d.jouer(apc.bas(BATTERIE));
    await d.jusqua('la Batterie', () => d.faux.lampes().ecran.includes('Batterie'));
    await d.tait(BATTERIE);
    await d.oublier();
    const BLANCHES = [60, 62, 64, 65, 67, 69, 71, 72];
    for (const [fut, note] of BLANCHES.entries()) {
      d.jouer(minilab.touche(note, 110), minilab.touche(note, 0));
      await d.attendre(`le fût ${fut}`, `window.recus.some((m) => m.type === 'niveaux' && m.futs[${fut}] > -60)`);
    }

    // La molette : le son suivant s'écoute sans s'écrire, la pousser le garde.
    d.jouer(apc.bas(BASSE));
    await d.jusqua('la Basse', () => d.faux.lampes().ecran.includes('Basse'));
    const nom = d.faux.lampes().ecran;
    await geste(d, [minilab.centrale(1)], 'le son suivant', ecrit(BASSE));
    await d.jusqua('son nom à l’écran du MiniLab', () => d.faux.lampes().ecran !== nom && d.faux.lampes().ecran.includes('Basse')); // prettier-ignore
    expect(await d.app.page(annulable)).toBe(false);
    await d.oublier();
    d.jouer(minilab.touche(36, 100));
    await d.sonne(BASSE, 1);
    d.jouer(minilab.touche(36, 0), minilab.pousser(), minilab.pousser(false));
    await d.attendre('gardé', annulable);
    await annulerTout(d, 1);
    await d.jusqua('l’ancien son', () => d.faux.lampes().ecran === nom);

    d.jouer(minilab.shiftPad(5));
    await d.attendre('l’arrêt', 'window.ici?.lecture === 0');
    d.jouer(minilab.shiftPad(6));
    await d.attendre('la lecture', 'window.ici?.lecture === 1');
    // Quatre taps : l'heure est celle où le moteur les a reçus, pas celle où l'app les lit.
    const tempo = (m: Arrive): boolean => m.type === 'reglage' && m.id === code('morceau.tempo');
    const [la, deja] = [d.faux.dits().length, d.faux.arrives().length];
    for (let i = 0; i < 4; i++) {
      d.jouer(minilab.shiftPad(8));
      if (i < 3) await new Promise((ok) => setTimeout(ok, 400));
    }
    await d.jusqua('le tempo', () => d.faux.arrives().slice(deja).some(tempo));
    const taps = d.faux.dits().slice(la).filter((x) => x.quoi === 'joue').map((x) => x.heure); // prettier-ignore
    const attendu = (60_000 * 3) / ((taps.at(-1) ?? 0) - (taps[0] ?? 0));
    const dit = d.faux.arrives().slice(deja).findLast(tempo);
    expect(dit?.type === 'reglage' ? dit.valeur : 0).toBeCloseTo(attendu, 0);
    await annulerTout(d, 1);
    await d.sansReproche();
  });
});

describe('partir et revenir', () => {
  it('débranchés en plein geste, tout se rend et se tait ; rebranchés, tout se rallume', async () => {
    const d = await ouvrirLeDuo('debrancher', { projet: quiDure() });
    await d.lieu('jouer');
    d.jouer(apc.droite(2));
    await d.sonne(BASSE);
    // Break et une touche tenus, un pas tenu.
    await geste(d, [minilab.pad('A', 0)], 'Break', dose(4));
    await d.tait(BASSE);
    d.jouer(apc.bas(ARPEGE), minilab.touche(60, 100));
    // En plein geste : le bouton et la touche entendus, puis débranchés. Dans le même instant, le moteur dit ses ports
    // avant les gestes qui attendent (porter_le_midi : un appareil qui arrive doit être connu avant son premier pad),
    // et l'app n'écoute pas le bouton d'un appareil parti : la piste restait Accords, l'écran aussi au retour (8 passes
    // sur 15 sous six boucles vides, et sur la machine de la CI le 24 décembre 2026).
    await d.jusqua('l’Arpège choisi', () => d.faux.lampes().ecran.includes('Arpege'));
    await d.attendre('la touche entendue', `window.recus.some((m) => m.type === 'note_jouee' && m.midi === 1)`);
    await d.brancher();
    // Le moteur relâche la touche ; l'app rend Break.
    await d.sonne(BASSE);
    const lachees = `window.recus.filter((m) => m.type === 'note_jouee' && m.midi === 1).map((m) => m.velocite > 0).join()`;
    await d.attendre('la touche relâchée', `${lachees} === 'true,false'`);
    // Ce que joue un appareil absent n'arrive nulle part ; revenu, il est tout allumé.
    const la = d.faux.arrives().length;
    d.jouer(minilab.pad('A', 0), apc.droite(0));
    await d.brancher('apc', 'minilab');
    expect(
      d.faux
        .arrives()
        .slice(la)
        .filter((m) => dose(4)(m) || ditLaScene(0)(m)),
    ).toEqual([]);
    const l = d.faux.lampes();
    expect([l.apc.size > 10, l.minilab.has(0x34), l.ecran.includes('Arpege')]).toEqual([true, true, true]);
    await geste(d, [minilab.pad('A', 0), minilab.lever('A', 0)], 'Break encore', dose(4));
    expect(await d.app.page(annulable)).toBe(false);
    await d.sansReproche();
  });

  it('un moteur qui tombe : le suivant sait ce qui est une surface avant d’entendre le premier pad', async () => {
    const d = await ouvrirLeDuo('relance', { projet: quiDure() });
    const { moteur } = (await d.app.demander({ faire: 'etat' })) as { moteur: { pid: number } };
    await d.oublier();
    process.kill(moteur.pid, 'SIGKILL'); // le nôtre, par son numéro
    const ouverts = (): number => d.faux.dits().filter((x) => x.quoi === 'ouvert').length;
    await d.jusqua('le moteur suivant', () => ouverts() === 2);
    // Dès que ses ports s'ouvrent, une pluie de pads : pris pour des touches, ils joueraient des notes.
    for (let i = 0; i < 20; i++) {
      d.jouer(apc.pad(7, 1), apc.lever(7, 1), minilab.pad('A', 1), minilab.lever('A', 1));
      await new Promise((ok) => setTimeout(ok, 4));
    }
    await d.jusqua('les pads de nouveau allumés', () => {
      const dits = d.faux.dits();
      const depuis = dits.findLastIndex((x) => x.quoi === 'ouvert');
      return dits.slice(depuis).some((x) => x.quoi === 'envoi' && x.port === LUMIERES.apc && x.octets.length > 100);
    });
    const types = d.faux.arrives().map((m) => m.type);
    const roles = types.flatMap((t, i) => (t === 'midi_surface' ? [i] : []));
    expect(roles.length).toBe(3);
    expect(Math.max(...roles)).toBeLessThan(types.indexOf('midi_lire'));
    const joues = d.faux.dits().slice(d.faux.dits().findLastIndex((x) => x.quoi === 'ouvert')).filter((x) => x.quoi === 'joue'); // prettier-ignore
    expect(joues.length).toBeGreaterThan(20);
    await d.lire();
    await d.sonne(BATTERIE);
    expect((await d.recus('note_jouee')).filter((m) => m.midi === 1)).toEqual([]);
  });

  it.each(['fermer', 'quitter'] as const)(
    '%s l’app éteint les deux appareils avant que le moteur ne parte',
    async (comment) => {
      const d = await ouvrirLeDuo(comment);
      await d.jusqua('allumés', () => d.faux.lampes().apc.size > 5 && d.faux.lampes().minilab.size > 5);
      await d.app.demander({ faire: comment }).catch(() => undefined);
      await d.app.fin;
      expect(vivant(d.app.processus.pid ?? 0)).toBe(false);
      const { apc: a, minilab: m, ecran } = d.faux.lampes();
      expect([a.size, m.size, ecran.replace(/\W/g, '')]).toEqual([0, 0, '']);
      // Le moteur a tout envoyé avant de finir : ce sont ses derniers mots.
      const derniers = d.faux.dits().slice(-2).map((x) => [x.quoi, x.port, x.octets]); // prettier-ignore
      expect(derniers).toEqual([
        ['envoi', LUMIERES.apc, adieu('apc')],
        ['envoi', LUMIERES.minilab, adieu('minilab')],
      ]);
    },
  );
});

describe('le temps d’un geste', () => {
  it('d’un pad à ce qu’il fait, morceau en lecture', async () => {
    const d = await ouvrirLeDuo('retards', { projet: projetFait(vide(BATTERIE), [auMorceauDe('morceau.tempo', 124)]) });
    d.jouer(apc.bas(BATTERIE), ...lire);
    await d.attendre('la lecture', 'window.ici?.lecture === 1');
    await d.jusqua('la Batterie', () => d.faux.lampes().apc.has(0x64 + BATTERIE));
    const pause = (i: number): Promise<void> => new Promise((ok) => setTimeout(ok, 7 + ((i * 13) % 40)));
    const fois = async (quoi: string, n: number, faire: (i: number) => Promise<number>): Promise<void> => {
      const l: number[] = [];
      for (let i = 0; i < n; i++) {
        l.push(await faire(i));
        await pause(i);
      }
      direLesRetards(quoi, l);
    };
    await fois('un pas posé', 40, async (i) => {
      const [r, c] = [Math.floor(i / 8), i % 8];
      const t = await geste(d, [apc.pad(r, c)], `le pas ${i}`, ecrit(BATTERIE));
      d.jouer(apc.lever(r, c));
      return t;
    });
    // Le même pad, jusqu'à la lumière qui lui répond.
    await fois('la lumière d’un pad', 30, async (i) => {
      const n = d.faux.dits().length;
      d.jouer(apc.pad(6 + (i % 2), i % 8));
      const suite = () => d.faux.dits().slice(n);
      const pad = (7 - (6 + (i % 2))) * 8 + (i % 8);
      await d.jusqua('sa lumière', () => suite().some((x) => x.quoi === 'envoi' && x.port === LUMIERES.apc && x.octets.some((o, k) => k % 3 === 1 && o === pad))); // prettier-ignore
      const [de, a] = [suite().find((x) => x.quoi === 'joue'), suite().find((x) => x.quoi === 'envoi' && x.port === LUMIERES.apc)]; // prettier-ignore
      d.jouer(apc.lever(6 + (i % 2), i % 8));
      return (a?.heure ?? NaN) - (de?.heure ?? NaN);
    });
    await fois('un effet pris, puis lâché', 40, (i) =>
      geste(d, [i % 2 === 0 ? minilab.pad('A', 1) : minilab.lever('A', 1)], `l’effet ${i}`, dose(5)),
    );
    d.jouer(minilab.molette(0, 64));
    await fois('un cran de molette', 40, (i) =>
      geste(d, [minilab.molette(0, i % 2 === 0 ? 40 : 64)], `la molette ${i}`, ecrit(BATTERIE)),
    );
    await d.lieu('jouer');
    await fois('une scène', 20, (i) => geste(d, [minilab.pad('B', i % 5), minilab.lever('B', i % 5)], `la scène ${i}`, ditLaScene(i % 5))); // prettier-ignore
    await d.sansReproche();
  });
});

describe('une app publiée', () => {
  it('n’a pas de quoi allumer les faux ports : aucun mot d’eux dans l’app, et son moteur les refuse avec une carte son', () => {
    // Ils ne s'allument que par le script que ces essais donnent à la place du moteur ; qu'une app publiée n'écoute pas
    // ATELIER_MOTEUR est essayé dans securite.test.ts, et le refus du programme dans moteur/essais/lien/faux_ports.cpp.
    const fichiers = readdirSync(APP, { recursive: true, withFileTypes: true }).filter((f) => f.isFile());
    expect(fichiers.length).toBeGreaterThan(5);
    const parlent = fichiers.filter((f) => readFileSync(join(f.parentPath, f.name)).includes('faux-midi'));
    expect(parlent.map((f) => f.name)).toEqual([]);
    const r = spawnSync(MOTEUR, ['--prise', join(APP, 'jamais'), '--faux-midi', APP], { encoding: 'utf8', input: '' });
    expect([r.status, r.stderr]).toEqual([2, "atelier-moteur : --faux-midi ne va qu'avec --sans-son\n"]);
  });
});
