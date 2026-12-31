// SAMPLE : ce qu'on fait du fichier que joue un bras (S712). Il a pris la place du premier oscillateur ; ses cases prennent donc
// la page du premier oscillateur, qui n'avait plus rien à régler. Ce qu'on en garde (START, END), comment il tourne (LOOP, FROM,
// SMOOTH), dans quel sens (WAY), à quelle hauteur, à quel niveau. Et, pour un fût qui joue un fichier, ses deux coupes.
//
// Puis comment il se lit (S751) : d'un trait, par grains, en table d'ondes ; et ses grains, sur deux pages.
//
// START, END et FROM se visent : sur la case, une demi-seconde du fichier fait toute la course d'un doigt, et le ruban la montre
// de près ; sur le ruban, on les prend et on les emmène d'un bout à l'autre.
import { reglage, type IdReglage } from '../../../gen/registre';
import {
  joueUnSample,
  sampleDeLaPiste,
  valeurDe,
  valeurParmi,
  type Adresse,
  type Projet,
  type SampleDePiste,
} from '../../../modele';
import { sonDuSample } from '../../etat/serre.svelte';
import { SAMPLE as T } from '../../textes/bras-sample';
import { bornesDe, finDe, glisser, msDe, PREMIERE } from '../fichiers/decoupe';
import { choisie, enDecoupe, laDecoupe, leCadre } from './decoupe.svelte';
import { niveauDeLOsc } from './instrument';
import { montrer, motDuChoix, regler, remettre, type Montre } from './montre';
import {
  DE_PRES,
  enSecondes,
  leRubanDuSample,
  matiereDeLaDecoupe,
  matiereDuFut,
  matiereDuSample,
  type Coupes,
  type Matiere,
} from './ruban';

/** Ce fût joue-t-il un fichier ? */
export const futJoueUnSample = (p: Projet, tranche: number, fut: number): boolean => {
  const f = p.pistes[tranche]?.futs[fut];
  return f?.echantillon !== undefined && joueUnSample(f.reglages);
};
/** Le chemin d'un doigt pour toute la course, sur une case (case.ts). */
const COURSE = 90;
/** Les deux coupes ne se touchent pas : il en reste toujours de quoi faire un bruit. En secondes, et en part au plus. */
const [RESTE_S, RESTE] = [0.01, 0.01];
const resteDe = (m: Matiere): number => Math.min(RESTE_S / m.secondes, RESTE);

/** Une coupe : elle se dit en secondes, se vise de près, et celle d'en face l'arrête. */
function coupe(m: Matiere, base: Montre, enGrand: Montre['dessin'], borner: (place: number) => number): Montre {
  return {
    ...base,
    dit: `${enSecondes(m.secondes * base.place)}S`,
    enGrand,
    course: Math.max(COURSE, (COURSE * m.secondes) / DE_PRES),
    ecrire: (v, depart) => base.ecrire(v === depart?.place ? v : borner(v), depart),
  };
}

// --- Un instrument --------------------------------------------------------------------------------------

/** Les rangs de « sample.boucle ». */
const [TELLE, UNE_FOIS, TOURNE, REBONDIT] = [0, 1, 2, 3];
function coupesDuSample(p: Projet, tranche: number): { readonly matiere: Matiere; readonly coupes: Coupes } | null {
  const s = sampleDeLaPiste(p, tranche);
  if (s === undefined) return null;
  const x = (id: IdReglage): number => valeurDe(p, { tranche, rang: 0, id });
  const boucle = x('sample.boucle');
  const debut = x('sample.debut');
  const lecture = laLectureDe(p, tranche);
  if (lecture !== D_UN_TRAIT) return enNuage(s, x, debut, lecture);
  return {
    matiere: matiereDuSample(s),
    coupes: {
      debut,
      fin: x('sample.fin'),
      sens: x('sample.sens'),
      niveau: x('osc1.actif') === 0 ? 0 : x('melange.osc1'),
      retour: boucle >= TOURNE ? Math.max(x('sample.retour'), debut) : null,
      rebond: boucle === REBONDIT,
    },
  };
}

/** En nuage, le ruban marque où naissent les grains ; en table d'ondes, quel cycle on entend. */
function enNuage(s: SampleDePiste, x: (id: IdReglage) => number, debut: number, lecture: number) {
  const grains = lecture === PAR_GRAINS;
  const [de, a] = grains ? [debut, x('sample.fin')] : [0, 100];
  return {
    matiere: matiereDuSample(s),
    coupes: {
      debut: de,
      fin: a,
      sens: x('sample.sens'),
      niveau: x('osc1.actif') === 0 ? 0 : x('melange.osc1'),
      retour: null,
      rebond: false,
      autres: [de + ((a - de) * x('nuage.place')) / 100],
    },
  };
}

