// Le dé et le roulement d'ARRANGE (S827), sur n'importe quel morceau : mille tirages par sorte de dé, mille morceaux arrangés.
// Le témoin joue la section pas à pas, lui-même : ce que le moteur ferait de ses lettres, de ses fûts et de ses conditions.
import { describe, expect, it } from 'vitest';

import { NOMBRES, reglage, type IdReglage } from '../../src/gen/registre';
import {
  accordsDeLaSuite,
  appliquer,
  attraper,
  auMorceau,
  aUnKit,
  BATTERIE,
  caseDuBras,
  compiler,
  differences,
  dupliquerLaSection,
  ecrireProjet,
  estUneBoucle,
  faireTaire,
  Historique,
  lesPistes,
  lesSections,
  lireProjet,
  longueurDuFut,
  longueurDuMotif,
  oreille,
  pasDe,
  pasEcrit,
  PLUGIN,
  projetNeuf,
  rangDeFrappe,
  suiteDeLaScene,
  tourDe,
  valeurDe,
  valeurParmi,
  variationJouee,
  versBase64,
  type Operation,
  type Pas,
  type Projet,
} from '../../src/modele';
import { joueAuPassage } from '../../src/modele/conditions';
import { FauxMoteur } from '../../src/modele/essais/faux_moteur';
import { Hasard } from '../../src/modele/essais/hasard';
import { estDansLaGamme, gammeDuMorceau, INTERVALLES } from '../../src/modele/oreille/gamme';
import { lireLaPiste, noteEntendue, parPasDe } from '../../src/modele/oreille/passage';

const TIRAGES = 1000;
const MESURE = 96;
const MELODIE = 3;
const faire = (p: Projet, ...l: readonly (Operation | null | undefined)[]): Projet =>
  l.reduce((q, o) => (o === null || o === undefined ? q : appliquer(q, o).projet), p);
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

// --- N'importe quel morceau ------------------------------------------------------------------------------------------

const BOUCLE = {
  mesures: 2,
  mesure: 0,
  tempo: 120,
  frequence: 48_000,
  canaux: 1,
  gain: 0,
  tranches: Array.from({ length: 8 }, () => versBase64(new Uint8Array(64))),
} as const;

/** Sa tonalité, ses accords, des notes dans la gamme ou non, des kits de toutes les longueurs, des sections où des bras se
 * taisent ; parfois un effet qu'un fil mène, un compresseur, un plugin, une boucle attrapée. */
