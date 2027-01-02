// Écrire dans une section de COMPOSE (S824), sans fenêtre : les vrais gestes de la grille (souris.ts, actes.ts, touches.ts), une
// idée, les mesures, sur le vrai état de l'app. Le témoin ne se sert ni des lois des sections, ni de ce que l'éditeur calcule :
// il lit dans le morceau les pas qu'on entend, section par section, comme le moteur les lit. Devant le moteur :
// essais/app/compose-ecrire.test.ts.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Le dé et IDEA prennent leur première graine à l'horloge, en se chargeant : la même à chaque fois, et un échec se rejoue.
const horloge = vi.hoisted(() => {
  const vraie = Date.now;
  Date.now = () => 4_242;
  return vraie;
});
import { reglage, type IdReglage } from '../../src/gen/registre';
import { melanger } from '../../src/interface/bureau/boucle/tranches';
import { coller, copier, couper, doubler, effacer, longueur, mesures, pousser, toutPrendre, vider } from '../../src/interface/bureau/compo/actes'; // prettier-ignore
import { ecriture } from '../../src/interface/bureau/compo/etat.svelte';
import { bandeDesForces } from '../../src/interface/bureau/compo/forces';
import { jeu } from '../../src/interface/bureau/compo/jeu.svelte';
import { reglages, REGLAGES } from '../../src/interface/bureau/compo/reglages';
import { departDesMotifs } from '../../src/interface/bureau/compo/reperes/depart';
import { moment } from '../../src/interface/bureau/compo/reperes/moment.svelte';
import { teteFine } from '../../src/interface/bureau/compo/reperes/tete';
import { auPas, copierVers, mettre, notes, voir, type Vue } from '../../src/interface/bureau/compo/loi';
import { commencer, lacher, oterSous, suivre, type Ici, type Surface } from '../../src/interface/bureau/compo/souris';
import { texteDe, type Dit } from '../../src/interface/bureau/compose/editeur/dire';
import { dansLaSection, lesEtapes } from '../../src/interface/bureau/compose/editeur/ecrire';
import { parole } from '../../src/interface/bureau/compose/editeur/parole.svelte';
import { piece as editeur } from '../../src/interface/bureau/compose/editeur/piece';
import { compose } from '../../src/interface/bureau/compose/etat.svelte';
import { laRegle } from '../../src/interface/bureau/compose/accords/regle';
import { laMain } from '../../src/interface/bureau/compose/main.svelte';
import { lecture } from '../../src/interface/bureau/compose/lecture.svelte';
import { placeDeCompose } from '../../src/interface/bureau/compose/place';
import { clavier } from '../../src/interface/bureau/clavier';
import { ecran } from '../../src/interface/bureau/ecran.svelte';
import { accord } from '../../src/interface/bureau/harmonie/accord.svelte';
import { mettreEnPlace } from '../../src/interface/bureau/place';
import { manettes } from '../../src/interface/etat/manettes.svelte';
import { bande } from '../../src/interface/modes/zones/pistes/bande.svelte';
import type { Tenu } from '../../src/modele/manettes/compo/types';
import { Suivie } from '../../src/interface/bureau/compose/suivie';
import { tirage } from '../../src/interface/bureau/compose/ligne/tirage.svelte';
import { bureau } from '../../src/interface/bureau/etat.svelte';
import { idee } from '../../src/interface/bureau/harmonie/idee.svelte';
import { nomme } from '../../src/interface/bureau/panneaux/reglage/groupe';
import { remettre, tirer as mener } from '../../src/interface/bureau/panneaux/reglage/mener';
import { son } from '../../src/interface/bureau/sound/etat.svelte';
import type { Actes, Contexte } from '../../src/interface/bureau/page';
import { DELAIS, type Cible, type Geste } from '../../src/interface/bureau/souris';
import { nouveauGeste } from '../../src/interface/composants/gestes';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { enAttente } from '../../src/interface/etabli/sections/compose/attente.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { futs } from '../../src/interface/etat/futs.svelte';
import { live } from '../../src/interface/etat/live.svelte';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { ECRIRE as T } from '../../src/interface/textes/compose-ecrire';
import {
  accordsDeLaSuite,
  appliquer,
  attraper,
  auMorceau,
  aUnKit,
  BATTERIE,
  caseDuBras,
  detacher,
  differences,
  dupliquerLaSection,
  ecrireProjet,
  faireJouer,
  faireTaire,
  lesPistes,
  longueurDuFut,
  longueurDuMotif,
  memePas,
  PAS_PAR_TOUR,
  pasDe,
  pasEcrit,
  projetNeuf,
  rangDAccord,
  rangDeFrappe,
  reglageDeScene,
  suiteDeLaScene,
  tourDe,
  valeurDe,
  variationDeScene,
  variationJouee,
  versBase64,
  type Operation,
  type Pas,
  type Piste,
  type Projet,
} from '../../src/modele';
import { Hasard } from '../../src/modele/essais/hasard';
import type { MessageDeLInterface } from '../../src/pont/api';

const [ACCORDS, BASSE, MELODIE] = [0, 1, 3] as const;
const duBras = (tranche: number, id: IdReglage, valeur: number, rang = 0): Operation => ({
  op: 'regler',
  adresse: { tranche, rang, id },
  valeur,
});
const duMorceau = (id: IdReglage, rang: number, valeur: number): Operation => ({
  op: 'regler',
  adresse: auMorceau(id, rang),
  valeur,
});
const faire = (p: Projet, ...l: readonly (Operation | null)[]): Projet =>
  l.reduce((q, o) => (o === null ? q : appliquer(q, o).projet), p);
const note = (n: number): Pas => pasDe({ 'pas.actif': 1, 'pas.note': n });
const poser = (tranche: number, rang: number, ...pas: readonly Pas[]): Operation => ({
  op: 'poser_pas',
  tranche,
  rang,
  pas,
});

// --- Le témoin ------------------------------------------------------------------------------------------------------

const textes = new WeakMap<Pas, string>();
/** Un pas qui se tait ne s'entend pas, quelle que soit la note que la DS y a laissée. */
function texte(x: Pas): string {
  let t = textes.get(x);
  if (t !== undefined) return t;
  const joue = x.reglages['pas.actif'] === 1 || x.reglages['frappe.actif'] === 1;
  const trie = (o: object): unknown => Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1));
  t = joue || Object.keys(x.verrous).length > 0 ? JSON.stringify([trie(x.reglages), trie(x.verrous)]) : '.';
  textes.set(x, t);
  return t;
}
/** Une boucle depuis cette lettre : deux cent cinquante-six pas, deux tours de la plus longue qui soit. */
const lire = (l: readonly Pas[], depart: number, pas: number, tour: number): string =>
  Array.from({ length: 2 * PAS_PAR_TOUR }, (_, k) => texte(l[pasEcrit(depart, k % pas, tour)] ?? pasDe({}))).join('');
const lues = new WeakMap<Piste, Map<number, readonly string[]>>();
/** Chaque boucle d'un bras ; un bras qui n'a pas changé ne se relit pas. */
function boucles(piste: Piste, depart: number): readonly string[] {
  const la = lues.get(piste) ?? new Map<number, readonly string[]>();
  lues.set(piste, la);
  let l = la.get(depart);
  if (l === undefined) {
    l =
      piste.futs.length === 0
        ? [lire(piste.pas, depart, longueurDuMotif(piste), tourDe(piste))]
        : piste.futs.map((f, i) => lire(f.frappes, depart, longueurDuFut(piste, i), tourDe(piste, i)));
    la.set(depart, l);
  }
  return l;
}
/** Ce qu'on entend de ce bras dans cette section ; « muet » : rien. */
function entendu(p: Projet, s: number, tranche: number): string {
  const [id, piste] = [reglageDeScene(tranche), p.pistes[tranche]];
  if (id === null || piste === undefined || valeurDe(p, auMorceau(id, s)) === 0) return 'muet';
  const coupe = (f: number): boolean =>
    tranche === BATTERIE && valeurDe(p, auMorceau(`scene.fut${(f + 1) as 1}`, s)) === 0;
  const l = boucles(piste, variationJouee(p, tranche, s)).map((x, f) => (coupe(f) ? 'coupé' : x));
  const energie = piste.motif['motif.energie'] ?? 0;
  return l.every((x) => x === 'coupé') ? 'muet' : `${energie} ${l.join('|')}`;
}
/** Tout le morceau, section par section : « section/bras », et ce qu'on y entend. */
function tout(p: Projet): Map<string, string> {
  const m = new Map<string, string>();
  for (let s = 0; s < valeurDe(p, auMorceau('morceau.nb_scenes')); s++)
    for (const { tranche } of lesPistes(p)) m.set(`${s}/${tranche}`, entendu(p, s, tranche));
  return m;
}
const changees = (a: Map<string, string>, b: Map<string, string>): string[] =>
  [...a].flatMap(([cle, x]) => (b.get(cle) === x ? [] : [cle]));
const octets = (p: Projet): string => JSON.stringify(ecrireProjet(p));

