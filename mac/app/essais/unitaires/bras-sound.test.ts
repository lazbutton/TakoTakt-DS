// SOUND de l'iPhone debout, sans écran (S502) : ce que fait un doigt d'un réglage ; que chaque case montrée existe au
// moteur, a son dessin, et se relit comme on l'a écrite ; la chaîne d'effets ; les pages de sons.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { adresseValide, REGLAGES, reglage, type IdReglage } from '../../src/gen/registre';
import {
  casesDeLEffet,
  dessinDeLaPlace,
  EFFETS,
  eteindre,
  libreDe,
  PLACES,
  placesDe,
  prendre,
} from '../../src/interface/bras/sound/chaine';
import { CHOIX_PAR_TRAVERSEE, glisser, placeDe, saisir, suivante } from '../../src/interface/bras/sound/course';
import {
  casesDe,
  deSonFichier,
  dessinDuHaut,
  groupesDe,
  laCoupeA,
  LAISSES,
  mene,
  sousLeDessin,
  surUnRuban,
  type Lieu,
} from '../../src/interface/bras/sound/groupes';
import { dessinerLesEffets } from '../../src/interface/bras/sound/liste';
import type { Contexte } from '../../src/interface/bras/page';
import type { Montre } from '../../src/interface/bras/sound/montre';
import { futDuFichier, sonDuFichier } from '../../src/interface/bras/fichiers/loi';
import { epure, sansCadre } from '../../src/interface/bras/sound/epure';
import { laPage, nomSous, pagesDe, placeDuNom } from '../../src/interface/bras/sound/sons';
import { operationCharger } from '../../src/interface/ecrans/sonotheque/charger';
import { prendreUnSample } from '../../src/interface/modes/zones/futs/samples.svelte';
import { poser } from '../../src/interface/etabli/pieces/chaine/loi';
import { ECRANS } from '../../src/interface/pupitre/ecrans/tous.js';
import { Fine } from '../../src/interface/pupitre/ecrans/toile-hd.js';
import type { Direct } from '../../src/interface/pupitre/pages';
import {
  appliquer,
  aUnKit,
  avecLesMacros,
  ecrireProjet,
  importerProjet,
  joueTelQuel,
  lireFichierSon,
  lireIndex,
  lireProjet,
  valeurDe,
  versDs,
  type Operation,
  type Projet,
} from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const SONS = join(import.meta.dirname, '..', '..', '..', 'sons');
const lireSon = (chemin: string): string => readFileSync(join(SONS, chemin), 'utf8');
const DEPART = importerProjet(DEMO, DEMO_SDS);
const [BASSE, KIT] = [1, 4];
const D: Direct = {
  montre: 0,
  pas: 0,
  niveaux: [],
  baisses: [],
  entendues: [],
  scene: 0,
  suivante: null,
  faites: 0,
  reste: 0,
  doses: {} as Direct['doses'],
  energie: 0,
};
const la = <X>(x: X | null | undefined): X => {
  if (x === null || x === undefined) throw new Error('il manque');
  return x;
};
/** Ce que fait atelier.faire, sans le moteur. */
const faire = (p: Projet, o: Operation | null): Projet => (o === null ? p : appliquer(p, avecLesMacros(p, o)).projet);
const lieu = (x: Partial<Lieu> = {}): Lieu => ({ tranche: BASSE, groupe: 'main', page: 0, fut: 0, place: 0, ...x });
const trouver = (p: Projet, l: Lieu, id: string): Montre => la(casesDe(p, l).find((c) => c?.id.startsWith(id)));

describe('WIDTH d’un fût de la DS', () => {
  const dansLeFut = (fut: number): Lieu => lieu({ tranche: KIT, groupe: 'fut', fut });
  it('sans bruit, elle est éteinte avant même qu’on y touche ; NOISE la rallume', () => {
    const [grosse, charley] = [dansLeFut(0), dansLeFut(2)];
    for (const l of [grosse, charley]) expect(joueTelQuel(DEPART.pistes[KIT]?.futs[l.fut]?.reglages ?? {})).toBe(true);
    // Le charley n'est que du bruit ; la grosse caisse n'en a pas.
    expect(trouver(DEPART, charley, 'fut_huit.largeur').vain).toBe(false);
    expect(trouver(DEPART, grosse, 'fut_huit.largeur').vain).toBe(true);
    // Le premier geste la passe en couches : rien n'en change.
    const tournee = faire(DEPART, trouver(DEPART, grosse, 'fut_huit.couleur').ecrire(0.7));
    expect(trouver(tournee, grosse, 'fut_huit.largeur').vain).toBe(true);
    const bruyante = faire(DEPART, trouver(DEPART, grosse, 'fut_huit.bruit').ecrire(0.9));
    expect(trouver(bruyante, grosse, 'fut_huit.largeur').vain).toBe(false);
  });
});
const mot = (s: string): string => s.toUpperCase();

