// La forme d'une frappe, sans écran (S320 ; geometrieDeForme() et poignees() d'outils/maquettes_batterie/) : l'échelle du
// temps, où est chaque poignée, ce qu'elle dit, et ce que devient le son quand on la tire. Des fonctions pures.
//
// Une poignée montre ce qu'on entend, les huit molettes du fût comprises. On tire le résultat ; la base, celle qu'on
// écrit, s'en déduit : l'écart que les molettes ajoutent reste le leur.
import { borner, reglage, type IdReglage } from '../../../../../gen/registre';
import { menerLesHuit, noteDeHz, valeurParmi, type Reglages } from '../../../../../modele';
import { nomDeNote } from '../../../../composants/touches';

const lire = (r: Reglages, id: IdReglage): number => valeurParmi(r, reglage(id));
const borne = (x: number, a = 0, b = 1): number => Math.min(Math.max(x, a), b);

// --- La base, d'après le résultat ----------------------------------------------------------------------------------

/** Ce que les huit molettes font de ce réglage : le multiplier, ou lui ajouter (menerLesHuit, modele/futs/huit.ts). */
function parLesHuit(r: Reglages, id: IdReglage): { fois: number; plus: number } {
  const declin = lire(r, 'fut_huit.declin');
  switch (id) {
    case 'fut_corps.declin':
    case 'fut_bruit.declin':
      return { fois: declin, plus: 0 };
    case 'fut_claque.duree':
      return { fois: Math.sqrt(declin), plus: 0 };
    case 'fut_corps.accord':
      return { fois: 2 ** (lire(r, 'fut_huit.accord') / 12), plus: 0 };
    case 'fut_claque.niveau':
      return { fois: 1, plus: lire(r, 'fut_huit.claque') };
    case 'fut_bruit.niveau':
      return { fois: 1, plus: lire(r, 'fut_huit.bruit') };
    case 'fut_couleur.saturation':
      return { fois: 1, plus: lire(r, 'fut_huit.saturation') };
    default:
      return { fois: 1, plus: 0 };
  }
}
/** La valeur à écrire pour qu'on entende celle-là. */
export function baseDe(r: Reglages, id: IdReglage, voulue: number): number {
  const { fois, plus } = parLesHuit(r, id);
  return borner(reglage(id), Number(((voulue - plus) / fois).toPrecision(5)));
}

// --- La géométrie ----------------------------------------------------------------------------------------------------

/** Les quatre cartes du bas, et ce qui sépare le bandeau du rythme, le dessin et elles. */
const [CARTES, ENTRE] = [84, 10];
/** Le bandeau : entier, dans une grande fenêtre, au moins ; et ce qu'a le dessin avant que le bandeau ne soit entier. */
const [BANDEAU, EN_GRAND, AU_MOINS, DESSIN_D_ABORD] = [70, 92, 34, 120];
/** La page dans sa hauteur. Dans une petite fenêtre, c'est le bandeau qui cède, pas le dessin où l'on tire. */
export function partager(hauteur: number, grand: boolean): { readonly bandeau: number; readonly dessin: number } {
  const libre = hauteur - CARTES - 2 * ENTRE;
  const bandeau = borne(libre - DESSIN_D_ABORD, AU_MOINS, grand ? EN_GRAND : BANDEAU);
  return { bandeau, dessin: libre - bandeau };
}

/** Le temps s'étale au début, où tout se joue : la moitié du dessin pour le premier quart du son. */
const ETALE = 0.55;
/** Combien de pas montre le dessin. */
const ECHELLES = [0.5, 1, 2, 4, 8, 16, 32, 64] as const;
const DEMI_TONS_MAX = 48;

export interface Geometrie {
  readonly l: number;
  readonly h: number;
  /** Ce que montre le dessin, en pas et en ms. */
  readonly pas: number;
  readonly duree: number;
  readonly demi: number;
}
/** « dure » : ce que met le son à perdre 60 dB, « parPas » : un pas, en ms. */
export function geometrieDe(l: number, h: number, dure: number, parPas: number): Geometrie {
  // La fin d'un son, de −45 à −60 dB, n'est qu'un trait : elle ne prend pas la moitié du dessin.
  const pas = ECHELLES.find((n) => (0.75 * dure) / parPas < n) ?? 64;
  return { l, h, pas, duree: pas * parPas, demi: Math.max(h / 2 - 14, 10) };
}
export const xDe = (g: Geometrie, ms: number): number => borne(ms / g.duree) ** ETALE * g.l;
export const msA = (g: Geometrie, x: number): number => g.duree * borne(x / g.l) ** (1 / ETALE);
/** Le bas de la note, et ce que monte un demi-ton de chute. */
const bas = (g: Geometrie): number => g.h * 0.77;
const parDemiTon = (g: Geometrie): number => (bas(g) - 18) / DEMI_TONS_MAX;
/** La note qui tombe : « demiTons » au-dessus de celle où elle finit. */
export const yDeLaNote = (g: Geometrie, demiTons: number): number => bas(g) - demiTons * parDemiTon(g);

