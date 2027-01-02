// Les lois des sections (S801) : ce qu'une section joue, et comment y toucher sans changer les autres. Le témoin ne se sert
// pas de ces lois : il lit dans le projet les pas qu'on entend, comme le moteur les lit.
import { describe, expect, it } from 'vitest';

import { NOMBRES, type IdReglage } from '../../src/gen/registre';
import {
  allongerLeBras,
  allongerLeFut,
  appliquer,
  attraper,
  auMorceau,
  aUnKit,
  BATTERIE,
  caseDuBras,
  ceQuiSEfface,
  chezElle,
  compiler,
  copierLaCase,
  differences,
  dupliquerLaSection,
  ecrireProjet,
  estUneBoucle,
  faireJouer,
  faireTaire,
  Historique,
  lesPistes,
  lesSections,
  lireProjet,
  longueurDuFut,
  longueurDuMotif,
  oreille,
  PAS_PAR_VARIATION,
  pasDe,
  pasEcrit,
  projetNeuf,
  quiPartagent,
  rangDeFrappe,
  reglageDeScene,
  secondes,
  sectionA,
  tourDe,
  valeurDe,
  variationJouee,
  VARIATIONS_PAR_PISTE,
  versBase64,
  type Operation,
  type Pas,
  type Projet,
  type Sorte,
} from '../../src/modele';
import { FauxMoteur } from '../../src/modele/essais/faux_moteur';
import { Hasard } from '../../src/modele/essais/hasard';

const [BASSE, ARPEGE, MELODIE] = [1, 2, 3] as const;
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
const faire = (p: Projet, ...l: readonly (Operation | null | undefined)[]): Projet =>
  l.reduce((q, o) => (o === null || o === undefined ? q : appliquer(q, o).projet), p);
const sections = (p: Projet): readonly number[] => lesSections(p).map((s) => s.rang);
const note = (n: number): Pas => pasDe({ 'pas.actif': 1, 'pas.note': n });
const frappe = (force: number): Pas => pasDe({ 'frappe.actif': 1, 'frappe.velocite': force });
const poser = (tranche: number, rang: number, ...pas: readonly Pas[]): Operation => ({
  op: 'poser_pas',
  tranche,
  rang,
  pas,
});

// --- Le témoin -----------------------------------------------------------------------------------------------------

const textes = new WeakMap<Pas, string>();
function texte(x: Pas): string {
  let t = textes.get(x);
  if (t === undefined) textes.set(x, (t = JSON.stringify([x.reglages, x.verrous])));
  return t;
}
/** Ce que lit chaque boucle de ce bras depuis cette lettre, pas après pas. */
function lu(p: Projet, tranche: number, depart: number): readonly (readonly string[])[] {
  const piste = p.pistes[tranche];
  if (piste === undefined) return [];
  const boucle = (l: readonly Pas[], pas: number, tour: number): string[] =>
    Array.from({ length: pas }, (_, k) => texte(l[pasEcrit(depart, k, tour)] ?? pasDe({})));
  return piste.futs.length === 0
    ? [boucle(piste.pas, longueurDuMotif(piste), tourDe(piste))]
    : piste.futs.map((f, i) => boucle(f.frappes, longueurDuFut(piste, i), tourDe(piste, i)));
}
const lesFuts = (p: Projet, s: number): string =>
  Array.from({ length: NOMBRES.futs }, (_, f) => valeurDe(p, auMorceau(`scene.fut${(f + 1) as 1}`, s))).join('');
/** Ce qu'on entend de ce bras dans cette section ; « muet » : rien. */
function entendu(p: Projet, s: number, tranche: number): string {
  const id = reglageDeScene(tranche);
  const futs = tranche === BATTERIE ? lesFuts(p, s) : '';
  if (id === null || valeurDe(p, auMorceau(id, s)) === 0 || /^0+$/.test(futs)) return 'muet';
  return futs + JSON.stringify(lu(p, tranche, variationJouee(p, tranche, s)));
}
/** Une section entière : ce qu'on y entend de chaque bras, et ce qu'elle est. */
function laSection(p: Projet, s: number): { readonly bras: ReadonlyMap<number, string>; readonly reste: string } {
  const scene = p.morceau.scenes[s];
  const garde = Object.entries(scene?.reglages ?? {}).filter(([id]) =>
    ['scene.cycle', 'scene.tempo', 'scene.energie'].includes(id),
  );
  return {
    bras: new Map(lesPistes(p).map(({ tranche }) => [tranche, entendu(p, s, tranche)])),
    reste: JSON.stringify([scene?.nom, scene?.sons, garde.sort()]),
  };
}
type Tout = ReturnType<typeof laSection>[];
const tout = (p: Projet): Tout => sections(p).map((s) => laSection(p, s));
/** Les cases qui ne s'entendent plus pareil. */
const changees = (a: Tout, b: Tout): string[] =>
  a.flatMap((x, s) => [
    ...(x.reste === b[s]?.reste ? [] : [`${s}/reste`]),
    ...[...x.bras].flatMap(([t, e]) => (e === b[s]?.bras.get(t) ? [] : [`${s}/${t}`])),
  ]);