/** Tous les endroits de SOUND pour cette piste. */
function lieuxDe(p: Projet, tranche: number): readonly Lieu[] {
  return groupesDe(aUnKit(p, tranche), deSonFichier(p, tranche, 0)).flatMap((g) => {
    // Chaque fût a toutes ses pages.
    if (g.id === 'fut')
      return Array.from({ length: 8 * g.pages }, (_, i) =>
        lieu({ tranche, groupe: g.id, fut: i % 8, page: Math.floor(i / 8) }),
      );
    const combien = g.id === 'fx' ? PLACES : g.pages;
    return Array.from({ length: combien }, (_, i) =>
      lieu({ tranche, groupe: g.id, ...(g.id === 'fx' ? { place: i } : { page: i }) }),
    );
  });
}

describe('le doigt', () => {
  it('fait une demi-course d’un bord à l’autre, et avance par rapports sur ce qui va loin', () => {
    const c = { choix: null };
    expect(placeDe(c, glisser(c, saisir(0.25), 1))).toBe(0.75);
    const m = trouver(DEPART, lieu({ groupe: 'filtre' }), 'filtre1.coupure');
    const a = (place: number): number =>
      valeurDe(faire(DEPART, m.ecrire(place)), { tranche: BASSE, rang: 0, id: 'filtre1.coupure' });
    // Le même chemin du doigt multiplie par le même nombre, en bas comme en haut.
    expect(a(0.3) / a(0.1)).toBeCloseTo(a(0.9) / a(0.7), 6);
  });
  it('attend au bout, et rend la place exacte quand il revient', () => {
    const c = { choix: null };
    const loin = glisser(c, saisir(0.9), 3);
    expect(loin.ici).toBe(1);
    expect(glisser(c, loin, -0.2).ici).toBeCloseTo(0.9, 12);
    expect(glisser(c, glisser(c, saisir(1 / 3), 0.123), -0.123).ici).toBe(1 / 3);
  });
  it('vise un choix : huit par traversée, un toucher passe au suivant et fait le tour', () => {
    const c = { choix: 5 };
    expect(placeDe(c, glisser(c, saisir(1), 0.4 / CHOIX_PAR_TRAVERSEE))).toBe(1);
    expect(placeDe(c, glisser(c, saisir(1), 1 / CHOIX_PAR_TRAVERSEE))).toBe(2);
    expect([suivante(c, 3), suivante(c, 4)]).toEqual([4, 0]);
  });
});

/** Une case tient ses promesses : son adresse, son dessin, ce qu'elle écrit, et le retour au départ. */
function eprouver(p: Projet, l: Lieu, m: Montre): void {
  const ici = `${l.groupe} ${l.page} ${m.id}`;
  expect(adresseValide(reglage(m.adresse.id), m.adresse.tranche, m.adresse.rang), ici).toBe(true);
  expect(m.nom, ici).not.toBe('');
  expect(m.dit, ici).not.toBe('');
  const { page, dessin, ecrits } = m.dessin;
  const ecran = la(dessin ?? ECRANS[page.ecran]);
  const etat = page.etat(p, D);
  const { v } = etat;
  // Un dessin qui écrit autre chose que la hauteur de ce qu'il montre le dit : la dose de MULTI, de 0 à 100.
  const ecrit = etat['nombres'] as readonly (number | undefined)[] | undefined;
  expect(v.every(Number.isFinite), ici).toBe(true);
  if (page.molette >= 0) {
    // Le dessin nomme et écrit la même chose que la case.
    const molette = la(ecran.FICHE.molettes[page.molette]);
    const nom = page.noms?.(p)[page.molette] || molette.nom;
    if (page.ecran !== 'bougies') expect(nom, ici).toBeTruthy();
    const x = ecrit?.[page.molette] ?? v[page.molette] ?? NaN;
    const dit = ecrits?.(p)[page.molette] ?? page.dits?.(p)[page.molette] ?? molette.choix?.[x];
    // SYNC allume RATE, qu'il change ; FILL, éteint, est un trait sur le parapluie.
    if (/synchro/.test(m.id) || (dit === '-' && m.dit === 'Off'))
      expect(page.molette).toBe(m.id.startsWith('lfo') ? 1 : page.molette);
    else if (dit !== undefined)
      expect(mot(dit), ici).toMatch(new RegExp(`^${mot(m.dit).slice(0, 3).replace(/[.+*]/g, '\\$&')}`));
    else if (/[KS]$/.test(m.dit)) expect(Math.abs(parseFloat(m.dit) * 1000 - x) / x, ici).toBeLessThan(0.051);
    // À l'unité près : le boulier arrondit une moitié vers le haut, le registre l'éloigne de zéro.
    // Calé, un effet compte en divisions sur sa case ; son dessin en dit la durée ou la vitesse.
    else if (/\d/.test(m.dit) && !/temps_pas|division/.test(m.id))
      expect(Math.abs(parseFloat(m.dit.replace(/^L/, '-').replace('R', '')) - x), `${ici} ${m.dit} ${x}`).toBeLessThan(
        0.51,
      );
  }
  if (m.vain) return;
  const places =
    m.choix === null ? [0, 0.137, 0.5, 0.84, 1] : Array.from({ length: Math.min(m.choix, 16) }, (_, i) => i);
  let q = p;
  for (const place of places) {
    // Un même geste, de place en place, puis ce que la case relit.
    const fraiche = trouver(q, l, m.id);
    q = faire(q, fraiche.ecrire(place, m));
    const relue = trouver(q, l, m.id);
    if (m.choix === null) expect(Math.abs(relue.place - place), `${ici} à ${place}`).toBeLessThan(0.034);
    else expect(relue.dit !== '' && (relue.choix !== m.choix || relue.place === place), `${ici} à ${place}`).toBe(true);
  }
  // Revenu d'où il était parti, le doigt n'a rien changé.
  q = faire(q, trouver(q, l, m.id).ecrire(m.place, m));
  expect(ecrireProjet(q), `${ici} revenu`).toEqual(ecrireProjet(p));
}

