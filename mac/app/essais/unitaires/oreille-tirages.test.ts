// L'oreille sur n'importe quel morceau : mille tirés au hasard, puis les départs de l'app, loin de la tonalité de la
// maquette. Ce qu'elle propose tient dans la gamme et dans le motif, et ne touche à rien d'autre ; prise puis annulée,
// les mêmes octets.
import { describe, expect, it } from 'vitest';

import { NOMBRES } from '../../src/gen/registre';
import {
  BATTERIE,
  differences,
  ecrireProjet,
  EMPTY,
  Historique,
  oreille,
  pasDe,
  pasDeLaPiste,
  projetDuDepart,
  projetNeuf,
  STYLES,
  valeurDe,
  type Pas,
  type Projet,
  PAS_PAR_MOITIE,
} from '../../src/modele';
import { geler } from '../../src/modele/essais/exemples';
import { estDansLaGamme, gammeDuMorceau, INTERVALLES } from '../../src/modele/oreille/gamme';
import { ACCORDS, ARPEGE, auMotif, auxAccords, BASSE, faire, KIT, MELODIE, prise, Tirage } from './oreille-morceau';

const octets = (p: Projet): string => ecrireProjet(p);
/** Les octets d'un projet qu'on interroge plusieurs fois. */
const gardes = new WeakMap<Projet, string>();
function octetsDe(p: Projet): string {
  const o = gardes.get(p) ?? octets(p);
  gardes.set(p, o);
  return o;
}

// --- N'importe quel morceau ------------------------------------------------------------------------------------------

/** Un morceau au hasard : sa tonalité, ses accords, ses motifs, des notes hors de la gamme, des verrous, des pas qui
 * dorment après la fin. La mélodie, et une autre qui fait la basse, écrivent leurs notes ; la Basse, ses degrés. */
function morceauAuHasard(t: Tirage): Projet {
  const un = (tranche: number, kit: boolean): Pas => {
    const verrous = t.chance(0.1) ? { [kit ? 'tranche.pano' : 'filtre1.coupure']: t.entre(20, 90) } : {};
    if (t.chance(0.6)) return pasDe({}, verrous);
    if (kit) return pasDe({ 'frappe.actif': 1, 'frappe.velocite': t.entre(1, 127) }, verrous);
    return pasDe(
      {
        'pas.actif': 1,
        'pas.note': tranche === ACCORDS ? t.entre(24, 50) : t.entre(48, 96),
        'pas.degre': t.entre(0, 5),
        'pas.duree': t.chance(0.1) ? t.entre(1, 64) : t.entre(1, 6),
        'pas.velocite': t.entre(1, 127),
        'pas.chance': t.entre(20, 100),
      },
      verrous,
    );
  };
  return faire(
    projetNeuf('hasard'),
    auxAccords('morceau.tonique', t.entre(0, 11)),
    auxAccords('morceau.mode', t.entre(0, 7)),
    auxAccords('morceau.nb_accords', t.entre(1, 6)),
    auxAccords('morceau.septiemes', t.entre(0, 1)),
    ...[0, 1, 2, 3, 4, 5].flatMap((r) => [
      auxAccords('accord.fondamentale', t.entre(0, 11), r),
      auxAccords('accord.qualite', t.entre(0, 30), r),
      auxAccords('accord.duree', t.entre(1, 8), r),
    ]),
    ...[ACCORDS, MELODIE].flatMap((q) => [auMotif(q, 'motif.suit', 0), auMotif(q, 'motif.sens', 5)]),
    ...[ACCORDS, BASSE, ARPEGE, MELODIE, KIT].flatMap((q) => [
      auMotif(q, 'motif.longueur', t.chance(0.6) ? (([8, 16, 32, 64] as const)[t.entre(0, 3)] ?? 16) : t.entre(1, 64)),
      auMotif(q, 'motif.division', t.chance(0.5) ? 3 : t.entre(0, 4)),
      auMotif(q, 'motif.octave', t.entre(-2, 2)),
      auMotif(q, 'motif.transposition', t.chance(0.5) ? 0 : t.entre(-24, 24)),
      {
        op: 'poser_pas' as const,
        tranche: q,
        rang: 0,
        pas: Array.from({ length: q === KIT ? NOMBRES.futs * PAS_PAR_MOITIE : PAS_PAR_MOITIE }, () => un(q, q === KIT)),
      },
    ]),
    auMotif(KIT, 'fut_jeu.longueur', t.entre(0, 64), t.entre(0, 7)),
  );
}