// --- La souris ------------------------------------------------------------------------------------------------------

const GESTE = { maj: false, alt: false, cmd: false, x: 0, y: 0, dx: 0, dy: 0, sens: null, numero: 0 } as const;
const geste = (numero: number, plus: Partial<Geste> = {}): Geste => ({ ...GESTE, numero, ...plus });
const LIGNES = 12;
function vue(): Vue {
  const v = ecriture.vue;
  if (v === null) throw new Error('rien à voir');
  return v;
}
function surface(): Surface {
  const v = vue();
  const lignes = v.sorte === 'note' ? LIGNES : v.sorte === 'degre' ? 6 : v.sorte === 'kit' ? 8 : 1;
  return { v, lignes, haut: v.sorte === 'note' ? ecriture.haut(v, lignes) : 0, bout: 0.3 };
}
const ici = (k: number, l: number, force = 0.7): Ici => ({ k, l, force });
/** Appuie là, passe par ces points, lâche ; un seul numéro. */
function tirer(de: Ici, par: readonly Ici[], plus: Partial<Geste> = {}, entre?: (i: number) => void): void {
  const n = nouveauGeste();
  commencer(surface(), de, n, geste(n, plus));
  for (const [i, p] of par.entries()) {
    suivre(p, geste(n, { ...plus, dx: (p.k - de.k) * 20, dy: (p.l - de.l) * 17 + (de.force - p.force) * 60 }));
    entre?.(i);
  }
  lacher(false);
}
const cliquer = (k: number, l: number, plus: Partial<Geste> = {}): void => tirer(ici(k + 0.1, l + 0.5), [], plus);

// --- Le morceau -----------------------------------------------------------------------------------------------------

const nommer = (p: Projet): Projet =>
  Array.from({ length: valeurDe(p, auMorceau('morceau.nb_scenes')) }, (_, rang) => rang).reduce(
    (q, rang) => faire(q, { op: 'nommer', cible: { quoi: 'scene', rang }, nom: `S${rang + 1}.` }),
    p,
  );
/** Cinq bras écrits, et « n » sections qui jouent toutes la même chose. */
function morceau(n: number, ...plus: readonly Operation[]): Projet {
  let p = faire(
    projetNeuf('Essai'),
    duBras(MELODIE, 'motif.suit', 0),
    poser(MELODIE, 0, note(60), pasDe({}), note(64)),
    duBras(BASSE, 'motif.longueur', 32),
    poser(BASSE, 0, note(40)),
    poser(ACCORDS, 0, note(60)),
    ...[0, 4, 8, 12].map((k) => poser(BATTERIE, rangDeFrappe(0, k), pasDe({ 'frappe.actif': 1 }))),
    duMorceau('morceau.nb_scenes', 0, 1),
    ...plus,
  );
  for (let i = 1; i < n; i++) p = faire(p, dupliquerLaSection(p, 0));
  return nommer(p);
}
async function ouvrir(p: Projet, section = 0, tranche: number = MELODIE): Promise<void> {
  expect(await atelier.ouvrirImporte(p)).toBe(true);
  bureau.aller('compose');
  montrer(section, tranche);
}
function montrer(section: number, tranche = atelier.piste): void {
  compose.montrer(section);
  bureau.choisir(tranche);
}
/** La ligne sous la grille, entière. */
const nomDe = (s: number): string => atelier.projet.morceau.scenes[s]?.nom ?? '';
const enTexte = (d: Dit | null): string => (d === null ? '' : texteDe(d, nomDe, () => true));
const dit = (): string => enTexte(parole.ici);
const lu = (): string => notes(vue()).map((x) => `${x.k}:${x.hauteur}`).join(' '); // prettier-ignore

beforeAll(() => void (Date.now = horloge));

let pont: FauxPont;
let fins: (() => void)[] = [];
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
  for (const f of fins) f();
  vi.unstubAllGlobals();
});

describe('une section copiée', () => {
  it('le premier geste met son motif à part ; l’original reste à l’octet près, et un « défaire » rend tout', async () => {
    await ouvrir(morceau(2), 1);
    const [avant, sesPas] = [octets(atelier.projet), JSON.stringify(atelier.projet.pistes[MELODIE]?.pas.slice(0, 16))];
    const origine = entendu(atelier.projet, 0, MELODIE);
    expect(dit()).toBe('SAME AS S1. · WRITE HERE AND IT BECOMES ITS OWN');
    const lignes = (): number[] => [surface().lignes, surface().haut];
    const l = lignes();
    cliquer(5, 3);
    expect(lu().split(' ')).toHaveLength(3);
    expect(variationJouee(atelier.projet, MELODIE, 1)).not.toBe(variationJouee(atelier.projet, MELODIE, 0));
    expect(JSON.stringify(atelier.projet.pistes[MELODIE]?.pas.slice(0, 16))).toBe(sesPas);
    expect(entendu(atelier.projet, 0, MELODIE)).toBe(origine);
    expect(dit()).toBe('ITS OWN NOW');
    // La note posée est encore prise, et les lignes n'ont pas bougé sous la souris.
    expect([ecriture.sel, lignes()]).toEqual([[5], l]);
    // La suivante n'a plus rien à mettre à part, et la ligne n'a plus rien à dire.
    const lettre = variationJouee(atelier.projet, MELODIE, 1);
    cliquer(9, 4);
    expect([variationJouee(atelier.projet, MELODIE, 1), dit()]).toEqual([lettre, '']);
    atelier.annuler();
    atelier.annuler();
    expect(octets(atelier.projet)).toBe(avant);
  });

  it('le deuxième mouvement d’un geste écrit là où le premier a mis le motif', async () => {
    await ouvrir(morceau(2), 1);
    const origine = JSON.stringify(atelier.projet.pistes[MELODIE]?.pas.slice(0, 16));
    const n = vue();
    const v0 = n.depart;
    const avant = octets(atelier.projet);
    tirer(ici(5.1, 3.5), [ici(6.2, 3.5), ici(8.4, 3.5), ici(7.3, 3.5)], {}, () => {
      expect(JSON.stringify(atelier.projet.pistes[MELODIE]?.pas.slice(0, 16))).toBe(origine);
      expect(vue().depart).not.toBe(v0);
    });
    expect(notes(vue()).find((x) => x.k === 5)?.duree).toBe(3);
    atelier.annuler();
    expect(octets(atelier.projet)).toBe(avant);
  });

  it('un geste revenu d’où il est parti n’a rien écrit : ni copie, ni « défaire »', async () => {
    await ouvrir(morceau(2), 1);
    const [avant, aAnnuler] = [octets(atelier.projet), atelier.aAnnuler];
    const s = surface();
    const x = notes(vue())[0];
    if (x === undefined) throw new Error('une note');
    const l = Array.from({ length: s.lignes }, (_, i) => i).find((i) => {
      const n = nouveauGeste();
      commencer(s, ici(0.1, i + 0.5), n, geste(n, { maj: true }));
      lacher(false);
      const la = ecriture.sel.length > 0;
      ecriture.prendre([]);
      return la;
    });
    if (l === undefined) throw new Error('sa ligne');
    tirer(ici(0.1, l + 0.5), [ici(3.1, l + 0.5), ici(4.1, l - 0.5), ici(0.2, l + 0.5)]);
    expect([octets(atelier.projet), atelier.aAnnuler]).toEqual([avant, aAnnuler]);
    expect([ecriture.sel, dit()]).toEqual([[0], 'SAME AS S1. · WRITE HERE AND IT BECOMES ITS OWN']);
  });

  it('une note posée reste, même si la souris bouge d’un rien avant de lâcher', async () => {
    for (const muet of [false, true]) {
      const p = morceau(2);
      await ouvrir(muet ? faire(p, faireTaire(p, 1, MELODIE)) : p, 1);
      const avant = tout(atelier.projet);
      tirer(ici(5.1, 3.5), [ici(5.3, 3.5), ici(8.3, 3.5), ici(5.2, 3.5)]);
      expect(notes(vue()).some((x) => x.k === 5)).toBe(true);
      expect(caseDuBras(atelier.projet, 1, MELODIE)?.joue).toBe(true);
      expect(changees(avant, tout(atelier.projet))).toEqual([`1/${MELODIE}`]);
    }
  });
  it('on regarde une autre section avant d’avoir lâché : le geste finit dans la sienne', async () => {
    await ouvrir(morceau(3), 1);
    const avant = [0, 2].map((s) => entendu(atelier.projet, s, MELODIE));
    tirer(ici(5.1, 3.5), [ici(6.2, 3.5), ici(9.2, 3.5)], {}, (i) => i === 0 && compose.montrer(2));
    expect([0, 2].map((s) => entendu(atelier.projet, s, MELODIE))).toEqual(avant);
    expect([ecriture.sel, dit()]).toEqual([[], 'SAME AS S1. · WRITE HERE AND IT BECOMES ITS OWN']);
    compose.montrer(1);
    expect([notes(vue()).find((x) => x.k === 5)?.duree, ecriture.sel, dit()]).toEqual([5, [5], 'ITS OWN NOW']);
  });

  it('⌥ : la note tirée reste, sa copie suit ; dans COMPO, elle se pousse', async () => {
    await ouvrir(morceau(2), 1);
    const x = notes(vue())[1];
    if (x === undefined) throw new Error('deux notes');
    const v = vue();
    expect(copierVers(v, [x.c], 0, 0)).toBe(v.motif);
    const k = (m: typeof v.motif | null): number[] => (m === null ? [] : notes({ ...v, motif: m }).map((y) => y.k));
    expect([k(copierVers(v, [0, 2], 2, 0)), copierVers(v, [0, 2], 14, 0)]).toEqual([[0, 2, 4], null]);
    const l = (w: Vue): number => {
      const s = surface();
      for (let i = 0; i < s.lignes; i++) {
        ecriture.prendre([]);
        const n = nouveauGeste();
        commencer(s, ici(x.k + 0.1, i + 0.5), n, geste(n, { maj: true }));
        lacher(false);
        if (ecriture.sel.includes(x.c)) break;
        if (i === s.lignes - 1) throw new Error(`sa ligne (${w.sorte})`);
        continue;
      }
      const i = Array.from({ length: s.lignes }, (_, j) => j).find((j) => {
        ecriture.prendre([]);
        const n = nouveauGeste();
        commencer(s, ici(x.k + 0.1, j + 0.5), n, geste(n, { maj: true }));
        lacher(false);
        return ecriture.sel.includes(x.c);
      });
      return i ?? 0;
    };
    const ligne = l(v);
    ecriture.prendre([]);
    tirer(ici(x.k + 0.1, ligne + 0.5), [ici(x.k + 3.1, ligne + 0.5), ici(x.k + 7.1, ligne + 0.5)], { alt: true });
    expect(notes(vue()).map((y) => y.k)).toEqual([0, 2, 9]);
    expect(ecriture.sel).toEqual([9]);
    bureau.aller('compo');
    ecriture.prendre([]);
    const avant = notes(vue()).length;
    tirer(ici(x.k + 0.1, ligne + 0.5), [ici(x.k + 3.1, ligne + 0.5)], { alt: true });
    expect(notes(vue())).toHaveLength(avant);
  });
});