describe('chaque réglage que SOUND montre', () => {
  const index = lireIndex(lireSon('index.json'));
  const familles = [...new Set(index.map((s) => s.famille))];
  it.each(familles)('existe au moteur, a son dessin et se relit : %s', (famille) => {
    const fiche = la(index.find((s) => s.famille === famille));
    const tranche = famille === 'kits' ? KIT : BASSE;
    const son = lireFichierSon(lireSon(`${fiche.id}.json`));
    const p = faire(DEPART, operationCharger(DEPART, tranche, fiche.id, son).operation);
    let combien = 0;
    for (const l of lieuxDe(p, tranche))
      for (const m of casesDe(p, l))
        if (m !== null) {
          eprouver(p, l, m);
          combien++;
        }
    expect(combien).toBeGreaterThan(famille === 'kits' ? 70 : 80);
  });
  it('un kit repris de la DS aussi, joué tel quel', () => {
    for (const l of lieuxDe(DEPART, KIT)) for (const m of casesDe(DEPART, l)) if (m !== null) eprouver(DEPART, l, m);
  });
  it('les vingt-six effets aussi, calés sur le morceau ou non', () => {
    for (const sorte of EFFETS)
      for (const cale of [0, 1]) {
        let p = faire(DEPART, prendre(DEPART, BASSE, 7, sorte));
        const synchro = REGLAGES.find((r) => r.id === `${sorte}.synchro`);
        if (synchro !== undefined)
          p = faire(p, { op: 'regler', adresse: { tranche: BASSE, rang: 7, id: synchro.id }, valeur: cale });
        const l = lieu({ groupe: 'fx', place: 7 });
        const cases = casesDe(p, l);
        expect(cases.length, sorte).toBe(4);
        for (const m of cases) eprouver(p, l, la(m));
      }
  });
});

// --- Un fichier à soi --------------------------------------------------------------------------------------------------

const F = 32_728;
const DOUZE = 12;
/** Douze secondes, une attaque à trois secondes et quart. Dessous, un fond à −38 dB d'un bout à l'autre : le silence du début
 * et celui de la fin s'ôteraient, et le fichier ne durerait plus douze secondes. */
const voie = Float32Array.from({ length: DOUZE * F }, (_, i) => {
  const t = i / F - 3.25;
  const fond = 0.01 * Math.sin((2 * Math.PI * 220 * i) / F);
  return fond + (t < 0 ? 0 : 0.8 * Math.sin(2 * Math.PI * 220 * t) * Math.exp(-t));
});
const FICHIER = { frequence: F, voies: [voie] };
const A_SOI = faire(
  DEPART,
  operationCharger(DEPART, BASSE, 'fichiers/Samples/La.wav', sonDuFichier(FICHIER, 'La', 'basse').son).operation,
);
const UN_FUT = faire(DEPART, prendreUnSample(DEPART, KIT, 0, futDuFichier(FICHIER, 'La').echantillon));

