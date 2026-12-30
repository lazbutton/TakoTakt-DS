// La grille de l'établi (S432), sans écran : quelles lignes elle montre, ce qu'il y a sous un doigt, et chaque geste de la
// maquette sur le vrai morceau, avec son annulation à l'octet près. Rien de ce qu'elle ne montre pas (les verrous, la
// chance, l'avance) ne se perd. Et la part des touchers qui tombent sur la ligne voisine, sur un iPhone. Devant le vrai
// moteur : essais/app/etabli-notes.test.ts.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type IdReglage } from '../../src/gen/registre';
import { Suivi } from '../../src/interface/etabli/ecrans/doigt';
import { caseEn, mesures, type Mesures } from '../../src/interface/etabli/ecrans/grille';
import type { NoteDeLaBande } from '../../src/interface/etabli/bande/prise.svelte';
import { enAttente, EnAttente } from '../../src/interface/etabli/sections/compose/attente.svelte';
import { LaGrille, laGrille, TENIR } from '../../src/interface/etabli/sections/compose/notes/gestes.svelte';
import {
  etendueDe,
  futDe,
  GrilleDeNotes,
  noteSous,
  pageDe,
  voir,
} from '../../src/interface/etabli/sections/compose/notes/lignes';
import { operationDeLaPhrase } from '../../src/interface/etabli/sections/compose/notes/phrase';
import { detourner, placeDe } from '../../src/interface/etabli/sections/compose/notes/tour';
import { MARGES } from '../../src/interface/etabli/sections/compose/notes/vignette';
import { mesurer, TAILLES } from '../../src/interface/etabli/taille';
import { atelier, Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { futs } from '../../src/interface/etat/futs.svelte';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { Des } from '../../src/interface/modes/zones/grille/lois/idees';
import {
  appliquer,
  auMorceau,
  ecrireProjet,
  lireProjet,
  oreille,
  PAS_VIDE,
  type Projet,
  PAS_PAR_MOITIE,
} from '../../src/modele';
import { morceauCompo } from './compo-morceau';
import { FausseHorloge } from './horloge';

const [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE] = [0, 1, 2, 3, 4] as const;
const MORCEAU = morceauCompo();
const regler = (p: Projet, tranche: number, id: IdReglage, valeur: number, rang = 0): Projet =>
  appliquer(p, { op: 'regler', adresse: tranche === 255 ? auMorceau(id, rang) : { tranche, rang, id }, valeur }).projet;

/** La grille d'un iPhone : ce que Lieu.svelte lui donne à 844 × 390, cinq pistes. */
const T = mesurer(TAILLES.iphone, { pistes: 5, compose: true, doigt: true });
const LARGE = T.largeur - T.petit - T.ecart;
const HAUTE = T.ecran / 2;
const ECHELLE = HAUTE / 86;
const mesuresDe = (g: GrilleDeNotes, lignes: number, pas: number): Mesures =>
  mesures(LARGE / ECHELLE, HAUTE / ECHELLE, lignes, pas, MARGES[g.genre]);

describe('les lignes', () => {
  it('sur 200 mélodies au hasard : huit au moins, aucune note cachée, chacune à sa hauteur', () => {
    const des = new Des(432);
    for (let tour = 0; tour < 200; tour++) {
      let p = regler(MORCEAU, MELODIE, 'motif.longueur', 1 + des.entier(64));
      p = regler(p, MELODIE, 'motif.division', des.entier(5));
      p = regler(p, 255, 'morceau.tonique', des.entier(12));
      p = regler(p, 255, 'morceau.mode', des.entier(8));
      const [de, combien] = [des.entier(90), 1 + des.entier(38)];
      const pas = Array.from({ length: 64 }, () => ({
        reglages: { 'pas.actif': des.entier(2), 'pas.note': de + des.entier(combien), 'pas.duree': 1 + des.entier(9) },
        verrous: {},
      }));
      p = appliquer(p, { op: 'poser_pas', tranche: MELODIE, rang: 0, pas }).projet;
      const e = etendueDe(p, MELODIE);
      const g = new GrilleDeNotes(p, MELODIE, e);
      const vues = new Set<number>();
      const { pages } = pageDe(g, 0, false);
      for (let i = 0; i < pages; i++) {
        const page = pageDe(g, i, false);
        const v = voir(g, page);
        expect(v.lignes.length).toBeGreaterThanOrEqual(8);
        for (const n of v.notes) {
          vues.add(n.k);
          expect(n.r, `tour ${tour}`).toBeGreaterThanOrEqual(0);
          expect(n.r).toBeLessThanOrEqual(v.lignes.length - 1);
          // Sur une ligne, elle en a la hauteur ; entre deux, elle est hors de la gamme.
          const jouee = g.partition.notes(n.k).notes[0] ?? -1;
          if (Number.isInteger(n.r)) expect(g.notesA(n.k, n.r)).toEqual([jouee]);
          else expect([g.notesA(n.k, Math.floor(n.r))[0], g.notesA(n.k, Math.ceil(n.r))[0]]).not.toContain(jouee);
        }
      }
      const jouees = [...Array(g.longueur).keys()].filter((k) => g.actif(g.pasA(k, 0)));
      expect(
        [...vues].sort((a, b) => a - b),
        `tour ${tour}`,
      ).toEqual(jouees);
    }
  });

  it('une basse : ses six degrés à leur hauteur, et la note écrite est celle de la ligne', () => {
    const g = new GrilleDeNotes(MORCEAU, BASSE, null);
    const v = voir(g, pageDe(g, 0, false));
    expect(v.lignes.map((l) => l.nom)).toEqual(['1', '7', '5', '3', '1', '5']);
    const hauteurs = v.lignes.map((_, r) => g.notesA(0, r)[0] ?? 0);
    expect(hauteurs).toEqual([...hauteurs].sort((a, b) => b - a));
    for (const n of v.notes) expect(g.notesA(n.k, n.r)).toEqual(g.partition.notes(n.k).notes);
  });

  it('un accord et un arpège : autant de lignes que l’accord a de notes ; un kit, le kick en bas', () => {
    for (const t of [ACCORDS, ARPEGE]) {
      const g = new GrilleDeNotes(MORCEAU, t, null);
      const v = voir(g, pageDe(g, 0, false));
      expect(v.lignes.length).toBeGreaterThanOrEqual(3);
      expect(v.lignes.some((l) => l.fort === true)).toBe(true);
      const pas = new Set(v.notes.map((n) => n.k));
      expect([...pas]).toEqual([...Array(16).keys()].filter((k) => g.actif(g.pasA(k, 0))));
    }
    const g = new GrilleDeNotes(MORCEAU, BATTERIE, null);
    const v = voir(g, pageDe(g, 0, false), 0, 0);
    expect(v.lignes.length).toBe(8);
    expect(v.lignes[7]).toMatchObject({ nom: 'KICK', fort: true });
    expect(v.coups.filter((c) => c.fut === 0).map((c) => [c.p, c.r])).toContainEqual([0, 7]);
  });

  it('les pages : seize pas, une mesure de triolets, le double sur une grille large, la dernière s’arrête à la fin', () => {
    const page = (longueur: number, division: number, i: number, large = false): number[] => {
      const p = regler(regler(MORCEAU, MELODIE, 'motif.longueur', longueur), MELODIE, 'motif.division', division);
      const x = pageDe(new GrilleDeNotes(p, MELODIE, null), i, large);
      return [x.premier, x.pas, x.pages];
    };
    expect(page(64, 3, 3)).toEqual([48, 16, 4]);
    expect(page(64, 3, 1, true)).toEqual([32, 32, 2]);
    expect(page(24, 2, 1)).toEqual([12, 12, 2]);
    expect(page(20, 3, 1)).toEqual([16, 4, 2]);
    expect(page(8, 3, 5)).toEqual([0, 8, 1]);
  });
});

describe('les gestes', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', () => 1);
    await atelier.ouvrirImporte(MORCEAU);
    laGrille.large = false;
    atelier.choisirPiste(MELODIE);
  });
  afterEach(() => {
    laGrille.lacher();
    enAttente.revenir();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const m = (): Mesures => mesuresDe(laGrille.grille, laGrille.vue.lignes.length, laGrille.page.pas);
  /** Le milieu d'une case, en unités du dessin ; « dans » : où dans le pas, de 0 à 1. */
  const en = (p: number, r: number, dans = 0.5): [number, number] => [m().x0 + (p + dans) * m().cw, m().y(r)];
  let choisies: number[] = [];
  /** Un vrai doigt (ecrans/doigt.ts) : posé, mené d'un point à l'autre, levé. Le premier point fixe ce qu'il touche. */
  function doigt(...points: [number, number][]): void {
    const suivi = new Suivi();
    const g = m();
    const px = ([x, y]: [number, number]): [number, number] => [x * ECHELLE, y * ECHELLE];
    const [de = [0, 0], ...vers] = points;
    suivi.appuyer(1, ...px(de), () => laGrille.appuyer(g, ...de, (k) => choisies.push(k)));
    for (const v of vers) suivi.glisser(1, ...px(v), () => v);
    suivi.lever(1, false, 1);
  }
  const pas = (rang: number): Readonly<Record<string, unknown>> => laGrille.ecritA(rang)?.reglages ?? {};
  const joue = (rang: number): boolean => pas(rang)[laGrille.grille.ids.actif] === 1;
  const notes = (): number[][] => laGrille.vue.notes.map((n) => [n.k, n.r, n.l]);
  const ouEst = (k: number): { r: number; l: number } => {
    const n = laGrille.vue.notes.find((x) => x.k === k);
    if (n === undefined) throw new Error(`pas de note au pas ${k}`);
    return n;
  };
  /** Le premier pas sans note, ni sous une note, de la page ; et une ligne où il n'y a rien. */
  const libre = (): number => {
    const prises = new Set(laGrille.vue.notes.flatMap((n) => Array.from({ length: n.l }, (_, i) => n.k + i)));
    const k = [...Array(16).keys()].find((x) => !prises.has(x));
    if (k === undefined) throw new Error('aucun pas libre');
    return k;
  };
  function geste(faire: () => void, voir_: () => void): void {
    const avant = ecrireProjet(atelier.projet);
    faire();
    expect(ecrireProjet(atelier.projet)).not.toBe(avant);
    voir_();
    atelier.annuler();
    expect(ecrireProjet(atelier.projet)).toBe(avant);
    atelier.refaire();
    voir_();
    atelier.annuler();
  }

  it('toucher une ligne vide pose, sans lever le doigt elle s’allonge et change de hauteur', () => {
    const k = libre();
    const lignes = laGrille.vue.lignes.map((l) => l.nom);
    const attendue = laGrille.grille.notesA(k, 2)[0] ?? 0;
    geste(() => doigt(en(k, 2)), () => {
      expect(joue(k)).toBe(true);
      expect((pas(k)['pas.note'] as number) + laGrille.grille.partition.plus).toBe(attendue);
    }); // prettier-ignore
    geste(() => doigt(en(k, 2), en(k + 2, 3)), () => {
      expect(pas(k)['pas.duree']).toBe(3);
      expect(ouEst(k).r).toBe(3);
    }); // prettier-ignore
    expect(laGrille.vue.lignes.map((l) => l.nom)).toEqual(lignes);
  });

  it('toucher une note l’ôte, la tirer la déplace, tirer son bout l’allonge ; quatre gestes, quatre annulations', () => {
    const avant = ecrireProjet(atelier.projet);
    const k = libre();
    doigt(en(k, 1));
    doigt(en(k, ouEst(k).r, 0.8), en(k + 2, ouEst(k).r));
    expect(ouEst(k).l).toBe(3);
    const vers = k === 0 ? 1 : k - 1;
    const r = ouEst(k).r;
    doigt(en(k, r, 0.3), en(vers, r + 1, 0.3));
    expect([joue(k), ouEst(vers).l, ouEst(vers).r]).toEqual([false, 3, r + 1]);
    doigt(en(vers, r + 1, 0.3));
    expect(joue(vers)).toBe(false);
    for (let i = 0; i < 4; i++) atelier.annuler();
    expect(ecrireProjet(atelier.projet)).toBe(avant);
  });

  it('une note n’en écrase pas une autre en passant, et ne sort pas du motif', () => {
    const [a, b] = laGrille.vue.notes;
    if (a === undefined || b === undefined) throw new Error('deux notes au moins');
    const combien = laGrille.vue.notes.length;
    doigt(en(a.k, a.r, 0.2), en(b.k, a.r, 0.2));
    expect(laGrille.vue.notes.length).toBe(combien);
    atelier.annuler();
    doigt(en(b.k, b.r, 0.2), [-400, m().y(b.r)]);
    expect(laGrille.vue.notes.length).toBe(combien);
  });

  it('les lignes ne bougent pas sous le doigt ; la grille s’agrandit quand une note touche son bord', () => {
    const k = libre();
    const lignes = laGrille.vue.lignes.length;
    const nom = laGrille.vue.lignes[0]?.nom;
    const g = laGrille.appuyer(m(), ...en(k, 1), () => undefined);
    const [x, y] = en(k, 0);
    g?.bouge?.(x, y, 0, 0, 0, -40);
    expect([laGrille.vue.lignes.length, laGrille.vue.lignes[0]?.nom]).toEqual([lignes, nom]);
    g?.fin?.();
    expect(laGrille.vue.lignes.length).toBe(lignes + 1);
    // Sa chance change : les lignes ne bougent pas. On l'annule d'ailleurs : la phrase est une autre, elles reviennent.
    atelier.regler({ tranche: MELODIE, rang: k, id: 'pas.chance' }, 50);
    expect(laGrille.vue.lignes.length).toBe(lignes + 1);
    atelier.annuler();
    atelier.annuler();
    expect(laGrille.vue.lignes.length).toBe(lignes);
  });

  it('tenir une note la choisit sans l’ôter ; déplacée, elle le reste ; ôtée, il n’y en a plus', () => {
    choisies = [];
    const [a] = laGrille.vue.notes;
    if (a === undefined) throw new Error('une note au moins');
    expect([laGrille.tenue, laGrille.reglee]).toEqual([null, a.k]);
    const avant = ecrireProjet(atelier.projet);
    const g = laGrille.appuyer(m(), ...en(a.k, a.r, 0.2), (k) => choisies.push(k));
    vi.advanceTimersByTime(TENIR + 1);
    g?.fin?.();
    expect([choisies, laGrille.tenue, ecrireProjet(atelier.projet) === avant]).toEqual([[a.k], a.k, true]);
    const k = libre();
    doigt(en(a.k, a.r, 0.2), en(k, a.r, 0.2));
    expect(laGrille.tenue).toBe(k);
    doigt(en(k, a.r, 0.2));
    expect(laGrille.tenue).toBe(null);
  });

  it('un kit : toucher pose ou ôte, tirer vers le haut rend plus fort, la ligne choisit son fût', () => {
    atelier.choisirPiste(BATTERIE);
    const rang = (fut: number, k: number): number => fut * PAS_PAR_MOITIE + k;
    const vide = [...Array(16).keys()].find((k) => !joue(rang(3, k))) ?? 0;
    geste(() => doigt(en(vide, futDe(3))), () => expect(joue(rang(3, vide))).toBe(true)); // prettier-ignore
    expect(futs.choisi).toBe(3);
    doigt(en(vide, futDe(3)));
    geste(() => {
      const [x, y] = en(vide, futDe(3));
      doigt([x, y], [x, y + (3 * 14) / ECHELLE]);
    }, () => expect(Math.round(Number(pas(rang(3, vide))['frappe.velocite']))).toBe(67)); // prettier-ignore
    geste(() => doigt(en(vide, futDe(3))), () => expect(joue(rang(3, vide))).toBe(false)); // prettier-ignore
    // Le nom d'une ligne : son fût, sans rien écrire.
    const avant = ecrireProjet(atelier.projet);
    doigt([5, m().y(futDe(5))]);
    expect([futs.choisi, ecrireProjet(atelier.projet) === avant]).toEqual([5, true]);
  });

  it('un accord, un arpège : la colonne pose et ôte, quelle que soit la ligne', () => {
    for (const t of [ACCORDS, ARPEGE]) {
      atelier.choisirPiste(t);
      const [a] = laGrille.vue.notes;
      if (a === undefined) throw new Error('une note au moins');
      geste(() => doigt(en(a.k, 0, 0.2)), () => expect(joue(a.k)).toBe(false)); // prettier-ignore
      const k = [...Array(16).keys()].find((x) => !notes().some(([p = 0, , l = 0]) => x >= p && x < p + l));
      if (k !== undefined) geste(() => doigt(en(k, 1)), () => expect(joue(k)).toBe(true)); // prettier-ignore
    }
  });

  it('un morceau plein de verrous : tout ce que la grille ne montre pas reste, touché puis enregistré', async () => {
    // Chaque pas de la mélodie porte un verrou ; chaque note, une chance, une avance et une répétition.
    let p = MORCEAU;
    const piste = p.pistes[MELODIE];
    if (piste === undefined) throw new Error('la mélodie');
    const plein = piste.pas.slice(0, PAS_PAR_MOITIE).map((x, i) => ({
      reglages: {
        ...x.reglages,
        'pas.chance': 50 + (i % 40),
        'pas.decalage': 1 + (i % 20),
        'pas.roulement': 1 + (i % 3),
      },
      verrous: { 'filtre1.coupure': 200 + i },
    }));
    p = appliquer(p, { op: 'poser_pas', tranche: MELODIE, rang: 0, pas: plein }).projet;
    await atelier.ouvrirImporte(p);
    atelier.choisirPiste(MELODIE);
    const compter = (q: Projet): number =>
      (q.pistes[MELODIE]?.pas ?? []).reduce((s, x) => s + Object.keys(x.verrous).length, 0);
    const k = libre();
    // Poser sur un pas verrouillé, l'allonger, changer une note de hauteur : tout y est encore.
    doigt(en(k, 2), en(k + 1, 2));
    const [a] = laGrille.vue.notes.filter((n) => n.k !== k);
    if (a === undefined) throw new Error('une note au moins');
    doigt(en(a.k, a.r, 0.2), en(a.k, a.r + 1, 0.2));
    expect(compter(atelier.projet)).toBe(64);
    expect(pas(a.k)).toMatchObject({ 'pas.chance': 50 + (a.k % 40), 'pas.decalage': 1 + (a.k % 20) });
    // Menée ailleurs, elle emporte les siens ; ceux du pas où elle arrive y restent, sous elle.
    const [n] = laGrille.vue.notes;
    const ailleurs = libre();
    if (n === undefined) throw new Error('une note au moins');
    const siens = pas(n.k);
    atelier.faire({ op: 'verrouiller', tranche: MELODIE, pas: ailleurs, cible: 'filtre1.reso', valeur: 30 });
    doigt(en(n.k, n.r, 0.2), en(ailleurs, n.r, 0.2));
    expect(pas(ailleurs)).toMatchObject(siens);
    expect(laGrille.ecritA(ailleurs)?.verrous).toEqual({ 'filtre1.coupure': 200 + n.k, 'filtre1.reso': 30 });
    // Enregistré, relu : le même.
    const relu = lireProjet(ecrireProjet(atelier.projet));
    expect(ecrireProjet(relu)).toBe(ecrireProjet(atelier.projet));
  });

  it('soixante-quatre pas se feuillettent, et une note se pose sur la page qu’on regarde', () => {
    atelier.regler({ tranche: MELODIE, rang: 0, id: 'motif.longueur' }, 64);
    expect(laGrille.page).toMatchObject({ page: 0, pages: 4 });
    laGrille.tourner();
    laGrille.tourner();
    expect(laGrille.page.premier).toBe(32);
    const libres = [...Array(16).keys()].filter((x) => !laGrille.vue.notes.some((n) => x >= n.p && x < n.p + n.l));
    const x = libres[0] ?? 0;
    doigt(en(x, 4));
    expect([joue(32 + x), laGrille.page.page]).toEqual([true, 2]);
    laGrille.tourner();
    laGrille.tourner();
    expect(laGrille.page.page).toBe(0);
  });

  it('CLEAR vide le motif, une fois', () => {
    geste(() => expect(laGrille.vider()).toBe(true), () => expect(laGrille.vue.notes).toEqual([])); // prettier-ignore
    atelier.refaire();
    expect(laGrille.vider()).toBe(false);
  });
});