it('le moteur reçoit la copie, puis la lettre, puis la note', async () => {
  await ouvrir(morceau(2), 1);
  magasin.presser();
  pont.lots.length = 0;
  cliquer(5, 3);
  magasin.presser();
  const code = (id: IdReglage): number => reglage(id).code;
  const pas = (m: MessageDeLInterface | undefined): (number | undefined)[] =>
    m?.type === 'reglages' ? m.valeurs.flatMap((x) => (x.id === code('pas.actif') ? [x.rang % 16] : [])) : [];
  const [copie, lettre, neuve] = pont.envoyes;
  expect([pas(copie), pas(neuve)]).toEqual([[0, 2], [5]]);
  expect(lettre).toMatchObject({ type: 'reglage', rang: 1, id: code('scene.variation_melodie' as IdReglage) });
});

it('ce qu’on pose s’entend sous les accords de la section qu’on montre', async () => {
  const p = morceau(2);
  const suite = faire(p, detacher(p, 1));
  const rang = rangDAccord(suiteDeLaScene(suite, 1), 0);
  const fond = valeurDe(suite, auMorceau('accord.fondamentale', rang));
  const notesDe = async (section: number): Promise<number[]> => {
    await ouvrir(faire(suite, duMorceau('accord.fondamentale', rang, (fond + 5) % 12)), section, ACCORDS);
    magasin.presser();
    pont.lots.length = 0;
    cliquer(6, 0);
    magasin.presser();
    return pont.envoyes.flatMap((m) => (m.type === 'note' && m.velocite > 0 ? [m.note] : [])).toSorted((a, b) => a - b); // prettier-ignore
  };
  const [ici, la] = [await notesDe(0), await notesDe(1)];
  expect(ici.length).toBeGreaterThan(2);
  const hauteurs = (l: readonly number[]): number[] => [...new Set(l.map((n) => n % 12))].toSorted((a, b) => a - b);
  expect(hauteurs(la)).toEqual(hauteurs(ici.map((n) => n + 5)));
});

describe('un bras qui se tait', () => {
  it('une note l’y rallume, sans toucher au motif qu’il partageait ; ôter ne rallume rien', async () => {
    const p = morceau(2);
    await ouvrir(faire(p, faireTaire(p, 1, MELODIE)), 1);
    const avant = octets(atelier.projet);
    const origine = entendu(p, 0, MELODIE);
    expect([dit(), ecriture.seTait]).toEqual(['SILENT IN S2.', true]);
    toutPrendre();
    effacer();
    expect([caseDuBras(atelier.projet, 1, MELODIE)?.joue, entendu(atelier.projet, 0, MELODIE)]).toEqual([
      false,
      origine,
    ]);
    atelier.annuler();
    cliquer(5, 3);
    expect([caseDuBras(atelier.projet, 1, MELODIE)?.joue, entendu(atelier.projet, 0, MELODIE)]).toEqual([
      true,
      origine,
    ]);
    expect([dit(), ecriture.seTait]).toEqual(['ITS OWN NOW · PLAYS IN S2. NOW', false]);
    atelier.annuler();
    expect(octets(atelier.projet)).toBe(avant);
  });
  it('un fût que la section coupait joue de nouveau quand on y pose un coup', async () => {
    const p = faire(morceau(2), duMorceau('scene.fut3', 1, 0));
    await ouvrir(p, 1, BATTERIE);
    cliquer(6, 2);
    expect(valeurDe(atelier.projet, auMorceau('scene.fut3', 1))).toBe(1);
    expect(changees(tout(p), tout(atelier.projet))).toEqual([`1/${BATTERIE}`]);
  });
});

describe('quand la place manque', () => {
  /** Une mélodie de deux mesures, huit sections, chacune son motif ; la neuvième joue celui de la première. */
  const plein = (): Projet => {
    let p = morceau(9, duBras(MELODIE, 'motif.longueur', 32));
    for (let s = 0; s < 8; s++)
      p = faire(
        p,
        duMorceau('scene.variation_melodie' as IdReglage, s, 2 * s + 1),
        poser(MELODIE, 32 * s, note(50 + s)),
      );
    return faire(p, duMorceau('scene.variation_melodie' as IdReglage, 8, 1));
  };
  it('on écrit quand même, et la ligne dit avant qui change aussi', async () => {
    await ouvrir(plein(), 8);
    expect(dit()).toBe('ALSO CHANGES S1. · NO ROOM FOR ITS OWN');
    const avant = tout(atelier.projet);
    cliquer(20, 3);
    expect(changees(avant, tout(atelier.projet))).toEqual([`0/${MELODIE}`, `8/${MELODIE}`]);
    expect(dit()).toBe('ALSO CHANGES S1.');
    expect(parole.ici?.fort).toBe(true);
  });
  it('quatre mesures ne tiennent pas : rien ne bouge, et la ligne le dit', async () => {
    await ouvrir(plein(), 1);
    const avant = atelier.projet;
    mesures(4);
    expect(atelier.projet).toBe(avant);
    expect(dit()).toBe('NO ROOM FOR 4 BARS · 8 PATTERNS TO KEEP');
  });
  it('un motif oublié que la copie recouvre a son nom', async () => {
    let p = morceau(2);
    for (let l = 1; l < 16; l++) p = faire(p, poser(MELODIE, 16 * l, note(40 + l)));
    await ouvrir(p, 1);
    cliquer(5, 3);
    expect(dit()).toMatch(/^ITS OWN NOW · REPLACES OLD PATTERN [B-P]$/);
  });
});

it('le motif qui attendait une section où le bras se tait ne s’en va pas sans qu’on le dise', async () => {
  // Ses huit motifs de deux mesures sont pris : le sien, sept autres, et l'un d'eux attend S3, où la mélodie se tait.
  let p = morceau(9, duBras(MELODIE, 'motif.longueur', 32));
  for (let s = 0; s < 7; s++)
    p = faire(
      p,
      duMorceau('scene.variation_melodie' as IdReglage, s + 2, 2 * (s + 1) + 1),
      poser(MELODIE, 32 * (s + 1), note(50 + s)),
    );
  await ouvrir(faire(p, faireTaire(p, 2, MELODIE)), 1);
  cliquer(5, 3);
  expect(dit()).toBe('ITS OWN NOW · REPLACES OLD PATTERN C · IT WAITED IN S3.');
});