describe('un fichier à soi (S712)', () => {
  const l = lieu({ groupe: 'osc' });
  const vaut = (p: Projet, id: IdReglage): number => valeurDe(p, { tranche: BASSE, rang: 0, id });
  it('prend la page du premier oscillateur ; chaque case s’écrit, se relit, et rend le fichier intact', () => {
    expect(groupesDe(false, true).find((g) => g.id === 'osc')).toMatchObject({ nom: 'Sample', pages: 7 });
    expect(casesDe(A_SOI, l).map((c) => c?.nom)).toEqual(['Start', 'End', 'Loop', 'From', 'Way', 'Pitch', 'Level', 'Smooth']); // prettier-ignore
    expect(casesDe(A_SOI, lieu({ groupe: 'osc', page: 4 })).some((c) => c?.adresse.id === 'osc2.onde')).toBe(true);
    const enBoucle = faire(A_SOI, trouver(A_SOI, l, 'sample.boucle').ecrire(1));
    for (const p of [A_SOI, enBoucle])
      for (const ici of lieuxDe(p, BASSE)) for (const m of casesDe(p, ici)) if (m !== null) eprouver(p, ici, m);
    for (const ici of lieuxDe(UN_FUT, KIT)) for (const m of casesDe(UN_FUT, ici)) if (m !== null) eprouver(UN_FUT, ici, m); // prettier-ignore
    expect(enBoucle.pistes[BASSE]?.son.sample).toBe(A_SOI.pistes[BASSE]?.son.sample);
  });
  it('START s’arrête avant END, FROM jamais avant START ; tout se dit en secondes', () => {
    let p = faire(A_SOI, trouver(A_SOI, l, 'sample.fin').ecrire(0.5));
    p = faire(p, trouver(p, l, 'sample.debut').ecrire(0.9));
    expect(vaut(p, 'sample.debut')).toBeLessThan(50);
    expect(vaut(p, 'sample.debut')).toBeGreaterThan(49.8);
    p = faire(p, trouver(p, l, 'sample.debut').ecrire(0.25));
    expect(trouver(p, l, 'sample.debut').dit).toMatch(/^2\.\d\dS$|^3\.0\dS$/);
    expect(trouver(p, l, 'sample.retour').vain).toBe(true);
    p = faire(p, trouver(p, l, 'sample.boucle').ecrire(1));
    const retour = trouver(p, l, 'sample.retour');
    expect([retour.vain, retour.place, retour.dit]).toEqual([false, 0.25, trouver(p, l, 'sample.debut').dit]);
    p = faire(p, retour.ecrire(0.1));
    expect(trouver(p, l, 'sample.retour').place).toBeCloseTo(0.25, 9);
  });
  it('LOOP : ONCE, LOOP, BOUNCE', () => {
    const [dits, vus]: [string[], number[]] = [[], []];
    for (const place of [0, 1, 2]) {
      const p = faire(A_SOI, trouver(A_SOI, l, 'sample.boucle').ecrire(place));
      dits.push(trouver(p, l, 'sample.boucle').dit);
      vus.push(vaut(p, 'sample.boucle'));
    }
    expect([dits, vus]).toEqual([['Once', 'Loop', 'Bounce'], [0, 2, 3]]); // prettier-ignore
  });
  it('se lit par grains : ses cases s’éclairent, le ruban dit où ils naissent, et tout revient', () => {
    const [un, deux] = [lieu({ groupe: 'osc', page: 2 }), lieu({ groupe: 'osc', page: 3 })];
    const vains = (p: Projet, ici: Lieu): readonly string[] => casesDe(p, ici).flatMap((c) => (c?.vain ? [c.nom] : []));
    const lecture = trouver(A_SOI, un, 'nuage.lecture');
    // Pas de WAVES : ce fichier n'est pas fait de cycles.
    expect([lecture.dit, lecture.choix, vains(A_SOI, un).length, vains(A_SOI, deux).length]).toEqual([
      'Whole',
      2,
      7,
      8,
    ]);
    let p = faire(A_SOI, lecture.ecrire(1));
    expect([trouver(p, un, 'nuage.lecture').dit, vains(p, un), vains(p, deux)]).toEqual(['Grains', [], ['Chance']]);
    p = faire(p, trouver(p, un, 'nuage.place').ecrire(0.5));
    p = faire(p, trouver(p, l, 'sample.fin').ecrire(0.5));
    expect(dessinDuHaut(p, un, null).page.etat(p, D)['autres']).toEqual([0.25]);
    p = faire(p, trouver(p, l, 'sample.boucle').ecrire(1));
    expect([trouver(p, l, 'sample.retour').vain, trouver(p, l, 'sample.fondu').vain]).toEqual([true, true]);
    p = faire(p, trouver(p, un, 'nuage.gel').ecrire(1));
    p = faire(p, trouver(p, un, 'nuage.tempo').ecrire(3));
    expect(vains(p, un)).toEqual(['Dense', 'Speed']);
    expect(lireProjet(ecrireProjet(p)).pistes[BASSE]?.son).toEqual(p.pistes[BASSE]?.son);
    // Au repos, le morceau n'en garde rien.
    const rendu = faire(p, trouver(p, un, 'nuage.lecture').ecrire(0));
    expect(vains(rendu, un)).toHaveLength(7);
    expect(ecrireProjet(A_SOI)).not.toContain('nuage.');
  });
  it('vers la DS, qui le joue entier, ce qu’on en a fait se dit', () => {
    const pertes = (p: Projet): readonly string[] => versDs(p).bras.find((b) => b.tranche === BASSE)?.pertes ?? [];
    expect(pertes(A_SOI)).not.toContain('coupe');
    const touches = lieu({ groupe: 'osc', page: 1 });
    for (const [ici, id, place] of [
      [l, 'sample.debut', 0.3],
      [l, 'sample.boucle', 1],
      [l, 'sample.sens', 1],
      [touches, 'sample.suivi', 0],
    ] as const)
      // prettier-ignore
      expect(pertes(faire(A_SOI, trouver(A_SOI, ici, id).ecrire(place)))).toContain('coupe');
    // En nuage, la DS a la même fenêtre.
    const nuage = faire(A_SOI, trouver(A_SOI, lieu({ groupe: 'osc', page: 2 }), 'nuage.lecture').ecrire(1));
    expect(pertes(faire(nuage, trouver(nuage, l, 'sample.debut').ecrire(0.3)))).not.toContain('coupe');
  });
  it('sur le ruban, le doigt prend la coupe la plus proche ; de près, l’attaque se voit', () => {
    let p = faire(A_SOI, trouver(A_SOI, l, 'sample.debut').ecrire(0.27));
    expect(surUnRuban(p, l)).toBe(true);
    expect(surUnRuban(p, lieu({ groupe: 'osc', page: 4 }))).toBe(false);
    expect(laCoupeA(casesDe(p, l), 0.2)?.nom).toBe('Start');
    expect(laCoupeA(casesDe(p, l), 0.8)?.nom).toBe('End');
    p = faire(p, trouver(p, l, 'sample.boucle').ecrire(1));
    // L'une sur l'autre : FROM, à droite, a encore où aller ; START, à gauche.
    expect(laCoupeA(casesDe(p, l), 0.35)?.nom).toBe('From');
    expect(laCoupeA(casesDe(p, l), 0.2)?.nom).toBe('Start');
    const m = trouver(p, l, 'sample.debut');
    const loin = dessinDuHaut(p, l, m.id).page.etat(p, D);
    const pres = dessinDuHaut(p, l, m.id, m.id).page.etat(p, D);
    expect(loin.v[0]).toBe(27);
    // Une demi-seconde, la coupe au milieu : l'attaque, dix millièmes plus loin, est juste à sa droite.
    expect(pres.v[0]).toBe(50);
    const forme = pres['forme'] as readonly number[];
    expect(Math.max(...forme.slice(0, 28))).toBeLessThan(0.05);
    expect(Math.max(...forme.slice(28, 40))).toBeGreaterThan(0.3);
    // Une course entière sur la case : une demi-seconde.
    expect(m.course).toBeCloseTo(90 * DOUZE * 2, 0);
  });
});