/** La courbe plie le temps du déclin (coup.cpp) : l'exposant, et l'inverse. */
export const exposantDe = (courbe: number): number => 2 ** (0.015 * courbe);
const courbeDe = (p: number): number => Math.log2(p) / 0.015;
/** Le corps à cet instant, de 0 à 1. */
export const enveloppe = (r: Reglages, ms: number): number =>
  10 ** (-3 * (ms / Math.max(lire(r, 'fut_corps.declin'), 1)) ** exposantDe(lire(r, 'fut_corps.courbe')));
/** De combien de demi-tons la note est encore au-dessus de la sienne. */
export const chuteA = (r: Reglages, ms: number): number =>
  12 *
  Math.log2(
    1 + (2 ** (lire(r, 'fut_corps.chute') / 12) - 1) * Math.exp(-ms / Math.max(lire(r, 'fut_corps.vitesse'), 0.5)),
  );

// --- Les couches -------------------------------------------------------------------------------------------------------

export const COUCHES = ['corps', 'claque', 'bruit', 'couleur'] as const;
export type CoucheDeForme = (typeof COUCHES)[number];
/** Le niveau de chacune, et sa matière. */
export const NIVEAU = {
  corps: 'fut_corps.niveau',
  claque: 'fut_claque.niveau',
  bruit: 'fut_bruit.niveau',
  couleur: 'fut_couleur.saturation',
} as const satisfies Record<CoucheDeForme, IdReglage>;
export const MATIERE = {
  corps: 'fut_corps.onde',
  claque: 'fut_claque.sorte',
  bruit: 'fut_bruit.sorte',
  couleur: 'fut_couleur.genre',
} as const satisfies Record<CoucheDeForme, IdReglage>;
export const ACTIF = {
  corps: 'fut_corps.actif',
  claque: 'fut_claque.actif',
  bruit: 'fut_bruit.actif',
  couleur: 'fut_couleur.actif',
} as const satisfies Record<CoucheDeForme, IdReglage>;
export const unSample = (r: Reglages): boolean => lire(r, 'fut_echantillon.actif') >= 0.5;
/** Ce que règle la carte de cette couche. Un sample prend la place du corps : son niveau, et son sens pour matière. */
export const reglagesDeLaCouche = (
  r: Reglages,
  c: CoucheDeForme,
): { readonly niveau: IdReglage; readonly matiere: IdReglage; readonly actif: IdReglage } =>
  c === 'corps' && unSample(r)
    ? { niveau: 'fut_echantillon.niveau', matiere: 'fut_echantillon.sens', actif: 'fut_echantillon.actif' }
    : { niveau: NIVEAU[c], matiere: MATIERE[c], actif: ACTIF[c] };
/** Ce qu'on entend de cette couche, de 0 à 100 ; éteinte, 0. « r » : les huit molettes appliquées. */
export function niveauDe(r: Reglages, c: CoucheDeForme): number {
  const { actif, niveau } = reglagesDeLaCouche(r, c);
  return lire(r, actif) >= 0.5 ? lire(r, niveau) : 0;
}

// --- Les poignées ------------------------------------------------------------------------------------------------------

export const POIGNEES = ['longueur', 'souffle', 'chute', 'vitesse', 'note', 'claque', 'bruit', 'debut', 'fin'] as const;
export type NomDePoignee = (typeof POIGNEES)[number];
export interface Etiquette {
  readonly x: number;
  readonly y: number;
  readonly l: number;
}
export interface Poignee {
  readonly nom: NomDePoignee;
  /** Où elle est vraiment ; ce qu'on tire part de là. */
  readonly x: number;
  readonly y: number;
  /** Où on la voit : écartée des autres, et jamais hors du dessin. */
  readonly vx: number;
  readonly vy: number;
  readonly dit: string;
  /** Le coin de son étiquette, compté du dessin, et la largeur qu'elle a. */
  readonly mot: Etiquette;
  readonly teinte: 'fut' | 'citron' | 'blanc' | 'gris';
  readonly sens: 'xy' | 'x' | 'y';
}