/** La mélodie se tait dans la deuxième de ces sections, qui garde le motif de la première. */
const attendu = (p: Projet, s = 1): string => entendu(faire(p, faireJouer(p, s, MELODIE)), s, MELODIE);
describe('le motif d’une section où le bras se tait', () => {
  const tu = (n: number, ...plus: readonly Operation[]): Projet => {
    const p = morceau(n, ...plus);
    return faire(p, faireTaire(p, 1, MELODIE));
  };
  it('écrire ou vider ailleurs le lui laisse : l’autre section prend sa lettre', async () => {
    for (const geste of [() => cliquer(5, 3), () => vider('')]) {
      await ouvrir(tu(2), 0);
      const avant = attendu(atelier.projet);
      geste();
      expect(attendu(atelier.projet)).toBe(avant);
      expect(dit()).toBe('ITS OWN NOW');
    }
  });
  it('plus de place : on écrit, et la ligne le dit', async () => {
    let p = morceau(9, duBras(MELODIE, 'motif.longueur', 32));
    for (let s = 2; s < 9; s++)
      p = faire(
        p,
        duMorceau('scene.variation_melodie' as IdReglage, s, 2 * s - 1),
        poser(MELODIE, 32 * (s - 1), note(50 + s)),
      );
    await ouvrir(faire(p, faireTaire(p, 1, MELODIE)), 0);
    expect(dit()).toBe('SAME AS S2. · NO ROOM FOR ITS OWN');
    cliquer(5, 3);
    expect(dit()).toBe('IT WAITED IN S2.');
  });
  it('« 4 BARS » sans la place pour lui : la ligne le dit', async () => {
    let p = morceau(5, duBras(MELODIE, 'motif.longueur', 32));
    for (let s = 1; s < 5; s++)
      p = faire(
        p,
        duMorceau('scene.variation_melodie' as IdReglage, s, 2 * s + 1),
        poser(MELODIE, 32 * s, note(50 + s)),
      );
    await ouvrir(faire(p, faireTaire(p, 1, MELODIE)), 0);
    const [avant, attendait] = [tout(atelier.projet), attendu(atelier.projet).slice(0, 200)];
    mesures(4);
    expect(changees(avant, tout(atelier.projet))).toEqual([]);
    expect(attendu(atelier.projet).slice(0, 200)).not.toBe(attendait);
    expect(dit()).toMatch(/IT WAITED IN S2\. · 4 BARS IN EVERY SECTION$/);
  });
  it('VARY puis KEEP sur la lettre où il attendait : la ligne le dit', async () => {
    let p = morceau(9, duBras(MELODIE, 'motif.longueur', 32));
    for (let s = 0; s < 7; s++)
      p = faire(
        p,
        duMorceau('scene.variation_melodie' as IdReglage, s + 2, 2 * (s + 1) + 1),
        poser(MELODIE, 32 * (s + 1), note(50 + s)),
      );
    await ouvrir(faire(p, faireTaire(p, 2, MELODIE)), 1);
    tirage.demander('vary');
    expect(tirage.tient).not.toBeNull();
    tirage.garder();
    expect(dit()).toBe('REPLACES OLD PATTERN C · IT WAITED IN S3.');
  });
});

describe('LOOPS, le tour d’un fût', () => {
  const LOOPS = 'fut_jeu.longueur@0';
  afterEach(() => son.refermer());
  /** Le kit joue A, puis B, puis C ; et le kick du deuxième motif tombe ailleurs. */
  const kit = (n: number): Projet => {
    let p = morceau(n);
    for (let s = 1; s < n; s++)
      p = faire(
        p,
        duMorceau('scene.variation_batterie' as IdReglage, s, s + 1),
        poser(BATTERIE, rangDeFrappe(0, 16 * s + 1 + s), pasDe({ 'frappe.actif': 1 })),
      );
    return p;
  };
  const ouvrirLeFut = async (p: Projet): Promise<void> => {
    await ouvrir(p, 0, BATTERIE);
    futs.choisir(0);
    son.ouvrir();
    son.aller('fut');
  };
  const tour = (): number => longueurDuFut(atelier.projet.pistes[BATTERIE] as Piste, 0);
  /** Mène LOOPS jusqu'à ce nombre de pas, par d'autres. */
  const loops = (...vers: readonly number[]): void => {
    const n = nouveauGeste();
    let d = 0;
    mener(son.groupe, LOOPS, d, n);
    for (const pas of vers)
      for (let i = 0; i < 4000 && atelier.valeur({ tranche: BATTERIE, rang: 0, id: 'fut_jeu.longueur' }) !== pas; i++)
        mener(
          son.groupe,
          LOOPS,
          (d += pas > atelier.valeur({ tranche: BATTERIE, rang: 0, id: 'fut_jeu.longueur' }) ? 1 : -1),
          n,
        );
  };
  it('de TRACK à 32, le fût redit sa mesure, et ne lit pas celle d’une autre section', async () => {
    await ouvrirLeFut(kit(3));
    const [avant, ecrit] = [tout(atelier.projet), octets(atelier.projet)];
    loops(32);
    expect(tour()).toBe(32);
    expect(changees(avant, tout(atelier.projet))).toEqual([]);
    atelier.annuler();
    expect(octets(atelier.projet)).toBe(ecrit);
  });
  it('tirer loin puis revenir ne range rien autrement', async () => {
    await ouvrirLeFut(kit(2));
    const ecrit = octets(atelier.projet);
    loops(40, 0);
    expect(octets(atelier.projet)).toBe(ecrit);
  });
  it('sans la place, il s’arrête là où chacune garde encore la sienne', async () => {
    await ouvrirLeFut(kit(9));
    const avant = tout(atelier.projet);
    const n = nouveauGeste();
    mener(son.groupe, LOOPS, 0, n);
    for (let d = 1; d < 400; d++) mener(son.groupe, LOOPS, d, n);
    expect(tour()).toBe(16);
    expect(nomme(son.groupe, atelier.projet, LOOPS)?.vain).toBe(false);
    expect(changees(avant, tout(atelier.projet)).length).toBeLessThanOrEqual(9);
    remettre(son.groupe, LOOPS, nouveauGeste());
    expect(changees(avant, tout(atelier.projet))).toEqual([]);
  });
});

describe('les mesures', () => {
  it('de deux à quatre, chaque section garde sa phrase ; raccourcir dit qui change', async () => {
    let p = morceau(3);
    p = faire(p, poser(BASSE, 32, note(45)), duMorceau('scene.variation_basse' as IdReglage, 1, 3));
    await ouvrir(p, 1, BASSE);
    const [avant, ecrit] = [tout(p), octets(atelier.projet)];
    mesures(4);
    expect(vue().lus).toBe(64);
    expect(changees(avant, tout(atelier.projet))).toEqual([]);
    expect(dit()).toBe('4 BARS IN EVERY SECTION');
    atelier.annuler();
    expect(octets(atelier.projet)).toBe(ecrit);
    atelier.faire(poser(BASSE, 16, note(50)));
    mesures(1);
    expect(dit()).toBe('ALSO CHANGES S1. + S3. · 1 BAR IN EVERY SECTION');
  });
  it('tirer la longueur et revenir ne range rien autrement ; un seul « défaire »', async () => {
    await ouvrir(morceau(3), 1, BASSE);
    cliquer(3, 2);
    const [avant, aAnnuler] = [octets(atelier.projet), atelier.aAnnuler];
    const n = nouveauGeste();
    for (const pas of [33, 40, 64, 50, 32]) longueur(pas, n);
    expect(dit()).toBe('');
    expect([octets(atelier.projet), atelier.aAnnuler]).toEqual([avant, aAnnuler]);
    const m = nouveauGeste();
    for (const pas of [33, 64, 128, 64]) longueur(pas, m);
    expect(vue().lus).toBe(64);
    atelier.annuler();
    expect(octets(atelier.projet)).toBe(avant);
  });
});

it('DOUBLE allonge le bras s’il le faut, et chaque section garde la sienne ; un seul « défaire »', async () => {
  await ouvrir(morceau(3), 1);
  const [avant, ecrit] = [tout(atelier.projet), octets(atelier.projet)];
  toutPrendre();
  for (const n of [16, 16, 16, 32]) {
    doubler();
    expect(vue().lus).toBe(n);
  }
  expect(changees(avant, tout(atelier.projet))).toEqual([`1/${MELODIE}`]);
  for (let i = 0; i < 4; i++) atelier.annuler();
  expect(octets(atelier.projet)).toBe(ecrit);
});

it('⌘D double les notes prises ; sans elles, il passe son tour, et la carte duplique la section', async () => {
  await ouvrir(morceau(2), 1);
  const cmdD = { key: 'd', metaKey: true, ctrlKey: false, altKey: false, shiftKey: false } as KeyboardEvent;
  const [avant, piece] = [octets(atelier.projet), editeur.touche];
  expect([piece?.(cmdD), octets(atelier.projet)]).toEqual([false, avant]);
  toutPrendre();
  expect(piece?.(cmdD)).toBe(true);
  expect(octets(atelier.projet)).not.toBe(avant);
  // Tout le son ouvert à la place des notes, la grille ne prend plus rien.
  compose.etage = 'son';
  expect(piece?.(cmdD)).toBe(false);
  compose.etage = 'notes';
});