const TYPES = reglage('filtre1.type').choix;
const [LP24, FORMANT, AOU] = [TYPES.indexOf('LP 24'), TYPES.indexOf('Formant'), TYPES.indexOf('AOU')];
/** Des réglages d'un filtre de la basse. */
const regler = (n: 1 | 2, v: { readonly type?: number; readonly bouche?: number }): readonly Operation[] =>
  Object.entries(v).map(([nom, valeur]) => ({
    op: 'regler',
    adresse: { tranche: BASSE, rang: 0, id: `filtre${n}.${nom}` as IdReglage },
    valeur,
  }));

describe('un filtre qui parle', () => {
  const l = lieu({ groupe: 'filtre' });
  const vaut = (p: Projet, id: IdReglage): number => valeurDe(p, { tranche: BASSE, rang: 0, id });
  const cibles = (p: Projet): readonly (string | undefined)[] => (p.pistes[BASSE]?.son.fils ?? []).map((f) => f?.cible);
  const parle = (p: Projet, type: number): Projet => faire(p, trouver(p, l, 'filtre1.type').ecrire(type + 1));

  it('AOU : MOUTH prend la place de CUTOFF, de OU à A, et l’iris s’ouvre avec elle', () => {
    let p = parle(DEPART, AOU);
    expect(casesDe(p, l).map((c) => c?.nom)[1]).toBe('Mouth');
    expect(trouver(p, l, 'filtre1.type').dit).toBe('AOU');
    for (const [place, dit] of [
      [0, 'U'],
      [0.25, 'U-O'],
      [0.5, 'O'],
      [1, 'A'],
    ] as const) {
      p = faire(p, trouver(p, l, 'filtre1.bouche').ecrire(place));
      const m = trouver(p, l, 'filtre1.bouche');
      expect([m.dit, m.dessin.ecrits?.(p)[0], m.dessin.page.etat(p, D).v[0]]).toEqual([dit, dit, 100 * place]);
    }
    expect(dessinDuHaut(p, l, null).page.ecran).toBe('iris');
    expect(mene(p, l, null)?.adresse.id).toBe('filtre1.bouche');
    // Le dessin dit le même mot que la case.
    const mots = (q: Projet): unknown => dessinDuHaut(q, l, null).page.etat(q, D)['noms'];
    expect([mots(p), mots(parle(p, FORMANT)), mots(parle(p, LP24))]).toEqual([['MOUTH'], ['VOWEL'], ['CUTOFF']]);
  });
  it('ce qui menait la coupure mène la bouche, et y revient avec le type', () => {
    // Deux fils de plus, aux deux premières places libres : un LFO, une molette.
    const libres = cibles(DEPART).flatMap((c, i) => (c === undefined ? [i] : []));
    const avec = (['lfo2', 'macro1'] as const).reduce(
      (q, source, i) =>
        faire(q, {
          op: 'poser_fil',
          tranche: BASSE,
          rang: la(libres[i]),
          fil: { source, cible: 'filtre1.coupure', reglages: { 'fil.quantite': 30 } },
        }),
      DEPART,
    );
    const avant = parle(avec, LP24);
    const menaient = cibles(avant).flatMap((c, i) => (c === 'filtre1.coupure' ? [i] : []));
    expect(menaient.length).toBeGreaterThan(1);
    const p = parle(avant, AOU);
    for (const i of menaient) expect(cibles(p)[i]).toBe('filtre1.bouche');
    expect(cibles(p)).not.toContain('filtre1.coupure');
    expect(cibles(parle(p, LP24))).toEqual(cibles(avant));
    // Le même geste passe par AOU et rend tout, au fil près.
    const depart = trouver(avant, l, 'filtre1.type');
    const passe = faire(avant, depart.ecrire(AOU + 1, depart));
    expect(faire(passe, trouver(passe, l, 'filtre1.type').ecrire(depart.place, depart)).pistes[BASSE]?.son).toEqual(
      avant.pistes[BASSE]?.son,
    );
  });
  it('éteint, il garde son type et ce qui le mène', () => {
    const p = parle(DEPART, AOU);
    const eteint = faire(p, trouver(p, l, 'filtre1.type').ecrire(0));
    expect([vaut(eteint, 'filtre1.actif'), vaut(eteint, 'filtre1.type')]).toEqual([0, AOU]);
    expect(cibles(eteint)).toEqual(cibles(p));
  });
});

