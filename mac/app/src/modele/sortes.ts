// Changer une piste de type (S512) : où elle va, ce que deviennent ses pas, et ce qu'elle laisse derrière elle pour le
// retrouver. Des fonctions pures ; l'opération (« changer_sorte ») est dans operations.ts.
//
// Entre deux instruments, les pas ne bougent pas : chacun a sa place dans tous les types (la note d'une mélodie, le degré
// d'une basse), et le type est ce que dit le motif (MOTIFS). Entre un instrument et un kit, les pas deviennent des frappes,
// ou l'inverse : leur place, leur force, leur chance, leurs coups, leur élan, leur avance. Variation par variation, et
// seulement là où rien n'attend de l'autre côté.
//
// Ce qu'une piste avait dans un type l'y attend (« gardes ») : son son, ses effets, ses envois, ses fûts ou ses pas. Ce
// qui se referait tout seul n'y est pas : ni un rythme recopié, ni un type où l'on n'a fait que passer (operations.ts).
import { NOMBRES, reglage, type IdReglage } from '../gen/registre';
import { gammeDuMorceau, noteDuDegre, type Gamme } from './oreille/gamme';
import { aUnePiste, sorteDe, tranchePour } from './pistes';
import {
  etages,
  BATTERIE,
  emplacementVise,
  estUnKit,
  MOTIFS,
  PAS_VIDE,
  pisteNeuve,
  reglagesDUnKit,
  reglageVise,
  SON_VIDE,
  SORTES,
  valeurParmi,
  VIDE,
  type Fut,
  type GardeDeSorte,
  type Gardes,
  type Json,
  type Pas,
  type Piste,
  type Projet,
  type Reglages,
  type Sorte,
} from './projet';
import { PAS_PAR_VARIATION, VARIATIONS_PAR_PISTE } from './variations';

type Mutable<T> = { -readonly [C in keyof T]: T[C] };

/** Ce qui, dans le motif d'une piste, en fait le type ; le reste (sa longueur, son swing, son octave) est à tous. */
const DU_TYPE: readonly IdReglage[] = ['motif.sens', 'motif.suit'];
/** Ce que charger un son change à la tranche (chargerSon). */
export const ENVOIS: readonly IdReglage[] = ['tranche.envoi_echo', 'tranche.envoi_reverbe'];
/** Ce que « ds » dit d'un son que la console seule joue : sur la piste du .sds, ou sur sa batterie. */
export const DE_LA_CONSOLE = ['patch', 'canal', 'sortie', 'son', 'modele', 'echo', 'volume', 'envoi'];

const garnir = (paires: readonly (readonly [string, Json])[]): Reglages =>
  paires.length === 0 ? VIDE : Object.fromEntries(paires);
const parmi = (v: Reglages, cles: readonly string[]): Reglages =>
  garnir(Object.entries(v).filter(([c]) => cles.includes(c)));
export const sansCles = (v: Reglages, cles: readonly string[]): Reglages =>
  garnir(Object.entries(v).filter(([c]) => !cles.includes(c)));

// --- Où elle va -----------------------------------------------------------------------------------

/** Une autre piste était la batterie, et les scènes disent encore lesquels de ses fûts jouent : sa tranche l'attend. Celle
 * qui y viendrait à sa place les effacerait. */
const attendSaBatterie = (p: Projet, tranche: number): boolean =>
  p.pistes.some((x, t) => t !== tranche && x.gardes?.batterie?.adresse === BATTERIE) &&
  p.morceau.scenes.some((s) => Object.keys(s.reglages).some((id) => id.startsWith('scene.fut')));

/**
 * La tranche où sera cette piste une fois de ce type : la sienne, presque toujours. La batterie a une tranche à elle, qui
 * ne peut pas être un instrument : une piste qui la quitte en prend une autre, et un instrument qui devient un kit la prend
 * si elle est libre et n'attend personne. Sa place à l'écran ne change jamais. null : elle ne peut pas le devenir (c'est la
 * batterie, et les huit pistes sont prises), ou il n'y a pas de piste.
 */