/** Une poignée avant qu'on lui trouve sa place. */
type Nue = Omit<Poignee, 'vx' | 'vy' | 'mot'>;

/** Deux centres plus proches que cela : l'une cacherait l'autre. */
export const ECART = 26;
const BORD = 14;
const MORCEAU = 0.18;
/** Ce que mène une flèche du clavier, en pixels : un demi-ton pour la note et la chute. */
export const cranDe = (g: Geometrie, nom: NomDePoignee): number =>
  nom === 'note' ? DEMI_TON : nom === 'chute' ? parDemiTon(g) : 4;
/** Combien de fois sa vitesse la chute dure-t-elle, à sa poignée. */
const CHUTE = 1.6;
/** Ce qu'il faut monter pour un demi-ton de Note, en pixels. */
const DEMI_TON = 9;

/** Sous l'axe, ce qui s'ajoute au son : plus bas, plus fort. */
const yDuNiveau = (g: Geometrie, n: number): number => g.h / 2 + 16 + (n / 100) * (g.h / 2 - 46);
const niveauA = (g: Geometrie, y: number): number => borne((y - g.h / 2 - 16) / (g.h / 2 - 46)) * 100;
const ms = (x: number): string => `${x < 10 ? Math.round(10 * x) / 10 : Math.round(x)} ms`;

/** Chacune à sa place, dans l'ordre ; celle qui tomberait sur une autre s'écarte, vers la droite tant qu'il y a la place. */
function ecarter(g: Geometrie, l: readonly Nue[]): Omit<Poignee, 'mot'>[] {
  const posees: Omit<Poignee, 'mot'>[] = [];
  const libre = (x: number, y: number): boolean => posees.every((q) => Math.hypot(q.vx - x, q.vy - y) >= ECART);
  for (const p of l) {
    const x = borne(p.x, BORD, g.l - BORD);
    const y = borne(p.y, BORD, g.h - BORD);
    let vx = x;
    for (let d = 0; d <= g.l && !libre(vx, y); d += 4) {
      vx = x + d;
      if (vx > g.l - BORD || !libre(vx, y)) vx = x - d;
      if (vx < BORD) vx = Math.min(x + d, g.l - BORD);
    }
    posees.push({ ...p, vx, vy: y });
  }
  return posees;
}

/** La hauteur d'une étiquette, et sa largeur au plus : ses marges, puis chaque signe à dix points et demi. */
export const HAUT_DU_MOT = 18;
const largeurDuMot = (texte: string): number => Math.ceil(19 + 6.7 * texte.length);
/** Le coin de l'étiquette sous le centre de sa poignée, quand rien ne gêne : assez haut ou assez bas pour que deux qui se
 * suivent ne se touchent pas. */
const SOUS_LE_CENTRE: Partial<Record<NomDePoignee, number>> = { longueur: -27, souffle: -27, note: -27, vitesse: -4 };

/** Une étiquette à côté de chaque poignée, à droite d'abord. Deux ne se recouvrent jamais ; tant qu'il y a la place, aucune
 * ne cache une poignée non plus. « noms » : ce que chacune écrit devant sa valeur. */
