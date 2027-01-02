// REC, CAPTURE et les pads dans les sections de COMPOSE (S828), sans fenêtre : les vrais états de l'app, et ce que dirait le
// moteur écrit à la main. Ce qu'on joue ne change que la section où on l'entend ; le témoin lit les pas de chaque section, sans
// les lois qui écrivent. Devant le moteur : essais/app/compose-rec.test.ts et compose-manettes.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { reglage, type IdReglage } from '../../src/gen/registre';
import { touches } from '../../src/interface/bureau/bandes/jouer/touches.svelte';
import { ecriture } from '../../src/interface/bureau/compo/etat.svelte';
import { texteDe } from '../../src/interface/bureau/compose/editeur/dire';
import { parole } from '../../src/interface/bureau/compose/editeur/parole.svelte';
import { moment } from '../../src/interface/bureau/compo/reperes/moment.svelte';
import { compose } from '../../src/interface/bureau/compose/etat.svelte';
import { bureau } from '../../src/interface/bureau/etat.svelte';
import { idee } from '../../src/interface/bureau/harmonie/idee.svelte';
import { change } from '../../src/interface/bureau/live/change.svelte';
import { ecranDuBureau as pads } from '../../src/interface/bureau/manettes/ecran.svelte';
import { prise } from '../../src/interface/bureau/rec/prise.svelte';
import { reprendre } from '../../src/interface/bureau/rec/reprendre';
import { nouveauGeste } from '../../src/interface/composants/gestes';
import { annulation } from '../../src/interface/etabli/defaire';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { live } from '../../src/interface/etat/live.svelte';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import {
  appliquer,
  auMorceau,
  BATTERIE,
  caseDuBras,
  detacher,
  dupliquerLaSection,
  ecrireCible,
  lesPistes,
  longueurDuFut,
  longueurDuMotif,
  pasDe,
  pasEcrit,
  projetNeuf,
  rangDAccord,
  rangDeFrappe,
  tourDe,
  TRANCHES_DE_PISTE,
  valeurDe,
  variationJouee,
  type Operation,
  type Pas,
  type Projet,
} from '../../src/modele';
import { Hasard } from '../../src/modele/essais/hasard';
import type { MessageDuMoteur } from '../../src/pont/api';

const [ACCORDS, BASSE, MELODIE] = [0, 1, 3] as const;
const AUCUNE = 255;
const regler = (id: IdReglage, valeur: number, tranche?: number, rang = 0): Operation => ({
  op: 'regler',
  adresse: tranche === undefined ? auMorceau(id, rang) : { tranche, rang, id },
  valeur,
});
const faire = (p: Projet, ...l: readonly (Operation | null)[]): Projet =>
  l.reduce((q, o) => (o === null ? q : appliquer(q, o).projet), p);
const poser = (tranche: number, rang: number, ...pas: readonly Pas[]): Operation => ({ op: 'poser_pas', tranche, rang, pas }); // prettier-ignore
const note = (n: number): Pas => pasDe({ 'pas.actif': 1, 'pas.note': n });

// --- Le témoin : ce qu'on entend, section par section -------------------------------------------------------------

const texte = (x: Pas | undefined): string => {
  if (x === undefined) return '.';
  const joue = x.reglages['pas.actif'] === 1 || x.reglages['frappe.actif'] === 1;
  const trie = (o: object): unknown => Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1));
  return joue || Object.keys(x.verrous).length > 0 ? JSON.stringify([trie(x.reglages), trie(x.verrous)]) : '.';
};
function entendu(p: Projet, s: number, tranche: number): readonly string[] {
  const piste = p.pistes[tranche];
  if (piste === undefined || caseDuBras(p, s, tranche)?.joue !== true) return ['muet'];
  const de = variationJouee(p, tranche, s);
  const lire = (l: readonly Pas[], n: number, tour: number): string =>
    Array.from({ length: n }, (_, k) => texte(l[pasEcrit(de, k, tour)])).join('');
  if (piste.futs.length === 0) return [lire(piste.pas, longueurDuMotif(piste), tourDe(piste))];
  return piste.futs.map((f, i) => lire(f.frappes, longueurDuFut(piste, i), tourDe(piste, i)));
}
/** « section/bras », et ce qu'on y entend. */
const tout = (p: Projet): Map<string, string> =>
  new Map(
    Array.from({ length: valeurDe(p, auMorceau('morceau.nb_scenes')) }, (_, s) => s).flatMap((s) =>
      lesPistes(p).map(({ tranche }) => [`${s}/${tranche}`, entendu(p, s, tranche).join('|')] as const),
    ),
  );
const changees = (a: Map<string, string>, b: Map<string, string>): string[] =>
  [...b].flatMap(([cle, x]) => (a.get(cle) === x ? [] : [cle]));