/** Tout ce qu'elle peut proposer pour une piste. */
const tout = (p: Projet, tranche: number, graine: number, t: Tirage): (oreille.PropositionDeNotes | null)[] => [
  oreille.suggestion(p, tranche),
  oreille.finir(p, tranche),
  oreille.repondre(p, tranche),
  oreille.degager(p, tranche),
  oreille.doubler(p, tranche),
  oreille.idee(p, tranche, graine),
  oreille.varier(p, tranche, graine),
  oreille.former(p, tranche, t.entre(0, 3)),
  oreille.etirer(p, tranche, t.entre(0, 100)),
  oreille.peupler(p, tranche, t.entre(1, 64)),
  oreille.aerer(p, tranche, t.entre(0, 100)),
];

/** Elle tient dans la gamme et dans le motif ; elle dit ce qu'elle fait ; elle ne touche à rien d'autre. */
function verifier(p: Projet, x: oreille.PropositionDeNotes): void {
  const apres = prise(p, x);
  const { tranche, longueur } = x;
  const [avant, neuve] = [p.pistes[tranche], apres.pistes[tranche]];
  if (avant === undefined || neuve === undefined) throw new Error('une piste');
  const g = gammeDuMorceau(p);
  expect(valeurDe(apres, { tranche, rang: 0, id: 'motif.longueur' })).toBe(longueur);
  for (const q of x.notes) {
    expect(q.pas).toBeGreaterThanOrEqual(0);
    if (q.fut === null) expect(q.pas).toBeLessThan(longueur);
    expect(Number.isInteger(q.pas) && Number.isInteger(q.duree) && q.duree >= 1).toBe(true);
  }
  // Ce qui a changé, lu dans le projet et non dans ce qu'elle en dit.
  const [la, ici] = [pasDeLaPiste(tranche, avant), pasDeLaPiste(tranche, neuve)];
  const ecritSesNotes = valeurDe(p, { tranche, rang: 0, id: 'motif.suit' }) === 0;
  const montrees = new Set(x.notes.map((q) => (q.fut ?? 0) * PAS_PAR_MOITIE + q.pas));
  ici.forEach((pas, rang) => {
    if (pas === la[rang] || JSON.stringify(pas) === JSON.stringify(la[rang])) return;
    if (tranche === BATTERIE) {
      expect(pas.reglages['frappe.actif'] === 1).toBe(montrees.has(rang));
      return;
    }
    expect(rang).toBeLessThan(longueur);
    const joue = pas.reglages['pas.actif'] === 1;
    expect(joue).toBe(montrees.has(rang));
    if (!joue) return;
    const v = (id: 'pas.note' | 'pas.duree' | 'motif.octave' | 'motif.transposition'): number =>
      valeurDe(apres, { tranche, rang: id.startsWith('pas') ? rang : 0, id });
    const memeNote = pas.reglages['pas.note'] === la[rang]?.reglages['pas.note'];
    const dormait = rang >= valeurDe(p, { tranche, rang: 0, id: 'motif.longueur' });
    const entendue = v('pas.note') + 12 * v('motif.octave') + v('motif.transposition');
    // Hors de la gamme : seulement une note qui y était déjà, à cette place.
    if (ecritSesNotes) expect(estDansLaGamme(g, entendue) || (memeNote && !dormait)).toBe(true);
    const memeDuree = pas.reglages['pas.duree'] === la[rang]?.reglages['pas.duree'];
    expect(rang + v('pas.duree') <= longueur || (memeDuree && !dormait)).toBe(true);
  });
  // Les autres pistes, et le reste du morceau : les mêmes objets.
  p.pistes.forEach((q, i) => {
    if (i !== tranche) expect(apres.pistes[i]).toBe(q);
  });
  expect(apres.morceau).toBe(p.morceau);
  // Prise, annulée, reprise.
  const h = new Historique(p);
  h.faire(x.operation);
  h.annuler();
  expect(octets(h.projet)).toBe(octetsDe(p));
  h.retablir();
  expect(differences(h.projet, apres)).toEqual([]);
}

