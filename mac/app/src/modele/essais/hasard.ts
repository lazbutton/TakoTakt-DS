// Pour les essais : des tirages semés, des opérations au hasard sur un projet donné.
import { deNorme, NOMBRES, PORTEES, REGLAGES, SOURCES, TRANCHE_MORCEAU, type Reglage } from '../../gen/registre';
import {
  aSaPlace,
  aUnKit,
  BATTERIE,
  busDe,
  ecrireCible,
  LFOS,
  lireSon,
  MODULES_DES_EFFETS,
  PAS_PAR_MOITIE,
  pasDe,
  peutDevenir,
  peutEtreALaDs,
  placeDeFil,
  placeDuReglage,
  PLUGIN,
  SORTES,
  TEINTES_DE_PISTE,
  tranchePour,
  valeurDe,
  type Adresse,
  type Effet,
  type Fil,
  type Json,
  type Operation,
  type Projet,
} from '../index';

/** Le même tirage pour la même graine (mulberry32). */
export class Hasard {
  constructor(private graine: number) {}

  /** De 0 à 1, 1 exclu. */
  part(): number {
    this.graine = (this.graine + 0x6d2b79f5) | 0;
    let t = Math.imul(this.graine ^ (this.graine >>> 15), 1 | this.graine);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  entier(n: number): number {
    return Math.floor(this.part() * n);
  }
  un<T>(l: readonly T[]): T {
    const x = l[this.entier(l.length)];
    if (x === undefined) throw new Error('tirage dans une liste vide');
    return x;
  }
  chance(p: number): boolean {
    return this.part() < p;
  }
}

/** Ceux qu'on tire. Les huit places d'un plugin ont leur propre hasard (boutons.test.ts) : ce qu'on y règle n'a de sens que si
 * elles tiennent quelque chose. « piste.imprime », c'est l'app qui le pose : aucun morceau ne l'écrit (imprimer.test.ts). */
const AU_HASARD = REGLAGES.filter((r) => placeDuReglage(r.id) === null && r.id !== 'piste.imprime');
const EFFETS = MODULES_DES_EFFETS.map((m) => m.module);
/** Deux plugins, et trois états : assez pour qu'un même plugin revienne avec un autre, ou sans. */
const IDS = ['54414B4F455353414947414E00000001', '00112233445566778899AABBCCDDEEFF'];
const ETATS = ['', 'QUJD', 'WFla'];

function valeur(h: Hasard, r: Reglage): number {
  if (h.chance(0.1)) return r.defaut;
  if (h.chance(0.05)) return h.un([-1e9, 1e9]); // hors des bornes
  return deNorme(r, h.part());
}

function adresse(h: Hasard, r: Reglage): Adresse {
  const p = PORTEES.find((x) => x.id === r.portee);
  if (p === undefined) throw new Error(r.portee);
  return { tranche: h.un(p.tranches), rang: h.entier(p.rangs), id: r.id };
}

/** Une cible qui se module (ou se verrouille) sur cette piste, un kit ou un instrument. */
function cible(
  h: Hasard,
  tranche: number,
  par: 'seModule' | 'seVerrouille',
  kit: boolean,
): { cible: string; r: Reglage } {
  for (;;) {
    const r = h.un(AU_HASARD);
    const a = adresse(h, r);
    if (r[par] && aSaPlace(r, tranche, a.rang, kit)) return { cible: ecrireCible(r.id, a.rang), r };
  }
}

export function effetAuHasard(h: Hasard): Effet {
  const sorte = h.un(EFFETS);
  const siens = AU_HASARD.filter((r) => r.module === sorte || r.module === 'emplacement');
  const reglages: Record<string, Json> = {};
  for (let i = h.entier(4); i > 0; i--) {
    const r = h.un(siens);
    reglages[r.id] = deNorme(r, h.part());
  }
  if (sorte !== PLUGIN) return { sorte, reglages };
  return { sorte, reglages, plugin: { id: h.un(IDS), nom: 'Essai', editeur: 'TakoTakt', etat: h.un(ETATS) } };
}

export function filAuHasard(h: Hasard, tranche: number, kit = tranche === BATTERIE): Fil {
  const reglages = h.chance(0.5) ? { 'fil.quantite': h.entier(200) - 100 } : {};
  return { source: h.un(SOURCES).id, cible: cible(h, tranche, 'seModule', kit).cible, reglages };
}

/** Une piste de plus, s'il reste une place ; sinon, une de moins. */
function unePisteDePlus(h: Hasard, p: Projet): Operation {
  const sortes = SORTES.filter((s) => tranchePour(p, s) !== null);
  if (sortes.length === 0) return { op: 'retirer_piste', tranche: h.un(p.places) };
  return {
    op: 'ajouter_piste',
    sorte: h.un(sortes),
    ...(h.chance(0.5) ? { place: 1 + h.entier(p.places.length + 1) } : {}),
    ...(h.chance(0.3) ? { nom: h.un(['Acide', '', 'Nuit\nblanche']) } : {}),
    ...(h.chance(0.3) ? { teinte: h.un(TEINTES_DE_PISTE) } : {}),
  };
}

/** Ce qui change les pistes elles-mêmes. Le projet en a au moins une. */
export function pisteAuHasard(h: Hasard, p: Projet): Operation {
  const tranche = h.un(p.places);
  switch (h.entier(8)) {
    case 0:
      return unePisteDePlus(h, p);
    case 1:
      return { op: 'retirer_piste', tranche };
    case 2:
      if (tranchePour(p, aUnKit(p, tranche) ? 'batterie' : 'melodie') === null) return unePisteDePlus(h, p);
      return {
        op: 'dupliquer_piste',
        tranche,
        ...(h.chance(0.5) ? { place: 1 + h.entier(p.places.length + 1) } : {}),
      };
    case 3:
      return { op: 'deplacer_piste', tranche, place: 1 + h.entier(p.places.length) };
    case 4:
      return { op: 'teinter_piste', tranche, teinte: h.un(TEINTES_DE_PISTE) };
    case 5:
      return { op: 'nommer', cible: { quoi: 'piste', tranche }, nom: h.un(['', 'Acide', 'Grosse caisse', ' Été ']) };
    case 6: {
      const sortes = SORTES.filter((s) => peutDevenir(p, tranche, s));
      return { op: 'changer_sorte', tranche, sorte: h.un(sortes) };
    }
    default:
      return { op: 'vider_motif', tranche };
  }
}

/** Une opération qui a un sens sur ce projet. */
export function operationAuHasard(h: Hasard, p: Projet): Operation {
  // Sans aucune piste : une de plus, ou le morceau.
  if (p.places.length === 0) return h.chance(0.5) ? unePisteDePlus(h, p) : reglerAuHasard(h, p);
  if (h.chance(0.15)) return pisteAuHasard(h, p);
  const tranche = h.un(p.places);
  const kit = aUnKit(p, tranche);
  const rangPas = h.entier(kit ? NOMBRES.futs * NOMBRES.pas : NOMBRES.pas);
  const bus = h.un([...p.places, 5, 6, 7]);
  const nbAccords = valeurDe(p, { tranche: 255, rang: 0, id: 'morceau.nb_accords' });
  const nbScenes = valeurDe(p, { tranche: 255, rang: 0, id: 'morceau.nb_scenes' });
  switch (h.entier(28)) {
    case 0: {
      const c = cible(h, tranche, 'seVerrouille', kit);
      return { op: 'verrouiller', tranche, pas: rangPas, cible: c.cible, valeur: valeur(h, c.r) };
    }
    case 1: {
      // Relâche un verrou qui existe, s'il y en a.
      const pas = p.pistes[tranche]?.pas.findIndex((x) => Object.keys(x.verrous).length > 0) ?? -1;
      const c = Object.keys(p.pistes[tranche]?.pas[pas]?.verrous ?? {})[0] ?? 'filtre1.coupure';
      return { op: 'verrouiller', tranche, pas: Math.max(pas, 0), cible: c, valeur: null };
    }
    case 2: {
      // Un fût range ses frappes par moitiés : une suite ne passe pas de l'une à l'autre.
      const n = Math.min(1 + h.entier(6), PAS_PAR_MOITIE - (rangPas % PAS_PAR_MOITIE));
      const id = kit ? 'frappe' : 'pas';
      const pas = Array.from({ length: n }, () =>
        pasDe(
          { [`${id}.actif`]: h.entier(2), [`${id}.velocite`]: 1 + h.entier(127) },
          h.chance(0.3) ? { [cible(h, tranche, 'seVerrouille', kit).cible]: h.entier(100) } : {},
        ),
      );
      return { op: 'poser_pas', tranche, rang: rangPas, pas };
    }
    case 3:
    case 4:
      return { op: 'poser_effet', tranche: bus, emplacement: h.entier(8), effet: effetAuHasard(h) };
    case 5:
      return { op: 'poser_effet', tranche: bus, emplacement: h.entier(8), effet: null };
    case 6:
    case 7:
      return { op: 'deplacer_effet', tranche: h.chance(0.7) ? tranche : bus, de: h.entier(8), vers: h.entier(8) };
    case 8:
    case 9: {
      const rang = h.chance(0.7) ? (placeDeFil(p, tranche) ?? 0) : h.entier(12);
      return { op: 'poser_fil', tranche, rang, fil: filAuHasard(h, tranche, kit) };
    }
    case 10:
      return { op: 'poser_fil', tranche, rang: h.entier(12), fil: null };
    case 11: {
      const xs = Array.from({ length: h.entier(6) }, () => h.part()).sort((a, b) => a - b);
      const points = xs.map((x) => [x, h.part(), h.part() * 2 - 1] as const);
      const instruments = p.places.filter((t) => !aUnKit(p, t));
      if (instruments.length === 0) return pisteAuHasard(h, p);
      return { op: 'dessiner', tranche: h.un(instruments), lfo: h.un(LFOS), points };
    }
    case 12: {
      const son = lireSon({
        nom: `Son ${h.entier(100)}`,
        reglages: kit ? {} : { 'filtre1.coupure': 100 + h.entier(9000), 'osc1.onde': h.entier(4) },
        fils: h.chance(0.5) ? [filAuHasard(h, tranche, kit) as unknown as Json] : [],
        macros: [{ nom: 'Air', reglages: { 'macro.valeur': h.entier(100) } }],
      });
      if (!kit) return { op: 'poser_son', tranche, son };
      return { op: 'poser_son', tranche, son, futs: [{ 'fut_corps.accord': 40 + h.entier(200) }] };
    }
    case 13:
      if (nbAccords < NOMBRES.accords) {
        const accord = { 'accord.fondamentale': h.entier(12), 'accord.duree': 1 + h.entier(16) };
        return { op: 'inserer_accord', rang: h.entier(nbAccords + 1), accord };
      }
      return { op: 'retirer_accord', rang: h.entier(nbAccords) };
    case 14:
      if (nbAccords > 1 && h.chance(0.5)) return { op: 'retirer_accord', rang: h.entier(nbAccords) };
      return { op: 'deplacer_accord', de: h.entier(nbAccords), vers: h.entier(nbAccords) };
    case 15:
      if (nbScenes < NOMBRES.scenes) {
        const scene = { nom: 'Pont', reglages: { 'scene.cycle': 1 + h.entier(64) } };
        return { op: 'inserer_scene', rang: h.entier(nbScenes + 1), scene };
      }
      return { op: 'retirer_scene', rang: h.entier(nbScenes) };
    case 16:
      if (nbScenes > 1 && h.chance(0.5)) return { op: 'retirer_scene', rang: h.entier(nbScenes) };
      return { op: 'deplacer_scene', de: h.entier(nbScenes), vers: h.entier(nbScenes) };
    case 17: {
      const nom = h.un(['', 'Été', 'Nuit\nblanche', '  Rêve 🎹 ']);
      const quoi = h.entier(4);
      if (quoi === 0) return { op: 'nommer', cible: { quoi: 'projet' }, nom };
      if (quoi === 1) return { op: 'nommer', cible: { quoi: 'son', tranche }, nom };
      if (quoi === 2) return { op: 'nommer', cible: { quoi: 'macro', tranche, rang: h.entier(8) }, nom };
      return { op: 'nommer', cible: { quoi: 'scene', rang: h.entier(8) }, nom };
    }
    case 18: {
      // Une scène retient un réglage, ou relâche ce qu'elle retient, s'il y en a.
      const scene = h.entier(nbScenes);
      const [retenu] = Object.keys(p.morceau.scenes[scene]?.sons?.[tranche] ?? {});
      if (retenu !== undefined && h.chance(0.5)) return { op: 'retenir', scene, tranche, cible: retenu, valeur: null };
      const c = cible(h, tranche, 'seVerrouille', kit);
      return { op: 'retenir', scene, tranche, cible: c.cible, valeur: valeur(h, c.r) };
    }
    case 19: {
      // Deux effets déplacés dans la même tranche, et un réglage : chaque morceau a encore un sens après l'autre.
      const operations: Operation[] = [
        { op: 'deplacer_effet', tranche, de: h.entier(8), vers: h.entier(8) },
        { op: 'regler', adresse: { tranche: 255, rang: 0, id: 'morceau.tempo' }, valeur: 40 + h.part() * 200 },
        { op: 'deplacer_effet', tranche, de: h.entier(8), vers: h.entier(8) },
      ];
      return { op: 'ensemble', nom: 'essai', operations };
    }
    default:
      return reglerAuHasard(h, p);
  }
}

/** Un réglage quelconque, à une adresse où il existe dans ce projet. */
export function reglerAuHasard(h: Hasard, p: Projet): Operation {
  for (;;) {
    const r = h.un(AU_HASARD);
    const a = adresse(h, r);
    if (a.tranche !== TRANCHE_MORCEAU && busDe(p, a.tranche) === undefined) continue;
    if (r.id === 'piste.cote' && !peutEtreALaDs(p, a.tranche)) continue;
    if (r.id === 'piste.sorte' || !aSaPlace(r, a.tranche, a.rang, aUnKit(p, a.tranche))) continue;
    if (r.portee === 'fil' && (p.pistes[a.tranche]?.son.fils[a.rang] ?? null) === null) continue;
    const effet = busDe(p, a.tranche)?.effets[a.rang];
    if (r.portee === 'effet' && effet?.sorte !== r.module && (r.module !== 'emplacement' || !effet)) continue;
    return { op: 'regler', adresse: a, valeur: h.chance(0.1) ? null : valeur(h, r) };
  }
}