/** Toutes les lettres que lit ce bras depuis celle-ci, comptées pas à pas. */
function lettres(p: Projet, tranche: number, depart: number): Set<number> {
  const piste = p.pistes[tranche];
  const l = new Set<number>();
  if (piste === undefined) return l;
  const boucles =
    piste.futs.length === 0
      ? [[longueurDuMotif(piste), tourDe(piste)] as const]
      : piste.futs.map((_, f) => [longueurDuFut(piste, f), tourDe(piste, f)] as const);
  for (const [pas, tour] of boucles)
    for (let k = 0; k < pas; k++) l.add(Math.floor(pasEcrit(depart, k, tour) / PAS_PAR_VARIATION));
  return l;
}

/** Ce qu'on entendrait d'un pas ; « . » : rien, même si la DS y a laissé une note. */
const sonne = (x: Pas | undefined): string =>
  x === undefined ||
  (x.reglages['pas.actif'] !== 1 && x.reglages['frappe.actif'] !== 1 && Object.keys(x.verrous).length === 0)
    ? '.'
    : texte(x);
/** Les motifs qu'on n'entend pas, par section : ce que lit chaque boucle là où le bras se tait. */
function muets(p: Projet, tranche: number): ReadonlyMap<number, readonly (readonly string[])[]> {
  const piste = p.pistes[tranche];
  const boucle = (l: readonly Pas[], depart: number, pas: number, tour: number): string[] =>
    Array.from({ length: pas }, (_, k) => sonne(l[pasEcrit(depart, k, tour)]));
  return new Map(
    sections(p).flatMap((s) => {
      if (piste === undefined || entendu(p, s, tranche) !== 'muet') return [];
      const depart = variationJouee(p, tranche, s);
      const l =
        piste.futs.length === 0
          ? [boucle(piste.pas, depart, longueurDuMotif(piste), tourDe(piste))]
          : piste.futs.map((f, i) => boucle(f.frappes, depart, longueurDuFut(piste, i), tourDe(piste, i)));
      return [[s, l] as const];
    }),
  );
}
/** Les sections où le bras se tait et dont le motif n'est plus là ; un motif vide n'est pas perdu. */
function perdus(p: Projet, q: Projet, tranche: number, sauf: number): number[] {
  const apres = muets(q, tranche);
  return [...muets(p, tranche)].flatMap(([s, l]) => {
    const la = apres.get(s);
    const garde =
      l.every((x) => x.every((y) => y === '.')) ||
      l.every((x, i) => (la?.[i] ?? []).every((y, k) => k >= x.length || y === x[k]));
    return s === sauf || la === undefined || garde ? [] : [s];
  });
}
/** Les mesures écrites de ce bras qu'on ne retrouve nulle part, et que ni cette section ni une qu'on entend ne lisait. */
function oubliees(p: Projet, q: Projet, tranche: number, section: number): number[] {
  const mesures = (r: Projet): string[][] => {
    const piste = r.pistes[tranche];
    const l = piste === undefined ? [] : piste.futs.length === 0 ? [piste.pas] : piste.futs.map((f) => f.frappes);
    return l.map((x) => Array.from({ length: VARIATIONS_PAR_PISTE }, (_, m) => Array.from({ length: 16 }, (_, k) => sonne(x[16 * m + k])).join(''))); // prettier-ignore
  };
  const lues = new Set(
    sections(p).flatMap((s) =>
      s === section || entendu(p, s, tranche) !== 'muet' ? [...lettres(p, tranche, variationJouee(p, tranche, s))] : [],
    ),
  );
  const apres = mesures(q);
  const perdues = mesures(p).flatMap((l, i) =>
    l.flatMap((m, x) => (/^\.+$/.test(m) || lues.has(x) || (apres[i] ?? []).includes(m) ? [] : [x])),
  );
  return [...new Set(perdues)].sort((a, b) => a - b);
}

// --- Des morceaux --------------------------------------------------------------------------------------------------