describe('SYNC, RATE et START d’un LFO', () => {
  const l = lieu({ groupe: 'lfo', page: 1 });
  const vaut = (p: Projet, nom: string): number =>
    valeurDe(p, { tranche: BASSE, rang: 0, id: `lfo2.${nom}` as IdReglage });
  const sync = (p: Projet): Montre => trouver(p, l, 'lfo2.synchro');
  const rate = (p: Projet): Montre => trouver(p, l, vaut(p, 'synchro') === 1 ? 'lfo2.division' : 'lfo2.vitesse');
  const libre = faire(DEPART, {
    op: 'ensemble',
    nom: 'essai',
    operations: [
      { op: 'regler', adresse: { tranche: BASSE, rang: 0, id: 'lfo2.synchro' }, valeur: 0 },
      { op: 'regler', adresse: { tranche: BASSE, rang: 0, id: 'lfo2.vitesse' }, valeur: 2.8125 },
    ],
  });

  it('Fast : seize fois plus vite, RATE dit les hertz qu’on entend', () => {
    const p = faire(libre, sync(libre).ecrire(2));
    expect([sync(p).dit, sync(p).place, vaut(p, 'rapide'), vaut(p, 'vitesse')]).toEqual(['Fast', 2, 1, 2.8125]);
    expect([rate(libre).dit, rate(p).dit]).toEqual(['2.8', '45']);
    const fond = faire(p, rate(p).ecrire(1));
    expect(rate(fond).dit).toBe('320');
    expect(sync(faire(p, sync(p).ecrire(0))).dit).toBe('Off');
  });
  it('les trois places se suivent sans rien perdre, et un geste qui revient rend tout', () => {
    const depart = sync(libre);
    let p = libre;
    for (const place of [1, 2, 1, 0]) p = faire(p, sync(p).ecrire(place, depart));
    expect(p.pistes[BASSE]?.son).toEqual(libre.pistes[BASSE]?.son);
    // Par le tempo : de la division la plus proche, et de là, seize fois plus vite.
    const cale = faire(libre, sync(libre).ecrire(1));
    expect([vaut(cale, 'synchro'), vaut(cale, 'rapide')]).toEqual([1, 0]);
    const vite = faire(cale, sync(cale).ecrire(2));
    expect([vaut(vite, 'synchro'), vaut(vite, 'rapide')]).toEqual([0, 1]);
    expect(vaut(vite, 'vitesse')).toBeGreaterThan(1.9);
    expect(vaut(vite, 'vitesse')).toBeLessThan(4.1);
  });
  it('RATE calé a toutes ses divisions, de la plus lente à la plus rapide ; chacune se lit, et s’écrit à son rang', () => {
    const cale = faire(libre, sync(libre).ecrire(1));
    const { choix } = reglage('lfo2.division');
    const m = rate(cale);
    expect(m.choix).toBe(choix.length);
    const lues = choix.map((_, place) => {
      const o = m.ecrire(place);
      const p = o === null ? cale : faire(cale, o);
      expect([rate(p).place, choix[vaut(p, 'division')]]).toEqual([place, rate(p).dit]);
      return rate(p).dit;
    });
    expect(lues).toEqual([
      ...['16 bars', '8 bars', '4 bars', '2 bars', '1 bar', '1/2', '7/16', '1/4 D', '1/2 T', '5/16'],
      ...['1/4', '1/8 D', '1/4 T', '1/8', '1/16 D', '1/8 T', '1/16', '1/16 T', '1/32'],
    ]);
    // Un geste qui passe par un triolet et revient rend la division d'avant.
    const triolet = faire(cale, m.ecrire(lues.indexOf('1/8 T'), m));
    expect(faire(triolet, rate(triolet).ecrire(m.place, m)).pistes[BASSE]?.son).toEqual(cale.pistes[BASSE]?.son);
  });
  it('START sait ne passer qu’une fois', () => {
    const start = trouver(libre, l, 'lfo2.depart');
    expect(start.choix).toBe(4);
    expect(trouver(faire(libre, start.ecrire(3)), l, 'lfo2.depart').dit).toBe('Once');
  });
});

