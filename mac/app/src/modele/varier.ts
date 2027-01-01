// Varier : huit sons autour d'un son. Semé (le même son, la même graine : les mêmes huit), dans des bornes musicales
// que disent les tables ci-dessous, module par module. La hauteur et le niveau ne bougent pas.
//
// Chaque réglage tire son propre hasard, d'après la graine, le rang de la variation et son identifiant : un réglage de
// plus dans le registre ou dans le son ne change pas le tirage des autres, et une autre ampleur va plus loin dans la
// même direction.
import { reglage, REGLAGES, type Reglage } from '../gen/registre';
import {
  idDeLaPlace,
  PLACES_DE_PLUGIN,
  valeurParmi,
  VIDE,
  type Effet,
  type Fil,
  type Nomme,
  type Reglages,
} from './projet';
import type { FichierSon } from './sons';
import {
  agit,
  aLaPlace,
  connu,
  estHauteur,
  estNiveau,
  lire,
  macroDuFil,
  modulesVivants,
  OSCILLATEURS,
  placeDe,
  poser,
  sansEffet,
  type Pose,
} from './varier.commun';
import { intensitePrevue, monterDe } from './varier.niveau';

export const NB_VARIATIONS = 8;
/** Ce que montre la maquette : 25 %. */
export const AMPLEUR_DE_DEPART = 0.25;
/** Un fût seul va plus loin qu'un kit : on n'entend que lui. */
const AMPLEUR_DU_FUT = 0.6;
/** Ce que Varier laisse tel quel. */
export const GARDES = ['rien', 'enveloppes', 'filtres', 'effets'] as const;
export type Garde = (typeof GARDES)[number];

export interface CommentVarier {
  /** De combien les variations s'écartent du son : de 0 (pas du tout) à 1. */
  readonly ampleur?: number;
  readonly garde?: Garde;
}

/**
 * Comment un réglage varie.
 * - ecart : le plus loin qu'il aille, en part de sa jauge, à pleine ampleur ;
 * - bas, haut : dans son unité, là où il s'arrête. Un son qui est déjà au-delà n'y est pas ramené : il peut
 *   seulement revenir vers elles.
 * - chance et voisins : pour un choix, sa chance de changer à pleine ampleur, et vers quoi, par valeur.
 */
interface Regle {
  readonly ecart?: number;
  readonly bas?: number;
  readonly haut?: number;
  readonly chance?: number;
  readonly voisins?: Readonly<Record<number, readonly number[]>>;
}
type Regles = Readonly<Record<string, Regle>>;

// ---- Les bornes. Ce qui n'est pas dans ces tables ne bouge pas : la hauteur (accord, octave, mode, glissé, phase),
// le niveau (ampli.volume, les sorties), ce qui décide du jeu (mono, legato), les bascules et les routages.