describe('une idée', () => {
  it('elle est pour cette section : rien n’est écrit avant KEEP, et KEEP ne change qu’elle', async () => {
    await ouvrir(morceau(3), 1);
    const [avant, aAnnuler] = [octets(atelier.projet), atelier.aAnnuler];
    idee.demander(0);
    const proposee = lu();
    expect([idee.tient, octets(atelier.projet)]).toEqual([true, avant]);
    idee.demander(0);
    expect(atelier.aAnnuler).toBe(aAnnuler);
    idee.revenir();
    expect([idee.tient, atelier.essai, octets(atelier.projet)]).toEqual([false, null, avant]);
    idee.demander(0);
    // On dessine par-dessus : c'est toujours elle.
    cliquer(15, 2);
    expect([idee.tient, octets(atelier.projet)]).toEqual([true, avant]);
    const gardee = lu();
    expect(gardee).not.toBe(proposee);
    const t = tout(atelier.projet);
    idee.garder();
    expect([lu(), changees(t, tout(atelier.projet))]).toEqual([gardee, [`1/${MELODIE}`]]);
    expect(dit()).toBe('ITS OWN NOW');
    atelier.annuler();
    expect(octets(atelier.projet)).toBe(avant);
  });
  it('aller à une autre section la rend', async () => {
    await ouvrir(morceau(3), 1);
    idee.demander(0);
    expect(idee.perdue).toBe(false);
    compose.montrer(2);
    expect(idee.perdue).toBe(true);
  });
});

describe('VARY et le dé, tant qu’ils attendent KEEP', () => {
  const memes = (a: Projet, b: Projet): boolean => differences(a, b).length === 0;
  /** Une case vide, et de quoi la cliquer. */
  const caseVide = (): number => {
    const pris = new Set(ecriture.notes.map((x) => x.k));
    return Array.from({ length: vue().n }, (_, k) => k).find((k) => k > 2 && !pris.has(k)) ?? 0;
  };
  it.each(['vary', 'rythme', 'accords', 'section'] as const)(
    '%s : dessiner par-dessus n’écrit rien ; KEEP garde tout d’un « défaire », BACK rend tout',
    async (sorte) => {
      await ouvrir(morceau(3), 1);
      const avant = atelier.projet;
      const aAnnuler = atelier.aAnnuler;
      tirage.demander(sorte);
      const propose = atelier.essai;
      if (propose === null) throw new Error('rien de proposé');
      // Un clic qui s'étire, puis une force, puis une flèche : quatre écritures, et toujours rien au morceau.
      const k = caseVide();
      tirer(ici(k + 0.1, 3.5), [ici(k + 1.2, 3.5), ici(k + 2.2, 3.5), ici(k + 1.2, 3.5)]);
      pousser(0, 1, nouveauGeste());
      expect([tirage.tient?.sorte, memes(atelier.projet, avant), atelier.aAnnuler]).toEqual([sorte, true, aAnnuler]);
      const montre = atelier.essai;
      if (montre === null) throw new Error('elle n’attend plus');
      expect(notes(vue()).some((x) => x.k === k)).toBe(true);
      // Tout le reste de la proposition est encore là : les autres bras, les accords.
      for (const t of avant.places)
        if (t !== MELODIE) expect(entendu(montre, 1, t), `bras ${t}`).toBe(entendu(propose, 1, t));
      expect(montre.morceau.accords).toEqual(propose.morceau.accords);
      const [lue, sonne] = [lu(), tout(montre)];
      tirage.garder();
      expect([lu(), changees(sonne, tout(atelier.projet))]).toEqual([lue, []]);
      atelier.annuler();
      expect([memes(atelier.projet, avant), atelier.aAnnuler]).toEqual([true, aAnnuler]);

      tirage.demander(sorte);
      cliquer(caseVide(), 3);
      tirage.revenir();
      expect([tirage.tient, atelier.essai, memes(atelier.projet, avant)]).toEqual([null, null, true]);
    },
  );
  it.each(['VARY', 'IDEA'])(
    '%s, et la page passe à une autre section avant qu’on lâche : rien ne s’écrit',
    async (quoi) => {
      await ouvrir(morceau(3), 1);
      const [avant, aAnnuler] = [atelier.projet, atelier.aAnnuler];
      if (quoi === 'VARY') tirage.demander('vary');
      else idee.demander(0);
      expect(enAttente.la).toBe(true);
      const k = caseVide();
      tirer(ici(k + 0.1, 3.5), [ici(k + 1.2, 3.5), ici(k + 2.2, 3.5), ici(k + 3.2, 3.5)], {}, (i) => {
        if (i !== 1) return;
        compose.montrer(2);
        // (Ce que font les effets de tirage et d'idee dès qu'on regarde ailleurs.)
        tirage.revenir();
        idee.revenir();
      });
      expect([memes(atelier.projet, avant), atelier.aAnnuler, atelier.essai]).toEqual([true, aAnnuler, null]);
    },
  );
  it('un geste revenu à son départ rend la proposition telle qu’elle était', async () => {
    await ouvrir(morceau(3), 1);
    tirage.demander('vary');
    const propose = atelier.essai;
    const x = notes(vue())[0];
    if (propose === null || x === undefined) throw new Error('rien de proposé');
    ecriture.prendre([x.c]);
    const n = nouveauGeste();
    pousser(1, 0, n);
    pousser(-1, 0, n);
    expect(differences(propose, atelier.essai ?? atelier.projet)).toEqual([]);
  });
});