/** Cinq bras qui jouent, un kit de plus, une mélodie de plus. « longueurs » : celles de leurs motifs. */
function morceau(h: Hasard, avecBoucle = false): Projet {
  let p = projetNeuf('Essai');
  p = faire(p, { op: 'ajouter_piste', sorte: 'batterie' }, { op: 'ajouter_piste', sorte: 'melodie' });
  for (const { tranche } of lesPistes(p)) {
    p = faire(p, duBras(tranche, 'motif.longueur', h.un([12, 16, 16, 20, 32, 32, 64, 128])));
    if (aUnKit(p, tranche)) {
      for (let f = 0; f < 3; f++) p = faire(p, poser(tranche, rangDeFrappe(f, 4 * f), frappe(60 + f)));
      if (h.chance(0.5)) p = faire(p, duBras(tranche, 'fut_jeu.longueur', h.un([6, 12, 32, 48, 96]), 2));
    } else p = faire(p, poser(tranche, 0, note(60)), poser(tranche, 7, note(64)));
  }
  return avecBoucle ? faire(p, attraper(p, BOUCLE)) : p;
}
const BOUCLE = {
  mesures: 4,
  mesure: 0,
  tempo: 120,
  frequence: 48_000,
  canaux: 1,
  gain: 0,
  tranches: Array.from({ length: 8 }, () => versBase64(new Uint8Array(64))),
} as const;

/** Écrit une note, ou une frappe, au pas k de ce que joue ce bras depuis cette lettre. */
function ecrire(h: Hasard, p: Projet, tranche: number, depart: number): Operation {
  const piste = p.pistes[tranche];
  if (piste === undefined) throw new Error('pas de piste');
  if (!aUnKit(p, tranche)) {
    const k = h.entier(longueurDuMotif(piste));
    return poser(tranche, pasEcrit(depart, k, tourDe(piste)), note(h.entier(128)));
  }
  const f = h.entier(NOMBRES.futs);
  const k = h.entier(longueurDuFut(piste, f));
  return poser(tranche, rangDeFrappe(f, pasEcrit(depart, k, tourDe(piste, f))), frappe(1 + h.entier(127)));
}

// --- Dix mille gestes ----------------------------------------------------------------------------------------------

const GESTES = ['ecrire', 'ecrire', 'ecrire', 'varier', 'dupliquer', 'dupliquer', 'taire', 'taire', 'jouer', 'copier', 'copier', 'ranger', 'retirer', 'allonger', 'tour', 'arranger'] as const; // prettier-ignore

