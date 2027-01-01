// Ce qui bouge tout seul, tel que l'iPhone debout le montre : un LFO et ce qu'il emmène, l'enveloppe MOD et ce qu'elle
// mène. Les lois sont celles de l'établi (etabli/sections/sound/etapes/motion/) : un lien réunit les fils d'une même
// source vers un même but. Ici, un lien se dose et se dirige ; il ne s'ôte pas : à zéro, il se tait.
import { reglage, reglageNomme, type IdReglage } from '../../../gen/registre';
import { dessinDe as traceDe, lireCible, type Fil, type Operation, type Projet } from '../../../modele';
import {
  ALLURES,
  allureDe,
  CYCLES,
  FORME,
  hertzLibres,
  ordreDesFormes,
  quantiteDePose,
} from '../../ecrans/modulation/lois';
import { allerA, tempsDe } from '../../etabli/sections/sound/etapes/motion/lfo';
import {
  BUTS,
  changerDeBut,
  ciblesDe,
  courbeDe,
  ecrite,
  LFOS,
  lienDe,
  liensDe,
  nomDeLaSource,
  quantiteDe,
  rangDeLaSource,
  type Lfo,
  type Lien,
  type NomDeBut,
} from '../../etabli/sections/sound/etapes/motion/liens';
import { pageDuLfo } from '../../etabli/sections/sound/etapes/motion/pages';
import { SOUND as T } from '../../textes/bras-sound';
import {
  dire,
  ensemble,
  marionnette,
  montrer,
  regler,
  remettre,
  surLaMolette,
  type Dessin,
  type Montre,
} from './montre';

type Source = Lfo | 'env_mod';
const lienDeLa = (p: Projet, tranche: number, source: Source): Lien | null => lienDe(liensDe(p, tranche), source);

// --- Les fils d'un lien -------------------------------------------------------------------------------

const poser = (tranche: number, rang: number, fil: Fil | null): Operation => ({ op: 'poser_fil', tranche, rang, fil });
const reglageVise = (cible: string) => reglageNomme(lireCible(cible).id);
/** Vers une hauteur, cent pour cent font des octaves : un centième s'y entend déjà. */
const fine = (cible: string): boolean => {
  const r = reglageVise(cible);
  return r !== undefined && quantiteDePose(r) === 1;
};
/** Ce qu'il faut pour s'entendre, quand on ne l'a pas dosé. */
const dose = (cible: string): number => {
  const r = reglageVise(cible);
  return r === undefined ? 0 : quantiteDePose(r);
};
/** Un lien de plus, dans les places libres ; null : le son n'en a plus. */
function creer(p: Projet, tranche: number, source: Source, but: NomDeBut, quantite?: number): Operation | null {
  const cibles = ciblesDe(p, tranche, but);
  const libres = (p.pistes[tranche]?.son.fils ?? []).flatMap((f, i) => (f === null ? [i] : []));
  if (cibles.length === 0 || libres.length < cibles.length) return null;
  return ensemble(
    cibles.map((cible, i) =>
      poser(tranche, libres[i] ?? 0, {
        source,
        cible,
        // Un LFO tourne autour de la valeur du réglage ; une enveloppe la pousse d'un seul côté.
        reglages: { 'fil.quantite': quantite ?? dose(cible), 'fil.sens': source === 'env_mod' ? 0 : 1 },
      }),
    ),
  );
}
/** Tout ce que cette source mène, tel que c'était dans ce projet-là. */
function rendreLesFils(p: Projet, avant: Projet, tranche: number): Operation | null {
  const [ici, la] = [p.pistes[tranche]?.son.fils ?? [], avant.pistes[tranche]?.son.fils ?? []];
  return ensemble(la.flatMap((fil, rang) => (fil === ici[rang] ? [] : [poser(tranche, rang, fil)])));
}

// --- Vers quoi ----------------------------------------------------------------------------------------