describe('la page passe à une autre section pendant qu’on écrit (SONG suit le morceau)', () => {
  /** Ce qui s'est dessiné avant que la page change : la toile garde ces cibles jusqu'à l'image d'après. */
  const Dessinee = (dessiner: (X: Contexte) => void): Map<string, Actes> => {
    const cibles = new Map<string, Actes>();
    // Une toile qui accepte tout et ne trace rien.
    const E: object = new Proxy(() => undefined, {
      get: (_, cle) => (cle === Symbol.toPrimitive ? () => 0 : E),
      apply: () => E,
    });
    const X = { E, joue: false, pas: 0, pasEntier: 0, place: { s: 1 }, niveau: () => 0, age: () => null, dans: (_: number, __: number, f: (Y: Contexte) => void) => f(X), cible: (_x: number, _y: number, _l: number, _h: number, actes: Actes) => cibles.set(actes.nom, actes) } as unknown as Contexte; // prettier-ignore
    dessiner(X);
    return cibles;
  };
  const autres = (): string[] => [0, 2].map((s) => entendu(atelier.projet, s, MELODIE));
  const forceDe = (section: number, k: number): number | undefined => {
    const v = voir(atelier.projet, MELODIE, variationJouee(atelier.projet, MELODIE, section), section);
    return v === null ? undefined : notes(v).find((x) => x.k === k)?.velocite;
  };

  it('une valeur qu’on tape va à la note où l’on a ouvert le champ', async () => {
    await ouvrir(morceau(3), 1);
    cliquer(5, 3);
    const avant = autres();
    bureau.croix = 'pas.velocite';
    Dessinee((X) => reglages(X, 660, REGLAGES))
      .get('réglage pas.velocite')
      ?.taper?.();
    expect(bureau.saisie).not.toBe(null);
    compose.montrer(2);
    bureau.ecrire('37', 2, 2);
    bureau.poserLaSaisie();
    expect([forceDe(1, 5), autres()]).toEqual([37, avant]);
  });
  it('un réglage qu’on tire, et qu’on remet d’un double clic', async () => {
    await ouvrir(morceau(3), 1);
    cliquer(5, 3);
    const avant = autres();
    const q = Dessinee((X) => reglages(X, 660, REGLAGES)).get('réglage pas.velocite');
    compose.montrer(2);
    const n = nouveauGeste();
    q?.glisser?.(-45, 100 / 127, geste(n));
    q?.glisser?.(-60, 100 / 127, geste(n));
    expect([(forceDe(1, 5) ?? 100) < 60, autres()]).toEqual([true, avant]);
    q?.double?.(geste(nouveauGeste()));
    expect([forceDe(1, 5), autres()]).toEqual([100, avant]);
  });
  it('un clic, un bouton droit, un trait de forces : partis avant la barre, ils vont à la section qu’on voyait', async () => {
    await ouvrir(morceau(3), 1);
    cliquer(5, 3);
    const avant = autres();
    const s = surface();
    compose.montrer(2);
    const n = nouveauGeste();
    commencer(s, ici(9.1, 3.5), n, geste(n));
    lacher(false);
    expect([forceDe(1, 9), autres()]).toEqual([100, avant]);
    // DELETE WHAT IS HERE, dans un menu resté ouvert.
    for (let l = 0; l < s.lignes; l++) oterSous(s, ici(9.1, l + 0.5), nouveauGeste());
    expect([forceDe(1, 9), autres()]).toEqual([undefined, avant]);
    compose.montrer(1);
    const q = Dessinee((X) => bandeDesForces(X, 620, 40)).get('forces');
    compose.montrer(2);
    const m = nouveauGeste();
    q?.suivre?.((5.5 / 16) * 620, 30, true, m, geste(m));
    q?.suivre?.((5.5 / 16) * 620, 32, false, m, geste(m));
    expect([(forceDe(1, 5) ?? 100) < 60, autres()]).toEqual([true, avant]);
  });
  // (Dans Node, Svelte ne fait pas vivre les effets : la règle est ici, son branchement dans l'essai à fenêtre.)
  it('un champ ou un menu ouvert : la page reste, puis rejoint ce qu’on entend', () => {
    const p = new Suivie();
    expect(p.passer(1, 0, false)).toBe(1);
    expect([p.passer(2, 1, true), p.passer(3, 1, true)]).toEqual([null, null]);
    expect(p.refermer(3, 1)).toBe(3);
    // Plus rien à rejoindre.
    expect(p.refermer(3, 1)).toBe(null);
    // À l'arrêt, elle reste.
    expect([p.passer(2, 1, true), p.refermer(null, 1)]).toEqual([null, null]);
  });
  it('on regardait une autre section exprès, ou l’on vient d’en choisir une : refermer n’y change rien', () => {
    const p = new Suivie();
    expect(p.refermer(0, 3)).toBe(null);
    expect([p.passer(1, 0, true), p.refermer(1, 3)]).toEqual([null, null]);
    expect(p.refermer(1, 0)).toBe(null);
  });
  describe('une main tient quelque chose quand la barre passe', () => {
    /** Ce que fait l'effet de la lecture quand on entend une autre section. */
    const passer = (joue: number): void => (lecture as unknown as { arriver(joue: number): void }).arriver(joue);
    const P = mettreEnPlace(1440, 900, { bras: false, droite: true, bas: 54 });
    /** Les cibles de la règle d'accords, dans la vraie fenêtre : c'est sa souris qui les prend. */
    const poserLaRegle = (): readonly Cible[] => {
      const C = placeDeCompose(P.milieu, { s: P.s, bras: 5, kit: false, partage: 0, etage: 'notes', banque: false }, P.droite ?? undefined); // prettier-ignore
      const l: Cible[] = [];
      const E: object = new Proxy(() => undefined, { get: (_, cle) => (cle === Symbol.toPrimitive ? () => 0 : E), apply: () => E }); // prettier-ignore
      const X = (dx: number, dy: number): Contexte => ({ E, joue: false, pas: 0, pasEntier: 0, place: P, niveau: () => 0, age: () => null, dans: (x: number, y: number, f: (Y: Contexte) => void) => f(X(dx + x, dy + y)), cible: (x: number, y: number, large: number, h: number, actes: Actes) => void l.push({ ...actes, x: dx + x, y: dy + y, l: large, h }) }) as unknown as Contexte; // prettier-ignore
      const r = C.accords;
      if (r !== null) laRegle(C, X(r.x, r.y), r.l, r.h);
      (ecran as unknown as { toutes: readonly Cible[] }).toutes = l;
      return l;
    };
    const durees = (s: number): number[] =>
      accordsDeLaSuite(atelier.projet, suiteDeLaScene(atelier.projet, s)).map((x) => Number(x['accord.duree'] ?? 4));

    it('un bord d’accord : il reste à sa section, et la page attend qu’on le lâche', async () => {
      await ouvrir(morceau(3), 1);
      accord.ouvrir(2);
      const avant = [0, 1, 2].map(durees);
      const q = poserLaRegle().find((x) => x.nom.startsWith('bord de l’accord 3'));
      if (q === undefined) throw new Error('pas de bord');
      const [x, y] = [q.x + q.l / 2, q.y + q.h / 2];
      ecran.souris.appuyer(x, y, 1000);
      ecran.souris.bouger(x + 40, y);
      passer(2);
      ecran.souris.bouger(x + 90, y);
      expect([compose.section, laMain.tient]).toEqual([1, true]);
      ecran.souris.lacher();
      expect(laMain.tient).toBe(false);
      expect([durees(0), durees(2)]).toEqual([avant[0], avant[2]]);
      expect(durees(1)).not.toEqual(avant[1]);
    });
    it('un pas que tient un pad, une molette ou un fader qu’on y tourne', async () => {
      await ouvrir(morceau(3), 1);
      const neuf = manettes.compo.etat;
      const tenir = (t: Tenu): void => void (manettes.compo.etat = { ...neuf, apc: { ...neuf.apc, tenus: { 'pad 0': t } } }); // prettier-ignore
      fins.push(() => (manettes.compo.etat = neuf));
      tenir({ quoi: 'pas', tranche: MELODIE, pas: 0 } as unknown as Tenu);
      passer(2);
      expect([laMain.tient, compose.section]).toEqual([true, 1]);
      // Une note ou un fût qu'on joue ne dit rien de la section : en jouant d'un bout à l'autre, la page suit.
      tenir({ quoi: 'note', tranche: MELODIE, note: 60 });
      expect(laMain.tient).toBe(false);
      bande.tenus = [1];
      fins.push(() => (bande.tenus = []));
      expect(laMain.tient).toBe(true);
    });
    it('la molette de la souris le temps d’un geste, une flèche tant qu’elle est enfoncée', async () => {
      await ouvrir(morceau(3), 1);
      vi.useFakeTimers();
      fins.push(() => vi.useRealTimers());
      let d = 0;
      (ecran as unknown as { toutes: readonly Cible[] }).toutes = [{ nom: 'essai', x: 0, y: 0, l: 50, h: 50, molette: true, valeur: () => 0, glisser: (x) => (d = x) }]; // prettier-ignore
      ecran.souris.rouler(5, 5, 0, -60, 1000);
      passer(2);
      expect([d !== 0, laMain.tient, compose.section]).toEqual([true, true, 1]);
      vi.advanceTimersByTime(DELAIS.molette + 1);
      expect(laMain.tient).toBe(false);
      const fleche = { key: 'ArrowRight', code: 'ArrowRight' } as KeyboardEvent;
      clavier.enfoncer(fleche);
      expect(laMain.tient).toBe(true);
      clavier.lever(fleche);
      expect(laMain.tient).toBe(false);
      clavier.enfoncer(fleche);
      clavier.toutLacher();
      expect(laMain.tient).toBe(false);
    });
    it('ce qui joue tant qu’on le tient ne retient pas la page', async () => {
      await ouvrir(morceau(3), 1);
      (ecran as unknown as { toutes: readonly Cible[] }).toutes = [{ nom: 'une touche', x: 0, y: 0, l: 50, h: 50, tenir: () => () => undefined }]; // prettier-ignore
      ecran.souris.appuyer(5, 5, 1000);
      passer(2);
      expect([laMain.tient, compose.section]).toEqual([false, 2]);
      ecran.souris.lacher();
    });
  });
  it('dans COMPO, rien ne change : on écrit dans ce qu’on montre', async () => {
    await ouvrir(morceau(2), 1);
    bureau.aller('compo');
    const s = surface();
    compose.montrer(0);
    expect(ecriture.relire(s.v)).toEqual(ecriture.vue);
    expect(ecriture.vue?.section).toBe(null);
  });
});

describe('un réglage revenu à son départ', () => {
  const forcer = (v: Vue, c: number, n: number, numero: number): void =>
    ecriture.ecrire(v, mettre(v, [c], 'pas.velocite', n), numero);
  it('la note n’a pas de force écrite : 90 puis 100 sans lâcher ne laissent ni copie, ni « défaire »', async () => {
    await ouvrir(morceau(2), 1);
    const [avant, aAnnuler, v] = [octets(atelier.projet), atelier.aAnnuler, vue()];
    const c = notes(v)[0]?.c ?? 0;
    expect(Object.keys(auPas(v, c).p.reglages)).not.toContain('pas.velocite');
    const n = nouveauGeste();
    forcer(v, c, 90, n);
    expect(caseDuBras(atelier.projet, 1, MELODIE)?.depart).not.toBe(0);
    forcer(v, c, 100, n);
    expect([octets(atelier.projet), atelier.aAnnuler, dit()]).toEqual([avant, aAnnuler, 'SAME AS S1. · WRITE HERE AND IT BECOMES ITS OWN']); // prettier-ignore
  });
  it('sur un motif qui n’est qu’à elle, et sur un kit : rien d’écrit non plus', async () => {
    await ouvrir(morceau(1), 0);
    const [avant, aAnnuler, v] = [octets(atelier.projet), atelier.aAnnuler, vue()];
    const c = notes(v)[0]?.c ?? 0;
    const n = nouveauGeste();
    for (const force of [90, 20, 100]) forcer(v, c, force, n);
    expect([octets(atelier.projet), atelier.aAnnuler]).toEqual([avant, aAnnuler]);
    await ouvrir(morceau(2), 1, BATTERIE);
    const [deux, w, m] = [octets(atelier.projet), vue(), nouveauGeste()];
    const coup = notes(w)[0]?.c ?? 0;
    for (const force of [30, 100]) ecriture.ecrire(w, mettre(w, [coup], 'frappe.velocite', force), m);
    expect(octets(atelier.projet)).toBe(deux);
  });
  it('un verrou à la valeur d’office en est un : il reste', () => {
    const verrou = (x: number): Pas => ({ reglages: { 'pas.actif': 1 }, verrous: { 'filtre1.coupure': x } });
    expect([memePas(verrou(1000), { ...verrou(1000), reglages: { 'pas.actif': 1, 'pas.velocite': 100 } }), memePas(verrou(1000), { ...verrou(1000), verrous: {} })]).toEqual([true, false]); // prettier-ignore
  });
  it('taper la valeur qu’elle a déjà n’écrit rien', async () => {
    await ouvrir(morceau(2), 1);
    const [avant, aAnnuler, v] = [octets(atelier.projet), atelier.aAnnuler, vue()];
    forcer(v, notes(v)[0]?.c ?? 0, 100, nouveauGeste());
    expect([octets(atelier.projet), atelier.aAnnuler]).toEqual([avant, aAnnuler]);
  });
});