function morceau(h: Hasard): Projet {
  let p = faire(
    projetNeuf('hasard'),
    duMorceau('morceau.tonique', 0, h.entier(12)),
    duMorceau('morceau.mode', 0, h.entier(8)),
    duMorceau('morceau.nb_accords', 0, 1 + h.entier(6)),
    duMorceau('morceau.septiemes', 0, h.entier(2)),
  );
  for (let r = 0; r < 6; r++)
    p = faire(p, duMorceau('accord.fondamentale', r, h.entier(12)), duMorceau('accord.qualite', r, h.entier(31)), duMorceau('accord.duree', r, 1 + h.entier(8))); // prettier-ignore
  if (h.chance(0.5)) p = faire(p, { op: 'ajouter_piste', sorte: 'batterie' });
  if (h.chance(0.5)) p = faire(p, { op: 'ajouter_piste', sorte: 'melodie' });
  for (const { tranche } of lesPistes(p)) {
    const kit = aUnKit(p, tranche);
    p = faire(
      p,
      duBras(tranche, 'motif.longueur', h.un([5, 8, 12, 16, 16, 20, 32, 32, 64, 128])),
      duBras(tranche, 'motif.division', h.un([0, 1, 2, 3, 3, 3, 4])),
      duBras(tranche, 'motif.transposition', h.chance(0.3) ? h.entier(25) - 12 : 0),
    );
    // Un kit dont tous les fûts sont pleins n'a pas un pas libre pour le roulement.
    const plein = kit && h.chance(0.1) ? 1 : h.un([0, 0.1, 0.3, 0.6]);
    const un = (): Pas =>
      !h.chance(plein)
        ? pasDe({})
        : kit
          ? pasDe({ 'frappe.actif': 1, 'frappe.velocite': 1 + h.entier(127), 'frappe.condition': h.chance(0.1) ? h.entier(23) : 0 }) // prettier-ignore
          : pasDe({ 'pas.actif': 1, 'pas.note': 30 + h.entier(60), 'pas.degre': h.entier(6), 'pas.duree': 1 + h.entier(6) }); // prettier-ignore
    for (let f = 0; f < (kit ? NOMBRES.futs : 1); f++) {
      const pas = Array.from({ length: 64 }, un);
      p = faire(p, { op: 'poser_pas', tranche, rang: kit ? rangDeFrappe(f, 0) : 0, pas });
      if (kit && h.chance(0.2)) p = faire(p, duBras(tranche, 'fut_jeu.longueur', h.un([3, 6, 7, 12, 32, 48, 96]), f));
      if (kit && h.chance(0.1)) p = faire(p, duBras(tranche, 'fut_jeu.muet', 1, f));
      if (kit && h.chance(0.03)) p = faire(p, duBras(tranche, 'fut_jeu.solo', 1, f));
    }
  }
  if (h.chance(0.2)) p = faire(p, attraper(p, BOUCLE));
  const t = h.un(p.places);
  if (h.chance(0.3)) p = faire(p, { op: 'poser_effet', tranche: t, emplacement: 2, effet: { sorte: 'compresseur', reglages: {} } }); // prettier-ignore
  if (h.chance(0.3)) p = faire(p, { op: 'poser_effet', tranche: t, emplacement: 1, effet: { sorte: 'echo', reglages: {} } }); // prettier-ignore
  for (let n = h.entier(4); n > 0; n--) p = faire(p, dupliquerLaSection(p, h.entier(lesSections(p).length)));
  const kitsSeuls = h.chance(0.08);
  for (const { rang } of lesSections(p)) {
    for (const tranche of p.places)
      if (h.chance(0.15) || (kitsSeuls && !aUnKit(p, tranche))) p = faire(p, faireTaire(p, rang, tranche));
    for (let f = 1; f <= NOMBRES.futs; f++)
      if (h.chance(0.1)) p = faire(p, duMorceau(`scene.fut${f}` as IdReglage, rang, 0));
  }
  return p;
}

// --- Le témoin -------------------------------------------------------------------------------------------------------

const lu = (x: Pas, id: IdReglage): number => valeurParmi(x.reglages, reglage(id));
/** Les coups d'un bras dans cette section, comme le moteur les jouerait dans le déroulé : où ils tombent, en impulsions depuis
 * le début de la section. */
interface Coup {
  readonly t: number;
  readonly fut: number;
  readonly pas: Pas;
}
function lesCoups(p: Projet, section: number, tranche: number): readonly Coup[] {
  const piste = p.pistes[tranche];
  const s = lesSections(p)[section];
  if (piste === undefined || s === undefined || caseDuBras(p, section, tranche)?.joue !== true) return [];
  const [kit, parPas, depart] = [aUnKit(p, tranche), parPasDe(piste), variationJouee(p, tranche, section)];
  // D'où se comptent ses boucles : le début de la section si elles repartent, sinon celui du morceau.
  const debut = valeurDe(p, auMorceau('morceau.repart')) !== 0 ? 0 : (s.debut * MESURE) / parPas;
  const fin = debut + (s.mesures * MESURE) / parPas;
  const futs = Array.from({ length: kit ? NOMBRES.futs : 1 }, (_, f) => f);
  const coupe = (f: number, id: IdReglage): boolean => valeurDe(p, { tranche, rang: f, id }) !== 0;
  const seuls = kit && futs.some((f) => coupe(f, 'fut_jeu.solo'));
  return futs.flatMap((fut): Coup[] => {
    if (kit && (seuls ? !coupe(fut, 'fut_jeu.solo') : coupe(fut, 'fut_jeu.muet'))) return [];
    if (tranche === BATTERIE && valeurDe(p, auMorceau(`scene.fut${fut + 1}` as IdReglage, section)) === 0) return [];
    const longueur = kit ? longueurDuFut(piste, fut) : longueurDuMotif(piste);
    const ecrits = kit ? (piste.futs[fut]?.frappes ?? []) : piste.pas;
    const coups: Coup[] = [];
    for (let k = debut; k < fin; k++) {
      const pas = ecrits[pasEcrit(depart, k % longueur, kit ? tourDe(piste, fut) : tourDe(piste))] ?? pasDe({});
      if (lu(pas, kit ? 'frappe.actif' : 'pas.actif') === 0) continue;
      const condition = lu(pas, kit ? 'frappe.condition' : 'pas.condition');
      const passage = { tour: Math.floor((k - debut) / longueur), dernier: k + longueur >= fin, fill: false };
      if (joueAuPassage(condition, passage)) coups.push({ t: (k - debut) * parPas, fut, pas });
    }
    return coups;
  });
}
/** Le même objet des deux côtés : rien à comparer. */
const pareil = (p: Projet, q: Projet, section: number, t: number): boolean =>
  p.pistes[t] === q.pistes[t] && p.morceau.scenes[section] === q.morceau.scenes[section];