export function trancheEnSorte(p: Projet, tranche: number, sorte: Sorte): number | null {
  const piste = p.pistes[tranche];
  if (piste === undefined) return null;
  if (sorteDe(p, tranche) === sorte) return tranche;
  const libre = (t: number): boolean => t === tranche || !aUnePiste(p, t);
  const ou = (s: Sorte): number | undefined => piste.gardes?.[s]?.adresse;
  if (sorte === 'batterie') {
    const la = ou(sorte);
    if (la !== undefined && libre(la)) return la;
    return aUnePiste(p, BATTERIE) || attendSaBatterie(p, tranche) ? tranche : BATTERIE;
  }
  if (tranche !== BATTERIE) return tranche;
  // Celle où elle était dans ce type, ou dans un autre ; sinon, la première libre.
  const siennes = [ou(sorte), ...SORTES.map(ou)];
  return siennes.find((t) => t !== undefined && t !== BATTERIE && libre(t)) ?? tranchePour(p, sorte);
}

/** Cette piste peut-elle devenir de ce type ? Toujours, sauf la batterie quand les huit pistes sont prises. */
export const peutDevenir = (p: Projet, tranche: number, sorte: Sorte): boolean =>
  trancheEnSorte(p, tranche, sorte) !== null;

// --- D'un pas à une frappe, et retour -------------------------------------------------------------

/** Ce qu'un pas et une frappe ont en commun. */
const COMMUNS = ['velocite', 'chance', 'roulement', 'elan', 'decalage'] as const;
const ACTIFS = [reglage('pas.actif'), reglage('frappe.actif')] as const;
const actif = (x: Pas): boolean => ACTIFS.some((r) => valeurParmi(x.reglages, r) !== 0);
const estVide = (x: Pas): boolean =>
  x === PAS_VIDE ||
  (x.autres === undefined && Object.keys(x.reglages).length === 0 && Object.keys(x.verrous).length === 0);

/** Ce verrou tient-il quand cette chaîne d'effets devient celle-là ? Pas s'il vise un effet qu'un autre a remplacé. */
type Tient = (cible: string) => boolean;
const memeEffet =
  (avant: Piste['effets'], apres: Piste['effets']): Tient =>
  (cible) => {
    const rang = emplacementVise(cible, avant) ?? emplacementVise(cible, apres);
    return rang === null || avant[rang]?.sorte === apres[rang]?.sorte;
  };
/** Et quand la piste devient un kit, ou cesse de l'être : ce qu'il vise y est encore. */
const encoreVise =
  (kit: boolean, tranche: number, avant: Piste['effets'], apres: Piste['effets']): Tient =>
  (cible) =>
    memeEffet(avant, apres)(cible) && reglageVise(cible, tranche, 'verrou', kit) !== null;

function avecCeuxQuiTiennent(x: Pas, tient: Tient): Pas {
  const verrous = Object.entries(x.verrous);
  return verrous.every(([c]) => tient(c)) ? x : { ...x, verrous: garnir(verrous.filter(([c]) => tient(c))) };
}

const traduire = (x: Pas, de: 'pas' | 'frappe', vers: 'pas' | 'frappe', tient: Tient): Pas => ({
  reglages: garnir([
    [`${vers}.actif`, 1],
    ...COMMUNS.flatMap((c): [string, Json][] => {
      const v = x.reglages[`${de}.${c}`];
      return v === undefined ? [] : [[`${vers}.${c}`, v]];
    }),
  ]),
  verrous: garnir(Object.entries(x.verrous).filter(([c]) => tient(c))),
});

const [KICK, CAISSE, CHARLEY, OUVERT, CLAP, TOM, PERC, RIDE] = [0, 1, 2, 3, 4, 5, 6, 7] as const;
/** Le fût que joue un pas : le kick à la blanche, la caisse à la noire d'après, le charley entre deux, la perc ailleurs.
 * Chaque pas en a un seul : ensemble, ils refont son rythme. */
const futDuPas = (k: number): number => (k % 8 === 0 ? KICK : k % 4 === 0 ? CAISSE : k % 4 === 2 ? CHARLEY : PERC);
/** Le fût dont un instrument prend le rythme : le premier qui joue, de celui qui chante le plus à celui qui bat la mesure. */
const CHANTENT = [PERC, TOM, CAISSE, KICK, CLAP, RIDE, OUVERT, CHARLEY] as const;