const comptes = new Map<string, number>();
/** Un geste au hasard : ce qu'il fait, et ce qu'il a le droit de changer. Rend son nom ; null : il n'y avait rien à faire. */
function unGeste(h: Hasard, histoire: Historique, geste: string): string | null {
  const p = histoire.projet;
  const avant = tout(p);
  const s = h.entier(avant.length);
  const t = h.un(p.places);
  const quoi = h.un(GESTES);
  // Une section ajoutée, ôtée ou rangée : une seule opération, sans numéro de geste.
  const seule = (o: Operation | null): boolean => {
    if (o !== null) histoire.faire(o);
    return o !== null;
  };
  const apres = (): Tout => tout(histoire.projet);
  const reste = (permis: readonly string[]): void => {
    const trop = changees(avant, apres()).filter((c) => !permis.includes(c));
    if (trop.length > 0) throw new Error(`${quoi} ${s}/${t} a changé ${trop.join(' ')}`);
  };
  /** Ce qu'on n'entend pas ne s'efface pas sans un mot : rend les sections dont le motif muet n'est plus là. */
  const efface = (): number[] => {
    const q = histoire.projet;
    const la = perdus(p, q, t, s);
    expect(ceQuiSEfface(p, q, t, s)).toEqual({ attendaient: la, recouvre: oubliees(p, q, t, s) });
    return la;
  };

  switch (quoi) {
    case 'ecrire':
    case 'varier': {
      const chez = chezElle(p, s, t);
      const depart = chez?.depart ?? variationJouee(p, t, s);
      const x = quoi === 'varier' ? oreille.varierDans(p, s, t, h.entier(1e6)) : null;
      if (quoi === 'varier') {
        if (x === null) return null;
        // D'un coup ou en étapes : le même morceau.
        expect(differences(faire(p, x.operation), faire(p, ...x.etapes))).toEqual([]);
        for (const o of x.etapes) histoire.faire(o, geste);
      } else {
        for (const o of [chez?.copie, chez?.lettre]) if (o !== null && o !== undefined) histoire.faire(o, geste);
        // Le motif est à elle, et rien ne s'entend encore.
        reste([]);
        histoire.faire(ecrire(h, histoire.projet, t, depart), geste);
      }
      expect(variationJouee(histoire.projet, t, s)).toBe(depart);
      // Un motif muet ne cède que faute de place, et chezElle l'avait dit.
      const cedes = efface();
      if (cedes.length > 0) comptes.set('un muet cède', (comptes.get('un muet cède') ?? 0) + 1);
      for (const k of cedes) expect(chez?.attendaient).toContain(k);
      if ((chez?.attendaient.length ?? 0) > 0 && !estUneBoucle(p, t)) {
        const ailleurs = new Set(sections(p).flatMap((k) => (k === s ? [] : [...lettres(p, t, variationJouee(p, t, k))]))); // prettier-ignore
        for (let v = 0; v < VARIATIONS_PAR_PISTE; v++)
          expect([...lettres(p, t, v)].some((l) => ailleurs.has(l))).toBe(true);
      }
      const avec = chez?.avec ?? [];
      reste([s, ...avec].map((k) => `${k}/${t}`));
      if (avec.length > 0) {
        // « Plus de place » est vrai : aucune lettre de départ n'évite ce que jouent les autres.
        const ailleurs = sections(p).filter((k) => k !== s && caseDuBras(p, k, t)?.joue === true);
        const prises = new Set(ailleurs.flatMap((k) => [...lettres(p, t, variationJouee(p, t, k))]));
        // (Une boucle attrapée de quatre mesures se lit depuis A : elle partage toujours.)
        if (estUneBoucle(p, t)) expect(chez?.copie ?? chez?.lettre ?? null).toBeNull();
        else
          for (let v = 0; v < VARIATIONS_PAR_PISTE; v++)
            expect([...lettres(p, t, v)].some((l) => prises.has(l))).toBe(true);
      } else if (chez !== null) expect(quiPartagent(histoire.projet, s, t)).toEqual(chez.attendaient);
      return avec.length > 0 ? `${quoi} avec` : chez === null ? `${quoi} chez elle` : `${quoi} à part`;
    }
    case 'dupliquer':
      if (!seule(dupliquerLaSection(p, s))) return avant.length === NOMBRES.scenes ? `${quoi} plein` : null;
      expect(apres().map((x) => x.bras)).toEqual(
        avant.toSpliced(s + 1, 0, avant[s] as Tout[number]).map((x) => x.bras),
      );
      return quoi;
    case 'taire':
      if (!seule(faireTaire(p, s, t))) return null;
      expect(apres()[s]?.bras.get(t)).toBe('muet');
      reste([`${s}/${t}`]);
      return quoi;
    case 'jouer':
      if (!seule(faireJouer(p, s, t))) return null;
      expect(apres()[s]?.bras.get(t)).not.toBe('muet');
      reste([`${s}/${t}`]);
      return quoi;
    case 'copier': {
      const de = h.entier(avant.length);
      const o = copierLaCase(p, t, de, s);
      if (o === null) expect(de === s || avant[de]?.bras.get(t) === avant[s]?.bras.get(t)).toBe(true);
      if (!seule(o)) return null;
      expect(apres()[s]?.bras.get(t)).toBe(avant[de]?.bras.get(t));
      reste([`${s}/${t}`]);
      return quoi;
    }
    case 'ranger': {
      const vers = h.entier(avant.length);
      if (vers === s || !seule({ op: 'deplacer_scene', de: s, vers })) return null;
      expect(apres()).toEqual(avant.toSpliced(s, 1).toSpliced(vers, 0, avant[s] as Tout[number]));
      return quoi;
    }
    case 'retirer':
      if (avant.length === 1 || !seule({ op: 'retirer_scene', rang: s })) return null;
      expect(apres()).toEqual(avant.toSpliced(s, 1));
      return quoi;
    case 'allonger':
    case 'tour': {
      if (quoi === 'tour' && !aUnKit(p, t)) return null;
      const pas = h.un([8, 16, 16, 16, 24, 32, 32, 48, 64, 96, 128]);
      const o = quoi === 'tour' ? allongerLeFut(p, t, h.entier(3), h.chance(0.3) ? 0 : pas) : allongerLeBras(p, t, pas);
      if (!seule(o)) return `${quoi} sans place`;
      const q = histoire.projet;
      for (const k of sections(p)) {
        const [a, b] = [lu(p, t, variationJouee(p, t, k)), lu(q, t, variationJouee(q, t, k))];
        if (avant[k]?.bras.get(t) === 'muet') continue;
        for (const [i, l] of a.entries()) {
          const n = Math.min(l.length, b[i]?.length ?? 0);
          expect(b[i]?.slice(0, n)).toEqual(l.slice(0, n));
        }
      }
      reste(sections(p).map((k) => `${k}/${t}`));
      if (efface().length > 0) return `${quoi} sur un muet`;
      return quoi;
    }
    case 'arranger': {
      const x = oreille.arranger(p, s);
      if (x === null || h.chance(0.8)) return null;
      histoire.faire(x.operation);
      return quoi;
    }
  }
}