/** Tout ce qu'on entend de ce bras dans cette section, sa suite d'accords et ses effets à part. */
const entendu = (p: Projet, section: number, tranche: number): string =>
  JSON.stringify(lesCoups(p, section, tranche).map(({ t, fut, pas }) => [t, fut, pas.reglages, pas.verrous]));

// --- ARRANGE ---------------------------------------------------------------------------------------------------------

describe('ARRANGE', () => {
  const [INTRO, BUILD, DROP, BREAK, OUTRO] = [0, 1, 2, 3, 4] as const;
  /** Combien de fois chaque réponse est venue : aucune ne doit manquer. */
  const vus = { roule: 0, seul: 0, kit: 0, place: 0 };

  it('mille morceaux arrangés s’ouvrent et se jouent ; le roulement ne s’entend qu’à la dernière mesure du BUILD', () => {
    const h = new Hasard(827);
    for (let i = 0; i < TIRAGES; i++) {
      const p = morceau(h);
      const avant = ecrireProjet(p);
      const s = h.entier(lesSections(p).length);
      const x = oreille.arranger(p, s);
      if (x === null) {
        expect(p.places.every((t) => caseDuBras(p, s, t)?.joue !== true)).toBe(true);
        continue;
      }
      // Proposer n'écrit rien ; la prendre, puis la défaire, rend les mêmes octets.
      expect(ecrireProjet(p)).toBe(avant);
      const histoire = new Historique(p);
      histoire.faire(x.operation);
      const fichier = ecrireProjet(histoire.projet);
      histoire.annuler();
      expect(ecrireProjet(histoire.projet)).toBe(avant);

      const q = lireProjet(fichier);
      expect(ecrireProjet(q)).toBe(fichier);
      expect(lesSections(q).map((y) => y.nom)).toEqual(['INTRO', 'BUILD', 'DROP', 'BREAK', 'OUTRO']);
      // (Relu aussi : le fichier range ses clés.)
      const source = lireProjet(avant);
      const { roulement } = x;
      const r = typeof roulement === 'string' ? null : roulement;
      if (r === null) vus[roulement as 'kit' | 'place']++;
      else vus[r.seul ? 'seul' : 'roule']++;
      const sansLui = r === null ? q : oterLeRoulement(q, r);
      for (const t of p.places)
        for (const k of [INTRO, BUILD, DROP, BREAK, OUTRO]) {
          const joue = x.sections[k]?.pistes.includes(t) === true;
          // Ce qu'un motif joue se lit de sa boucle : la même lettre, les mêmes fûts qu'au départ.
          expect(ceQueLit(sansLui, k, t)).toBe(joue ? ceQueLit(source, s, t) : 'muet');
        }
      if (r === null) continue;
      const [avec, sans] = [lesCoups(q, BUILD, r.tranche), lesCoups(sansLui, BUILD, r.tranche)];
      const neufs = avec.filter((c) => !sans.some((d) => d.t === c.t && d.fut === c.fut));
      expect(avec.length - neufs.length).toBe(sans.length);
      expect(neufs.length).toBeGreaterThan(0);
      expect(r).toMatchObject({ section: BUILD, mesure: 7 });
      for (const c of neufs) {
        expect(c.fut).toBe(r.fut);
        expect(c.t).toBeGreaterThanOrEqual(r.mesure * MESURE);
      }
      // Il monte.
      const forces = neufs.toSorted((a, b) => a.t - b.t).map((c) => lu(c.pas, 'frappe.velocite'));
      expect(forces).toEqual(forces.toSorted((a, b) => a - b));
      if (r.seul) expect(sans).toEqual([]);
    }
    for (const [quoi, n] of Object.entries(vus)) expect(n, quoi).toBeGreaterThan(9);
  }, 120_000);

  /** Ce que lit un bras, sans compter les passages : le roulement déplace les sections, et leurs boucles avec. */
  const ceQueLit = (p: Projet, section: number, t: number): string => {
    const piste = p.pistes[t];
    if (piste === undefined || caseDuBras(p, section, t)?.joue !== true) return 'muet';
    const depart = variationJouee(p, t, section);
    const boucle = (l: readonly Pas[], n: number, tour: number): unknown =>
      Array.from({ length: n }, (_, k) => l[pasEcrit(depart, k, tour)]).map((z) => [z?.reglages, z?.verrous]);
    return JSON.stringify(
      aUnKit(p, t)
        ? piste.futs.map((f, i) => boucle(f.frappes, longueurDuFut(piste, i), tourDe(piste, i)))
        : [boucle(piste.pas, longueurDuMotif(piste), tourDe(piste))],
    );
  };
  /** Le même morceau, sans les coups du roulement ; un kit qui n'entrait que pour lui se tait. */
  function oterLeRoulement(q: Projet, r: oreille.Roulement): Projet {
    if (r.seul) {
      // Il n'y joue vraiment que lui.
      expect(lesCoups(q, 1, r.tranche).every((c) => c.fut === r.fut)).toBe(true);
      return faire(q, faireTaire(q, 1, r.tranche));
    }
    const piste = q.pistes[r.tranche];
    if (piste === undefined) throw new Error('pas de kit');
    const depart = variationJouee(q, r.tranche, 1);
    // Le DROP joue ce que jouait le BUILD avant lui : ce qui diffère est le roulement, et il n'efface rien.
    const drop = variationJouee(q, r.tranche, 2);
    const ote: Operation[] = [];
    for (let k = 0; k < longueurDuFut(piste, r.fut); k++) {
      const tour = tourDe(piste, r.fut);
      const [ici, la] = [depart, drop].map((d) => piste.futs[r.fut]?.frappes[pasEcrit(d, k, tour)] ?? pasDe({}));
      if (ici === undefined || la === undefined || differences(ici, la).length === 0) continue;
      expect(lu(la, 'frappe.actif')).toBe(0);
      ote.push({
        op: 'poser_pas',
        tranche: r.tranche,
        rang: rangDeFrappe(r.fut, pasEcrit(depart, k, tour)),
        pas: [la],
      });
    }
    return faire(q, ...ote);
  }

  it('le morceau neuf : un roulement de caisse, seul, qui se resserre', () => {
    const p = projetNeuf('');
    const x = oreille.arranger(p, 0);
    expect(x?.roulement).toEqual({ section: 1, mesure: 7, tranche: BATTERIE, fut: 1, seul: true });
    const coups = lesCoups(faire(p, x?.operation), 1, BATTERIE);
    expect(coups.map((c) => (c.t - 7 * MESURE) / 6)).toEqual([0, 2, 4, 6, 8, 9, 10, 11, 12, 13, 14, 15]);
    expect(coups.map((c) => lu(c.pas, 'frappe.roulement'))).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2]);
  });

  it('un kit de huit mesures a la place d’un autre motif ; un kit sans un pas libre, non, et c’est dit', () => {
    const p = faire(projetNeuf(''), duBras(BATTERIE, 'motif.longueur', 128));
    const long = oreille.arranger(p, 0);
    expect(long?.roulement).toMatchObject({ section: BUILD, tranche: BATTERIE });
    const q = faire(p, long?.operation);
    expect([BUILD, DROP].map((k) => variationJouee(q, BATTERIE, k))).toEqual([8, 0]);
    const coup = pasDe({ 'frappe.actif': 1 });
    const plein = faire(
      projetNeuf(''),
      ...[0, 1, 2, 3].map((t) => faireTaire(projetNeuf(''), 0, t)),
      ...Array.from({ length: NOMBRES.futs }, (_, f): Operation => ({ op: 'poser_pas', tranche: BATTERIE, rang: rangDeFrappe(f, 0), pas: Array.from({ length: 16 }, () => coup) })), // prettier-ignore
    );
    expect(oreille.arranger(plein, 0)?.roulement).toBe('place');
    expect(oreille.arranger(faire(projetNeuf(''), faireTaire(projetNeuf(''), 0, BATTERIE)), 0)?.roulement).toBe('kit');
  });
});