const DEBUTS = Array.from({ length: VARIATIONS_PAR_PISTE }, (_, v) => v * PAS_PAR_VARIATION);
const variation = (pas: readonly Pas[], debut: number): readonly Pas[] =>
  Array.from({ length: PAS_PAR_VARIATION }, (_, i) => pas[debut + i] ?? PAS_VIDE);
/** Soixante-quatre pas, une variation après l'autre. */
const parVariation = (une: (debut: number, v: number) => readonly Pas[]): readonly Pas[] => DEBUTS.flatMap(une);
/** Soixante-quatre, même d'aucun. */
const tous = (pas: readonly Pas[]): readonly Pas[] =>
  pas.length === NOMBRES.pas ? pas : parVariation((debut) => variation(pas, debut));
/** Aucun plutôt que soixante-quatre vides. */
const rienSiVides = (pas: readonly Pas[]): readonly Pas[] => (pas.every(estVide) ? [] : pas);

/** Ce que ces pas font jouer à ce fût. */
const enFrappes = (pas: readonly Pas[], f: number, debut: number, tient: Tient): readonly Pas[] =>
  variation(pas, debut).map((x, i) =>
    actif(x) && futDuPas(debut + i) === f ? traduire(x, 'pas', 'frappe', tient) : PAS_VIDE,
  );
/** Les pas que font ces fûts : le rythme d'un seul. */
function enPas(futs: readonly Fut[], debut: number, tient: Tient): readonly Pas[] {
  const f = CHANTENT.find((x) => variation(futs[x]?.frappes ?? [], debut).some(actif));
  const frappes = f === undefined ? [] : (futs[f]?.frappes ?? []);
  return variation(frappes, debut).map((x) => (actif(x) ? traduire(x, 'frappe', 'pas', tient) : PAS_VIDE));
}

/** « neufs », et là où ils n'ont rien, ce qui y était : un pas sans note peut n'avoir que des verrous. */
const parDessus = (la: readonly Pas[], neufs: readonly Pas[], debut: number): readonly Pas[] =>
  neufs.map((x, i) => (estVide(x) ? (la[debut + i] ?? PAS_VIDE) : x));
const jouent = (futs: readonly Fut[], debut: number): boolean =>
  futs.some((f) => variation(f.frappes, debut).some(actif));

/** Ces fûts, où chaque variation qui ne joue rien prend le rythme de ces pas ; sauf celles qu'on a laissées vides. */
const avecLesPas = (
  futs: readonly Fut[],
  pas: readonly Pas[],
  tient: Tient,
  vides: readonly number[],
): readonly Fut[] =>
  futs.map((fut, f) => ({
    ...fut,
    frappes: parVariation((debut, v) =>
      jouent(futs, debut) || vides.includes(v)
        ? variation(fut.frappes, debut)
        : parDessus(fut.frappes, enFrappes(pas, f, debut, tient), debut),
    ),
  }));
/** Ces pas, où chaque variation qui ne joue rien prend le rythme de ces fûts ; de même. */
const avecLesFuts = (
  pas: readonly Pas[],
  futs: readonly Fut[],
  tient: Tient,
  vides: readonly number[],
): readonly Pas[] =>
  parVariation((debut, v) =>
    variation(pas, debut).some(actif) || vides.includes(v)
      ? variation(pas, debut)
      : parDessus(pas, enPas(futs, debut, tient), debut),
  );
/** Les variations où l'un ne joue rien, et l'autre si. */
const vides = (lui: (debut: number) => boolean, autre: (debut: number) => boolean): readonly number[] =>
  DEBUTS.flatMap((debut, v) => (!lui(debut) && autre(debut) ? [v] : []));

const memesReglages = (a: Reglages, b: Reglages): boolean => {
  const cles = Object.keys(a);
  return cles.length === Object.keys(b).length && cles.every((c) => a[c] === b[c]);
};
const memes = (a: readonly Pas[], b: readonly Pas[]): boolean =>
  a.every((x, i) => {
    const y = b[i] ?? PAS_VIDE;
    return x.autres === y.autres && memesReglages(x.reglages, y.reglages) && memesReglages(x.verrous, y.verrous);
  });