/** Quatre pages : ce qu'on en garde ; ce qui l'accorde et l'élargit ; comment il se lit, et ses grains. */
export const PAGES_DU_SAMPLE = 4;
/** Les pages d'avant celles des grains, et la case que mène alors le ruban. */
export const AVANT_LES_GRAINS = 2;
export const PLACE_DES_GRAINS = 'nuage.place@0';
/** Les rangs de « nuage.lecture ». */
const [D_UN_TRAIT, PAR_GRAINS, EN_TABLE] = [0, 1, 2];
function casesDesGrains(
  p: Projet,
  tranche: number,
  page: number,
  dessin: Montre['dessin'],
): readonly (Montre | null)[] {
  const x = (id: IdReglage): number => valeurDe(p, { tranche, rang: 0, id });
  const lecture = laLectureDe(p, tranche);
  const grains = lecture === PAR_GRAINS;
  const une = (id: IdReglage, nom: string, vain = !grains): Montre =>
    montrer(p, { tranche, rang: 0, id }, { nom, vain, dessin });
  if (page === 0)
    return [
      laLecture(p, tranche, une('nuage.lecture', T.lecture, false)),
      une('nuage.taille', T.taille),
      une('nuage.densite', T.densite, !grains || x('nuage.tempo') !== 0),
      une('nuage.place', T.place, lecture === D_UN_TRAIT),
      une('nuage.vitesse', T.vitesse, !grains || x('nuage.gel') !== 0),
      une('nuage.gel', T.gel),
      une('nuage.ecart_place', T.ecartPlace),
      une('nuage.tempo', T.tempo),
    ];
  return [
    une('nuage.ecart_hauteur', T.ecartHauteur),
    une('nuage.ecart_pan', T.ecartPan),
    une('nuage.ecart_niveau', T.ecartNiveau),
    une('nuage.forme', T.forme),
    { ...une('nuage.intervalle', T.intervalle), dit: T.intervalles[x('nuage.intervalle')] ?? '' },
    une('nuage.part', T.part, !grains || x('nuage.intervalle') === 0),
    une('nuage.envers', T.envers),
    une('nuage.couches', T.couches),
  ];
}
/** Ce fichier est-il fait de cycles ? D'un autre, WAVES ne se propose pas : il se jouerait d'un trait. */
const faitDeCycles = (p: Projet, tranche: number): boolean => {
  const s = sampleDeLaPiste(p, tranche);
  return s !== undefined && sonDuSample(s)?.table === true;
};
/** Comment il se lit vraiment. */
function laLectureDe(p: Projet, tranche: number): number {
  const v = valeurDe(p, { tranche, rang: 0, id: 'nuage.lecture' });
  return v === EN_TABLE && !faitDeCycles(p, tranche) ? D_UN_TRAIT : v;
}
function laLecture(p: Projet, tranche: number, base: Montre): Montre {
  const combien = faitDeCycles(p, tranche) ? 3 : 2;
  const place = laLectureDe(p, tranche);
  return {
    ...base,
    choix: combien,
    place,
    dit: T.lectures[place] ?? '',
    ecrire(vers, depart) {
      if (vers === depart?.place) return remettre(p, depart.projet, [base.adresse]);
      const w = Math.min(Math.max(Math.round(vers), 0), combien - 1);
      return w === place ? null : regler(base.adresse, w);
    },
  };
}
export function casesDuSample(p: Projet, tranche: number, page: number): readonly (Montre | null)[] {
  if (laDecoupe(p, tranche) !== null) return casesDeLaDecoupe(p, tranche, page);
  const la = coupesDuSample(p, tranche);
  if (la === null) return [];
  const { matiere: m, coupes: c } = la;
  const a = (id: IdReglage): Adresse => ({ tranche, rang: 0, id });
  const ruban = (molette: number, autour?: (c: Coupes) => number): Montre['dessin'] =>
    leRubanDuSample(tranche, 'sample', molette, (q) => coupesDuSample(q, tranche), autour);
  const une = (id: IdReglage, nom: string, molette = -1, vain = false): Montre =>
    montrer(p, a(id), { nom, vain, dessin: ruban(molette) });
  if (page >= AVANT_LES_GRAINS) return casesDesGrains(p, tranche, page - AVANT_LES_GRAINS, ruban(-1));
  if (page > 0)
    return [
      une('osc1.fin', T.fin),
      une('sample.suivi', T.touches),
      une('osc1.unisson', T.unisson),
      une('osc1.ecart', T.ecart, -1, valeurDe(p, a('osc1.unisson')) <= 1),
    ];
  const reste = resteDe(m);
  // En table d'ondes, ses cycles se lisent tous, et dans leur sens.
  const cycles = laLectureDe(p, tranche) === EN_TABLE;
  const [debut, fin] = [une('sample.debut', T.debut, 0, cycles), une('sample.fin', T.bout, 1, cycles)];
  const tourne = c.retour !== null;
  return [
    coupe(
      m,
      debut,
      ruban(0, (x) => x.debut),
      (v) => Math.min(v, fin.place - reste),
    ),
    coupe(
      m,
      fin,
      ruban(1, (x) => x.fin),
      (v) => Math.max(v, debut.place + reste),
    ),
    laBoucle(p, m, une('sample.boucle', T.boucle)),
    leRetour(
      p,
      m,
      une('sample.retour', T.retour, -1, !tourne),
      ruban(-1, (x) => x.retour ?? 0),
      debut.place,
      fin.place - reste,
    ),
    une('sample.sens', T.sens, 2, cycles),
    une('osc1.demi_tons', T.hauteur),
    { ...niveauDeLOsc(p, tranche, 1), nom: T.niveau, dessin: ruban(3) },
    une('sample.fondu', T.fondu, -1, !tourne || c.rebond),
  ];
}