function etiqueter(
  g: Geometrie,
  l: readonly Omit<Poignee, 'mot'>[],
  noms: Readonly<Record<NomDePoignee, string>>,
): Poignee[] {
  const mises: Etiquette[] = [];
  const entreMots = ({ x, y, l: large }: Etiquette): boolean =>
    mises.every((q) => x >= q.x + q.l + 2 || q.x >= x + large + 2 || Math.abs(y - q.y) >= HAUT_DU_MOT + 1);
  const surAucune = ({ x, y, l: large }: Etiquette): boolean =>
    l.every((q) => q.vx + 9 <= x || q.vx - 9 >= x + large || q.vy + 9 <= y || q.vy - 9 >= y + HAUT_DU_MOT);
  return l.map((p) => {
    const large = Math.min(largeurDuMot(`${noms[p.nom]} ${p.dit}`), g.l);
    const [droite, gauche] = [p.vx + 13, p.vx - 13 - large];
    const y0 = p.vy + (SOUS_LE_CENTRE[p.nom] ?? -9);
    const a = (x: number, y: number): Etiquette => ({ x, y, l: large });
    const basDuDessin = g.h - HAUT_DU_MOT - 1;
    const tient = (m: Etiquette): boolean => m.x >= 0 && m.x + large <= g.l && entreMots(m);
    /** La plus proche de celles qui tiennent, sur aucune poignée si possible. */
    const choisir = (places: readonly { mot: Etiquette; loin: number }[]): Etiquette | undefined => {
      const l_ = places.filter((q) => tient(q.mot)).sort((u, v) => u.loin - v.loin);
      return (l_.find((q) => surAucune(q.mot)) ?? l_[0])?.mot;
    };
    // À droite, puis à gauche, un peu plus haut ou plus bas s'il le faut.
    const cote: { mot: Etiquette; loin: number }[] = [];
    for (const [x, detour] of [
      [droite, 0],
      [gauche, 12],
    ] as const) {
      cote.push({ mot: a(x, borne(y0, 1, basDuDessin)), loin: detour });
      for (let y = 1; y <= basDuDessin; y += 3) cote.push({ mot: a(x, y), loin: detour + Math.abs(y - y0) });
    }
    const partout = (): { mot: Etiquette; loin: number }[] => {
      const l_: { mot: Etiquette; loin: number }[] = [];
      for (let x = 0; x <= g.l - large; x += 12)
        for (let y = 1; y <= basDuDessin; y += 6)
          l_.push({ mot: a(x, y), loin: Math.hypot(x + large / 2 - p.vx, y + HAUT_DU_MOT / 2 - p.vy) });
      return l_;
    };
    const mot = choisir(cote) ?? choisir(partout()) ?? a(0, 1);
    mises.push(mot);
    return { ...p, mot };
  });
}

/** Les poignées de ce son. « r » : les huit molettes appliquées ; « corps » : la crête du corps sur celle de tout le
 * dessin, de 0 à 1 ; « noms » : ceux qu'écrivent leurs étiquettes. */
export function poigneesDe(
  g: Geometrie,
  r: Reglages,
  corps: number,
  noms: Readonly<Record<NomDePoignee, string>>,
): Poignee[] {
  const l: Nue[] = [];
  const y0 = g.h / 2;
  if (unSample(r)) {
    const [de, a] = [lire(r, 'fut_echantillon.debut'), lire(r, 'fut_echantillon.fin')];
    l.push({ nom: 'debut', x: (de / 100) * g.l, y: y0, dit: `${Math.round(de)} %`, teinte: 'fut', sens: 'x' });
    l.push({ nom: 'fin', x: (a / 100) * g.l, y: y0, dit: `${Math.round(a)} %`, teinte: 'fut', sens: 'x' });
  } else if (niveauDe(r, 'corps') > 0) {
    const [declin, chute, vitesse, accord] = [
      lire(r, 'fut_corps.declin'),
      lire(r, 'fut_corps.chute'),
      lire(r, 'fut_corps.vitesse'),
      lire(r, 'fut_corps.accord'),
    ];
    const y = y0 - enveloppe(r, MORCEAU * declin) * corps * g.demi;
    l.push({ nom: 'longueur', x: xDe(g, MORCEAU * declin), y, dit: ms(declin), teinte: 'fut', sens: 'xy' });
    l.push({
      nom: 'chute',
      x: 15,
      y: yDeLaNote(g, chute),
      dit: `+${Math.round(chute)} st`,
      teinte: 'citron',
      sens: 'y',
    });
    const reste = yDeLaNote(g, chuteA(r, CHUTE * vitesse));
    l.push({ nom: 'vitesse', x: xDe(g, CHUTE * vitesse), y: reste, dit: ms(vitesse), teinte: 'citron', sens: 'x' });
    const dit = `${nomDeNote(borne(noteDeHz(accord), 0, 127))} ${Math.round(accord)} Hz`;
    l.push({ nom: 'note', x: g.l - 16, y: yDeLaNote(g, 0), dit, teinte: 'citron', sens: 'y' });
  } else {
    const [declin, n] = [lire(r, 'fut_bruit.declin'), niveauDe(r, 'bruit')];
    const y = y0 - g.demi * (0.12 + 0.008 * n);
    l.push({ nom: 'souffle', x: xDe(g, 0.3 * declin), y, dit: ms(declin), teinte: 'fut', sens: 'xy' });
  }
  const [claque, duree] = [niveauDe(r, 'claque'), lire(r, 'fut_claque.duree')];
  l.push({
    nom: 'claque',
    x: xDe(g, duree + lire(r, 'fut_claque.retard')),
    y: yDuNiveau(g, claque),
    dit: claque > 0 ? ms(duree) : 'off',
    teinte: 'blanc',
    sens: 'xy',
  });
  if (unSample(r) || niveauDe(r, 'corps') > 0) {
    const [bruit, declin] = [niveauDe(r, 'bruit'), lire(r, 'fut_bruit.declin')];
    const dit = bruit > 0 ? ms(declin) : 'off';
    l.push({ nom: 'bruit', x: xDe(g, 0.5 * declin), y: yDuNiveau(g, bruit), dit, teinte: 'gris', sens: 'xy' });
  }
  return etiqueter(g, ecarter(g, l), noms);
}