describe('ce que l’app propose', () => {
  beforeEach(() => void vi.stubGlobal('requestAnimationFrame', () => 1));
  afterEach(() => void vi.unstubAllGlobals());

  /** Une grille sur un moteur (faux) qui répond : sans lui, rien ne s'entendrait, et rien ne serait proposé. */
  async function ouverte(tranche: number): Promise<{ a: Atelier; g: LaGrille; attente: EnAttente }> {
    const m = new Magasin(new FausseHorloge());
    const a = new Atelier(m);
    const pont = new FauxPont();
    a.brancher(pont);
    m.brancher(pont);
    await Promise.resolve();
    pont.demarrer();
    await a.ouvrirImporte(MORCEAU);
    a.choisirPiste(tranche);
    const attente = new EnAttente(a);
    return { a, attente, g: new LaGrille(a, { position: null, joue: false }, attente) };
  }

  it('une idée : tout est en pointillé, on la retouche, on la rend ou on la garde d’une annulation', async () => {
    const { a, g, attente } = await ouverte(MELODIE);
    const avant = ecrireProjet(a.projet);
    const x = oreille.idee(a.projet, MELODIE, 7);
    if (x === null) throw new Error('une idée');
    g.proposer(x);
    expect(attente.la).toBe(true);
    expect(g.vue.notes.length).toBeGreaterThan(1);
    expect(g.vue.notes.every((n) => g.estNeuf(n.k))).toBe(true);
    expect(g.suggestion).toBeNull();
    // Un doigt la retouche : elle reste une proposition, et le morceau est comme avant.
    const m = mesuresDe(g.grille, g.vue.lignes.length, g.page.pas);
    const [n] = g.vue.notes;
    const doigt = g.appuyer(m, m.x(n?.p ?? 0) + 0.2, m.y(n?.r ?? 0), () => undefined);
    doigt?.fin?.();
    expect([attente.la, g.vue.notes.some((q) => q.k === n?.k), ecrireProjet(a.projet) === avant]).toEqual([
      true,
      false,
      true,
    ]);
    const retouchee = g.vue.notes.length;
    g.revenir();
    expect([attente.la, ecrireProjet(a.projet) === avant]).toEqual([false, true]);
    g.proposer(x);
    expect(g.vue.notes.length).toBe(retouchee + 1);
    g.garder();
    expect([attente.la, g.vue.notes.some((q) => g.estNeuf(q.k))]).toEqual([false, false]);
    expect(ecrireProjet(a.projet)).not.toBe(avant);
    a.annuler();
    expect(ecrireProjet(a.projet)).toBe(avant);
  });

  it('une réponse double le motif : on va à la page où elle commence, puis KEEP', async () => {
    const { a, g, attente } = await ouverte(MELODIE);
    a.regler({ tranche: MELODIE, rang: 0, id: 'motif.longueur' }, 16);
    const x = oreille.repondre(a.projet, MELODIE);
    if (x === null) throw new Error('une réponse');
    g.proposer(x);
    expect([g.page.pages, g.page.page, attente.la]).toEqual([2, 1, true]);
    expect(g.vue.notes.every((n) => g.estNeuf(n.k))).toBe(true);
    g.tourner();
    expect(g.vue.notes.some((n) => g.estNeuf(n.k))).toBe(false);
    g.garder();
    expect(a.valeur({ tranche: MELODIE, rang: 0, id: 'motif.longueur' })).toBe(32);
  });

  it('ce qu’elle glisse d’elle-même se dessine à sa place, et se prend en une fois', async () => {
    for (const t of [BASSE, MELODIE]) {
      const { a, g } = await ouverte(t);
      const s = g.suggestion;
      if (s === null) continue;
      const avant = ecrireProjet(a.projet);
      const vus = g.voirLesPointilles();
      for (const n of vus) expect(n.r).toBeGreaterThanOrEqual(0);
      g.prendre();
      for (const n of vus) expect(g.vue.notes.some((q) => q.k === n.k && q.r === n.r)).toBe(true);
      a.annuler();
      expect(ecrireProjet(a.projet)).toBe(avant);
    }
  });

  it('sur une autre page, elle se montre avant de se prendre', async () => {
    const { a, g } = await ouverte(MELODIE);
    a.regler({ tranche: MELODIE, rang: 0, id: 'motif.longueur' }, 64);
    const avant = ecrireProjet(a.projet);
    const s = g.suggestion;
    if (s === null || s.notes.every((n) => n.pas < 16)) throw new Error('une fin, à la dernière page');
    expect(g.voirLesPointilles()).toEqual([]);
    g.prendre();
    expect([ecrireProjet(a.projet) === avant, g.page.page]).toEqual([true, Math.floor((s.notes[0]?.pas ?? 0) / 16)]);
    expect(g.voirLesPointilles().length).toBeGreaterThan(0);
    g.prendre();
    expect(ecrireProjet(a.projet)).not.toBe(avant);
  });

  it('sur un kit, un coup proposé est en pointillé aussi', async () => {
    const { a, g } = await ouverte(BATTERIE);
    const x = oreille.varier(a.projet, BATTERIE, 3, 6);
    if (x === null) throw new Error('une variation');
    g.proposer(x);
    const neufs = g.vue.coups.filter((c) => g.estNeuf(c.fut * PAS_PAR_MOITIE + c.k));
    expect(neufs.length).toBeGreaterThan(0);
    expect(neufs.length).toBeLessThan(g.vue.coups.length);
  });
});