/** Les modules du son. Une clé dit « module.réglage », ou « préfixe.réglage » pour un seul de ses exemplaires. */
export const BORNES_DU_SON: Regles = {
  // Un oscillateur : son onde change vers une voisine (le carré n'est pas loin de la scie, le sinus l'est) ; jamais
  // vers le bruit, qui n'a pas de hauteur, ni de lui. Le fin bouge à part (LEGER_DESACCORD).
  'osc.onde': { chance: 0.3, voisins: { 0: [1], 1: [0, 2], 2: [1, 3], 3: [2] } },
  'osc.table': { chance: 0.3, voisins: { 0: [3], 1: [7, 4], 2: [6], 3: [0, 5], 4: [1], 5: [3], 6: [2], 7: [1] } },
  'osc.position': { ecart: 0.5 },
  // Au-delà de 85 %, un carré n'est plus qu'une aiguille : il se vide.
  'osc.quantite': { ecart: 0.35, bas: 5, haut: 85 },
  // Sous 3 centièmes l'unisson ne s'entend plus, au-delà de 30 il sonne faux.
  'osc.ecart': { ecart: 0.25, bas: 3, haut: 30 },
  'osc.stereo': { ecart: 0.5 },
  'osc.unisson': { chance: 0.4, voisins: { 2: [3], 3: [2, 4], 4: [3, 5], 5: [4, 6], 6: [5, 7], 7: [6] } },
  // Le mélange : personne ne disparaît (PLANCHER), le bruit et le sous-oscillateur restent derrière.
  'melange.osc1': { ecart: 0.35 },
  'melange.osc2': { ecart: 0.35 },
  'melange.osc3': { ecart: 0.35 },
  // Un son qui n'en a pas peut en prendre un soupçon (SOUPCON).
  'melange.sub': { ecart: 0.3, haut: 60 },
  'melange.bruit': { ecart: 0.12, haut: 20 },
  'melange.fm': { ecart: 0.2, bas: 0.1, haut: 40 },
  'melange.bruit_sorte': { chance: 0.3, voisins: { 0: [1], 1: [0] } },
  'melange.bruit_frequence': { ecart: 0.15, bas: 200, haut: 9000 },
  'melange.sub_onde': { chance: 0.3, voisins: { 0: [2], 1: [2], 2: [0, 1] } },
  'ampli.velocite': { ecart: 0.25, haut: 80 },
  // Les filtres : deux octaves de chaque côté à pleine ampleur ; ses bornes suivent la note (bornesDeCoupure). Au-delà
  // de 75 % la résonance siffle sa propre note. Un type change pour un autre qui laisse passer la même chose.
  'filtre.coupure': { ecart: 0.2 },
  'filtre.reso': { ecart: 0.35, haut: 75 },
  'filtre.env': { ecart: 0.12, bas: -36, haut: 48 },
  'filtre.suivi': { ecart: 0.35 },
  'filtre.velocite': { ecart: 0.3, haut: 80 },
  'filtre.saturation': { ecart: 0.35, haut: 60 },
  'filtre.voyelle': { ecart: 0.5 },
  'filtre.bouche': { ecart: 0.5 },
  'filtre2.melange': { ecart: 0.3, haut: 80 },
  'filtre.type': { chance: 0.25, voisins: { 0: [7, 1], 1: [0, 7], 2: [9], 3: [8], 7: [0], 8: [3], 9: [2] } },
  // L'enveloppe de l'ampli garde au son son caractère : percuté, il le reste (bornesDAttaque) ; tenu aussi.
  'env_ampli.attaque': { ecart: 0.15, bas: 1, haut: 1500 },
  'env_ampli.declin': { ecart: 0.12, bas: 60, haut: 8000 },
  'env_ampli.maintien': { ecart: 0.25, bas: 30 },
  'env_ampli.relache': { ecart: 0.15, bas: 15, haut: 4000 },
  'env_ampli.courbe': { ecart: 0.2 },
  // Les deux autres ne mènent que le timbre : plus libres.
  'enveloppe.attaque': { ecart: 0.2, bas: 1, haut: 3000 },
  'enveloppe.declin': { ecart: 0.2, bas: 20, haut: 8000 },
  'enveloppe.maintien': { ecart: 0.35 },
  'enveloppe.relache': { ecart: 0.2, bas: 15, haut: 6000 },
  'enveloppe.courbe': { ecart: 0.25 },
  // Un LFO garde sa forme s'il est dessiné, et son tempo s'il est calé : une division voisine, jamais plus. Les
  // impaires (16 : seize mesures, 5/16, 7/16) en sortent, aucune autre n'y mène.
  'lfo.vitesse': { ecart: 0.2, bas: 0.05, haut: 12 },
  'lfo.forme': { chance: 0.3, voisins: { 0: [4], 2: [5], 4: [0], 5: [2], 6: [3], 3: [6] } },
  'lfo.division': {
    chance: 0.3,
    voisins: {
      0: [1],
      1: [0, 2],
      2: [1, 3],
      3: [2, 4],
      4: [3, 5, 13],
      5: [4, 6, 14],
      6: [5, 7, 11],
      7: [6, 12],
      16: [0],
      17: [5, 13],
      18: [4, 13],
    },
  },
  'lfo.montee': { ecart: 0.25, haut: 3000 },
  'lfo.lissage': { ecart: 0.2, haut: 300 },
  'suiveur.attaque': { ecart: 0.2, haut: 200 },
  'suiveur.tient': { ecart: 0.2, haut: 500 },
  'suiveur.relache': { ecart: 0.2, bas: 20, haut: 2000 },
};