describe('dix mille gestes au hasard', () => {
  it.each(Array.from({ length: 20 }, (_, g) => g))(
    'cinq cents, du morceau %i : rien ne change ailleurs, chacun se défait et se refait',
    (graine) => {
      const h = new Hasard(801 + graine);
      let histoire = new Historique(morceau(h, graine % 4 === 3));
      const memes = (a: Projet, b: Projet): boolean => differences(a, b).length === 0 && differences(b, a).length === 0;
      // Cinq cents qui changent le morceau : un tirage sans effet ne compte pas.
      for (let i = 0, tirage = 0; i < 500; tirage++) {
        const avant = histoire.projet;
        const quoi = unGeste(h, histoire, `geste ${tirage}`) ?? 'rien';
        comptes.set(quoi, (comptes.get(quoi) ?? 0) + 1);
        const apres = histoire.projet;
        histoire.finirGeste();
        if (apres === avant) continue;
        i++;
        histoire.annuler();
        expect(memes(histoire.projet, avant)).toBe(true);
        if (i % 25 === 0) expect(ecrireProjet(histoire.projet)).toBe(ecrireProjet(avant));
        histoire.retablir();
        expect(memes(histoire.projet, apres)).toBe(true);
        // Un autre morceau de temps en temps : les seize lettres s'y remplissent autrement.
        if (i % 250 === 0) histoire = new Historique(morceau(h, graine % 4 === 3));
      }
    },
  );
  it('chaque sorte de geste est passée', () => {
    for (const quoi of [
      'ecrire avec',
      'ecrire à part',
      'ecrire chez elle',
      'varier à part',
      'varier avec',
      'dupliquer',
      'dupliquer plein',
      'taire',
      'jouer',
      'copier',
      'ranger',
      'retirer',
      'allonger',
      'allonger sans place',
      'allonger sur un muet',
      'tour',
      'tour sans place',
      'un muet cède',
      'arranger',
    ])
      // prettier-ignore
      expect([quoi, (comptes.get(quoi) ?? 0) >= 10]).toEqual([quoi, true]);
  });
});

// --- Une par une ---------------------------------------------------------------------------------------------------

/** Deux sections qui partagent tout, et un motif d'une mesure par bras. */
function deux(): Projet {
  const p = faire(
    projetNeuf('Deux'),
    { op: 'nommer', cible: { quoi: 'scene', rang: 0 }, nom: 'VERSE' },
    ...[0, BASSE, ARPEGE, MELODIE].map((t) => poser(t, 0, note(60 + t))),
    poser(BATTERIE, 0, frappe(100)),
  );
  return faire(p, dupliquerLaSection(p, 0));
}
const lettre = (p: Projet, tranche: number, s: number): string =>
  'ABCDEFGHIJKLMNOP'.charAt(variationJouee(p, tranche, s));

describe('lire', () => {
  const p = faire(
    deux(),
    duMorceau('morceau.tempo', 0, 120),
    duMorceau('scene.cycle', 0, 4),
    duMorceau('scene.cycle', 1, 8),
  );
  it('les sections se suivent, et chaque mesure a la sienne', () => {
    expect(lesSections(p)).toEqual([
      { rang: 0, nom: 'VERSE', debut: 0, mesures: 4 },
      { rang: 1, nom: 'VERSE 2', debut: 4, mesures: 8 },
    ]);
    expect(lesSections(projetNeuf(''))[0]?.nom).toBe('SECTION 1');
    expect([0, 3, 4, 11.5].map((m) => sectionA(p, m))).toEqual([
      { rang: 0, mesure: 0 },
      { rang: 0, mesure: 3 },
      { rang: 1, mesure: 0 },
      { rang: 1, mesure: 7.5 },
    ]);
    expect([sectionA(p, -1), sectionA(p, 12)]).toEqual([null, null]);
  });
  it('les secondes comptent le tempo de chaque section', () => {
    expect([secondes(p), secondes(p, 0), secondes(p, 1), secondes(p, 2)]).toEqual([24, 8, 16, 0]);
    expect(secondes(faire(p, duMorceau('scene.tempo', 1, 60)))).toBe(8 + 32);
    // Sous 40, une scène joue à 40 : ainsi fait le moteur.
    expect(secondes(faire(p, duMorceau('scene.tempo', 1, 10)), 1)).toBe(48);
  });
  it('une batterie dont les huit fûts sont coupés se tait', () => {
    const q = faire(p, ...Array.from({ length: 8 }, (_, f) => duMorceau(`scene.fut${(f + 1) as 1}`, 1, 0)));
    expect([caseDuBras(q, 0, BATTERIE)?.joue, caseDuBras(q, 1, BATTERIE)?.joue]).toEqual([true, false]);
    expect(caseDuBras(faire(q, faireJouer(q, 1, BATTERIE)), 1, BATTERIE)?.joue).toBe(true);
  });
  it('rien là : null, ou rien', () => {
    expect([caseDuBras(p, 2, BASSE), caseDuBras(p, 0, 5), caseDuBras(p, 0, 8), caseDuBras(p, -1, BASSE)]).toEqual([null, null, null, null]); // prettier-ignore
    expect([chezElle(p, 7, BASSE), chezElle(p, 0, 8), faireTaire(p, 9, BASSE), dupliquerLaSection(p, 2), allongerLeBras(p, 8, 16), allongerLeBras(p, BASSE, 0), oreille.arranger(p, 5), oreille.varierDans(p, 5, BASSE, 1)]).toEqual(Array.from({ length: 8 }, () => null)); // prettier-ignore
  });
});