it('« dans » : ce qu’écrivent REC, les pads ou une boucle va aussi dans la section qu’on montre', async () => {
  await ouvrir(morceau(2), 1);
  const avant = tout(atelier.projet);
  expect(ecriture.dans(BASSE, (_, depart) => poser(BASSE, pasEcrit(depart, 3), note(50)), nouveauGeste())).toBe(true);
  expect(changees(avant, tout(atelier.projet))).toEqual([`1/${BASSE}`]);
  expect(ecriture.dans(BASSE, () => null, nouveauGeste())).toBe(false);
  // Sans écran, les mêmes étapes, dans l'ordre : le motif d'abord, la lettre ensuite, les notes à la fin.
  const e = dansLaSection(morceau(2), 1, BASSE, (_, depart) => poser(BASSE, pasEcrit(depart, 3), note(50)));
  expect(e === null ? [] : lesEtapes(e).map((o) => o.op)).toEqual(['ensemble', 'regler', 'poser_pas']);
});

it('la ligne serre ses mots, et garde toujours ce qui change', () => {
  const d: Dit = {
    parts: [
      { sections: [0, 1, 2, 3], mots: T.avec },
      { sections: [], mots: () => T.plein },
    ],
    fort: true,
    rallumer: false,
  };
  const noms = ['INTRO', 'VERSE', 'BREAK', 'DROP'];
  const en = (n: number): string => texteDe(d, (s) => noms[s] ?? '', (x) => x.length <= n); // prettier-ignore
  expect(en(99)).toBe('ALSO CHANGES INTRO + VERSE + BREAK + DROP · NO ROOM FOR ITS OWN');
  expect(en(45)).toBe('ALSO CHANGES INTRO + VERSE + BREAK + DROP');
  expect(en(40)).toBe('ALSO CHANGES INTRO + VERSE AND 2 MORE');
  expect(en(3)).toBe('ALSO CHANGES INTRO AND 3 MORE');
  // Le motif perdu se lit encore quand le reste ne tient plus.
  const perdu: Dit = {
    parts: [
      { sections: [], mots: () => T.neuf },
      { sections: [], mots: () => T.recouvre('B') },
      { sections: [2], mots: T.attendaient },
    ],
    fort: true,
    rallumer: false,
  };
  expect(texteDe(perdu, (s) => noms[s] ?? '', (x) => x.length <= 40)).toBe('ITS OWN NOW · IT WAITED IN BREAK'); // prettier-ignore
  expect(texteDe(perdu, (s) => noms[s] ?? '', (x) => x.length <= 20)).toBe('IT WAITED IN BREAK'); // prettier-ignore
});

describe('la tête de lecture, dans une section de deux mesures après une de trois', () => {
  const dire = (scene: number, depuis: number, jusqua: number, pas: number): void =>
    pont.dire([
      { type: 'tours', depuis, jusqua, fills: [], decompte: 0 },
      { type: 'position', lecture: 1, mesure: Math.floor(pas / 16), temps: 0, pas: 0, pas_morceau: pas, accord: 0, scene, scene_suivante: 255, mesure_scene: Math.floor(pas / 16) - depuis, tempo: 120 }, // prettier-ignore
    ]);
  const tete = (pas: number): number | null => teteFine({ joue: true, pas } as Contexte);
  const deuxSections = (repart: number): Projet =>
    morceau(
      2,
      duBras(MELODIE, 'motif.longueur', 32),
      duMorceau('scene.cycle', 0, 3),
      duMorceau('morceau.repart', 0, repart),
    );
  const jouer = async (repart: number): Promise<void> => {
    await ouvrir(faire(deuxSections(repart), duMorceau('scene.cycle', 1, 2)), 1);
    dire(0, 0, 3, 0);
    dire(1, 3, 5, 53);
  };

  it('sans repartir, elle compte depuis le début du morceau, comme avant', async () => {
    await jouer(0);
    expect([ecriture.sEntend, tete(53.25), moment.tour, departDesMotifs(53)]).toEqual([true, 21.25, 32, 0]);
  });
  it('quand les sections repartent, elle est au pas qu’on entend, et le tour de la phrase avec elle', async () => {
    await jouer(1);
    expect([ecriture.sEntend, tete(53.25), moment.tour, departDesMotifs(53)]).toEqual([true, 5.25, 48, 288]);
    // Le deuxième pas d'un accord se cherche toujours à sa place dans le morceau.
    expect((53 - moment.tour) % 32).toBe(5);
    // Un peu après la barre, avant que le moteur ait dit la section d'après : elle y est déjà, à son premier pas.
    expect(tete(80.25)).toBe(0.25);
    // Le même pas entendu de nouveau : LOOP fait repartir la section, et le moteur redit d'où.
    dire(1, 5, 7, 82);
    expect([tete(82.5), moment.tour]).toEqual([2.5, 80]);
  });
});

describe('dans COMPO, rien ne change', () => {
  it('on y écrit dans la lettre qui joue, sans rien mettre à part', async () => {
    await ouvrir(morceau(2), 1);
    bureau.aller('compo');
    expect([ecriture.section, vue().section, vue().depart]).toEqual([null, null, 0]);
    const avant = tout(atelier.projet);
    cliquer(5, 3);
    expect(changees(avant, tout(atelier.projet))).toEqual([`0/${MELODIE}`, `1/${MELODIE}`]);
    expect(atelier.projet.morceau.scenes).toEqual(morceau(2).morceau.scenes);
  });
});

// --- Cinq mille gestes ----------------------------------------------------------------------------------------------

it('SHUFFLE : les tranches de cette section seule, d’où que parte sa phrase', async () => {
  let p = morceau(3);
  p = faire(p, attraper(p, BOUCLE));
  const t = p.places.at(-1) ?? 0;
  // Trois motifs d'une mesure, à A, B et C : la boucle en fait deux, la section lit B.
  p = faire(p, duBras(t, 'motif.longueur', 16), ...[0, 1, 2].map((s) => duMorceau(variationDeScene(t) ?? 'scene.nom' as IdReglage, s, s + 1))); // prettier-ignore
  for (const k of [0, 1, 2])
    for (let f = 0; f < 4; f++) p = faire(p, poser(t, rangDeFrappe(f, 16 * k + 4 * f), pasDe({ 'frappe.actif': 1 })));
  await ouvrir(nommer(p), 1, t);
  const avant = tout(atelier.projet);
  const jouees = (): number[] => notes(vue()).map((x) => x.hauteur);
  const la = jouees();
  melanger();
  expect(changees(avant, tout(atelier.projet))).toEqual([`1/${t}`]);
  expect([jouees().toSorted(), jouees()]).not.toEqual([la.toSorted(), la]);
  expect(jouees().toSorted()).toEqual(la.toSorted());
});

const BOUCLE = { mesures: 2, mesure: 0, tempo: 120, frequence: 48_000, canaux: 1, gain: 0, tranches: Array.from({ length: 8 }, () => versBase64(new Uint8Array(96_000))) } as const; // prettier-ignore
const GESTES = ['cliquer', 'cliquer', 'tirer', 'tirer', 'tirer', 'copier en tirant', 'encadrer', 'oter', 'effacer', 'pousser', 'couper', 'coller', 'doubler', 'vider', 'mesures', 'longueur', 'idee', 'tirage', 'melanger', 'energie'] as const; // prettier-ignore