/** Les buts où cette source peut aller sans doubler un autre de ses liens, celui où elle est compris. */
function butsDe(p: Projet, tranche: number, source: Source): readonly NomDeBut[] {
  const ici = lienDeLa(p, tranche, source)?.but.cle;
  const pris = liensDe(p, tranche).flatMap((l) => (l.source === source && l.but.cle !== ici ? [l.but.cle] : []));
  return BUTS.filter((b) => b === ici || (!pris.includes(b) && ciblesDe(p, tranche, b).length > 0));
}
/** Les choix de TO : rien, tant que rien n'est mené ; un but que l'écran ne propose pas garde sa place, en tête. */
function choixDuBut(p: Projet, tranche: number, source: Source): readonly (NomDeBut | null)[] {
  const l = lienDeLa(p, tranche, source);
  const buts = butsDe(p, tranche, source);
  return l !== null && buts.some((b) => b === l.but.cle) ? buts : [null, ...buts];
}
function vers(p: Projet, tranche: number, source: Source, dessin: Dessin): Montre {
  const l = lienDeLa(p, tranche, source);
  const choix = choixDuBut(p, tranche, source);
  return {
    id: `${source}.vers`,
    nom: T.vers,
    adresse: { tranche, rang: 0, id: 'fil.quantite' },
    choix: choix.length,
    place: Math.max(
      choix.findIndex((b) => b === l?.but.cle),
      0,
    ),
    centre: 0,
    dit: l?.but.nom ?? T.rien,
    vain: choix.length < 2,
    dessin,
    projet: p,
    ecrire(place, depart) {
      // Le geste part toujours du lien d'alors : passer par PITCH et revenir rend la quantité.
      const avant = depart?.projet ?? p;
      const but = choixDuBut(avant, tranche, source)[place] ?? null;
      if (place === depart?.place) return rendreLesFils(p, avant, tranche);
      if (but === null) return null;
      const ici = lienDeLa(p, tranche, source);
      if (ici?.but.cle === but) return null;
      const la = lienDeLa(avant, tranche, source);
      if (la === null)
        return ici === null ? creer(p, tranche, source, but) : ensemble(changerDeBut(p, tranche, ici, but));
      const faits = changerDeBut(p, tranche, la, but);
      const poses = faits.flatMap((o) => (o.op === 'poser_fil' ? [o.rang] : []));
      const reste = (ici?.fils ?? []).filter((f) => !poses.includes(f.rang));
      return ensemble([...reste.map((f) => poser(tranche, f.rang, null)), ...faits]);
    },
  };
}

// --- De combien ---------------------------------------------------------------------------------------

/** La quantité sur sa course : tout droit, ou au cube vers une hauteur, où l'on vit sous cinq pour cent. */
const enPlace = (q: number, estFine: boolean): number => (estFine ? Math.cbrt(q / 100) : q / 100);
const enQuantite = (place: number, estFine: boolean): number => ecrite((estFine ? place ** 3 : place) * 100);

/** « deux » : elle va des deux côtés (une enveloppe ouvre ou ferme) ; sinon, un lien qui tire à l'envers le reste. */
function quantite(p: Projet, tranche: number, source: Source, dessin: Dessin, deux: boolean): Montre {
  const l = lienDeLa(p, tranche, source);
  const q = l === null ? 0 : ecrite(quantiteDe(l));
  const premier = butsDe(p, tranche, source)[0];
  const la = enPlace(Math.abs(q), l !== null && fine(l.fils[0].fil.cible));
  return {
    id: `${source}.quantite`,
    nom: deux ? T.quantite : T.profondeur,
    adresse: { tranche, rang: l?.fils[0].rang ?? 0, id: 'fil.quantite' },
    choix: null,
    place: deux ? (1 + Math.sign(q) * la) / 2 : la,
    centre: deux ? 0.5 : 0,
    dit: deux ? `${q > 0 ? '+' : ''}${q}` : String(Math.abs(q)),
    vain: l === null && premier === undefined,
    dessin,
    projet: p,
    ecrire(place, depart) {
      if (place === depart?.place) return rendreLesFils(p, depart.projet, tranche);
      const cible = l?.fils[0].fil.cible ?? (premier === undefined ? undefined : ciblesDe(p, tranche, premier)[0]);
      if (cible === undefined) return null;
      const t = deux ? 2 * place - 1 : place;
      const force = enQuantite(Math.abs(t), fine(cible));
      if (l === null)
        return premier === undefined || force === 0 ? null : creer(p, tranche, source, premier, Math.sign(t) * force);
      const d = lienDeLa(depart?.projet ?? p, tranche, source);
      const sens = deux ? Math.sign(t) : d !== null && quantiteDe(d) < 0 ? -1 : 1;
      return ensemble(
        l.fils.flatMap(({ rang, fil }) => {
          const w = sens * force || 0;
          return fil.reglages['fil.quantite'] === w ? [] : [regler({ tranche, rang, id: 'fil.quantite' }, w)];
        }),
      );
    },
  };
}

// --- Un LFO -------------------------------------------------------------------------------------------