/** Ce qu'un réglage à zéro peut prendre au plus : assez pour colorer, pas pour devenir un autre son. */
const SOUPCON: Readonly<Record<string, number>> = {
  'melange.sub': 15,
  'melange.bruit': 3,
  'filtre1.env': 8,
  'filtre2.env': 8,
  'filtre1.saturation': 20,
  'filtre2.saturation': 20,
};

/** Un effet : ce qui se module y varie d'un peu, sauf ce que dit cette table. Un réglage au bout de sa course (un
 * coupe-bas à 20 Hz, un décalage à 0) est éteint : il le reste. */
const EFFET_COURANT: Regle = { ecart: 0.12 };
const FIXE: Regle = {};
export const BORNES_DES_EFFETS: Regles = {
  // Ce que fait le bouton d'un plugin, rien ici ne le sait.
  ...Object.fromEntries(Array.from({ length: PLACES_DE_PLUGIN }, (_, k) => [idDeLaPlace(k), FIXE])),
  // Sa part : elle ne disparaît pas (PLANCHER), et le son direct reste devant.
  '*.melange': { ecart: 0.25, haut: 60 },
  // Ce qui revient dans une boucle : au-delà, elle ne s'éteint plus.
  '*.retour': { ecart: 0.2, bas: -65, haut: 65 },
  // Ce qui pousse un son dans une courbe change son niveau autant que son timbre ; changer de courbe aussi (4 LU d'une
  // Lampe à une Bande) : leur genre n'est pas dans la table.
  '*.gain': FIXE,
  'saturation.biais': { ecart: 0.2, haut: 50 },
  // Ses harmoniques restent : « Impaires » retranche là où « Toutes » ajoute (3,6 LU sur un son aigu).
  'exciteur.quantite': { ecart: 0.25, haut: 75 },
  'exciteur.graves': { ecart: 0.2, haut: 60 },
  // Peu de bits ou une cadence trop basse : le son se perd.
  'bits.bits': { ecart: 0.12, bas: 5 },
  'bits.frequence': { ecart: 0.1, bas: 4000 },
  // Sa fréquence est une hauteur.
  'anneau.frequence': FIXE,
  // Les bandes : ce qu'on lui a fait couper reste coupé.
  'egaliseur.coupe_bas': FIXE,
  'fx_filtre.coupure': { ecart: 0.12, bas: 200, haut: 12000 },
  'fx_filtre.reso': { ecart: 0.2, haut: 70 },
  'fx_filtre.type': { chance: 0.2, voisins: { 0: [1], 1: [0] } },
  'chorus.voix': { chance: 0.4, voisins: { 2: [3], 3: [2, 4], 4: [3] } },
  'phaser.etages': { chance: 0.4, voisins: { 0: [1], 1: [0, 2], 2: [1, 3], 3: [2, 4], 4: [3] } },
  // Ces trois-là coupent le son : leur profondeur est son niveau.
  'tremolo.profondeur': { ecart: 0.1, haut: 80 },
  'hachoir.profondeur': FIXE,
  'hachoir.largeur': FIXE,
  'pompe.quantite': FIXE,
  // Ce qu'elle baisse et ce qu'elle remonte sont son niveau.
  'multibande.quantite': FIXE,
  'multibande.montee': FIXE,
  // Un vibrato plus large que 30 centièmes déplace la note.
  'vibrato.profondeur': { ecart: 0.04, haut: 30 },
  'grains.hauteur': FIXE,
  'gel.hauteur': FIXE,
  // Accordé sur la note, il résonne avec elle : quelques pour cent de plus, et c'est lui qu'on entend.
  'resonateur.melange': { ecart: 0.06, haut: 60 },
  'resonateur.duree': { ecart: 0.12, bas: 200, haut: 6000 },
  'reverbe.lieu': { chance: 0.3, voisins: { 0: [1], 1: [0, 3], 2: [1, 4], 3: [1, 2], 4: [2] } },
  'reverbe.melange': { ecart: 0.25, haut: 45 },
  'reverbe.duree': { ecart: 0.12, bas: 300, haut: 8000 },
  'reverbe.taille': { ecart: 0.3 },
  'reverbe.coupe_bas': { ecart: 0.15, bas: 80, haut: 500 },
  // Un côté plus fort que le milieu s'annule en mono.
  'largeur.largeur': { ecart: 0.15, haut: 150 },
  'largeur.pivot': FIXE,
};