/** Ces fûts, sans les variations que ces pas referaient : elles ne se gardent pas. */
function sansLesPas(futs: readonly Fut[], pas: readonly Pas[], tient: Tient): readonly Fut[] {
  const refaites = DEBUTS.filter(
    (debut) =>
      jouent(futs, debut) &&
      futs.every((fut, f) => memes(variation(fut.frappes, debut), enFrappes(pas, f, debut, tient))),
  );
  if (refaites.length === 0) return futs;
  const sans = (frappes: readonly Pas[]): readonly Pas[] =>
    parVariation((debut) => variation(refaites.includes(debut) ? [] : frappes, debut));
  return futs.map((fut) => ({ ...fut, frappes: sans(fut.frappes) }));
}
/** Ces pas, sans les variations que ces fûts referaient ; aucun s'il n'en reste rien. */
const sansLesFuts = (pas: readonly Pas[], futs: readonly Fut[], tient: Tient): readonly Pas[] =>
  rienSiVides(
    parVariation((debut) => {
      const siens = variation(pas, debut);
      return siens.some(actif) && memes(siens, enPas(futs, debut, tient)) ? variation([], debut) : siens;
    }),
  );

// --- Les notes d'une mélodie ----------------------------------------------------------------------

/** La ligne d'un rythme qui devient une mélodie, en degrés depuis la tonique du morceau, une note par croche. */
const CONTOUR = [0, 2, 4, 2, 5, 4, 7, 4] as const;
const duContour = (g: Gamme, k: number): number => noteDuDegre(g, CONTOUR[(k >> 1) % CONTOUR.length] ?? 0);
const NOTE = reglage('pas.note');
const sansNote = (x: Pas): boolean => actif(x) && x.reglages[NOTE.id] === undefined;

/** Un pas qui n'a jamais dit sa note suit le contour ; « c3 » : ceux qui jouaient C3, que rien n'écrit. */
const avecDesNotes = (pas: readonly Pas[], g: Gamme, c3: readonly number[]): readonly Pas[] =>
  pas.map((x, k) => {
    const n = duContour(g, k);
    if (!sansNote(x) || c3.includes(k) || n === NOTE.defaut) return x;
    return { ...x, reglages: { ...x.reglages, [NOTE.id]: n } };
  });
/** Ces pas, sans les notes que le contour leur redonnerait. */
const sansLeContour = (pas: readonly Pas[], g: Gamme): readonly Pas[] =>
  pas.map((x, k) =>
    actif(x) && x.reglages[NOTE.id] === duContour(g, k) ? { ...x, reglages: sansCles(x.reglages, [NOTE.id]) } : x,
  );
const lesC3 = (pas: readonly Pas[], g: Gamme): readonly number[] =>
  pas.flatMap((x, k) => (sansNote(x) && duContour(g, k) !== NOTE.defaut ? [k] : []));

// --- Ce qu'elle laisse, ce qu'elle retrouve -------------------------------------------------------

/** Les verrous que ces pas avaient et n'ont plus ; aucun s'il n'en manque pas. */
const perdus = (avant: readonly Pas[], apres: readonly Pas[]): readonly Pas[] =>
  rienSiVides(
    avant.map((x, k): Pas => {
      const partis = Object.entries(x.verrous).filter(([c]) => apres[k]?.verrous[c] === undefined);
      if (partis.length === 0) return PAS_VIDE;
      return { reglages: actif(x) ? { 'pas.actif': 1 } : VIDE, verrous: garnir(partis) };
    }),
  );
/** Ces pas, avec les verrous qu'ils avaient perdus. Un pas effacé, ou posé depuis, n'en veut plus. */
const avecLesPerdus = (pas: readonly Pas[], partis: readonly Pas[]): readonly Pas[] =>
  partis.length === 0
    ? pas
    : pas.map((x, k) => {
        const y = partis[k] ?? PAS_VIDE;
        return estVide(y) || actif(x) !== actif(y) ? x : { ...x, verrous: { ...y.verrous, ...x.verrous } };
      });