/** SHAPE, RATE, DEPTH, TO ; SYNC, START, FADE, SMOOTH. « k » : lequel, de 0 à 3. */
export function casesDuLfo(p: Projet, tranche: number, k: number): readonly Montre[] {
  const lfo = LFOS[k] ?? 'lfo1';
  const page = pageDuLfo(p, tranche, k);
  if (page === null) throw new Error(`« ${lfo} » n'a pas de dessin`);
  const sur = (molette: number): Dessin => surLaMolette({ page }, molette);
  const a = (nom: string) => ({ tranche, rang: 0, id: `${lfo}.${nom}` as IdReglage });
  return [
    forme(p, tranche, lfo, sur(0)),
    vitesse(p, tranche, lfo, sur(1)),
    quantite(p, tranche, lfo, sur(2), false),
    vers(p, tranche, lfo, sur(3)),
    synchro(p, tranche, lfo, sur(1)),
    montrer(p, a('depart'), { dessin: sur(-1) }),
    montrer(p, a('montee'), { dessin: sur(-1) }),
    montrer(p, a('lissage'), { dessin: sur(-1) }),
  ];
}
/** Celle qu'on dessine à la main ne se choisit que si le son en a une. */
function forme(p: Projet, tranche: number, lfo: Lfo, dessin: Dessin): Montre {
  const m = montrer(p, { tranche, rang: 0, id: `${lfo}.forme` }, { dessin });
  const son = p.pistes[tranche]?.son;
  const dessinee = son !== undefined && traceDe(son, lfo).length > 0;
  const formes = ordreDesFormes(m.choix ?? 0).filter((f) => dessinee || f !== FORME.dessin || f === m.place);
  return {
    ...m,
    choix: formes.length,
    place: formes.indexOf(m.place),
    ecrire: (place) => {
      const f = formes[place];
      return f === undefined || f === m.place ? null : regler(m.adresse, f);
    },
  };
}
/** Toutes les divisions, de la plus lente à la plus rapide : les droites, les pointées, les triolets, 5/16 et 7/16 chacune à
 * sa place. Le registre, lui, les garde dans l'ordre où elles sont venues. */
export const DIVISIONS: readonly number[] = reglage('lfo1.division')
  .choix.map((_, i) => i)
  .toSorted((a, b) => (CYCLES[b] ?? 0) - (CYCLES[a] ?? 0));
/** Calée sur le morceau, des divisions ; libre, des hertz : ceux qu'on entend, seize fois plus quand il est rapide. */
function vitesse(p: Projet, tranche: number, lfo: Lfo, dessin: Dessin): Montre {
  const t = tempsDe(p, tranche, lfo);
  if (!t.synchro) {
    const m = montrer(p, { tranche, rang: 0, id: `${lfo}.vitesse` }, { nom: T.vitesse, dessin });
    return t.rapide ? { ...m, dit: dire(reglage(`${lfo}.vitesse`), hertzLibres(t)) } : m;
  }
  const adresse = { tranche, rang: 0, id: `${lfo}.division` } as const;
  return {
    ...montrer(p, adresse, { nom: T.vitesse, dessin }),
    choix: DIVISIONS.length,
    place: DIVISIONS.indexOf(t.division),
    ecrire(place, depart) {
      if (place === depart?.place) return remettre(p, depart.projet, [adresse]);
      const vers = DIVISIONS[place];
      return vers === undefined || vers === t.division ? null : regler(adresse, vers);
    },
  };
}
/** Libre, calé, ou libre et rapide. Se caler ou se libérer garde la vitesse ; « Fast » la fait seize fois plus vite. */
function synchro(p: Projet, tranche: number, lfo: Lfo, dessin: Dessin): Montre {
  const m = montrer(p, { tranche, rang: 0, id: `${lfo}.synchro` }, { dessin });
  const ici = allureDe(tempsDe(p, tranche, lfo));
  const quatre = (['synchro', 'division', 'vitesse', 'rapide'] as const).map((n) => ({
    tranche,
    rang: 0,
    id: `${lfo}.${n}` as const,
  }));
  return {
    ...m,
    choix: ALLURES.length,
    place: ALLURES.indexOf(ici),
    dit: ici === 'rapide' ? T.rapide : m.dit,
    ecrire(place, depart) {
      if (place === depart?.place) return remettre(p, depart.projet, quatre);
      const vers = ALLURES[place];
      return vers === undefined ? null : ensemble(allerA(p, tranche, lfo, vers, depart?.projet));
    },
  };
}

// --- L'enveloppe MOD ----------------------------------------------------------------------------------

/** TO et AMOUNT : ce que mène la troisième enveloppe, sur la marionnette. */
export function casesDuMod(p: Projet, tranche: number): readonly Montre[] {
  const sur = (molette: number): Dessin =>
    marionnette(
      tranche,
      'env_mod',
      molette,
      (q) => {
        const l = lienDeLa(q, tranche, 'env_mod');
        return {
          source: rangDeLaSource('env_mod'),
          but: l?.but.dessin ?? 0,
          quantite: l === null ? 0 : ecrite(quantiteDe(l)),
          courbe: l === null ? 0 : courbeDe(l),
        };
      },
      (q) => [nomDeLaSource('env_mod'), lienDeLa(q, tranche, 'env_mod')?.but.nom ?? T.rien],
    );
  return [vers(p, tranche, 'env_mod', sur(1)), quantite(p, tranche, 'env_mod', sur(2), true)];
}