/** Un fût d'un kit : sa hauteur, sa chute et son modèle restent ; sa matière et ses durées varient. */
export const BORNES_DES_FUTS: Regles = {
  'fut_corps.declin': { ecart: 0.1, bas: 30, haut: 3000 },
  'fut_corps.courbe': { ecart: 0.2 },
  'fut_corps.fm': { ecart: 0.2, haut: 60 },
  'fut_corps.second': { ecart: 0.2, haut: 70 },
  'fut_corps.second_declin': { ecart: 0.25 },
  'fut_claque.duree': { ecart: 0.12, bas: 1, haut: 60 },
  'fut_claque.hauteur': { ecart: 0.12 },
  'fut_claque.durete': { ecart: 0.35 },
  'fut_claque.coupe_bas': { ecart: 0.1, haut: 6000 },
  'fut_bruit.coupure': { ecart: 0.1, bas: 200, haut: 14000 },
  'fut_bruit.reso': { ecart: 0.25, haut: 70 },
  'fut_bruit.declin': { ecart: 0.1, bas: 15, haut: 2000 },
  'fut_bruit.stereo': { ecart: 0.35 },
  'fut_bruit.mele': { ecart: 0.25, haut: 70 },
  'fut_bruit.traine': { ecart: 0.25, bas: 30 },
  'fut_couleur.saturation': { ecart: 0.2, haut: 60 },
  'fut_couleur.reverbe': { ecart: 0.15, haut: 40 },
};

/** Les envois : à l'arrière, et jamais sortis de rien. */
const BORNES_DE_LA_TRANCHE: Regles = {
  'tranche.envoi_echo': { ecart: 0.2, haut: 60 },
  'tranche.envoi_reverbe': { ecart: 0.2, haut: 60 },
};

/** De combien le fin d'un oscillateur s'écarte, en centièmes, à pleine ampleur. Le premier ne bouge pas. */
export const LEGER_DESACCORD = 6;
/** Un niveau (un oscillateur, une part d'effet) garde au moins ceci du sien. */
const PLANCHER = 0.4;
/** Un fil : sa quantité, au plus fois ou divisée par tant (en octaves), à pleine ampleur. */
const ECART_DU_FIL = 1.2;
const ECART_DU_VIBRATO = 0.4;
/** Une macro : à son repos à 0 elle monte, à 50 elle va des deux côtés. */
const ECART_DE_MACRO = 0.35;
/** Celle qui dose un vibrato : ce qu'elle ajoute à la hauteur reste sous un cinquième de sa course. */
const VIBRATO_AU_PLUS = 20;

// ---- Le hasard.