/** Cette piste, sans ce qu'elle a laissé ailleurs. */
export const sansGardes = (piste: Piste, ...ni: readonly ('synthe' | 'imprime')[]): Piste =>
  Object.fromEntries(
    Object.entries(piste).filter(([cle]) => cle !== 'gardes' && !(ni as readonly string[]).includes(cle)),
  ) as unknown as Piste;

const avecGarde = (g: Gardes, sorte: Sorte, garde: GardeDeSorte | null): Gardes => {
  const reste = Object.fromEntries(Object.entries(g).filter(([s]) => s !== sorte)) as Gardes;
  return garde === null ? reste : { ...reste, [sorte]: garde };
};

/** Le type d'instrument que ce kit était : sa garde porte ses pas, ou dit qu'il n'en avait pas ; null : aucun. */
const quiPorteLesPas = (g: Gardes): Sorte | null =>
  SORTES.find((s) => s !== 'batterie' && (g[s]?.pas.length ?? 0) + (g[s]?.vides.length ?? 0) > 0) ?? null;

/** Les pas d'instrument d'une piste, là où ils sont : les siens, ou ceux qu'un kit a laissés ; et leur type. */
function sesPas(piste: Piste, de: Sorte): { readonly porteur: Sorte | null; readonly pas: readonly Pas[] } {
  if (de !== 'batterie') return { porteur: de, pas: piste.pas };
  const porteur = quiPorteLesPas(piste.gardes ?? {});
  return { porteur, pas: porteur === null ? [] : (piste.gardes?.[porteur]?.pas ?? []) };
}

/** La piste d'après, dont la garde du type quitté dit ce que ses pas ont perdu. À redire une fois un son chargé : il
 * emporte les verrous des effets qu'il remplace. */
export function noterLesPerdus(avant: Piste, de: Sorte, apres: Piste): Piste {
  // Un kit : les pas attendent, entiers.
  if (apres.futs.length > 0) return apres;
  const { porteur, pas } = sesPas(avant, de);
  const garde = porteur === null ? undefined : apres.gardes?.[porteur];
  if (porteur === null || garde === undefined) return apres;
  const verrous = perdus(pas, apres.pas);
  if (verrous.length === 0 && garde.verrous.length === 0) return apres;
  return { ...apres, gardes: avecGarde(apres.gardes ?? {}, porteur, { ...garde, verrous }) };
}

/**
 * Cette piste dans un autre type. Son nom, sa teinte, son volume et le reste de son motif ne bougent pas. Un type où elle
 * n'est jamais allée : un instrument garde le son et les effets de l'instrument d'avant, un kit a ceux du kit de départ.
 * @param vers la tranche que dit trancheEnSorte
 * @param garder ce qu'elle a dans le type qu'elle quitte
 */