// --- Une découpe ----------------------------------------------------------------------------------------

function coupesDeLaDecoupe(p: Projet, tranche: number): { readonly matiere: Matiere; readonly coupes: Coupes } | null {
  const d = laDecoupe(p, tranche);
  if (d === null) return null;
  const i = choisie.de(tranche, d);
  const part = (trames: number): number => (100 * trames) / d.trames;
  const x = (id: IdReglage): number => valeurDe(p, { tranche, rang: 0, id });
  return {
    matiere: matiereDeLaDecoupe(d),
    coupes: {
      debut: part(d.coupes[i] ?? 0),
      fin: part(finDe(d, i)),
      sens: x('sample.sens'),
      niveau: x('osc1.actif') === 0 ? 0 : x('melange.osc1'),
      retour: null,
      rebond: false,
      autres: d.coupes.flatMap((c, k) => (k === 0 || k === i || k === i + 1 ? [] : [part(c)])),
    },
  };
}
/** SLICE choisit une tranche, CUT emmène la coupe où elle commence ; le reste est au son entier. */
function casesDeLaDecoupe(p: Projet, tranche: number, page: number): readonly (Montre | null)[] {
  const d = laDecoupe(p, tranche);
  if (d === null) return [];
  const a = (id: IdReglage): Adresse => ({ tranche, rang: 0, id });
  const ruban = (molette: number, autour?: (c: Coupes) => number): Montre['dessin'] =>
    leRubanDuSample(tranche, 'decoupe', molette, (q) => coupesDeLaDecoupe(q, tranche), autour);
  const une = (id: IdReglage, nom: string, molette = -1, vain = false): Montre =>
    montrer(p, a(id), { nom, vain, dessin: ruban(molette) });
  if (page >= AVANT_LES_GRAINS) return casesDesGrains(p, tranche, page - AVANT_LES_GRAINS, ruban(-1));
  if (page > 0)
    return [
      une('osc1.fin', T.fin),
      une('osc1.unisson', T.unisson),
      une('osc1.ecart', T.ecart, -1, valeurDe(p, a('osc1.unisson')) <= 1),
    ];
  const [i, n] = [choisie.de(tranche, d), d.coupes.length];
  // Ce que ces deux cases écrivent n'est pas un réglage : cette adresse ne se verrouille pas et aucun LFO ne la mène.
  const commun = { adresse: a('osc1.actif'), centre: 0, projet: p } as const;
  const [bas, haut] = bornesDe(d, i);
  const secondes = msDe(d.trames) / 1000;
  return [
    {
      ...commun,
      id: 'tranche',
      nom: T.tranche,
      choix: n,
      place: i,
      dit: `${i + 1}/${n}`,
      vain: n < 2,
      dessin: ruban(1),
      ecrire(vers) {
        choisie.prendre(tranche, Math.round(vers));
        return null;
      },
    },
    {
      ...commun,
      id: COUPE,
      nom: T.coupe,
      choix: null,
      place: (d.coupes[i] ?? 0) / d.trames,
      dit: `${enSecondes(msDe(d.coupes[i] ?? 0) / 1000)}S`,
      vain: i === 0 || haut < bas,
      dessin: ruban(0),
      enGrand: ruban(0, (c) => c.debut),
      course: Math.max(COURSE, (COURSE * secondes) / DE_PRES),
      lourd: true,
      rang: i,
      ecrire(vers, depart) {
        // Toujours depuis la photo : la coupe et ses pas vont et reviennent sans rien perdre.
        const q = depart?.projet ?? p;
        const [de, rang] = [laDecoupe(q, tranche), depart?.rang ?? i];
        const pas = q.pistes[tranche]?.pas;
        if (de === null || pas === undefined) return null;
        const r = glisser(de, pas, rang, vers * de.trames, leCadre(q, tranche));
        return r.d.coupes[rang] === d.coupes[rang] ? null : enDecoupe(p, tranche, r);
      },
    },
    une('sample.sens', T.sens, 2),
    { ...niveauDeLOsc(p, tranche, 1), nom: T.niveau, dessin: ruban(3) },
  ];
}
/** Le nom de la case CUT. */
export const COUPE = 'coupe';