/** Un geste au hasard, dans la section et le bras qu'on montre. */
function unGeste(h: Hasard, quoi: (typeof GESTES)[number]): void {
  const v = ecriture.vue;
  if (v === null) return;
  const s = surface();
  const point = (): Ici => ici(h.part() * v.n, h.part() * (s.lignes - 1e-6), h.part());
  /** Une fois sur deux, on part d'une note : ailleurs, il n'y en a jamais assez. */
  const depart = (): Ici => {
    const l = ecriture.notes;
    if (l.length === 0 || h.chance(0.4)) return point();
    const x = h.un(l);
    const ligne = v.sorte === 'kit' ? x.hauteur : h.entier(s.lignes);
    return ici(x.k + h.part() * x.duree * 0.9, ligne + 0.5, h.part());
  };
  // Il passe une fois sur douze à une autre section sans lâcher : SONG suit le morceau.
  const ailleurs = (): void => {
    if (h.chance(0.08)) compose.montrer(h.entier(valeurDe(atelier.projet, auMorceau('morceau.nb_scenes'))));
  };
  switch (quoi) {
    case 'cliquer': {
      // (Parti de ce qu'on voyait, il arrive quand la page a déjà changé.)
      const [de, n] = [depart(), nouveauGeste()];
      ailleurs();
      commencer(s, de, n, geste(n));
      return lacher(false);
    }
    case 'tirer':
    case 'copier en tirant':
      return tirer(depart(), Array.from({ length: 1 + h.entier(4) }, point), { alt: quoi !== 'tirer' }, ailleurs);
    case 'encadrer':
      return tirer(point(), [point()], { maj: true });
    case 'oter':
      return oterSous(s, depart(), nouveauGeste());
    case 'effacer':
      if (h.chance(0.5)) toutPrendre();
      return effacer();
    case 'pousser': {
      const n = nouveauGeste();
      for (let i = h.entier(3); i >= 0; i--) pousser(h.entier(5) - 2, h.entier(3) - 1, n);
      return;
    }
    case 'couper':
      return h.chance(0.5) ? copier() : couper();
    case 'coller':
      return coller();
    case 'doubler':
      return doubler();
    case 'vider':
      return h.chance(0.2) ? vider('') : undefined;
    case 'mesures':
      return mesures(h.un([1, 2, 4, 8]));
    case 'longueur': {
      const n = nouveauGeste();
      for (let i = h.entier(4); i >= 0; i--) longueur(1 + h.entier(128), n);
      return;
    }
    case 'idee':
      idee.demander(h.entier(v.n));
      if (h.chance(0.3)) idee.tourner(1);
      if (h.chance(0.4)) tirer(depart(), [point()]);
      return h.chance(0.7) ? idee.garder() : idee.revenir();
    case 'tirage':
      tirage.demander(h.un(['vary', 'rythme']));
      if (h.chance(0.3)) tirage.autre();
      // (Rien à varier : la ligne le dit, et ce qu'on dessinerait serait un geste comme un autre.)
      if (tirage.tient === null) return;
      for (let i = h.entier(3); i > 0; i--) {
        tirer(depart(), [point(), point()], {}, ailleurs);
        // (Ce que fait l'effet de tirage dès qu'on regarde ailleurs, avant le geste d'après.)
        if (tirage.perdu) return tirage.revenir();
      }
      return h.chance(0.7) ? tirage.garder() : tirage.revenir();
    case 'melanger':
      return v.sorte === 'tranche' ? melanger() : undefined;
    case 'energie':
      if (v.sorte !== 'kit' || h.chance(0.8)) return;
      live.energie = h.un([-0.6, 0.6]);
      return jeu.ecrire();
  }
}
/** Ce que la ligne dit qui change, par son texte : ce qu'on lit à l'écran. */
const ditQuiChange = (t: string): string[] => /ALSO CHANGES ([^·]*)/.exec(t)?.[1]?.trim().split(T.et) ?? [];

const ditQuiAttendait = (t: string): string[] => /IT WAITED IN ([^·]*)/.exec(t)?.[1]?.trim().split(T.et) ?? [];
/** Le motif de ce bras partout où il se tait, tel qu'on l'entendrait ; ses longueurs devant. */
function lesMuets(p: Projet, tranche: number): Map<number, readonly [longueurs: string, motif: string]> {
  const piste = p.pistes[tranche];
  const m = new Map<number, readonly [string, string]>();
  if (piste === undefined) return m;
  const longueurs = [longueurDuMotif(piste), ...piste.futs.map((_, f) => longueurDuFut(piste, f))].join(' ');
  for (let s = 0; s < valeurDe(p, auMorceau('morceau.nb_scenes')); s++)
    if (entendu(p, s, tranche) === 'muet')
      m.set(s, [longueurs, boucles(piste, variationJouee(p, tranche, s)).join('|')]);
  return m;
}

describe('des gestes au hasard, dans des sections au hasard', () => {
  it.each([1, 2, 3, 4, 5])(
    'mille, tirage %i : aucune autre section ne change sans que l’écran le dise ; un « défaire » chacun',
    async (graine) => {
      const h = new Hasard(graine);
      let p = faire(morceau(4), { op: 'ajouter_piste', sorte: 'batterie' }, { op: 'ajouter_piste', sorte: 'melodie' });
      if (graine % 2 === 0) p = faire(p, attraper(p, BOUCLE));
      for (const { tranche } of lesPistes(p))
        if (aUnKit(p, tranche) && h.chance(0.5))
          p = faire(p, duBras(tranche, 'fut_jeu.longueur', h.un([6, 12, 48]), 2));
      await ouvrir(nommer(p));
      const compte = { gestes: 0, ecrits: 0, avec: 0, apart: 0, refuses: 0, muets: 0 };
      while (compte.gestes < 1000) {
        // Entre les gestes, le morceau change de forme : une section de plus, une de moins, un bras qui se tait ou revient.
        const n = valeurDe(atelier.projet, auMorceau('morceau.nb_scenes'));
        const s = h.entier(n);
        const t = h.un(atelier.projet.places);
        const forme = h.part();
        if (forme < 0.03) atelier.faire(dupliquerLaSection(atelier.projet, s) ?? { op: 'retirer_scene', rang: s });
      else if (forme < 0.04 && n > 2) atelier.faire({ op: 'retirer_scene', rang: s });
      else if (forme < 0.1) for (const o of [(h.chance(0.65) ? faireTaire : faireJouer)(atelier.projet, s, t)]) if (o !== null) atelier.faire(o); // prettier-ignore
        if (forme < 0.1) atelier.faire({ op: 'ensemble', nom: 'noms', operations: nomsNeufs(atelier.projet) });
        if (h.chance(0.3)) montrer(h.entier(valeurDe(atelier.projet, auMorceau('morceau.nb_scenes'))), t);

        const quoi = h.un(GESTES);
        const [section, tranche] = [compose.section, atelier.piste];
        const [avant, aAnnuler, lus] = [atelier.projet, atelier.aAnnuler, vue().lus];
        const [entendait, disait] = [tout(avant), dit()];
        unGeste(h, quoi);
        montrer(section, tranche);
        compte.gestes++;
        const apres = atelier.projet;
        const ou = `${graine}, geste ${compte.gestes} : ${quoi} dans ${section}/${tranche} (${lus} pas)`;
        const dits = new Set([...ditQuiChange(disait), ...ditQuiChange(dit())]);
        const trop = changees(entendait, tout(apres)).filter((c) => {
          const [k, b] = c.split('/').map(Number);
          return b !== tranche || (k !== section && !dits.has(nomDe(k ?? -1)));
        });
        expect(trop, `${ou} ; avant « ${disait} », après « ${dit()} »`).toEqual([]);
        // Là où il se tait, son motif l'attend encore, ou la ligne dit que non.
        const restent = lesMuets(apres, tranche);
        const perdus = [...lesMuets(avant, tranche)].flatMap(([k, [longueurs, motif]]) => {
          const la = restent.get(k);
          const garde = k === section || la === undefined || la[0] !== longueurs || la[1] === motif;
          return garde || /^[.|]*$/.test(motif) ? [] : [nomDe(k)];
        });
        if (perdus.length > 0) compte.muets++;
        for (const k of perdus) expect(ditQuiAttendait(dit()), `${ou} ; après « ${dit()} »`).toContain(k);
        if (dit().startsWith('NO ROOM FOR')) compte.refuses++;
        if (differences(avant, apres).length === 0) {
          expect(atelier.aAnnuler, ou).toBe(aAnnuler);
          continue;
        }
        compte.ecrits++;
        if (ditQuiChange(dit()).length > 0) compte.avec++;
        if (dit().includes(T.neuf)) compte.apart++;
        // Un seul « défaire » rend le morceau, octet pour octet ; « refaire » le remet.
        if (!h.chance(0.15)) continue;
        atelier.annuler();
        expect(differences(avant, atelier.projet), ou).toEqual([]);
        atelier.refaire();
        expect(differences(apres, atelier.projet), ou).toEqual([]);
      }
      // Le tirage est passé partout : il a écrit, mis à part, manqué de place.
      expect(compte.ecrits).toBeGreaterThan(300);
      expect(compte.apart).toBeGreaterThan(20);
      expect(compte.avec).toBeGreaterThan(5);
      expect(compte.refuses).toBeGreaterThan(0);
      muets += compte.muets;
    },
    120_000,
  );
  it('un motif muet a parfois cédé, et c’était dit', () => expect(muets).toBeGreaterThan(5));
});
let muets = 0;
/** Des noms que rien ne confond, après une section de plus ou de moins. */
const nomsNeufs = (p: Projet): Operation[] =>
  Array.from({ length: valeurDe(p, auMorceau('morceau.nb_scenes')) }, (_, rang) => ({
    op: 'nommer',
    cible: { quoi: 'scene', rang },
    nom: `S${rang + 1}.`,
  }));