/** Les pas de la phrase de cette section qui jouent, et leur note. */
function joues(s: number, tranche: number = MELODIE, fut?: number): string[] {
  const p = atelier.projet;
  const piste = p.pistes[tranche];
  if (piste === undefined) return [];
  const de = variationJouee(p, tranche, s);
  const l = fut === undefined ? piste.pas : (piste.futs[fut]?.frappes ?? []);
  return Array.from({ length: longueurDuMotif(piste) }, (_, k) => k).flatMap((k) => {
    const r = l[pasEcrit(de, k, tourDe(piste))]?.reglages ?? {};
    return r['pas.actif'] === 1 ? [`${k}:${r['pas.note'] ?? 60}`] : r['frappe.actif'] === 1 ? [`${k}`] : [];
  });
}
const verrous = (s: number, tranche: number, cible: string): string[] => {
  const piste = atelier.projet.pistes[tranche];
  const de = variationJouee(atelier.projet, tranche, s);
  return Array.from({ length: 16 }, (_, k) => k).flatMap((k) => {
    const v = piste?.pas[pasEcrit(de, k)]?.verrous[cible];
    return v === undefined ? [] : [`${k}:${v}`];
  });
};
/** La ligne sous la grille, entière. */
const dit = (): string => {
  const d = parole.ici;
  return d === null ? '' : texteDe(d, (s) => `S${s + 1}`, () => true); // prettier-ignore
};
const octets = (): string => JSON.stringify(atelier.projet);

// --- Le moteur, écrit à la main -----------------------------------------------------------------------------------

const tours = (depuis: number, jusqua: number): MessageDuMoteur => ({ type: 'tours', depuis, jusqua, tours: [] }) as unknown as MessageDuMoteur; // prettier-ignore
const position = (pas: number, scene: number, lecture = 1): MessageDuMoteur =>
  ({ type: 'position', lecture, pas_morceau: pas, mesure: Math.floor(pas / 16), tempo: 120, scene, scene_suivante: AUCUNE, mesure_scene: 0, accord: 0 }) as unknown as MessageDuMoteur; // prettier-ignore
const jouee = (pas: number, n: number, velocite = 90, tranche: number = MELODIE): MessageDuMoteur =>
  ({ type: 'note_jouee', tranche, note: n, velocite, midi: 1, lecture: 1, pas_morceau: pas }) as MessageDuMoteur;
/** Quatre mesures par section : on entend celle-ci, partie à cette mesure. */
const dans = (scene: number, depuis: number): MessageDuMoteur[] => [
  { type: 'deroule', lecture: 1, fini: 0, scene, mesure: 1, mesures: 4, pas_scene: 0, suivante: scene + 1, demandee: 0, reste: 4 } as MessageDuMoteur, // prettier-ignore
  tours(depuis, depuis + 4),
  position(16 * depuis, scene),
];
/** Joue cette note, et la tient un pas et demi. */
const jouer = (pas: number, n: number, scene: number, tranche: number = MELODIE): void =>
  pont.dire([position(pas, scene), jouee(pas, n, 90, tranche), position(pas + 1.5, scene), jouee(pas + 1.5, n, 0, tranche)]); // prettier-ignore
const arreter = (pas: number, scene: number): void => pont.dire([tours(0, 65_535), position(pas, scene, 0)]);

/** Cinq bras, et « n » sections de quatre mesures qui jouent toutes la même chose, chacune depuis son premier pas. */
function morceau(n = 3, ...plus: readonly Operation[]): Projet {
  let p = faire(
    projetNeuf('Essai'),
    regler('motif.suit', 0, MELODIE),
    regler('motif.sens', 5, MELODIE),
    poser(MELODIE, 0, note(60), pasDe({}), note(64)),
    poser(ACCORDS, 0, note(60)),
    poser(BASSE, 0, pasDe({ 'pas.actif': 1 })),
    ...[0, 4, 8, 12].map((k) => poser(BATTERIE, rangDeFrappe(0, k), pasDe({ 'frappe.actif': 1 }))),
    regler('morceau.nb_scenes', 1),
    regler('scene.cycle', 4),
    regler('morceau.repart', 1),
    ...plus,
  );
  for (let i = 1; i < n; i++) p = faire(p, dupliquerLaSection(p, 0));
  return p;
}
async function ouvrir(
  p: Projet,
  section = 1,
  tranche: number = MELODIE,
  lieu: 'compose' | 'compo' | 'live' = 'compose',
) {
  // prettier-ignore
  expect(await atelier.ouvrirImporte(p)).toBe(true);
  // L'arrêt qu'ouvrir demande part maintenant, pas au milieu de ce qu'on va jouer.
  magasin.presser();
  bureau.aller(lieu);
  compose.montrer(section);
  bureau.choisir(tranche);
  if (lieu !== 'compo') fins.push(atelier.menerLeMorceau(() => compose.section));
  fins.push(prise.suivre());
}
function envoyes(type: string): unknown[] {
  magasin.presser();
  return pont.envoyes.filter((m) => m.type === type);
}

