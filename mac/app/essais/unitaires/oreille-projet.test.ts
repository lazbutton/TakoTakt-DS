// L'oreille sur le vrai projet : le morceau des planches contre la maquette, puis ce que portent les pas qu'elle change et
// ceux qu'elle laisse.
import { describe, expect, it } from 'vitest';

import { notesDe, nomDeLAccord as nomDeLInterface } from '../../src/interface/etat/accords';
import { GAMMES as GAMMES_DE_L_INTERFACE } from '../../src/interface/ecrans/morceau/gamme';
import {
  auMorceau,
  BATTERIE,
  ecrireProjet,
  lireProjet,
  oreille,
  PAS_VIDE,
  pasDe,
  projetNeuf,
  valeurDe,
  type Pas,
  type Projet,
} from '../../src/modele';
import { geler } from '../../src/modele/essais/exemples';
import { GAMMES, INTERVALLES, nomDeLAccord } from '../../src/modele/oreille/gamme';
import {
  accordDuProjet,
  ACCORDS,
  ARPEGE,
  auMotif,
  auxAccords,
  BASSE,
  faire,
  KIT,
  lesPas,
  MELODIE,
  MO,
  planches,
  prise,
  projetDesPlanches,
  T,
  type NoteDuTemoin,
  type SuiteDuTemoin,
} from './oreille-morceau';

const octets = (p: Projet): string => ecrireProjet(p);
const actifs = (p: Projet, tranche: number): number[] =>
  (p.pistes[tranche]?.pas ?? []).flatMap((x, i) => (x.reglages['pas.actif'] === 1 ? [i] : []));

/** Ce que la maquette pose, dit comme le projet l'écrit. Une durée y est en pas entiers. */
const enProjet = (l: readonly NoteDuTemoin[], ton: number): unknown =>
  l.map((q) => ({
    pas: q.p,
    note: T.hauteur(q.d, ton),
    duree: Math.max(1, Math.round(q.l)),
    velocite: Math.round(q.f * 100),
  }));
const dites = (x: oreille.PropositionDeNotes | null): unknown =>
  x?.notes.map(({ pas, note, duree, velocite }) => ({ pas, note, duree, velocite }));
function comparer(x: oreille.PropositionDeNotes | null, s: SuiteDuTemoin | null, n: number, ton: number): void {
  expect(x?.mot).toBe(s?.mot);
  if (s === null) return;
  expect(dites(x)).toEqual(enProjet(s.notes, ton));
  expect(x?.ote).toEqual([s.ote ?? []].flat().map((q) => q.p));
  expect(x?.longueur).toBe(s.n ?? n);
}