export function enSorte(p: Projet, tranche: number, vers: number, sorte: Sorte, garder: boolean): Piste {
  const piste = p.pistes[tranche];
  const de = sorteDe(p, tranche);
  if (piste === undefined || de === null) throw new RangeError(`no track on channel ${tranche}`);
  const [kitAvant, kit] = [estUnKit(tranche, piste), sorte === 'batterie'];
  const gamme = gammeDuMorceau(p);
  const avant = piste.gardes ?? {};
  const garde = avant[sorte];
  const effets = garde?.effets ?? piste.effets;
  // Un kit n'a pas de synthé ; d'un instrument à l'autre, il suit comme le son et les effets.
  const synthe = kit ? undefined : garde === undefined ? piste.synthe : garde.synthe;
  // Son impression est celle du type qu'elle quitte : elle l'y attend.
  const imprime = kit ? undefined : garde?.imprime;
  const [chaineAvant, chaine] = [etages(piste), etages({ effets, ...(synthe && { synthe }) })];

  const { porteur, pas: ecrits } = sesPas(piste, de);
  const siens = de === 'melodie' ? sansLeContour(ecrits, gamme) : ecrits;
  const laisses: Pick<Mutable<GardeDeSorte>, 'pas' | 'futs' | 'vides'> = { pas: [], futs: [], vides: [] };
  const marque = (debut: number): boolean => variation(siens, debut).some(actif);
  let pas: readonly Pas[] = [];
  let futs: readonly Fut[] = [];
  if (kit) {
    const attendent = garde?.futs ?? pisteNeuve('batterie', vers).futs;
    futs = avecLesPas(attendent, siens, encoreVise(true, vers, chaineAvant, chaine), garde?.vides ?? []);
    laisses.pas = sansLesFuts(siens, attendent, encoreVise(false, tranche, chaine, chaineAvant));
    laisses.vides = vides(marque, (debut) => jouent(attendent, debut));
  } else {
    // Les effets que visent les verrous de ces pas sont ceux du type où ils ont été écrits.
    const deLeurType = kitAvant && porteur !== null ? avant[porteur] : undefined;
    const leurs = deLeurType === undefined ? chaineAvant : etages(deLeurType);
    const tiennent = memeEffet(leurs, chaine);
    pas = tous(siens).map((x) => avecCeuxQuiTiennent(x, tiennent));
    if (kitAvant) {
      const laissees = porteur === null ? [] : (avant[porteur]?.vides ?? []);
      pas = avecLesFuts(pas, piste.futs, encoreVise(false, vers, chaineAvant, chaine), laissees);
      laisses.futs = sansLesPas(piste.futs, siens, encoreVise(true, tranche, leurs, chaineAvant));
      laisses.vides = vides((debut) => jouent(piste.futs, debut), marque);
    }
    pas = avecLesPerdus(pas, garde?.verrous ?? []);
    if (sorte === 'melodie') pas = avecDesNotes(pas, gamme, garde?.c3 ?? []);
  }

  let gardes = avecGarde(avant, sorte, null);
  // Ses pas sont de nouveau à elle.
  const porte = kitAvant && !kit && porteur !== null ? gardes[porteur] : undefined;
  if (porteur !== null && porte !== undefined) gardes = avecGarde(gardes, porteur, { ...porte, pas: [], vides: [] });
  if (garder)
    gardes = avecGarde(gardes, de, {
      adresse: tranche,
      reglages: parmi(piste.reglages, ['piste.cote']),
      motif: parmi(piste.motif, DU_TYPE),
      son: piste.son,
      effets: piste.effets,
      ...(piste.synthe && { synthe: piste.synthe }),
      ...(piste.imprime && { imprime: piste.imprime }),
      tranche: parmi(piste.tranche, ENVOIS),
      ds: piste.ds,
      ...laisses,
      verrous: [],
      c3: de === 'melodie' ? lesC3(piste.pas, gamme) : [],
    });

  const commun = {
    ...sansGardes(piste, 'synthe', 'imprime'),
    effets,
    ...(synthe && { synthe }),
    ...(imprime && { imprime }),
    pas,
    futs,
    motif: { ...sansCles(piste.motif, DU_TYPE), ...(garde?.motif ?? MOTIFS[sorte]) },
    ...(Object.keys(gardes).length === 0 ? {} : { gardes }),
  };
  const sien = sansCles(piste.reglages, ['piste.cote', 'piste.sorte']);
  const duKit = kit ? reglagesDUnKit(vers) : VIDE;
  if (garde !== undefined) {
    // La console ne joue que la piste du .sds : ailleurs, elle est à l'Atelier.
    const chezElle = garde.adresse === vers;
    const apres = {
      ...commun,
      reglages: { ...sien, ...(chezElle ? garde.reglages : VIDE), ...duKit },
      son: garde.son,
      tranche: { ...sansCles(piste.tranche, ENVOIS), ...garde.tranche },
      ds: chezElle ? garde.ds : sansCles(garde.ds, DE_LA_CONSOLE),
    };
    return noterLesPerdus(piste, de, apres);
  }
  if (kit === kitAvant) {
    const cote = parmi(piste.reglages, ['piste.cote']);
    return noterLesPerdus(piste, de, { ...commun, reglages: { ...sien, ...cote } });
  }
  return noterLesPerdus(piste, de, { ...commun, reglages: { ...sien, ...duKit }, son: SON_VIDE, ds: VIDE });
}