let pont: FauxPont;
let fins: (() => void)[] = [];
/** L'heure qu'il est, quand un essai la mène ; chacun commence loin après celui d'avant. */
let heure = 1e9;
function menerLHeure(): void {
  heure += 1e6;
  vi.spyOn(performance, 'now').mockImplementation(() => heure);
}
beforeEach(() => {
  live.energie = 0;
  pont = new FauxPont();
  pont.reponse = 'abandonner';
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('window', Object.assign(globalThis, { atelier: pont }));
  fins = [atelier.brancher(pont), magasin.brancher(pont)];
  pont.demarrer();
});
afterEach(() => {
  for (const f of fins.toReversed()) f();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('REC', () => {
  it('quatre mesures dans une section n’y changent qu’elle ; un seul « défaire » rend tout', async () => {
    await ouvrir(morceau(3, regler('motif.longueur', 64, MELODIE)));
    const [avant, ecrit] = [tout(atelier.projet), octets()];
    prise.basculer();
    pont.dire(dans(1, 0));
    for (const [i, pas] of [3.1, 17.9, 34, 62].entries()) jouer(pas, 70 + i, 1);
    // Un rien avant la barre, LOOP repart : c'est le premier pas.
    pont.dire([position(63.7, 1), jouee(63.8, 77), ...dans(1, 4), position(65.5, 1), jouee(65.6, 77, 0), position(70, 1)]); // prettier-ignore
    expect(joues(1)).toEqual(['0:77', '2:64', '3:70', '18:71', '34:72', '62:73']);
    expect(changees(avant, tout(atelier.projet))).toEqual([`1/${MELODIE}`]);
    prise.fermer();
    atelier.annuler();
    expect(octets()).toBe(ecrit);
  });

  it('en SONG, chaque section garde ce qu’on y a joué ; celle qu’on n’a pas jouée ne bouge pas', async () => {
    await ouvrir(morceau(4), 1);
    const avant = tout(atelier.projet);
    prise.basculer();
    pont.dire(dans(1, 4));
    jouer(69, 70, 1);
    // Juste avant la barre : déjà à celle qui vient.
    pont.dire([position(127.7, 1), jouee(127.8, 71), ...dans(2, 8), position(129.2, 2), jouee(129.3, 71, 0)]);
    jouer(133, 72, 2);
    prise.fermer();
    expect([1, 2].map((s) => joues(s))).toEqual([['0:60', '2:64', '5:70'], ['0:71', '2:64', '5:72']]); // prettier-ignore
    expect(changees(avant, tout(atelier.projet))).toEqual([`1/${MELODIE}`, `2/${MELODIE}`]);
  });

  it('un kit, un bras qui s’y tait : la frappe s’y écrit, et il s’y rallume', async () => {
    const p = faire(morceau(2), regler('scene.batterie', 0, undefined, 1));
    await ouvrir(p, 1, BATTERIE);
    const avant = tout(atelier.projet);
    prise.basculer();
    pont.dire(dans(1, 4));
    jouer(66, 1, 1, BATTERIE);
    prise.fermer();
    expect([joues(1, BATTERIE, 1), joues(0, BATTERIE, 1)]).toEqual([['2'], []]);
    expect(changees(avant, tout(atelier.projet))).toEqual([`1/${BATTERIE}`]);
  });

  it('un bouton tourné s’écrit dans sa section ; l’ancien verrou qu’on n’a pas atteint revient, le son aussi', async () => {
    menerLHeure();
    const cible = ecrireCible('filtre1.coupure', 0);
    const verrou = (pas: number, valeur: number): Operation => ({ op: 'verrouiller', tranche: MELODIE, pas, cible, valeur }); // prettier-ignore
    await ouvrir(morceau(3, verrou(4, 300), verrou(8, 500)));
    const a = { tranche: MELODIE, rang: 0, id: 'filtre1.coupure' } as const;
    const [avant, base] = [tout(atelier.projet), atelier.valeur(a)];
    prise.basculer();
    pont.dire([...dans(1, 4), position(66.5, 1)]);
    const geste = nouveauGeste();
    for (const [pas, v] of [
      [67.1, 900],
      [68.1, 1000],
      [69.1, 1100],
    ] as const) {
      // prettier-ignore
      atelier.regler(a, v, geste);
      heure += 100;
      pont.dire([position(pas, 1)]);
    }
    // Huit attend devant : ôté, le temps de savoir si la main y va.
    expect(verrous(1, MELODIE, cible)).toEqual(['3:900', '4:1000', '5:1100']);
    heure += 1000;
    pont.dire([position(69.5, 1)]);
    expect(verrous(1, MELODIE, cible)).toEqual(['3:900', '4:1000', '5:1100', '8:500']);
    expect(atelier.valeur(a)).toBe(base);
    expect(changees(avant, tout(atelier.projet))).toEqual([`1/${MELODIE}`]);
    prise.fermer();
  });

  it('un bouton tourné là où le bras se tait ne l’y fait pas jouer', async () => {
    menerLHeure();
    await ouvrir(faire(morceau(2), regler('scene.melodie', 0, undefined, 1)));
    prise.basculer();
    pont.dire([...dans(1, 4), position(66.5, 1)]);
    atelier.regler({ tranche: MELODIE, rang: 0, id: 'filtre1.coupure' }, 900, nouveauGeste());
    pont.dire([position(67.1, 1), position(68.1, 1)]);
    prise.fermer();
    expect(caseDuBras(atelier.projet, 1, MELODIE)?.joue).toBe(false);
    expect(entendu(atelier.projet, 0, MELODIE).join()).not.toContain('900');
  });

  it('dans COMPO, comme avant : dans la lettre qui joue', async () => {
    await ouvrir(morceau(2), 1, MELODIE, 'compo');
    prise.basculer();
    pont.dire([tours(0, 65_535), position(0, 1)]);
    jouer(5, 70, 1);
    prise.fermer();
    expect([joues(0), variationJouee(atelier.projet, MELODIE, 1)]).toEqual([['0:60', '2:64', '5:70'], 0]);
  });
});

describe('CAPTURE', () => {
  it('à l’arrêt, dans la section où l’on a joué, même si l’on en regarde une autre', async () => {
    await ouvrir(morceau(3), 1);
    const [avant, ecrit] = [tout(atelier.projet), octets()];
    pont.dire(dans(1, 4));
    jouer(69, 70, 1);
    jouer(73, 71, 1);
    arreter(76, 1);
    compose.montrer(2);
    reprendre();
    expect(joues(1)).toEqual(['0:60', '2:64', '5:70', '9:71']);
    // La page montre ce qui vient de s'écrire.
    expect([compose.section, dit()]).toEqual([1, 'ITS OWN NOW']);
    expect(changees(avant, tout(atelier.projet))).toEqual([`1/${MELODIE}`]);
    atelier.annuler();
    expect(octets()).toBe(ecrit);
  });
  it('plus de place pour un motif à elle : la ligne nomme les sections qui changent avec', async () => {
    // Huit mesures : un bras n'en garde que deux motifs.
    await ouvrir(morceau(4, regler('motif.longueur', 128, MELODIE)), 0);
    const avant = tout(atelier.projet);
    pont.dire(dans(1, 4));
    jouer(120, 70, 1);
    pont.dire(dans(2, 8));
    jouer(133, 71, 2);
    arreter(136, 2);
    compose.montrer(1);
    reprendre();
    expect(changees(avant, tout(atelier.projet))).toEqual([0, 1, 2, 3].map((s) => `${s}/${MELODIE}`));
    expect(compose.section).toBe(2);
    expect(dit()).toMatch(/^ALSO CHANGES S1 \+ S4/);
  });
  it('un dernier tour à cheval sur deux sections s’écrit dans les deux, d’un seul « défaire »', async () => {
    await ouvrir(morceau(3), 1);
    const ecrit = octets();
    pont.dire(dans(1, 4));
    jouer(125, 70, 1);
    pont.dire(dans(2, 8));
    jouer(133, 71, 2);
    arreter(136, 2);
    reprendre();
    expect([0, 1, 2].map((s) => joues(s))).toEqual([['0:60', '2:64'], ['0:60', '2:64', '13:70'], ['0:60', '2:64', '5:71']]); // prettier-ignore
    atelier.annuler();
    expect(octets()).toBe(ecrit);
  });
});

describe('les pads', () => {
  /** Écrit ce pas des pads, comme le fait un rôle : d'après la grille qu'ils montrent. */
  const pad = (tranche: number, rang: number, pas: Pas, geste = nouveauGeste()): void =>
    pads.ecrire(pads.grille(tranche), poser(tranche, rang, pas), geste);

  it('écrivent dans la section qu’on regarde, qu’on l’entende ou non ; le cadre suit, le pas tenu reste', async () => {
    await ouvrir(morceau(3), 2);
    pont.dire(dans(0, 0));
    const [avant, ecrit] = [tout(atelier.projet), octets()];
    pads.choisirCeux([2, 5]);
    const geste = nouveauGeste();
    pad(MELODIE, 5, note(72), geste);
    expect([joues(2), pads.choisis]).toEqual([
      ['0:60', '2:64', '5:72'],
      [2, 5],
    ]);
    pads.verrouiller(MELODIE, 5, (rang) => ({ op: 'verrouiller', tranche: MELODIE, pas: rang, cible: 'filtre1.coupure', valeur: 800 }), geste); // prettier-ignore
    expect(verrous(2, MELODIE, 'filtre1.coupure')).toEqual(['5:800']);
    expect(changees(avant, tout(atelier.projet))).toEqual([`2/${MELODIE}`]);
    // La grille des pads est celle de la section : son pas 5 est bien le sien.
    expect(pads.grille(MELODIE).partition.rang(5)).toBe(5);
    atelier.annuler();
    expect(octets()).toBe(ecrit);
  });

  it('vide ici, plein ailleurs : tenir CLIP STOP ne retire pas le bras ; vide partout, si', async () => {
    const pres = (): { readonly vide: boolean } => ({ vide: pads.vide(MELODIE) });
    await ouvrir(morceau(2), 0);
    pads.vider(MELODIE, nouveauGeste());
    expect([joues(0), joues(1)]).toEqual([[], ['0:60', '2:64']]);
    expect(pres().vide).toBe(false);
    const ecrit = octets();
    pads.vider(MELODIE, nouveauGeste());
    expect(octets()).toBe(ecrit);
    // Dans LIVE non plus.
    bureau.aller('live');
    expect(pres().vide).toBe(false);
    bureau.aller('compose');
    compose.montrer(1);
    pads.vider(MELODIE, nouveauGeste());
    expect(pres().vide).toBe(true);
  });

  it('de COMPOSE à SOUND, ils écrivent encore dans la section ; de COMPO, dans la lettre qui joue', async () => {
    await ouvrir(morceau(3), 1);
    const avant = tout(atelier.projet);
    bureau.aller('sound');
    pad(MELODIE, 5, note(72));
    expect(changees(avant, tout(atelier.projet))).toEqual([`1/${MELODIE}`]);
    for (const f of fins.splice(2)) f();
    pad(MELODIE, 9, note(72));
    expect(joues(0)).toEqual(['0:60', '2:64', '9:72']);
  });

  it('vider, doubler : sa phrase à elle ; les autres gardent la leur', async () => {
    await ouvrir(morceau(3), 1);
    const avant = tout(atelier.projet);
    pads.vider(MELODIE, nouveauGeste());
    expect([joues(0), joues(1), joues(2)]).toEqual([['0:60', '2:64'], [], ['0:60', '2:64']]);
    expect(changees(avant, tout(atelier.projet))).toEqual([`1/${MELODIE}`]);
    pad(MELODIE, 3, note(70));
    pads.doubler(MELODIE, nouveauGeste());
    expect([joues(0), joues(1), joues(2)]).toEqual([
      ['0:60', '2:64', '16:60', '18:64'],
      ['3:70', '19:70'],
      ['0:60', '2:64', '16:60', '18:64'],
    ]);
  });

  it('sur une idée qui attend : rien ne s’écrit, et KEEP l’écrit dans sa section', async () => {
    await ouvrir(morceau(2), 1);
    const [avant, ecrit] = [tout(atelier.projet), octets()];
    idee.demander();
    expect(idee.tient).toBe(true);
    pad(MELODIE, 7, note(71));
    expect([octets(), idee.tient]).toEqual([ecrit, true]);
    expect(ecriture.notes.map((x) => x.k)).toContain(7);
    idee.garder();
    expect(joues(1)).toContain('7:71');
    expect(changees(avant, tout(atelier.projet))).toEqual([`1/${MELODIE}`]);
  });

  it('une basse écrit le degré de l’accord de la section qu’on regarde', async () => {
    let p = morceau(2);
    p = faire(p, detacher(p, 1), regler('accord.fondamentale', 5, undefined, rangDAccord(1, 0)));
    await ouvrir(p, 1, BASSE);
    pont.dire(dans(0, 0));
    const fa = 36 + 5 + 12 * Number(p.pistes[BASSE]?.motif['motif.octave'] ?? 0);
    expect(pads.grille(BASSE).partition.pourJouer(0, fa)['pas.degre']).toBe(0);
    compose.montrer(0);
    expect(pads.grille(BASSE).partition.pourJouer(0, fa)['pas.degre']).not.toBe(0);
  });

  it('une section qui prend la suite A en son milieu : le degré est sous l’accord que montre la grille', async () => {
    // I puis vi, quatre mesures chacun ; les deux sections en font quatre, d'un trait.
    let p = faire(morceau(2), regler('morceau.repart', 0), regler('morceau.nb_accords', 2), regler('motif.longueur', 16, BASSE)); // prettier-ignore
    p = faire(p, regler('accord.fondamentale', 0, undefined, 0), regler('accord.duree', 16, undefined, 0), regler('accord.fondamentale', 9, undefined, 1), regler('accord.duree', 16, undefined, 1)); // prettier-ignore
    await ouvrir(p, 1, BASSE);
    const la = 36 + 9 + 12 * Number(p.pistes[BASSE]?.motif['motif.octave'] ?? 0);
    const degre = (): unknown => pads.grille(BASSE).partition.pourJouer(0, la)['pas.degre'];
    expect(moment.accords.map((a) => a.classes.has(9))).toEqual([true]);
    expect(degre()).toBe(0);
    // Et de même dans la deuxième moitié d'une seule section, au tour que la grille montre.
    p = faire(p, regler('accord.duree', 8, undefined, 0), regler('accord.duree', 8, undefined, 1));
    await ouvrir(p, 1, BASSE);
    pont.dire([...dans(1, 4), position(16 * 6 + 2, 1)]);
    expect(moment.accords.map((a) => a.classes.has(9))).toEqual([true]);
    expect(degre()).toBe(0);
  });

  it('garder écrit là où l’on a joué', async () => {
    await ouvrir(morceau(2), 1);
    pont.dire(dans(1, 4));
    jouer(71, 70, 1);
    pads.garder(MELODIE);
    expect([joues(0), joues(1)]).toEqual([['0:60', '2:64'], ['0:60', '2:64', '7:70']]); // prettier-ignore
  });
});

describe('un bras lancé à la main', () => {
  const lettres = (tranche: number, lettre: number): MessageDuMoteur =>
    ({ type: 'variations', jouent: TRANCHES_DE_PISTE.map((t) => (t === tranche ? lettre : 0)), attendent: TRANCHES_DE_PISTE.map(() => AUCUNE), mesures: TRANCHES_DE_PISTE.map(() => 0) }) as MessageDuMoteur; // prettier-ignore
  const jouent = { type: 'jouent', pistes: Array.from({ length: 11 }, () => 1), futs: Array.from({ length: 8 }, () => 1) } as unknown as MessageDuMoteur; // prettier-ignore

  it('dans COMPOSE, il revient à sa section dès qu’on y écrit, une fois ; sans cela, rien ne se demande', async () => {
    await ouvrir(morceau(2), 1);
    pont.dire([jouent, ...dans(1, 4), lettres(MELODIE, 0)]);
    pads.ecrire(pads.grille(MELODIE), poser(MELODIE, 5, note(70)), nouveauGeste());
    expect(envoyes('piste_case')).toEqual([]);
    menerLHeure();
    pont.dire([lettres(MELODIE, 6)]);
    for (const k of [6, 7, 8]) pads.ecrire(pads.grille(MELODIE), poser(MELODIE, k, note(70)), nouveauGeste());
    expect(envoyes('piste_case')).toHaveLength(1);
    expect(joues(1)).toEqual(['0:60', '2:64', '5:70', '6:70', '7:70', '8:70']);
  });
  it('dans LIVE, REC écrit dans la lettre qu’on entend, et ne le reprend pas à la main', async () => {
    await ouvrir(morceau(2), 1, MELODIE, 'live');
    menerLHeure();
    pont.dire([jouent, ...dans(1, 4), lettres(MELODIE, 6)]);
    const avant = tout(atelier.projet);
    prise.basculer();
    pont.dire([position(65, 1)]);
    jouer(69, 70, 1);
    prise.fermer();
    expect(atelier.projet.pistes[MELODIE]?.pas[6 * 16 + 5]?.reglages['pas.actif']).toBe(1);
    expect([envoyes('piste_case'), changees(avant, tout(atelier.projet))]).toEqual([[], []]);
  });
});

describe('REC et CAPTURE dans LIVE, une case lancée à la main pendant qu’on joue', () => {
  const lettres = (lettre: number, attend = AUCUNE, mesure = 0): MessageDuMoteur =>
    ({ type: 'variations', jouent: TRANCHES_DE_PISTE.map((t) => (t === MELODIE ? lettre : 0)), attendent: TRANCHES_DE_PISTE.map((t) => (t === MELODIE ? attend : AUCUNE)), mesures: TRANCHES_DE_PISTE.map((t) => (t === MELODIE ? mesure : 0)) }) as MessageDuMoteur; // prettier-ignore
  const jouent = (melodie = 1): MessageDuMoteur =>
    ({ type: 'jouent', pistes: [1, 1, 1, melodie, 1], futs: Array.from({ length: 8 }, () => 1) }) as unknown as MessageDuMoteur; // prettier-ignore
  const ecrits = (lettre: number): number[] =>
    Array.from({ length: 16 }, (_, k) => k).filter((k) => atelier.projet.pistes[MELODIE]?.pas[16 * lettre + k]?.reglages['pas.actif'] === 1); // prettier-ignore
  const C = 2;
  /** Trois sections qui jouent A, et une qui joue C. */
  const troisEtC = (): Projet => faire(morceau(4), regler('scene.variation_melodie', C + 1, undefined, 3));

  it('REC : des croches sans s’arrêter ; dès que la case part, elles vont dans son motif', async () => {
    await ouvrir(troisEtC(), 1, MELODIE, 'live');
    menerLHeure();
    pont.dire([jouent(), ...dans(1, 4), lettres(0)]);
    prise.basculer();
    pont.dire([position(64.1, 1)]);
    for (const k of [1, 5, 9, 13]) {
      heure += 200;
      jouer(64 + k, 70, 1);
    }
    const sienne = variationJouee(atelier.projet, MELODIE, 1);
    expect(sienne).not.toBe(0);
    const avant = tout(atelier.projet);
    pont.dire([lettres(sienne, C, 5)]);
    heure += 200;
    pont.dire([position(80.1, 1), lettres(C)]);
    for (const k of [1, 5, 9]) {
      heure += 200;
      jouer(80 + k, 72, 1);
    }
    prise.fermer();
    expect(ecrits(C)).toEqual([1, 5, 9]);
    expect(changees(avant, tout(atelier.projet))).toEqual([`3/${MELODIE}`]);
  });

  it('REC : un motif que trois sections partagent, et les trois sont nommées', async () => {
    await ouvrir(troisEtC(), 3, MELODIE, 'live');
    menerLHeure();
    pont.dire([jouent(), ...dans(3, 12), lettres(0)]);
    const avant = tout(atelier.projet);
    prise.basculer();
    pont.dire([position(16 * 12 + 0.1, 3)]);
    jouer(16 * 12 + 5, 70, 3);
    prise.fermer();
    expect(changees(avant, tout(atelier.projet))).toEqual([0, 1, 2].map((s) => `${s}/${MELODIE}`));
    // Le haut de LIVE les nomme ; un « défaire », et il n'y a plus rien à dire.
    expect(change.sections).toEqual([0, 1, 2]);
    annulation.defaire();
    expect([change.sections, changees(avant, tout(atelier.projet))]).toEqual([[], []]);
  });

  it('REC : une note jouée avant que la case parte reste à la section, même écrite après', async () => {
    await ouvrir(troisEtC(), 1, MELODIE, 'live');
    menerLHeure();
    pont.dire([jouent(), ...dans(1, 4), lettres(0, C, 5)]);
    const avant = tout(atelier.projet);
    prise.basculer();
    // Jouée un rien avant son pas, le dernier de la mesure : elle attend qu'il soit passé.
    pont.dire([position(78.6, 1), jouee(78.7, 70), lettres(C), position(80.3, 1), position(81, 1), jouee(81, 70, 0)]);
    prise.fermer();
    expect(joues(1)).toContain('15:70');
    expect(changees(avant, tout(atelier.projet))).toEqual([`1/${MELODIE}`]);
  });

  it('REC : une note tenue pendant que son bras change de motif garde sa durée là où elle est écrite', async () => {
    await ouvrir(troisEtC(), 1, MELODIE, 'live');
    menerLHeure();
    pont.dire([jouent(), ...dans(1, 4), lettres(0, C, 5)]);
    prise.basculer();
    pont.dire([position(77, 1), jouee(77.1, 70), position(78, 1), position(80.1, 1), lettres(C)]);
    const c = JSON.stringify(atelier.projet.pistes[MELODIE]?.pas.slice(16 * C, 16 * C + 16));
    heure += 1000;
    pont.dire([position(82, 1), jouee(82.1, 70, 0)]);
    prise.fermer();
    const de = 16 * variationJouee(atelier.projet, MELODIE, 1);
    expect(atelier.projet.pistes[MELODIE]?.pas[de + 13]?.reglages['pas.duree']).toBe(5);
    expect(JSON.stringify(atelier.projet.pistes[MELODIE]?.pas.slice(16 * C, 16 * C + 16))).toBe(c);
  });

  it('REC : tenue jusque dans la scène d’après, de même', async () => {
    await ouvrir(troisEtC(), 1, MELODIE, 'live');
    menerLHeure();
    pont.dire([jouent(), ...dans(1, 4), lettres(C)]);
    prise.basculer();
    pont.dire([position(77, 1), jouee(77.1, 70), position(78, 1)]);
    expect(ecrits(C)).toContain(13);
    heure += 1000;
    // Une scène part : elle emporte ce qu'on tenait à la main.
    pont.dire([...dans(2, 5), lettres(0), position(82, 2), jouee(82.1, 70, 0)]);
    prise.fermer();
    expect(atelier.projet.pistes[MELODIE]?.pas[16 * C + 13]?.reglages['pas.duree']).toBe(5);
    expect([joues(1), joues(2)]).toEqual([['0:60', '2:64'], ['0:60', '2:64']]); // prettier-ignore
  });

  it('CAPTURE, à l’arrêt : dans le motif de la case, pas dans la section', async () => {
    await ouvrir(troisEtC(), 1, MELODIE, 'live');
    menerLHeure();
    pont.dire([jouent(), ...dans(1, 4), lettres(C)]);
    const avant = tout(atelier.projet);
    jouer(69, 70, 1);
    jouer(73, 71, 1);
    arreter(76, 1);
    pont.dire([lettres(0)]);
    reprendre();
    expect(ecrits(C)).toEqual([5, 9]);
    expect(changees(avant, tout(atelier.projet))).toEqual([`3/${MELODIE}`]);
    // Nommée dans LIVE ; et la page la montre, pour qui revient dans COMPOSE.
    expect([change.sections, compose.section]).toEqual([[3], 3]);
  });

  it('CAPTURE : la section a changé de place depuis ; la case garde son motif', async () => {
    await ouvrir(troisEtC(), 1, MELODIE, 'live');
    menerLHeure();
    pont.dire([jouent(), ...dans(1, 4), lettres(C)]);
    jouer(69, 70, 1);
    arreter(76, 1);
    atelier.faire({ op: 'deplacer_scene', de: 1, vers: 3 });
    const avant = tout(atelier.projet);
    reprendre();
    expect([ecrits(C), changees(avant, tout(atelier.projet))]).toEqual([[5], [`2/${MELODIE}`]]);
  });

  it('un bras que la main a fait taire : ce qu’on joue par-dessus va à la section', async () => {
    await ouvrir(troisEtC(), 1, MELODIE, 'live');
    menerLHeure();
    pont.dire([jouent(0), ...dans(1, 4), lettres(0)]);
    const avant = tout(atelier.projet);
    jouer(69, 70, 1);
    reprendre();
    expect(changees(avant, tout(atelier.projet))).toEqual([`1/${MELODIE}`]);
  });
});

it('⌘S pendant une prise : le morceau s’écrit, et elle reste un seul « défaire »', async () => {
  await ouvrir(morceau(2), 1);
  const avant = tout(atelier.projet);
  const textes: string[] = [];
  vi.spyOn(pont.fichiers, 'enregistrerSous').mockImplementation((_, texte) => {
    textes.push(texte);
    return Promise.resolve({ ok: true, chemin: '/essai.atelier', nom: 'essai' });
  });
  prise.basculer();
  pont.dire(dans(1, 4));
  jouer(69, 70, 1);
  expect([await atelier.enregistrer(), textes.length, atelier.modifie]).toEqual([true, 1, false]);
  jouer(73, 71, 1);
  prise.fermer();
  expect([joues(1), atelier.modifie]).toEqual([['0:60', '2:64', '5:70', '9:71'], true]);
  atelier.annuler();
  expect([changees(avant, tout(atelier.projet)), atelier.modifie]).toEqual([[], true]);
});

it('le clavier du Mac joue les accords de la section qu’on regarde, à l’arrêt', async () => {
  let p = morceau(2);
  const septieme = reglage('accord.qualite').choix.findIndex((x) => x.includes('7'));
  p = faire(p, detacher(p, 1), regler('accord.qualite', septieme, undefined, rangDAccord(1, 0)));
  await ouvrir(p, 0, ACCORDS);
  atelier.partirDe(0);
  const simple = touches.sept(ACCORDS).map((n) => n.length);
  atelier.partirDe(1);
  expect(touches.sept(ACCORDS).map((n) => n.length)).not.toEqual(simple);
});

it('mille prises et pads au hasard : seule la section qu’on joue ou qu’on regarde change, tant qu’il y a la place', async () => {
  const h = new Hasard(828);
  const al = (n: number): number => h.entier(n);
  await ouvrir(morceau(4), 0);
  let mesure = 0;
  const touchees = new Set<string>();
  for (let i = 0; i < 1000; i++) {
    if (i % 100 === 0) {
      prise.fermer();
      await atelier.ouvrirImporte(morceau(4));
      bureau.aller('compose');
    }
    const tranche = [MELODIE, BASSE, BATTERIE][al(3)] ?? MELODIE;
    const s = al(4);
    compose.montrer(s);
    bureau.choisir(tranche);
    const avant = tout(atelier.projet);
    if (al(2) === 0) {
      const rang = al(16);
      const pas = tranche === BATTERIE ? pasDe({ 'frappe.actif': 1, 'frappe.velocite': 1 + al(120) }) : pasDe({ 'pas.actif': 1, 'pas.velocite': 1 + al(120) }); // prettier-ignore
      pads.ecrire(pads.grille(tranche), poser(tranche, (tranche === BATTERIE ? 64 * al(8) : 0) + rang, pas), nouveauGeste()); // prettier-ignore
    } else {
      mesure += 4;
      if (!prise.allume) prise.basculer();
      pont.dire(dans(s, mesure));
      for (let k = al(6); k < 50; k += 4 + al(9)) jouer(16 * mesure + k + (al(9) - 4) / 10 + 0.5, tranche === BATTERIE ? al(8) : 50 + al(30), s, tranche); // prettier-ignore
      prise.fermer();
    }
    for (const cle of changees(avant, tout(atelier.projet))) {
      touchees.add(cle);
      expect(`tour ${i} : ${cle}`).toBe(`tour ${i} : ${s}/${tranche}`);
    }
  }
  expect(touchees.size).toBe(12);
});