describe('le morceau des planches', () => {
  const m = planches();
  const p = geler(projetDesPlanches(m));
  const ecrit = geler(projetDesPlanches(m, true));
  const { ton } = m;
  const notes = (i: number): NoteDuTemoin[] => m.pistes[i]?.notes ?? [];
  const coups = m.pistes[KIT]?.coups ?? [];

  it('ce que l’app glisse d’elle-même, piste par piste', () => {
    for (const [tranche, projet] of [
      [BASSE, p],
      [MELODIE, p],
      [ARPEGE, ecrit],
    ] as const) {
      MO.reprendre({ ...planches(), voix: tranche });
      comparer(oreille.suggestion(projet, tranche), MO.suggestion(), 16, ton);
    }
    expect(oreille.suggestion(p, MELODIE)?.mot).toBe('ENDS HOME');
    expect(oreille.suggestion(p, BASSE)?.mot).toBe('CLEARS KICK');
    // Un accord ou un arpège redit sonnerait pareil : là, l'app se tait, où la maquette dit « ANSWER ».
    for (const tranche of [ACCORDS, ARPEGE, KIT]) expect(oreille.suggestion(p, tranche)).toBeNull();
  });

  it('finir, répondre, laisser la place au kick, sur les pistes qui écrivent leurs notes', () => {
    for (const tranche of [BASSE, ARPEGE, MELODIE]) {
      comparer(oreille.finir(ecrit, tranche), T.finir(notes(tranche), 16), 16, ton);
      comparer(oreille.repondre(ecrit, tranche), T.repondre(notes(tranche), 16), 16, ton);
      comparer(oreille.degager(ecrit, tranche), T.degager(notes(tranche), coups), 16, ton);
    }
    // Les accords : leur rythme, sans leur hauteur, que l'accord décide.
    const double = oreille.doubler(p, ACCORDS);
    expect(double?.notes.map((q) => [q.pas, q.duree, q.velocite])).toEqual(
      T.repondre(notes(ACCORDS), 16).notes.map((q) => [q.p, q.l, Math.round(q.f * 100)]),
    );
  });

  it('une idée et une variation, mille graines', () => {
    const entier = (l: readonly NoteDuTemoin[]): NoteDuTemoin[] =>
      l.map((q) => ({ ...q, l: Math.max(1, Math.round(q.l)) }));
    const lue = (q: Projet, tranche: number): unknown =>
      actifs(q, tranche)
        .filter((k) => k < 16)
        .map((k) => {
          const a = (id: 'pas.note' | 'pas.duree' | 'pas.velocite'): number => valeurDe(q, { tranche, rang: k, id });
          return { pas: k, note: a('pas.note'), duree: a('pas.duree'), velocite: a('pas.velocite') };
        });
    for (let graine = 0; graine < 1000; graine++) {
      const de = oreille.des(graine)[0];
      for (const [tranche, role] of [
        [BASSE, 'BASS'],
        [MELODIE, 'MELODY'],
      ] as const) {
        const idee = prise(p, oreille.idee(p, tranche, graine));
        expect(lue(idee, tranche)).toEqual(enProjet(T.idee(role, graine).notes ?? [], ton));
        const variee = prise(p, oreille.varier(p, tranche, graine, de));
        const temoin = T.varier(entier(notes(tranche)), 16, graine, Math.ceil(de / 2));
        expect(lue(variee, tranche)).toEqual(enProjet(temoin, ton));
      }
      const kit = (q: Projet): string[] =>
        (q.pistes[KIT]?.futs ?? []).map((f) =>
          f.frappes
            .slice(0, 16)
            .map((x) =>
              x.reglages['frappe.actif'] === 1
                ? String(Math.round((Number(x.reglages['frappe.velocite'] ?? 100) / 100) * 9))
                : '.',
            )
            .join(''),
        );
      expect(kit(prise(p, oreille.idee(p, KIT, graine)))).toEqual(T.idee('DRUMS', graine).coups);
      expect(kit(prise(p, oreille.varier(p, KIT, graine, de)))).toEqual(T.varierRythme(coups, graine, de));
    }
  });

  it('la forme d’une ligne', () => {
    for (const tranche of [BASSE, MELODIE]) {
      const l = notes(tranche);
      const apres = (x: oreille.PropositionDeNotes | null): unknown =>
        actifs(prise(p, x), tranche).map((rang) => valeurDe(prise(p, x), { tranche, rang, id: 'pas.note' }));
      const dits = (q: NoteDuTemoin[]): number[] => q.map((x) => T.hauteur(x.d, ton));
      const lue = oreille.lireLigne(p, tranche);
      expect([lue?.forme, lue?.sauts, lue?.combien, lue?.espace]).toEqual(T.lireLigne(l, 16));
      for (const f of [0, 1, 2, 3]) expect(apres(oreille.former(p, tranche, f))).toEqual(dits(T.former(l, 16, f)));
      for (const x of [0, 50, 100]) expect(apres(oreille.etirer(p, tranche, x))).toEqual(dits(T.etirer(l, x)));
      for (const c of [1, 4, 12, 16])
        expect(apres(oreille.peupler(p, tranche, c))).toEqual(dits(T.peupler(structuredClone(l), 16, c)));
    }
  });

  it('les accords : leur nom, leur tension, celui qui irait mieux', () => {
    const siens = m.accords.flatMap((i) => T.ACCORDS[i] ?? []);
    expect(oreille.lesAccords(p).map((a) => a.tension)).toEqual(siens.map((a) => T.tension(a)));
    MO.reprendre(planches());
    const mieux = [0, 1, 2, 3].map((k) => oreille.accordQuiIraitMieux(p, k));
    expect(mieux.map((x) => x?.mot ?? null)).toEqual([null, null, null, 'C#7']);
    mieux.forEach((x, k) => {
      const a = T.ACCORDS[MO.meilleurAccord(k)];
      expect(x === null ? null : { fondamentale: x.accord.fondamentale, qualite: x.accord.qualite }).toEqual(
        a === undefined ? null : accordDuProjet(a, ton),
      );
    });
    expect(oreille.lesAccords(prise(p, mieux[3] ?? null))[3]?.nom).toBe('C#7');
  });

  it('les parties : ce que sont ses scènes, sans leur nom ; celle d’après', () => {
    expect(oreille.lesParties(p).map((x) => x.nom)).toEqual(m.parties.map((x) => x.nom));
    MO.reprendre(planches());
    let q = p;
    let suite = m.parties;
    // Jusqu'au bout : huit scènes, comme huit parties.
    for (;;) {
      const [x, eux] = [oreille.partieSuivante(q), T.partieSuivante(suite)];
      expect(x?.mot).toBe(eux?.nom);
      if (x === null || eux === null) break;
      expect(x.mesures).toBe(eux.mesures);
      expect(x.pistes).toEqual(T.quiJoue(eux).flatMap((joue, i) => (joue ? [i] : [])));
      q = prise(q, x);
      expect(oreille.quiJoueDans(q, x.rang)).toEqual(x.pistes);
      expect(valeurDe(q, auMorceau('scene.cycle', x.rang))).toBe(eux.mesures);
      // Son nom ne compte pas : on la reconnaît à ce qu'elle fait jouer.
      q = faire(q, { op: 'nommer', cible: { quoi: 'scene', rang: x.rang }, nom: '' });
      suite = [...suite, eux];
    }
    expect(oreille.lesParties(q)).toHaveLength(8);
    expect(oreille.partieSuivante(faire(q, { op: 'retirer_scene', rang: 0 }))).toBeNull();
  });
});