describe('la phrase qu’on vient de jouer', () => {
  const tempo = 120;
  const p = regler(regler(MORCEAU, 255, 'morceau.tempo', tempo), MELODIE, 'motif.longueur', 16);
  /** À 120, une double croche dure 125 ms. */
  const note = (n: number, de: number, duree: number, pas: number | null = null): NoteDeLaBande => ({
    tranche: MELODIE,
    note: n,
    velocite: 90,
    debut: 5000 + de * 125,
    fin: 5000 + (de + duree) * 125,
    pas,
  });
  const joueA = (q: Projet): (readonly [number, number, number])[] => {
    const g = new GrilleDeNotes(q, MELODIE, null);
    return [...Array(g.longueur).keys()].flatMap((k) =>
      g.actif(g.pasA(k, 0)) ? [[k, g.partition.notes(k).notes[0] ?? 0, g.duree(g.pasA(k, 0))] as const] : [],
    );
  };
  const vide = appliquer(p, { op: 'vider_motif', tranche: MELODIE }).projet;

  it('à l’arrêt : le rythme joué, à partir du premier pas ; une seule note n’en est pas une', () => {
    expect(operationDeLaPhrase(vide, [note(66, 0, 1)])).toBeNull();
    const o = operationDeLaPhrase(vide, [note(66, 0, 2), note(69, 3.8, 1.1), note(71, 8.3, 4)]);
    expect(o === null ? [] : joueA(appliquer(vide, o).projet)).toEqual([
      [0, 66, 2],
      [4, 69, 1],
      [8, 71, 4],
    ]);
  });
  it('plus longue que le motif, elle l’allonge, et ce qu’il gagne redit ce qu’on y entendait', () => {
    const o = operationDeLaPhrase(p, [note(66, 0, 1), note(69, 20, 1)]);
    const q = o === null ? p : appliquer(p, o).projet;
    expect(new GrilleDeNotes(q, MELODIE, null).longueur).toBe(32);
    const avant = joueA(p).filter(([k]) => k !== 0 && k !== 4);
    const redites = joueA(q).filter(([k]) => k >= 16 && k !== 20 && k !== 16);
    expect(redites.map(([k, n]) => [k - 16, n])).toEqual(avant.map(([k, n]) => [k, n]));
  });
  it('en lecture : là où le moteur l’a jouée', () => {
    const o = operationDeLaPhrase(vide, [note(66, 0, 1, 34), note(69, 2, 1, 36.2)]);
    expect(o === null ? [] : joueA(appliquer(vide, o).projet).map(([k, n]) => [k, n])).toEqual([
      [2, 66],
      [4, 69],
    ]);
  });
});