describe('dupliquer', () => {
  it('une seule opération, qui ne recopie aucun pas ; seize sections au plus', () => {
    let p = deux();
    expect(dupliquerLaSection(p, 1)).toMatchObject({ op: 'inserer_scene', rang: 2, scene: { nom: 'VERSE 3' } });
    expect(lesSections(faire(p, dupliquerLaSection(p, 0))).map((s) => s.nom)).toEqual(['VERSE', 'VERSE 3', 'VERSE 2']);
    while (sections(p).length < 16) p = faire(p, dupliquerLaSection(p, 0));
    expect(dupliquerLaSection(p, 0)).toBeNull();
  });
});

describe('le motif devient le sien', () => {
  it('la copie, puis la lettre ; seule, elle n’a rien à faire', () => {
    const p = deux();
    const chez = chezElle(p, 1, MELODIE);
    expect(chez).toMatchObject({ depart: 1, avec: [], recouvre: [] });
    const q = faire(p, chez?.copie, chez?.lettre);
    expect([lettre(q, MELODIE, 0), lettre(q, MELODIE, 1)]).toEqual(['A', 'B']);
    expect([chezElle(q, 0, MELODIE), chezElle(q, 1, MELODIE)]).toEqual([null, null]);
  });
  it('une phrase de deux mesures va de deux en deux : il en tient huit, la neuvième partage', () => {
    let p = faire(deux(), duBras(MELODIE, 'motif.longueur', 32));
    for (let s = 1; s < 9; s++) {
      const chez = chezElle(p, s, MELODIE);
      if (s < 8) p = faire(p, chez?.copie, chez?.lettre, dupliquerLaSection(faire(p, chez?.copie, chez?.lettre), s));
      else expect(chez).toMatchObject({ copie: null, lettre: null, avec: [7] });
    }
    expect(
      sections(p)
        .map((s) => lettre(p, MELODIE, s))
        .join(''),
    ).toBe('ACEGIKMOO');
  });
  it('deux phrases qui se chevauchent partagent, même sans commencer au même endroit', () => {
    const p = faire(deux(), duBras(MELODIE, 'motif.longueur', 32), duMorceau('scene.variation_melodie', 1, 2));
    expect(quiPartagent(p, 0, MELODIE)).toEqual([1]);
  });
  it('un fût plus long que son motif compte dans le partage', () => {
    const p = faire(deux(), duMorceau('scene.variation_batterie', 1, 2));
    expect(quiPartagent(p, 0, BATTERIE)).toEqual([]);
    expect(quiPartagent(faire(p, duBras(BATTERIE, 'fut_jeu.longueur', 32, 3)), 0, BATTERIE)).toEqual([1]);
  });
  it('dans l’ordre : une lettre vide ; une écrite que personne ne lit, et c’est dit ; celle d’une section où il se tait', () => {
    const toutes = Array.from({ length: 15 }, (_, l) => poser(MELODIE, 16 * (l + 1), note(40 + l)));
    const p = faire(deux(), ...toutes, poser(MELODIE, 48, pasDe({})));
    expect(chezElle(p, 1, MELODIE)).toMatchObject({ depart: 3, recouvre: [] });
    const plein = faire(p, poser(MELODIE, 48, note(50)));
    expect(chezElle(plein, 1, MELODIE)).toMatchObject({ depart: 1, recouvre: [1] });
    // Des phrases de deux mesures : C à M se jouent, O attend une section où il se tait.
    let q = faire(plein, duBras(MELODIE, 'motif.longueur', 32));
    for (let s = 2; s < 9; s++)
      q = faire(q, dupliquerLaSection(q, 1), duMorceau('scene.variation_melodie', 2, 2 * (9 - s) + 1));
    q = faire(q, faireTaire(q, 8, MELODIE));
    expect(
      sections(q)
        .map((s) => lettre(q, MELODIE, s))
        .join(''),
    ).toBe('AACEGIKMO');
    expect(chezElle(q, 1, MELODIE)).toMatchObject({ depart: 14, recouvre: [14, 15], avec: [] });
    expect(chezElle(faire(q, faireJouer(q, 8, MELODIE)), 1, MELODIE)).toMatchObject({ depart: 0, avec: [0] });
  });
  it('une section où le bras se tait compte : écrire, vider ou varier ailleurs lui laisse son motif', () => {
    let p = faire(deux(), poser(BASSE, 4, note(50)));
    p = faire(p, faireTaire(p, 1, BASSE));
    const attend = (q: Projet): string => entendu(faire(q, faireJouer(q, 1, BASSE)), 1, BASSE);
    const chez = chezElle(p, 0, BASSE);
    const q = faire(p, chez?.copie, chez?.lettre);
    const depart = variationJouee(q, BASSE, 0);
    for (const pas of [note(30), pasDe({})]) expect(attend(faire(q, poser(BASSE, 16 * depart, pas)))).toBe(attend(p));
    expect(attend(faire(p, oreille.varierDans(p, 0, BASSE, 3)?.operation))).toBe(attend(p));
  });
  it('une boucle attrapée de quatre mesures ne se recopie pas', () => {
    const p = morceau(new Hasard(1), true);
    const t = p.places.at(-1) ?? 0;
    const q = faire(p, dupliquerLaSection(p, 0));
    expect(chezElle(q, 1, t)).toEqual({
      depart: 0,
      copie: null,
      lettre: null,
      avec: [0],
      attendaient: [],
      recouvre: [],
    });
    expect(allongerLeBras(q, t, 32)).toBeNull();
  });
});