describe('mille tirages', () => {
  it(
    'jamais une note hors de la gamme ni du motif ; prise puis annulée, les mêmes octets',
    { timeout: 120_000 },
    () => {
      const t = new Tirage(2027);
      const mots = new Map<string, number>();
      for (let i = 0; i < 1000; i++) {
        const p = geler(morceauAuHasard(t));
        const tranche = i % 5;
        for (const x of tout(p, tranche, i, t)) {
          if (x === null) continue;
          mots.set(x.mot, (mots.get(x.mot) ?? 0) + 1);
          verifier(p, x);
        }
      }
      // Chaque loi a parlé, et plus d'une fois.
      for (const mot of ['ENDS HOME', 'ANSWER', 'CLEARS KICK', 'IDEA', 'VARY', 'ONE BAR', ...oreille.FORMES])
        expect(mots.get(mot) ?? 0, mot).toBeGreaterThan(20);
    },
  );

  it('un accord, une scène : pris puis annulés, les mêmes octets ; un accord de la gamme, ou sa vraie dominante', () => {
    const t = new Tirage(99);
    let vus = 0;
    for (let i = 0; i < 1000; i++) {
      const p = geler(morceauAuHasard(t));
      const g = gammeDuMorceau(p);
      const accords = oreille.lesAccords(p).map((_, k) => oreille.accordQuiIraitMieux(p, k));
      for (const x of [...accords, oreille.partieSuivante(p)]) {
        if (x === null) continue;
        const h = new Historique(p);
        h.faire(x.operation);
        expect(differences(h.projet, p)).not.toEqual([]);
        h.annuler();
        expect(octets(h.projet)).toBe(octetsDe(p));
        if (!('accord' in x)) continue;
        vus++;
        const { fondamentale, qualite, tension } = x.accord;
        expect(tension).toBeGreaterThanOrEqual(0);
        expect(tension).toBeLessThanOrEqual(1);
        const dehors = (INTERVALLES[qualite] ?? []).filter((iv) => !estDansLaGamme(g, fondamentale + iv));
        // La dominante : sa sensible, et en lydien ou en phrygien sa quinte ou sa septième.
        if ((fondamentale - g.tonique + 12) % 12 !== 7 || qualite !== 2) expect(dehors).toEqual([]);
      }
    }
    expect(vus).toBeGreaterThan(500);
  });
});

describe('un vrai morceau de l’app', () => {
  // Fa majeur, si dorien… : jamais la tonalité de la maquette.
  const tonalites = [
    [5, 0],
    [11, 2],
    [2, 5],
    [8, 6],
  ] as const;
  it.each([EMPTY, ...STYLES].map((d, i) => [i, d] as const))('le départ %i, dans quatre tonalités', (i, d) => {
    for (const [tonique, mode] of tonalites) {
      let p = projetDuDepart(d, new Map());
      p = faire(p, auxAccords('morceau.tonique', tonique), auxAccords('morceau.mode', mode));
      const t = new Tirage(i);
      for (const tranche of p.places) {
        // Sans une note, il n'y a rien à finir ; une idée remplit la piste.
        expect(oreille.suggestion(p, tranche)).toBeNull();
        const idee = oreille.idee(p, tranche, 7 * i + tranche);
        if (idee === null) throw new Error('une idée');
        verifier(p, idee);
        p = prise(p, idee);
      }
      for (const tranche of p.places) for (const x of tout(p, tranche, i, t)) if (x !== null) verifier(p, x);
      expect(oreille.repondre(p, MELODIE)?.mot).toBe('ANSWER');
      expect(oreille.partieSuivante(p)).toMatchObject({ mot: 'BREAK', rang: 1, mesures: 8 });
      const g = gammeDuMorceau(p);
      const siens = oreille.accordsDuTon(p);
      expect(siens[0]).toMatchObject({ fondamentale: tonique, tension: 0 });
      for (const a of siens.slice(0, -1))
        expect((INTERVALLES[a.qualite] ?? []).every((iv) => estDansLaGamme(g, a.fondamentale + iv))).toBe(true);
      expect(oreille.accordALaTension(p, 0)?.tension).toBe(0);
      expect(oreille.accordALaTension(p, 1)?.qualite).toBe(2);
    }
  });
});