describe('au doigt, sur un iPhone', () => {
  /** iPhone 14 Pro : 460 pixels par pouce, trois pixels par point. */
  const POINTS_PAR_MM = 460 / 3 / 25.4;
  it('la part des touchers qui tombent sur la ligne voisine, selon l’adresse du doigt', () => {
    const des = new Des(17);
    const gauss = (): number => {
      const [u, v] = [(des.entier(1_000_000) + 1) / 1_000_001, des.entier(1_000_000) / 1_000_000];
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };
    const lignes: string[] = ['ligne (points)\técart-type du doigt (mm)\tà côté (%)'];
    for (const n of [6, 8, 9, 12, 16]) {
      const g = mesures(LARGE / ECHELLE, HAUTE / ECHELLE, n, 16, 17);
      const haut = g.rh * ECHELLE;
      for (const mm of [0.8, 1.2, 1.6]) {
        let rates = 0;
        const N = 20000;
        for (let i = 0; i < N; i++) {
          const r = 1 + des.entier(n - 2);
          const y = g.y(r) + (gauss() * mm * POINTS_PAR_MM) / ECHELLE;
          if (caseEn(g, g.x(4.5), y)[1] !== r) rates++;
        }
        lignes.push(`${n} lignes, ${haut.toFixed(1)}\t${mm}\t${((100 * rates) / N).toFixed(1)}`);
      }
    }
    const dossier = join(import.meta.dirname, '../../../build');
    mkdirSync(dossier, { recursive: true });
    writeFileSync(join(dossier, 'etabli-notes-touchers.txt'), `${lignes.join('\n')}\n`);
    // Au milieu de sa ligne, un toucher y est toujours : huit lignes sur un iPhone, 17 points au moins.
    const g = mesures(LARGE / ECHELLE, HAUTE / ECHELLE, 8, 16, 17);
    expect(g.rh * ECHELLE).toBeGreaterThan(17);
    const grille = new GrilleDeNotes(MORCEAU, MELODIE, etendueDe(MORCEAU, MELODIE));
    const page = pageDe(grille, 0, false);
    const vue = voir(grille, page);
    const mm = mesuresDe(grille, vue.lignes.length, page.pas);
    for (const n of vue.notes) expect(noteSous(grille, mm, vue, mm.x(n.p + 0.5), mm.y(n.r))?.k).toBe(n.k);
  });
});