describe('allonger', () => {
  /** Trois motifs d'une mesure, A, B et C, à trois sections. */
  const trois = (): Projet => {
    let p = faire(deux(), poser(MELODIE, 16, note(71)), poser(MELODIE, 32, note(72)));
    p = faire(p, duMorceau('scene.variation_melodie', 1, 2), dupliquerLaSection(p, 1));
    return faire(p, duMorceau('scene.variation_melodie', 2, 3));
  };
  const notes = (p: Projet, s: number): string =>
    (lu(p, MELODIE, variationJouee(p, MELODIE, s))[0] ?? [])
      .flatMap((x, k) => (/"pas.note":(\d+)/.test(x) ? [`${k}:${/"pas.note":(\d+)/.exec(x)?.[1]}`] : []))
      .join(' ');
  it('de une à deux mesures, chacune redit la sienne au lieu de lire celle d’une autre', () => {
    const p = trois();
    const q = faire(p, allongerLeBras(p, MELODIE, 32));
    expect([0, 1, 2].map((s) => notes(q, s))).toEqual(['0:63 16:63', '0:71 16:71', '0:72 16:72']);
  });
  it('trois motifs ne tiennent pas à huit mesures, deux oui ; et aucun n’en a plus', () => {
    const p = trois();
    expect(allongerLeBras(p, MELODIE, 128)).toBeNull();
    const quatre = faire(p, allongerLeBras(p, MELODIE, 64));
    expect([0, 1, 2].map((s) => notes(quatre, s))).toEqual([
      '0:63 16:63 32:63 48:63',
      '0:71 16:71 32:71 48:71',
      '0:72 16:72 32:72 48:72',
    ]);
    const sans = faire(p, { op: 'retirer_scene', rang: 2 });
    // Ce que jouait la section ôtée est encore écrit, à personne : comme dans COMPO, une mesure écrite se joue telle quelle.
    expect(notes(faire(sans, allongerLeBras(sans, MELODIE, 32)), 1)).toBe('0:71 16:72');
    const q = faire(sans, poser(MELODIE, 32, pasDe({})));
    const r = faire(q, allongerLeBras(q, MELODIE, 64));
    expect([0, 1].map((s) => notes(r, s))).toEqual(['0:63 16:63 32:63 48:63', '0:71 16:71 32:71 48:71']);
    const long = faire(q, allongerLeBras(q, MELODIE, 128));
    expect([0, 1].map((s) => variationJouee(long, MELODIE, s))).toEqual([0, 8]);
    expect(notes(long, 1)).toBe('0:71 16:71 32:71 48:71 64:71 80:71 96:71 112:71');
    expect([129, 256].map((n) => allongerLeBras(q, MELODIE, n))).toEqual([null, null]);
  });
  it('raccourcir n’efface rien : la mesure laissée revient telle quelle', () => {
    const p = faire(deux(), duBras(MELODIE, 'motif.longueur', 32), poser(MELODIE, 20, note(80)));
    const court = faire(p, allongerLeBras(p, MELODIE, 16));
    expect(notes(court, 0)).toBe('0:63');
    expect(notes(faire(court, allongerLeBras(court, MELODIE, 32)), 0)).toBe('0:63 20:80');
  });
});

// --- Arranger ------------------------------------------------------------------------------------------------------

/** Où est la section qui jouait, une fois ces messages reçus : « scene_deplacer » emmène la lecture. */
function suivre(scene: number, messages: ReturnType<Historique['tout']>): number {
  let s = scene;
  for (const m of messages) {
    if (m.type !== 'scene_deplacer') continue;
    if (s === m.de) s = m.vers;
    else if (m.de < s && s <= m.vers) s--;
    else if (m.vers <= s && s < m.de) s++;
  }
  return s;
}