/** ONCE, LOOP, BOUNCE ; un son du Lab qui a sa boucle à lui la garde d'abord : OWN. */
function laBoucle(p: Projet, m: Matiere, base: Montre): Montre {
  const rangs = m.tourne ? [TELLE, UNE_FOIS, TOURNE, REBONDIT] : [TELLE, TOURNE, REBONDIT];
  const v = valeurDe(p, base.adresse);
  const place = Math.max(rangs.indexOf(!m.tourne && v === UNE_FOIS ? TELLE : v), 0);
  const { choix } = reglage('sample.boucle');
  const nom = (rang: number): string =>
    rang === TELLE ? (m.tourne ? T.sienne : T.uneFois) : motDuChoix(choix[rang] ?? '');
  return {
    ...base,
    choix: rangs.length,
    place,
    dit: nom(rangs[place] ?? TELLE),
    ecrire(vers, depart) {
      if (vers === depart?.place) return remettre(p, depart.projet, [base.adresse]);
      const w = rangs[Math.min(Math.max(Math.round(vers), 0), rangs.length - 1)] ?? TELLE;
      return w === v || (w === TELLE && place === 0) ? null : regler(base.adresse, w);
    },
  };
}
/** FROM ne passe pas avant START : au repos, il le suit. */
function leRetour(p: Projet, m: Matiere, base: Montre, enGrand: Montre['dessin'], bas: number, haut: number): Montre {
  const place = Math.min(Math.max(base.place, bas), 1);
  const c = coupe(m, { ...base, place }, enGrand, (v) => Math.max(Math.min(v, haut), bas));
  return {
    ...c,
    ecrire: (v, depart) => (v === depart?.place ? remettre(p, depart.projet, [base.adresse]) : c.ecrire(v, depart)),
  };
}
/** La note où on l'entend tel quel ; null : on ne sait pas. */
export const saNote = (p: Projet, tranche: number): number | null => {
  const d = laDecoupe(p, tranche);
  if (d !== null) return PREMIERE + choisie.de(tranche, d);
  const s = sampleDeLaPiste(p, tranche);
  const racine = s === undefined ? null : matiereDuSample(s).racine;
  return racine === null ? null : Math.min(Math.max(Math.round(racine), 0), 127);
};

// --- Un fût -----------------------------------------------------------------------------------------------

function coupesDuFut(
  p: Projet,
  tranche: number,
  fut: number,
): { readonly matiere: Matiere; readonly coupes: Coupes } | null {
  const f = p.pistes[tranche]?.futs[fut];
  if (f?.echantillon === undefined) return null;
  const x = (id: IdReglage): number => valeurParmi(f.reglages, reglage(id));
  return {
    matiere: matiereDuFut(f.echantillon),
    coupes: {
      debut: x('fut_echantillon.debut'),
      fin: x('fut_echantillon.fin'),
      sens: x('fut_echantillon.sens'),
      niveau: x('fut_echantillon.niveau'),
      retour: null,
      rebond: false,
    },
  };
}
/** START, END, WAY, LEVEL du fichier que joue ce fût ; vide : il n'en joue pas. */
export function casesDesCoupes(p: Projet, tranche: number, fut: number): readonly Montre[] {
  const la = coupesDuFut(p, tranche, fut);
  if (la === null || !futJoueUnSample(p, tranche, fut)) return [];
  const m = la.matiere;
  const ruban = (molette: number, autour?: (c: Coupes) => number): Montre['dessin'] =>
    leRubanDuSample(tranche, `fut ${fut}`, molette, (q) => coupesDuFut(q, tranche, fut), autour);
  const une = (nom: 'debut' | 'fin' | 'sens' | 'niveau', dit: string, molette: number): Montre =>
    montrer(p, { tranche, rang: fut, id: `fut_echantillon.${nom}` }, { nom: dit, dessin: ruban(molette) });
  const reste = resteDe(m);
  const [debut, fin] = [une('debut', T.debut, 0), une('fin', T.bout, 1)];
  return [
    coupe(
      m,
      debut,
      ruban(0, (x) => x.debut),
      (v) => Math.min(v, fin.place - reste),
    ),
    coupe(
      m,
      fin,
      ruban(1, (x) => x.fin),
      (v) => Math.max(v, debut.place + reste),
    ),
    une('sens', T.sens, 2),
    une('niveau', T.niveau, 3),
  ];
}