describe('ce que porte un pas', () => {
  const VERROU = { 'filtre1.coupure': 900 };
  const base = faire(projetNeuf('p'), auMotif(MELODIE, 'motif.suit', 0));
  const avec = (pas: readonly (readonly [number, Pas])[]): Projet =>
    geler(
      faire(base, {
        op: 'poser_pas',
        tranche: MELODIE,
        rang: 0,
        pas: Array.from({ length: 64 }, (_, k) => pas.find(([x]) => x === k)?.[1] ?? PAS_VIDE),
      }),
    );
  const note = (n: number, duree = 1, plus = {}): Pas =>
    pasDe({ 'pas.actif': 1, 'pas.note': n, 'pas.duree': duree, 'pas.chance': 40, ...plus }, VERROU);

  it('une note hors de la gamme reste où elle est ; redite ailleurs, elle y entre', () => {
    // C majeur : un do dièse, puis un ré et un mi.
    const p = avec([
      [0, note(61, 2)],
      [4, note(62, 2)],
      [8, note(64, 2)],
    ]);
    for (let graine = 0; graine < 200; graine++)
      expect(prise(p, oreille.varier(p, MELODIE, graine, 6)).pistes[MELODIE]?.pas[0]).toEqual(
        p.pistes[MELODIE]?.pas[0],
      );
    expect(prise(p, oreille.former(p, MELODIE, 1)).pistes[MELODIE]?.pas[0]?.reglages['pas.note']).toBe(61);
    const double = prise(p, oreille.doubler(p, MELODIE)).pistes[MELODIE]?.pas ?? [];
    expect(double[0]?.reglages['pas.note']).toBe(61);
    expect(double[16]?.reglages['pas.note']).toBe(62);
  });

  it('une phrase redite garde ses verrous et sa chance ; un pas sans note garde les siens, et ce qui dormait s’en va', () => {
    const p = avec([
      [0, note(60, 2)],
      [2, pasDe({}, VERROU)],
      [4, note(67, 2)],
      [20, note(72)],
    ]);
    const pas = prise(p, oreille.repondre(p, MELODIE)).pistes[MELODIE]?.pas ?? [];
    expect(pas[16]).toEqual(p.pistes[MELODIE]?.pas[0]);
    expect(pas[18]).toEqual(p.pistes[MELODIE]?.pas[2]);
    expect(pas[20]).toMatchObject({ reglages: { 'pas.note': 72, 'pas.duree': 2, 'pas.chance': 40 }, verrous: VERROU });
    expect(pas.slice(0, 16)).toEqual(p.pistes[MELODIE]?.pas.slice(0, 16));
    // Raccourcie, elle dort.
    const court = faire(p, auMotif(MELODIE, 'motif.longueur', 64));
    const mesure = oreille.doubler(court, MELODIE);
    expect(mesure).toMatchObject({ mot: 'ONE BAR', longueur: 16, ote: [20] });
    expect(prise(court, mesure).pistes[MELODIE]?.pas).toEqual(court.pistes[MELODIE]?.pas);
  });

  it('la basse qui suit les accords parle en degrés, et laisse la place au kick d’un autre pas que le sien', () => {
    const kick = Array.from({ length: 16 }, (_, k) => pasDe(k % 4 === 0 ? { 'frappe.actif': 1 } : {}));
    const degre = (d: number): Pas => pasDe({ 'pas.actif': 1, 'pas.degre': d }, VERROU);
    // La basse à la croche, le kick à la double croche.
    const p = geler(
      faire(
        projetNeuf('p'),
        auMotif(BASSE, 'motif.division', 1),
        auMotif(BASSE, 'motif.longueur', 8),
        { op: 'poser_pas', tranche: BASSE, rang: 0, pas: [degre(0), PAS_VIDE, degre(5), PAS_VIDE, degre(4)] },
        { op: 'poser_pas', tranche: KIT, rang: 0, pas: kick },
      ),
    );
    const x = oreille.degager(p, BASSE);
    expect(x?.ote).toEqual([0, 2, 4]);
    expect(x?.notes.map((q) => [q.pas, q.degre, q.note])).toEqual([
      [1, 0, null],
      [3, 5, null],
      [5, 4, null],
    ]);
    expect(prise(p, x).pistes[BASSE]?.pas[3]).toEqual(p.pistes[BASSE]?.pas[2]);
    // Toute variation change un degré, même au bout de l'échelle.
    for (let graine = 0; graine < 500; graine++) expect(oreille.varier(p, BASSE, graine, 1)?.notes.length).toBe(1);
  });

  it('la pile d’une scène qu’on tire : une piste de plus, une de moins, les autres ne bougent pas', () => {
    const p = projetNeuf('p');
    const quatre = faire(p, oreille.empiler(p, 0, 4) ?? { op: 'ensemble', nom: '', operations: [] });
    // Pleine, c'est un DROP : l'arpège y entre le dernier.
    expect(oreille.quiJoueDans(quatre, 0)).toEqual([ACCORDS, BASSE, MELODIE, BATTERIE]);
    expect(oreille.empiler(quatre, 0, 4)).toBeNull();
    const cinq = faire(quatre, oreille.empiler(quatre, 0, 5) ?? { op: 'ensemble', nom: '', operations: [] });
    expect(octets(cinq)).toBe(octets(p));
  });

  it('un nom connu passe avant ce que la scène fait jouer', () => {
    const p = faire(projetNeuf('p'), { op: 'nommer', cible: { quoi: 'scene', rang: 0 }, nom: 'Verse 2' });
    expect(oreille.lesParties(p)).toEqual([{ nom: 'VERSE', energie: 100 }]);
    expect(oreille.partieSuivante(p)?.mot).toBe('BUILD');
  });

  it('rien : pas de piste, pas de note, un accord seul', () => {
    const vide = projetNeuf('p');
    for (const tranche of [MELODIE, 9, 99]) {
      expect(oreille.suggestion(vide, tranche)).toBeNull();
      expect(oreille.varier(vide, tranche, 1)).toBeNull();
      expect(oreille.former(vide, tranche, 0)).toBeNull();
    }
    expect(oreille.idee(vide, 9, 1)).toBeNull();
    expect(oreille.accordQuiIraitMieux(faire(vide, auxAccords('morceau.nb_accords', 1)), 0)).toBeNull();
    expect(oreille.accordQuiIraitMieux(vide, 12)).toBeNull();
  });
});

describe('la gamme et les accords, deux fois écrits', () => {
  it('ceux du modèle sont ceux de l’interface', () => {
    expect(GAMMES).toEqual(GAMMES_DE_L_INTERFACE);
    INTERVALLES.forEach((iv, qualite) => {
      const accord = { 'accord.fondamentale': 3, 'accord.qualite': qualite };
      expect(notesDe(accord)).toEqual(iv.map((x) => 63 + x));
      expect(nomDeLAccord(3, qualite)).toBe(nomDeLInterface(accord));
    });
  });

  it('un morceau qui a pris une proposition se relit', () => {
    const p = projetDesPlanches();
    const q = prise(prise(p, oreille.partieSuivante(p)), oreille.suggestion(p, MELODIE));
    expect(octets(lireProjet(octets(q)))).toBe(octets(q));
    expect(lesPas([], () => null)).toHaveLength(64);
  });
});