describe('la grille d’une autre variation', () => {
  const TOUTES = [0, 1, 2, 3] as const;
  /** La mélodie de l'essai, seize pas, qui part de cette variation ; et ce qu'elle a d'écrit dans chacune. */
  async function depuis(variation: number): Promise<{ a: Atelier; g: LaGrille; ecrits: () => number[] }> {
    const a = new Atelier(new Magasin(new FausseHorloge()));
    await a.ouvrirImporte(MORCEAU);
    a.choisirPiste(MELODIE);
    a.faire({ op: 'vider_motif', tranche: MELODIE });
    a.regler({ tranche: MELODIE, rang: 0, id: 'motif.longueur' }, 16);
    // Une note au premier pas de A, au deuxième de B, au troisième de C, au quatrième de D.
    for (const v of TOUTES) a.regler({ tranche: MELODIE, rang: 16 * v + v, id: 'pas.actif' }, 1);
    const ecrits = (): number[] =>
      (a.projet.pistes[MELODIE]?.pas ?? []).flatMap((p, k) => (p.reglages['pas.actif'] === 1 ? [k] : []));
    return { a, ecrits, g: new LaGrille(a, { position: null, joue: false }, new EnAttente(a), () => variation) };
  }

  it('montre la phrase qui joue, et écrit dans celle-là seule', async () => {
    for (const v of TOUTES) {
      const { a, g, ecrits } = await depuis(v);
      expect([v, g.vue.notes.map((n) => n.k), g.place]).toEqual([v, [v], 17 * v]);
      const m = mesuresDe(g.grille, g.vue.lignes.length, g.page.pas);
      // Un toucher au neuvième pas, sur une ligne vide.
      const [x, y] = [m.x0 + 8.5 * m.cw, m.y0 + 1.5 * m.rh];
      g.appuyer(m, x, y, () => undefined)?.fin?.();
      expect([v, ecrits()]).toEqual([v, [0, 17, 34, 51, 16 * v + 8].sort((p, q) => p - q)]);
      a.annuler();
      expect(ecrits()).toEqual([0, 17, 34, 51]);
    }
  });
  it('une suite de pas qui passe le bout du motif s’y coupe ; la première variation ne change rien', () => {
    const pas = Array.from({ length: 20 }, () => PAS_VIDE);
    const o = { op: 'poser_pas', tranche: MELODIE, rang: 10, pas } as const;
    expect(detourner(o, MELODIE, 0)).toBe(o);
    const d = detourner(o, MELODIE, 3);
    expect(d.op === 'ensemble' && d.operations.map((x) => (x.op === 'poser_pas' ? [x.rang, x.pas.length] : []))).toEqual([[58, 6], [0, 14]]); // prettier-ignore
    expect(detourner({ ...o, tranche: 0 }, MELODIE, 3)).toMatchObject({ rang: 10 });
    // Un fût garde le sien.
    expect(placeDe(64 * 5 + 2, 2)).toBe(64 * 5 + 34);
  });
});