describe('ce que SOUND montre', () => {
  it('tient sur huit cases, et ne redit jamais un nom dans un groupe', () => {
    for (const tranche of [BASSE, KIT])
      for (const l of lieuxDe(DEPART, tranche)) {
        const cases = casesDe(DEPART, l);
        expect(cases.length).toBeLessThanOrEqual(8);
        const noms = cases.flatMap((c) => (c === null ? [] : [c.nom]));
        expect(new Set(noms).size, l.groupe).toBe(noms.length);
        const ids = cases.flatMap((c) => (c === null ? [] : [c.id]));
        expect(new Set(ids).size, l.groupe).toBe(ids.length);
      }
  });
  it('montre chaque réglage d’un son, ou dit pourquoi il le laisse', () => {
    const tables = faire(DEPART, {
      op: 'ensemble',
      nom: 'essai',
      operations: ([1, 2, 3] as const).map((n) => ({
        op: 'regler',
        adresse: { tranche: BASSE, rang: 0, id: `osc${n}.onde` },
        valeur: 5,
      })),
    });
    const cale = faire(DEPART, {
      op: 'ensemble',
      nom: 'essai',
      operations: ([1, 2, 3, 4] as const).map((n) => ({
        op: 'regler',
        adresse: { tranche: BASSE, rang: 0, id: `lfo${n}.synchro` },
        valeur: DEPART.pistes[BASSE]?.son.reglages[`lfo${n}.synchro`] === 1 ? 0 : 1,
      })),
    });
    // Un Formant montre sa voyelle, un AOU sa bouche, à la place de la coupure qu'ils ne lisent pas.
    const parlent = faire(DEPART, {
      op: 'ensemble',
      nom: 'essai',
      operations: ([1, 2] as const).flatMap((n) => regler(n, { type: FORMANT })),
    });
    const bouches = faire(DEPART, {
      op: 'ensemble',
      nom: 'essai',
      operations: ([1, 2] as const).flatMap((n) => regler(n, { type: AOU })),
    });
    const montres = new Set(
      [DEPART, tables, cale, A_SOI, parlent, bouches].flatMap((p) =>
        lieuxDe(p, BASSE).flatMap((l) => casesDe(p, l).map((c) => c?.adresse.id ?? '')),
      ),
    );
    // Ce qu'un autre réglage allume du même geste ; « Fast » est la troisième place de SYNC.
    const ALLUMES = /^(osc|filtre)\d\.actif$|^lfo\d\.rapide$/;
    for (const r of REGLAGES.filter((x) => x.portee === 'son' && !x.retire)) {
      const laisse = LAISSES.some(([motif]) => motif.test(r.id));
      expect(montres.has(r.id) || ALLUMES.test(r.id) || laisse, r.id).toBe(true);
      expect(montres.has(r.id) && laisse, r.id).toBe(false);
    }
  });
  it('mène CUTOFF tant qu’on n’a rien choisi, et allume la molette choisie', () => {
    const l = lieu({ groupe: 'filtre' });
    expect(mene(DEPART, l, null)?.adresse.id).toBe('filtre1.coupure');
    expect(dessinDuHaut(DEPART, l, null).page).toMatchObject({ ecran: 'iris', molette: -1 });
    const reso = trouver(DEPART, l, 'filtre1.reso');
    const d = dessinDuHaut(DEPART, l, reso.id);
    expect(d.page.molette).toBe(1);
    // Toucher DRIVE sur l'iris choisit sa case ; la marionnette n'a pas d'autre case qu'elle-même.
    expect(sousLeDessin(casesDe(DEPART, l), d, 2)?.adresse.id).toBe('filtre1.saturation');
    const env = trouver(DEPART, l, 'filtre1.env');
    expect(env.dessin.page.ecran).toBe('marionnette');
    expect(sousLeDessin(casesDe(DEPART, l), env.dessin, 1)).toBeNull();
  });
  it('écrit la coupure en hertz sur l’iris, comme sur sa case', () => {
    const adresse = { tranche: BASSE, rang: 0, id: 'filtre1.coupure' } as const;
    for (const [hz, dit] of [
      [134, '134'],
      [1340, '1.3K'],
      [12_600, '13K'],
    ] as const) {
      const p = faire(DEPART, { op: 'regler', adresse, valeur: hz });
      const m = trouver(p, lieu({ groupe: 'filtre' }), 'filtre1.coupure');
      expect([m.dit, m.dessin.ecrits?.(p)[0]]).toEqual([dit, dit]);
    }
  });
  it('allume le filtre éteint qu’on règle, et l’oscillateur qu’on monte', () => {
    const eteint = faire(DEPART, {
      op: 'ensemble',
      nom: 'essai',
      operations: (['filtre2.actif', 'osc3.actif'] as const).map((id) => ({
        op: 'regler',
        adresse: { tranche: BASSE, rang: 0, id },
        valeur: 0,
      })),
    });
    const f = lieu({ groupe: 'filtre', page: 1 });
    expect(trouver(eteint, f, 'filtre2.type').dit).toBe('Off');
    const p = faire(eteint, trouver(eteint, f, 'filtre2.coupure').ecrire(0.5));
    expect(valeurDe(p, { tranche: BASSE, rang: 0, id: 'filtre2.actif' })).toBe(1);
    const o = lieu({ groupe: 'osc', page: 2 });
    expect(trouver(eteint, o, 'melange.osc3')).toMatchObject({ place: 0, dit: '0' });
    const q = faire(eteint, trouver(eteint, o, 'melange.osc3').ecrire(0.4));
    expect(trouver(q, o, 'melange.osc3').dit).toBe('40');
  });
});