// --- Le dé -----------------------------------------------------------------------------------------------------------

/** Les notes d'un bras qui écrit les siennes. */
const horsDeLaGamme = (p: Projet, t: number): readonly number[] => {
  const l = lireLaPiste(p, t);
  if (l === null || l.hauteur !== 'note') return [];
  return l.notes.map((q) => noteEntendue(l, q.p)).filter((n) => !estDansLaGamme(l.gamme, n));
};
/** Le morceau où la lettre de ce bras est celle de la section : ce que lit l'oreille. */
const vuDe = (p: Projet, section: number, t: number): Projet =>
  faire(p, duBras(t, 'motif.depart', variationJouee(p, t, section)));
const sesAccords = (p: Projet, section: number): ReturnType<typeof accordsDeLaSuite> =>
  accordsDeLaSuite(p, suiteDeLaScene(p, section));
const accordsHors = (p: Projet, section: number): readonly number[] => {
  const g = gammeDuMorceau(p);
  return sesAccords(p, section).flatMap((a) => {
    const [f, q] = [valeurParmi(a, reglage('accord.fondamentale')), valeurParmi(a, reglage('accord.qualite'))];
    return (INTERVALLES[q] ?? []).map((x) => f + x).filter((n) => !estDansLaGamme(g, n));
  });
};