/** Un tirage de 0 à 1 (1 exclu), le même pour la même graine et le même nom (FNV-1a, puis un mélange). */
function tirage(graine: number, nom: string): number {
  let h = 0x811c9dc5 ^ Math.imul(graine | 0, 0x9e3779b1);
  for (let i = 0; i < nom.length; i++) h = Math.imul(h ^ nom.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Une variation en train de se faire : son hasard, son ampleur. */
class Tour {
  constructor(
    private readonly graine: number,
    private readonly rang: number,
    readonly ampleur: number,
  ) {}
  part(nom: string): number {
    return tirage(this.graine, `${this.rang}/${nom}`);
  }
  /**
   * De −1 à 1, plus souvent près de 0. Un même « groupe » (un module) va plus ou moins loin d'une variation à l'autre :
   * l'une change surtout le filtre, l'autre surtout l'enveloppe.
   */
  pas(groupe: string, nom: string): number {
    const poids = 0.4 + 1.4 * this.part(`poids/${groupe}`);
    return Math.min(1, Math.max(-1, poids * (this.part(`${nom}/a`) + this.part(`${nom}/b`) - 1)));
  }
}

// ---- Faire varier.

/** Un réglage varie d'après sa règle. « ou » : le module et son rang, qui nomment son hasard. */
function varierUn(t: Tour, v: Pose, r: Reglage, regle: Regle, ou: string): void {
  const x = valeurParmi(v, r);
  const nom = `${ou}/${r.id}`;
  if (regle.voisins !== undefined) {
    const vers = regle.voisins[x];
    if (vers === undefined || t.part(nom) >= (regle.chance ?? 0) * t.ampleur) return;
    const y = vers[Math.floor(t.part(`${nom}/vers`) * vers.length)];
    if (y !== undefined) poser(v, r, y);
    return;
  }
  if (regle.ecart === undefined) return;
  const bas = Math.min(x, regle.bas ?? r.min);
  const haut = Math.max(x, regle.haut ?? r.max);
  const y = aLaPlace(r, placeDe(r, x) + regle.ecart * t.ampleur * t.pas(ou, nom));
  poser(v, r, Math.min(haut, Math.max(bas, y)));
}

const HZ = (note: number): number => 440 * 2 ** ((note - 69) / 12);

/** La coupure ne descend pas sous la note (un passe-bas), ne monte pas trop loin d'elle (un passe-haut). */
function bornesDeCoupure(type: number, note: number): Regle {
  const n = HZ(note);
  if (type === 2 || type === 9) return { bas: 20, haut: Math.max(400, 2 * n) };
  if (type === 3 || type === 8) return { bas: Math.max(80, 0.8 * n), haut: Math.max(3000, 8 * n) };
  return { bas: Math.max(80, 1.5 * n), haut: 18000 };
}

/** Un son percuté le reste ; un son qui se lève aussi. */
const bornesDAttaque = (attaque: number): Regle => (attaque < 20 ? { haut: 30 } : { bas: 20 });

function varierLeSon(t: Tour, s: FichierSon, garde: Garde): Reglages {
  const avant = s.son.reglages;
  const v: Pose = { ...avant };
  const vivants = modulesVivants(s);
  const fils = s.son.fils.filter((f): f is Fil => f !== null);
  /** Ce que mène cette source porte la hauteur : une chute de grosse caisse, une sirène. */
  const meneLaHauteur = (source: string): boolean => fils.some((f) => f.source === source && estHauteur(f.cible));
  const seul = OSCILLATEURS.filter((o) => vivants.has(o) && lire(avant, `melange.${o}`) > 0).length === 1;

  for (const r of REGLAGES) {
    if (r.retire || !vivants.has(r.prefixe)) continue;
    const enveloppe = r.module === 'enveloppe';
    const filtre = r.module === 'filtre';
    if (enveloppe && (garde === 'enveloppes' || meneLaHauteur(r.prefixe))) continue;
    if (filtre && garde === 'filtres') continue;
    let regle = BORNES_DU_SON[`${r.prefixe}.${r.court}`] ?? BORNES_DU_SON[`${r.module}.${r.court}`];
    if (regle === undefined || sansEffet(avant, r)) continue;
    const x = valeurParmi(avant, r);
    if (r.module === 'melange' && r.court.startsWith('osc')) {
      // Un seul oscillateur : son niveau n'est que celui du son. Un oscillateur muet le reste.
      if (seul || x === 0) continue;
      regle = { ...regle, bas: PLANCHER * x };
    } else if (r.court === 'coupure') {
      regle = { ...regle, ...bornesDeCoupure(lire(avant, `${r.prefixe as 'filtre1'}.type`), s.note) };
    } else if (r.id === 'filtre2.melange') {
      regle = { ...regle, bas: PLANCHER * x };
    } else if (r.id === 'env_ampli.attaque') {
      regle = { ...regle, ...bornesDAttaque(x) };
    } else if (r.id === 'env_ampli.maintien' && x < 10) {
      // Un son qui s'éteint de lui-même s'éteint toujours.
      continue;
    } else if (r.module === 'lfo' && r.court === 'forme' && meneLaHauteur(r.prefixe)) continue;
    const soupcon = x === 0 ? SOUPCON[r.id] : undefined;
    if (soupcon !== undefined) regle = { ...regle, bas: r.min < 0 ? -soupcon : 0, haut: soupcon };
    varierUn(t, v, r, regle, r.prefixe);
  }

  // Le léger désaccord : autour du premier oscillateur, qui tient la note. Deux oscillateurs accordés exactement
  // l'un sur l'autre s'ajoutent comme un seul : les écarter ferait battre et baisser le son.
  if (lire(avant, 'melange.mode') === 0) {
    for (const o of ['osc2', 'osc3'] as const) {
      const fin = reglage(`${o}.fin`);
      const x = valeurParmi(avant, fin);
      const cale = lire(avant, `${o}.demi_tons`) === lire(avant, 'osc1.demi_tons') && x === lire(avant, 'osc1.fin');
      if (!vivants.has(o) || cale) continue;
      poser(v, fin, x + LEGER_DESACCORD * t.ampleur * t.pas(o, `${o}/${fin.id}`));
    }
  }
  return v;
}

/** Les huit macros : au repos, elles ne font rien ; en monter une, c'est déjà varier le son. */
function varierLesMacros(t: Tour, s: FichierSon): readonly Nomme[] {
  const r = reglage('macro.valeur');
  return s.son.macros.map((m, i) => {
    const siens = s.son.fils.filter((f): f is Fil => f !== null && macroDuFil(f) === i + 1);
    // Beaucoup mènent aussi le volume, pour rester au même niveau : celles qui ne mènent que lui ne bougent pas.
    if (siens.every((f) => estNiveau(f.cible))) return m;
    const hauteur = siens.filter((f) => estHauteur(f.cible));
    // Une macro qui déplace la note ne bouge pas ; une qui dose un vibrato, à peine.
    if (hauteur.some((f) => !f.source.startsWith('lfo'))) return m;
    const x = valeurParmi(m.reglages, r);
    const haut = hauteur.length > 0 ? VIBRATO_AU_PLUS : 100;
    const v: Pose = { ...m.reglages };
    varierUn(t, v, r, { ecart: ECART_DE_MACRO, haut: Math.max(x, haut) }, `macro${i + 1}`);
    return { ...m, reglages: v };
  });
}

/** Un fil garde sa source, sa cible, son sens et son signe ; il mène un peu plus, ou un peu moins. */
function varierUnFil(t: Tour, f: Fil, rang: number): Fil {
  if (estNiveau(f.cible) || macroDuFil(f) > 0) return f;
  const lfo = f.source.startsWith('lfo');
  if (estHauteur(f.cible) && !lfo) return f;
  const r = reglage('fil.quantite');
  const octaves = (estHauteur(f.cible) ? ECART_DU_VIBRATO : ECART_DU_FIL) * t.ampleur * t.pas('fils', `fil/${rang}`);
  const v: Pose = { ...f.reglages };
  poser(v, r, valeurParmi(f.reglages, r) * 2 ** octaves);
  return { ...f, reglages: v };
}

function varierUnEffet(t: Tour, e: Effet, emplacement: number): Effet {
  if (!agit(e)) return e;
  const v: Pose = { ...e.reglages };
  for (const r of REGLAGES) {
    if (r.module !== e.sorte || r.retire || r.court === 'sortie') continue;
    const x = valeurParmi(e.reglages, r);
    if (r.genre === 'continu' && (x === r.min || x === r.max)) continue;
    const dite = BORNES_DES_EFFETS[r.id] ?? BORNES_DES_EFFETS[`*.${r.court}`];
    let regle = dite ?? (r.genre === 'continu' && r.seModule ? EFFET_COURANT : FIXE);
    if (r.court === 'melange') regle = { ...regle, bas: PLANCHER * x };
    // Une vitesse calée sur le tempo n'est pas lue : la laisser.
    const [synchro] = r.synchro ?? [];
    const cale = synchro === undefined ? undefined : connu(`${e.sorte}.${synchro}`);
    if (cale !== undefined && valeurParmi(e.reglages, cale) !== 0) continue;
    varierUn(t, v, r, regle, `effet${emplacement}`);
  }
  return { ...e, reglages: v };
}

function varierTable(t: Tour, avant: Reglages, regles: Regles, ou: string): Reglages {
  const v: Pose = { ...avant };
  for (const [id, regle] of Object.entries(regles)) {
    const r = connu(id);
    // Ce qui est à zéro et se dose (un envoi, une saturation) n'apparaît pas de rien.
    if (r !== undefined && valeurParmi(avant, r) !== 0) varierUn(t, v, r, regle, ou);
  }
  return Object.keys(v).length === 0 ? VIDE : v;
}

/** Les réglages d'un seul fût, à l'ampleur de départ (varierUnFut, futs/prendre.ts). */
export const varierDesReglages = (avant: Reglages, graine: number): Reglages =>
  varierTable(new Tour(graine, 0, AMPLEUR_DU_FUT), avant, BORNES_DES_FUTS, 'fut');

/** Une variation (rang : de 0 à 7), avant qu'on la remette à son niveau : pour les essais ; ailleurs, « varier ». */
export function variationBrute(
  s: FichierSon,
  graine: number,
  rang: number,
  ampleur: number,
  garde: Garde = 'rien',
): FichierSon {
  const t = new Tour(graine, rang, ampleur);
  return {
    ...s,
    // Elle n'est plus le son de la DS, ni la version poussée d'un autre.
    ds: '',
    pousseDe: '',
    son: {
      ...s.son,
      reglages: varierLeSon(t, s, garde),
      fils: s.son.fils.map((f, i) => f && varierUnFil(t, f, i)),
      macros: varierLesMacros(t, s),
    },
    futs: s.futs?.map((f, i) => varierTable(t, f, BORNES_DES_FUTS, `fut${i}`)) ?? null,
    effets: garde === 'effets' ? s.effets : s.effets.map((e, i) => e && varierUnEffet(t, e, i)),
    tranche: garde === 'effets' ? s.tranche : varierTable(t, s.tranche, BORNES_DE_LA_TRANCHE, 'tranche'),
  };
}

/** Ce que Varier tolère qu'il manque au niveau d'une variation, en dB. */
const MANQUE_PERMIS = 0.5;
/** Une variation qu'on ne peut pas remettre à son niveau se rapproche du son, de moitié, au plus tant de fois. */
const RETOURS = 3;

/**
 * Huit variations d'un son, toutes à son niveau. Le même son, la même graine et la même ampleur donnent les mêmes huit,
 * à l'octet près une fois écrites ; une ampleur de 0 rend huit fois le même son.
 *
 * Leur niveau est prévu (varier.niveau.ts), pas mesuré : pour un kit, il ne l'est pas.
 * @param graine un entier : « Encore » en prend un autre
 */
export function varier(s: FichierSon, graine: number, comment: CommentVarier = {}): readonly FichierSon[] {
  const visee = intensitePrevue(s);
  return Array.from({ length: NB_VARIATIONS }, (_, i) => aSonNiveau(s, graine, i, comment, visee));
}

/** Une seule variation, la première des huit de cette graine : « Vary », sur place, n'en demande pas plus. */
export const uneVariation = (s: FichierSon, graine: number, comment: CommentVarier = {}): FichierSon =>
  aSonNiveau(s, graine, 0, comment, intensitePrevue(s));

/** La variation de ce rang, au niveau visé (celui du son ; null : on ne sait pas le prévoir). */
function aSonNiveau(
  s: FichierSon,
  graine: number,
  rang: number,
  comment: CommentVarier,
  visee: number | null,
): FichierSon {
  const ampleur = Math.min(1, Math.max(0, comment.ampleur ?? AMPLEUR_DE_DEPART));
  for (let essai = 0; ; essai++) {
    const v = variationBrute(s, graine, rang, ampleur / 2 ** essai, comment.garde ?? 'rien');
    const niveau = intensitePrevue(v);
    if (visee === null || niveau === null) return v;
    const { son, manque } = monterDe(v, visee - niveau);
    if (manque <= MANQUE_PERMIS || essai === RETOURS) return son;
  }
}