describe('arranger', () => {
  it('cinq sections, relues dans le fichier comme on les a proposées ; le DROP est la section d’où elles viennent', () => {
    const h = new Hasard(5);
    for (let i = 0; i < 200; i++) {
      let p = morceau(h);
      for (let n = h.entier(5); n > 0; n--) p = faire(p, dupliquerLaSection(p, h.entier(sections(p).length)));
      for (const s of sections(p)) for (const t of p.places) if (h.chance(0.3)) p = faire(p, faireTaire(p, s, t));
      const s = h.entier(sections(p).length);
      const x = oreille.arranger(p, s);
      if (x === null) {
        expect(p.places.every((t) => entendu(p, s, t) === 'muet')).toBe(true);
        continue;
      }
      const q = lireProjet(ecrireProjet(faire(p, x.operation)));
      expect(lesSections(q).map(({ nom, mesures }) => [nom, mesures])).toEqual([
        ['INTRO', 8],
        ['BUILD', 8],
        ['DROP', 16],
        ['BREAK', 8],
        ['OUTRO', 8],
      ]);
      expect(x.sections.map(({ nom, mesures }) => [nom, mesures])).toEqual(
        lesSections(q).map(({ nom, mesures }) => [nom, mesures]),
      );
      for (const [k, { pistes }] of x.sections.entries()) {
        expect(pistes.length).toBeGreaterThan(0);
        for (const t of p.places) {
          // Le kit du BUILD a un motif à lui, où roulent des coups de plus (S827) : compose-oreille.test.ts le juge.
          if (typeof x.roulement !== 'string' && k === x.roulement.section && t === x.roulement.tranche) continue;
          expect(entendu(q, k, t)).toBe(pistes.includes(t) ? entendu(p, s, t) : 'muet');
        }
      }
      expect(x.rang).toBe(2);
      expect(x.retire).toEqual(sections(p).filter((k) => k !== s));
    }
  });

  it('qui entre, qui se tait', () => {
    const sortes = (p: Projet): string[] =>
      (oreille.arranger(p, 0)?.sections ?? []).map((s) =>
        s.pistes.map((t) => (['accords', 'basse', 'arpege', 'melodie', 'batterie'] satisfies Sorte[])[t]).join(' '),
      );
    const p = faire(projetNeuf(''), poser(MELODIE, 0, note(72)));
    expect(sortes(p)).toEqual([
      'accords arpege',
      'accords basse arpege melodie',
      'accords basse arpege melodie batterie',
      'accords melodie',
      'accords arpege batterie',
    ]);
    const seule = faire(p, ...[0, 1, 2, 3].map((t) => faireTaire(p, 0, t)));
    expect(sortes(seule)).toEqual(Array.from({ length: 5 }, () => 'batterie'));
  });

  it('le BREAK prend une autre suite d’accords, s’il y en a une', () => {
    const avecSuite = (p: Projet, rang: number, suite: number): Projet => {
      const scene = p.morceau.scenes[rang];
      if (scene === undefined) throw new Error('pas de scène');
      const reglages = { ...scene.reglages, 'scene.suite': suite };
      return faire(p, {
        op: 'remettre',
        noeuds: [{ chemin: ['morceau', 'scenes', rang, 'reglages'], valeur: reglages }],
      });
    };
    const suites = (p: Projet): unknown[] => {
      const q = faire(p, oreille.arranger(p, 0)?.operation);
      return sections(q).map((s) => q.morceau.scenes[s]?.reglages['scene.suite'] ?? 0);
    };
    expect(suites(deux())).toEqual([0, 0, 0, 0, 0]);
    expect(suites(avecSuite(deux(), 1, 3))).toEqual([0, 0, 0, 3, 0]);
    expect(suites(avecSuite(deux(), 0, 3))).toEqual([3, 3, 3, 0, 3]);
  });

  it('pris, défait, refait : la lecture suit la section qui jouait, et le moteur sait tout', () => {
    for (const s of [0, 1, 2, 3]) {
      let p = deux();
      p = faire(p, dupliquerLaSection(p, 1), dupliquerLaSection(p, 0));
      const h = new Historique(p);
      const moteur = new FauxMoteur('fil gardé').recevoir(h.tout());
      const pareil = (): void =>
        expect(moteur.etat()).toEqual(new FauxMoteur('fil gardé').recevoir(compiler(h.projet)).etat());
      const x = oreille.arranger(p, s);
      if (x === null) throw new Error('rien à arranger');
      const pris = h.faire(x.operation);
      moteur.recevoir(pris);
      pareil();
      expect(suivre(s, pris)).toBe(x.rang);
      const rendu = h.annuler();
      moteur.recevoir(rendu);
      pareil();
      expect(ecrireProjet(h.projet)).toBe(ecrireProjet(p));
      expect(suivre(x.rang, rendu)).toBe(s);
      const repris = h.retablir();
      moteur.recevoir(repris);
      pareil();
      expect(suivre(s, repris)).toBe(x.rang);
    }
  });
});