/** Ce qu'il faut écrire quand cette poignée, partie de sa place, est menée de (dx, dy). « r » : les réglages du fût au
 * départ du geste, en couches ; « corps » : comme poigneesDe. Revenue à sa place, elle rend la valeur exacte. */
export function tirer(
  g: Geometrie,
  r: Reglages,
  p: Pick<Poignee, 'nom' | 'x' | 'y'>,
  dx: number,
  dy: number,
  corps: number,
): Readonly<Partial<Record<IdReglage, number>>> {
  const v: Partial<Record<IdReglage, number>> = {};
  const vus = menerLesHuit(r);
  const [enX, enY] = [Math.abs(dx) >= 0.5, Math.abs(dy) >= 0.5];
  const poser = (id: IdReglage, bouge: boolean, valeur: () => number): void => {
    v[id] = bouge ? baseDe(r, id, valeur()) : lire(r, id);
  };
  const [x, y, y0] = [p.x + dx, p.y + dy, g.h / 2];
  const t = msA(g, x);
  const allumer = (c: CoucheDeForme): void => {
    if (enY && lire(r, ACTIF[c]) < 0.5) v[ACTIF[c]] = 1;
  };
  switch (p.nom) {
    case 'longueur':
      poser('fut_corps.declin', enX, () => Math.max(t / MORCEAU, 10));
      poser('fut_corps.courbe', enY, () => {
        const e = borne((y0 - y) / g.demi / Math.max(corps, 0.05), 0.004, 0.92);
        return courbeDe(borne(Math.log(-Math.log10(e) / 3) / Math.log(MORCEAU), 0.36, 2.8));
      });
      break;
    case 'souffle':
      poser('fut_bruit.declin', enX, () => Math.max(t / 0.3, 5));
      poser('fut_bruit.niveau', enY, () => borne(((y0 - y) / g.demi - 0.12) / 0.8, 0.02, 1) * 100);
      allumer('bruit');
      break;
    case 'chute':
      poser('fut_corps.chute', enY, () => (bas(g) - y) / parDemiTon(g));
      break;
    case 'vitesse':
      poser('fut_corps.vitesse', enX, () => Math.max(t / CHUTE, 1));
      break;
    case 'note':
      // Du demi-ton où elle est au demi-ton d'après : tirée, elle reste sur les notes.
      poser('fut_corps.accord', enY, () => {
        const n = noteDeHz(lire(vus, 'fut_corps.accord')) + Math.round(-dy / DEMI_TON);
        return 440 * 2 ** ((n - 69) / 12);
      });
      break;
    case 'claque':
      poser('fut_claque.duree', enX, () => Math.max(t - lire(vus, 'fut_claque.retard'), 1));
      poser('fut_claque.niveau', enY, () => niveauA(g, y));
      allumer('claque');
      break;
    case 'bruit':
      poser('fut_bruit.declin', enX, () => Math.max(t / 0.5, 5));
      poser('fut_bruit.niveau', enY, () => niveauA(g, y));
      allumer('bruit');
      break;
    case 'debut':
      poser('fut_echantillon.debut', enX, () => Math.min(borne(x / g.l) * 100, lire(r, 'fut_echantillon.fin') - 1));
      break;
    case 'fin':
      poser('fut_echantillon.fin', enX, () => Math.max(borne(x / g.l) * 100, lire(r, 'fut_echantillon.debut') + 1));
  }
  return v;
}