describe('la chaîne', () => {
  it('a huit places, montre la première libre, et chaque effet en quatre lettres au plus, tous différents', () => {
    let p = DEPART;
    for (let i = 0; i < PLACES; i++) p = faire(p, poser(BASSE, i, null));
    expect(libreDe(placesDe(p, BASSE))).toBe(0);
    expect(dessinDeLaPlace(p, BASSE, 0).page.ecran).toBe('lampions');
    expect(casesDeLEffet(p, BASSE, 0)).toEqual([]);
    p = faire(p, prendre(p, BASSE, 0, 'echo'));
    expect(prendre(p, BASSE, 0, 'echo')).toBeNull();
    p = faire(p, eteindre(p, BASSE, 0));
    expect(placesDe(p, BASSE)[0]).toMatchObject({ nom: 'Echo', bref: 'Echo', allume: false });
    expect(libreDe(placesDe(p, BASSE))).toBe(1);
    const brefs = EFFETS.map((s) => la(placesDe(faire(p, prendre(p, BASSE, 1, s)), BASSE)[1]).bref);
    expect(EFFETS.length).toBe(26);
    expect(new Set(brefs).size).toBe(26);
    expect(Math.max(...brefs.map((b) => b.length))).toBe(4);
  });
});

describe('la compression multibande', () => {
  const p = faire(DEPART, prendre(DEPART, BASSE, 7, 'multibande'));
  it('prend les arbres de l’EQ sous ses mots, et sa dose se lit de 0 à 100', () => {
    const { page } = dessinDeLaPlace(p, BASSE, 7);
    expect([page.ecran, page.noms?.(p)]).toEqual(['arbres', ['LOW', 'MID', 'HIGH', 'DEPTH']]);
    const cases = casesDeLEffet(p, BASSE, 7).map(la);
    expect(cases.map((c) => [c.nom, c.dit])).toEqual([
      ['LOW', '0'],
      ['MID', '0'],
      ['HIGH', '0'],
      ['DEPTH', '50'],
    ]);
    const q = faire(p, la(cases[3]).ecrire(0.8));
    expect(la(casesDeLEffet(q, BASSE, 7)[3]).dit).toBe('80');
    expect(valeurDe(q, { tranche: BASSE, rang: 7, id: 'multibande.quantite' })).toBe(80);
  });
  it('dans la liste, chacun a sa case : NONE ne passe pas sous DONE', () => {
    const cases: { nom: string; x: number; y: number; l: number; h: number }[] = [];
    // Une toile qui ne dessine rien.
    const T: object = { sansTexte: true, textes: [], trait: () => T, finir: () => T };
    const X = {
      E: { vue: () => T },
      cible: (x: number, y: number, l: number, h: number, c: { nom: string }) => cases.push({ nom: c.nom, x, y, l, h }),
    };
    dessinerLesEffets(X as unknown as Contexte, 100, 210, { ici: null, teinte: null, prendre: () => undefined, fini: () => undefined }); // prettier-ignore
    expect(cases.map((c) => c.nom)).toEqual([...EFFETS.map((s) => `prendre ${s}`), 'prendre rien', 'fini']);
    for (const [i, a] of cases.entries())
      for (const b of cases.slice(i + 1))
        expect(a.x + a.l <= b.x || b.x + b.l <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.nom}, ${b.nom}`).toBe(true); // prettier-ignore
  });
});

describe('les pages de sons', () => {
  it('en montre douze, et le doigt trouve le nom écrit là', () => {
    const l = Array.from({ length: 37 }, (_, i) => i);
    expect(pagesDe(37)).toBe(4);
    expect(l.flatMap((_, i) => (i < 4 ? laPage(l, i).map((x) => x.rang) : []))).toEqual(l);
    for (const { rang } of laPage(l, 1)) {
      const [c, r] = placeDuNom(rang);
      expect(nomSous(37, 1, (c + 0.5) / 3, (r + 0.5) / 4)).toBe(rang);
    }
    expect(nomSous(37, 3, 0.5, 0.5)).toBeNull();
  });
});

describe('un dessin épuré', () => {
  it('garde le gris de chaque mot, écrit en entier ou en abrégé', () => {
    /** Une toile qui retient ses traits, gris compris. */
    class Retient extends Fine {
      readonly traits: string[] = [];
      protected override _ligne(...x: unknown[]): void {
        this.traits.push(JSON.stringify(x));
      }
      protected override _grain(): void {}
      protected override _pave(): void {}
      protected override _cache(): void {}
      protected override _voile(): void {}
      protected override _fenetre(): void {}
    }
    // « VEL » aux oiseaux, « HUMAN » à la grenouille ; la vague écrit les siens en entier. Les oiseaux au repos seulement :
    // leur grande note n'a pas de nom à côté d'elle, rien ne dit donc de quelle molette elle est quand on en tourne une.
    for (const [nom, actifs] of [
      ['oiseaux', [-1]],
      ['grenouille', [-1, 0, 3]],
      ['vague', [-1, 0, 3]],
    ] as const)
      for (const actif of actifs) {
        const [tel, sien] = [sansCadre(nom), epure(nom)].map((e) => {
          const T = new Retient();
          const v = e.FICHE.repos.v;
          e.dessiner(T, { v, actif } as Parameters<typeof e.dessiner>[1], 1);
          return T.traits.sort();
        });
        expect(tel?.length, nom).toBeGreaterThan(20);
        expect(sien, `${nom}, ${actif}`).toEqual(tel);
      }
  });
});