describe('le dé', () => {
  it.each(oreille.DES)(
    '%s : mille tirages, rien hors de la gamme, aucun bras muet',
    (sorte) => {
      const h = new Hasard(1000 + oreille.DES.indexOf(sorte));
      let tirages = 0;
      for (let i = 0; tirages < TIRAGES; i++) {
        if (i > 3 * TIRAGES) throw new Error(`${sorte} ne propose rien trop souvent : ${tirages}`);
        const p = morceau(h);
        const section = h.entier(lesSections(p).length);
        const tranche = h.un(p.places);
        const ou = { section, tranche, graine: h.entier(1e6) };
        const x = oreille.jeter(p, sorte, ou);
        if (x === null) {
          // Rien à tirer là : le bras s'y tait, ou c'est une boucle.
          if (sorte === 'rythme') expect(caseDuBras(p, section, tranche)?.joue !== true || estUneBoucle(p, tranche)).toBe(true); // prettier-ignore
          expect(sorte === 'accords' || sorte === 'effets').toBe(false);
          continue;
        }
        tirages++;
        // Le même dé redonne la même chose ; d'un coup ou en étapes, le même morceau ; il s'ouvre ; un seul « défaire ».
        expect(oreille.jeter(p, sorte, ou)).toEqual(x);
        const q = faire(p, x.operation);
        expect(differences(faire(p, ...x.etapes), q)).toEqual([]);
        const histoire = new Historique(p);
        for (const o of x.etapes) histoire.faire(o, 'un geste');
        expect(ecrireProjet(histoire.projet)).toBe(ecrireProjet(q));
        histoire.annuler();
        expect(ecrireProjet(histoire.projet)).toBe(ecrireProjet(p));
        // (Une suite détachée écrit ses durées même quand elles sont celles d'office, et la relire les ôte : on compare alors
        // ce qu'en reçoit le moteur.)
        const relu = lireProjet(ecrireProjet(q));
        if (ecrireProjet(relu) !== ecrireProjet(q)) expect(compiler(relu)).toEqual(compiler(q));

        // Les autres sections ne changent que si c'est dit.
        for (const { rang } of lesSections(p))
          for (const t of p.places)
            if (rang !== section && !x.avec.includes(rang) && !pareil(p, q, rang, t))
              expect(entendu(q, rang, t)).toBe(entendu(p, rang, t));
        for (const t of p.places) {
          if (pareil(p, q, section, t)) continue;
          const [avant, apres] = [lesCoups(p, section, t), lesCoups(q, section, t)];
          expect(caseDuBras(q, section, t)?.joue).toBe(caseDuBras(p, section, t)?.joue);
          // Qui s'entendait s'entend.
          if (avant.length > 0) expect(apres.length, `${sorte} a fait taire ${t}`).toBeGreaterThan(0);
          // Rien n'entre qui soit hors de la gamme ; un rythme n'en laisse aucune, même de celles d'avant.
          const [dehors, avantDehors] = [horsDeLaGamme(vuDe(q, section, t), t), horsDeLaGamme(vuDe(p, section, t), t)];
          for (const n of dehors) expect(avantDehors).toContain(n);
          if (sorte === 'rythme' && t === tranche) expect(dehors).toEqual([]);
        }
        if (sorte === 'accords') {
          expect(sesAccords(q, section).length).toBeGreaterThan(1);
          expect(accordsHors(q, section)).toEqual([]);
        }
      }
    },
    120_000,
  );

  it('une surprise à chaque fois : deux cents graines sur le même morceau, rarement la même', () => {
    const p = projetNeuf('');
    const differents = (sorte: oreille.SorteDeDe, tranche: number): number =>
      new Set(
        Array.from({ length: 200 }, (_, graine) =>
          JSON.stringify(oreille.jeter(p, sorte, { section: 0, tranche, graine })?.operation),
        ),
      ).size;
    expect(differents('rythme', BATTERIE)).toBeGreaterThan(150);
    expect(differents('accords', BATTERIE)).toBeGreaterThan(60);
    expect(differents('effets', MELODIE)).toBeGreaterThan(150);
    expect(differents('section', MELODIE)).toBeGreaterThan(150);
  });

  it('un bras vide reçoit un rythme, et des notes de la gamme', () => {
    const p = projetNeuf('');
    const q = faire(p, oreille.jeter(p, 'rythme', { section: 0, tranche: MELODIE, graine: 3 })?.operation);
    expect(lesCoups(q, 0, MELODIE).length).toBeGreaterThan(3);
    expect(horsDeLaGamme(q, MELODIE)).toEqual([]);
  });

  it('une chaîne laisse les plugins, le mixage et ce qu’un fil mène', () => {
    const h = new Hasard(9);
    const plugin = { id: '0123456789ABCDEF0123456789ABCDEF', nom: 'Essai', editeur: 'Essai', etat: '' };
    for (let graine = 0; graine < 200; graine++) {
      const p = faire(
        projetNeuf(''),
        { op: 'poser_effet', tranche: MELODIE, emplacement: 0, effet: { sorte: 'compresseur', reglages: {} } },
        { op: 'poser_effet', tranche: MELODIE, emplacement: 1, effet: { sorte: 'chorus', reglages: {} } },
        { op: 'poser_effet', tranche: MELODIE, emplacement: 2, effet: { sorte: 'phaser', reglages: {} } },
        { op: 'poser_effet', tranche: MELODIE, emplacement: 4, effet: { sorte: PLUGIN, reglages: {}, plugin } },
        { op: 'verrouiller', tranche: MELODIE, pas: h.entier(16), cible: 'phaser.melange@2', valeur: 20 },
      );
      const q = faire(p, oreille.jeter(p, 'effets', { section: 0, tranche: MELODIE, graine })?.operation);
      const [avant, apres] = [p, q].map((x) => x.pistes[MELODIE]?.effets ?? []);
      for (const i of [0, 2, 4]) expect(apres?.[i]).toBe(avant?.[i]);
      expect(apres?.[1]).not.toBe(avant?.[1]);
    }
  });

  it('ce qu’entend le moteur est ce qu’on a écrit', () => {
    const h = new Hasard(77);
    for (let i = 0; i < 60; i++) {
      const p = morceau(h);
      const sorte = h.un(oreille.DES);
      const x = oreille.jeter(p, sorte, { section: 0, tranche: h.un(p.places), graine: i });
      if (x === null) continue;
      const histoire = new Historique(p);
      const moteur = new FauxMoteur('fil gardé').recevoir(histoire.tout());
      for (const o of x.etapes) moteur.recevoir(histoire.faire(o, 'un geste'));
      expect(moteur.etat()).toEqual(new FauxMoteur('fil gardé').recevoir(compiler(histoire.projet)).etat());
    }
  });
});
