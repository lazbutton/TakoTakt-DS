// Les sons de la sonothèque : leur fichier (mac/contrats/SON.md), leur index. En charger un : chargerSon (operations.ts).
// Rien ici ne lit de fichier ni ne rend de son : les mesures viennent de l'index, que le moteur refait.
import { NOMBRES, type IdReglage } from '../gen/registre';
import { ecrireEchantillon, ecrireEffet, ecrireSon, enTexte, estLong } from './ecrire';
import {
  ErreurProjet,
  lireEchantillon,
  lireEffet,
  lireReglages,
  lireSon,
  TAILLE_MAX,
  verifierJson,
  type Migration,
} from './lire';
import { ErreurOperation } from './operations';
import {
  estUnKit,
  repeter,
  VIDE,
  type Echantillon,
  type Effet,
  type Fil,
  type Json,
  type Piste,
  type Projet,
  type Reglages,
  type Son,
  type Sorte,
} from './projet';
import { estSerre } from './sonLab';

export const FORMAT_SON = 'takotakt-son';
export const VERSION_SON = 2;
/** Celle d'un son sans long sample : l'app d'avant la 2 le lit encore. */
const VERSION_SANS_LONG_SAMPLE = 1;
export const FORMAT_INDEX = 'takotakt-sons';

/** Dans leur ordre. On n'ajoute qu'à la fin, ici et dans mac/moteur/src/outils/son.h. */
export const FAMILLES = [
  'nappes',
  'basses',
  'claviers',
  'solos',
  'cloches',
  'percussions',
  'bruitages',
  'textures',
  'voix',
  'kits',
] as const;
export const CARACTERES = ['doux', 'sombre', 'brillant', 'large', 'sale', 'metal', 'bois', 'souffle'] as const;
export type Famille = (typeof FAMILLES)[number];
export type Caractere = (typeof CARACTERES)[number];

/** Les familles où une piste de cette sorte cherche d'abord son son, dans cet ordre. La première est aussi celle d'un
 * son gardé d'une piste dont on ne sait pas d'où vient le son. */
export const FAMILLES_DE_LA_SORTE = {
  accords: ['nappes', 'claviers'],
  basse: ['basses'],
  arpege: ['claviers', 'cloches'],
  melodie: ['solos', 'voix'],
  batterie: ['kits'],
} as const satisfies Record<Sorte, readonly [Famille, ...Famille[]]>;

/** Toutes les familles qui vont à une piste de cette sorte : les siennes d'abord, puis les autres dans leur ordre. Un
 * kit ne prend que des kits, un instrument jamais. */
export function famillesPour(sorte: Sorte): readonly Famille[] {
  const siennes: readonly Famille[] = FAMILLES_DE_LA_SORTE[sorte];
  return sorte === 'batterie' ? siennes : [...siennes, ...FAMILLES.filter((f) => f !== 'kits' && !siennes.includes(f))];
}

/** Ce qu'on dit d'un son, sans ses réglages. Une famille ou un caractère d'une version plus neuve se garde. */
export interface FicheSon {
  readonly nom: string;
  readonly famille: string;
  readonly caracteres: readonly string[];
  /** Deux mots pour la liste : « voix, large ». */
  readonly description: string;
  readonly auteur: string;
  /** La note où il est à sa place. */
  readonly note: number;
  /** Le son de la DS dont il vient, ou rien. */
  readonly ds: string;
  /** L'identifiant du son dont il est la version poussée, ou rien. */
  readonly pousseDe: string;
}

export interface FichierSon extends FicheSon {
  /** Tel que l'attend « poser_son », sans nom ni origine. */
  readonly son: Son;
  /** Les huit fûts d'un kit ; null : un instrument. */
  readonly futs: readonly Reglages[] | null;
  /** Le sample de chacun de ces fûts, s'il en est un qui en porte. */
  readonly echantillons?: readonly (Echantillon | null)[];
  readonly effets: readonly (Effet | null)[];
  /** Ses envois. Le volume est au mixage. */
  readonly tranche: Reglages;
  readonly autres?: Reglages;
}

export interface MesuresSon {
  /** ms. */
  readonly attaque: number;
  readonly duree: number;
  /** Le centre de son spectre, en Hz. */
  readonly brillance: number;
  /** La part du côté dans la puissance, en % ; 0 : mono. */
  readonly largeur: number;
  /** LUFS. */
  readonly intensite: number;
  /** dB. */
  readonly crete: number;
}

/** Un son de l'index. */
export interface SonIndexe extends FicheSon {
  /** « nappes/choeur » : le chemin de son fichier dans mac/sons, sans l'extension. */
  readonly id: string;
  readonly empreinte: string;
  readonly mesures: MesuresSon;
  /** Son volume en 44 colonnes de 50 ms, de 0 à 100. */
  readonly forme: readonly number[];
}

type Objet = Readonly<Record<string, Json>>;
const ENVOIS: readonly IdReglage[] = ['tranche.envoi_echo', 'tranche.envoi_reverbe'];
const NOTE = 60;
const NOTE_DU_FUT: IdReglage = 'fut.note';

function refuser(ou: string, quoi: string): never {
  throw new ErreurProjet('contenu', quoi, ou);
}
function objet(v: Json | undefined, ou: string): Objet {
  if (v === undefined) return VIDE;
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Objet) : refuser(ou, 'an object is expected');
}
function texte(v: Json | undefined, ou: string): string {
  if (v === undefined) return '';
  return typeof v === 'string' ? v : refuser(ou, 'some text is expected');
}
function nombre(v: Json | undefined, ou: string): number {
  return typeof v === 'number' ? v : refuser(ou, 'a number is expected');
}
function liste(v: Json | undefined, ou: string, auPlus = Infinity): readonly Json[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) return refuser(ou, 'a list is expected');
  return v.length <= auPlus ? (v as readonly Json[]) : refuser(ou, `${v.length} items, ${auPlus} at most`);
}

const CLES_FICHE = ['nom', 'famille', 'caracteres', 'description', 'auteur', 'note', 'ds', 'pousse_de'];

function lireFiche(o: Objet, ou: string): FicheSon {
  const nom = texte(o.nom, `${ou}nom`);
  if (nom === '') return refuser(`${ou}nom`, 'the sound has no name');
  const note = o.note === undefined ? NOTE : nombre(o.note, `${ou}note`);
  if (!Number.isInteger(note) || note < 0 || note > 127)
    return refuser(`${ou}note`, 'a note from 0 to 127 is expected');
  return {
    nom,
    famille: texte(o.famille, `${ou}famille`),
    caracteres: liste(o.caracteres, `${ou}caracteres`).map((c, i) => texte(c, `${ou}caracteres[${i}]`)),
    description: texte(o.description, `${ou}description`),
    auteur: texte(o.auteur, `${ou}auteur`),
    note,
    ds: texte(o.ds, `${ou}ds`),
    pousseDe: texte(o.pousse_de, `${ou}pousse_de`),
  };
}

/** Par version de départ : ce qui fait d'un fichier de cette version un fichier de la suivante. */
export const MIGRATIONS_SON: ReadonlyMap<number, Migration> = new Map([[VERSION_SANS_LONG_SAMPLE, (f: Objet) => f]]);

/** Amène un fichier de son à la version voulue, une version après l'autre. */
export function migrerSon(fichier: Objet, vers = VERSION_SON, migrations = MIGRATIONS_SON): Objet {
  const v = fichier.version;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) {
    throw new ErreurProjet('version', 'the sound version can’t be read', 'version');
  }
  if (v > vers) {
    throw new ErreurProjet('version', `this sound comes from a newer version of TakoTakt Atelier (format ${v})`);
  }
  let f = fichier;
  for (let n = v; n < vers; n++) {
    const suivante = migrations.get(n);
    if (suivante === undefined) throw new ErreurProjet('version', `format ${n} can no longer be read`);
    f = { ...suivante(f), version: n + 1 };
  }
  return f;
}

function deJson(fichier: string | Uint8Array, format: string, quoi: string): Objet {
  if (fichier.length > TAILLE_MAX) throw new ErreurProjet('illisible', `the file is too big to be ${quoi}`);
  let brut: unknown;
  try {
    brut = JSON.parse(
      typeof fichier === 'string' ? fichier : new TextDecoder('utf-8', { fatal: true }).decode(fichier),
    );
  } catch {
    throw new ErreurProjet('illisible', 'the file is damaged or incomplete: it can’t be read');
  }
  if (typeof brut !== 'object' || brut === null || !('format' in brut) || brut.format !== format) {
    throw new ErreurProjet('format', `this file is not ${quoi} of TakoTakt Atelier`);
  }
  return brut as Objet;
}

/** Le son d'un fichier. Lève une ErreurProjet, et rien d'autre, s'il ne se lit pas. */
export function lireFichierSon(fichier: string | Uint8Array): FichierSon {
  const brut = deJson(fichier, FORMAT_SON, 'a sound');
  // La version d'abord : un format plus récent se dit, quoi qu'il contienne.
  if (typeof brut.version === 'number' && brut.version > VERSION_SON) migrerSon(brut);
  const o = migrerSon(verifierJson(brut) as Objet);
  const futs = liste(o.futs, 'futs', NOMBRES.futs).map((f, i) =>
    f === null ? VIDE : lireReglages(objet(f, `futs[${i}]`).reglages, `futs[${i}].reglages`),
  );
  const echantillons = liste(o.futs, 'futs', NOMBRES.futs).map((f, i) =>
    f === null ? null : lireEchantillon(objet(f, `futs[${i}]`).echantillon, `futs[${i}].echantillon`),
  );
  const effets = liste(o.effets, 'effets', NOMBRES.emplacements).map((e, i) =>
    e === null ? null : lireEffet(e, `effets[${i}]`),
  );
  const connues = ['format', 'version', ...CLES_FICHE, 'son', 'futs', 'effets', 'tranche'];
  const autres = Object.entries(o).filter(([cle]) => !connues.includes(cle));
  return {
    ...lireFiche(o, ''),
    son: { ...lireSon(o.son), nom: '', origine: '' },
    futs: futs.length === 0 ? null : [...futs, ...repeter(NOMBRES.futs - futs.length, VIDE)],
    ...(echantillons.every((e) => e === null)
      ? {}
      : { echantillons: [...echantillons, ...repeter(NOMBRES.futs - echantillons.length, null)] }),
    effets: [...effets, ...repeter(NOMBRES.emplacements - effets.length, null)],
    tranche: lireReglages(o.tranche, 'tranche'),
    ...(autres.length === 0 ? {} : { autres: Object.fromEntries(autres) }),
  };
}

const triees = (v: Reglages): Json => Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)));

/** Une liste coupée après sa dernière place occupée. */
function coupee(l: readonly Json[]): Json {
  const vide = (v: Json | undefined): boolean =>
    v === null || v === undefined || (typeof v === 'object' && Object.keys(v).length === 0);
  let n = l.length;
  while (n > 0 && vide(l[n - 1])) n--;
  return l.slice(0, n);
}

/** Porte-t-il un long sample (S731) ? */
const enPorteUnLong = (s: FichierSon): boolean =>
  (s.son.sample !== undefined && estSerre(s.son.sample.octets)) ||
  (s.echantillons ?? []).some((e) => e !== null && estLong(e));

/** Le fichier d'un son : toujours les mêmes octets pour le même son, ceux qu'écrit aussi le moteur. */
export function ecrireFichierSon(s: FichierSon): string {
  const paires: readonly (readonly [string, Json])[] = [
    ['nom', s.nom],
    ['famille', s.famille],
    ['caracteres', s.caracteres],
    ['description', s.description],
    ['auteur', s.auteur],
    ['note', s.note],
    ['ds', s.ds],
    ['pousse_de', s.pousseDe],
    ['son', ecrireSon({ ...s.son, nom: '', origine: '' })],
    [
      'futs',
      coupee(
        (s.futs ?? []).map((f, i) => {
          const e = s.echantillons?.[i];
          return {
            ...(Object.keys(f).length === 0 ? {} : { reglages: triees(f) }),
            ...(e ? { echantillon: ecrireEchantillon(e) } : {}),
          };
        }),
      ),
    ],
    ['effets', coupee(s.effets.map(ecrireEffet))],
    ['tranche', triees(s.tranche)],
  ];
  const pleines = paires.filter(([, v]) => v !== '' && !(typeof v === 'object' && v && Object.keys(v).length === 0));
  return enTexte({
    format: FORMAT_SON,
    version: enPorteUnLong(s) ? VERSION_SON : VERSION_SANS_LONG_SAMPLE,
    ...Object.fromEntries(pleines),
    ...(triees(s.autres ?? VIDE) as Objet),
  });
}

/** L'index de la sonothèque (mac/sons/index.json). */
export function lireIndex(fichier: string | Uint8Array): readonly SonIndexe[] {
  const o = verifierJson(deJson(fichier, FORMAT_INDEX, 'the sound index')) as Objet;
  return liste(o.sons, 'sons').map((v, i) => {
    const ou = `sons[${i}]`;
    const s = objet(v, ou);
    const m = objet(s.mesures, `${ou}.mesures`);
    const mesure = (cle: string): number => nombre(m[cle], `${ou}.mesures.${cle}`);
    return {
      ...lireFiche(s, `${ou}.`),
      id: texte(s.id, `${ou}.id`),
      empreinte: texte(s.empreinte, `${ou}.empreinte`),
      mesures: {
        attaque: mesure('attaque'),
        duree: mesure('duree'),
        brillance: mesure('brillance'),
        largeur: mesure('largeur'),
        intensite: mesure('intensite'),
        crete: mesure('crete'),
      },
      forme: liste(s.forme, `${ou}.forme`).map((x, k) => nombre(x, `${ou}.forme[${k}]`)),
    };
  });
}

/** L'empreinte des octets d'un fichier, comme dans l'index (FNV-1a, 64 bits). */
export function empreinteDe(octets: Uint8Array): string {
  let h = 0xcbf29ce484222325n;
  for (const o of octets) h = BigInt.asUintN(64, (h ^ BigInt(o)) * 0x100000001b3n);
  return h.toString(16).padStart(16, '0');
}

/** Où tombe un son sur la carte, de 0 à 1 : percuté, tenu ou lent (x) ; du sombre au brillant (y). */
export interface Place {
  readonly x: number;
  readonly y: number;
}

/** Tenue une seconde, une note qui dure moins que cela s'est éteinte d'elle-même. */
const TENU_MS = 950;

/**
 * La place de chaque son sur la carte. À moitié d'après la mesure, à moitié d'après son rang parmi les autres : des
 * sons qui se ressemblent ne tombent pas l'un sur l'autre. Un son percuté est dans la moitié gauche.
 */
export function placesSurLaCarte(sons: readonly SonIndexe[]): ReadonlyMap<string, Place> {
  const borne = (v: number): number => Math.min(1, Math.max(0, v));
  const x = ({ mesures: m }: SonIndexe): number =>
    m.duree < TENU_MS
      ? 0.5 * borne(Math.log(Math.max(m.duree, 14) / 14) / Math.log(TENU_MS / 14))
      : 0.53 +
        0.45 *
          borne((0.75 * Math.log1p(m.attaque / 12)) / Math.log1p(70) + 0.5 * borne((m.duree - 1000) / 1700) ** 0.6);
  const y = ({ mesures: m }: SonIndexe): number => borne(Math.log(m.brillance / 80) / Math.log(9500 / 80));
  const melees = (f: (s: SonIndexe) => number): Map<string, number> => {
    // À égalité, l'identifiant départage : la carte ne dépend pas de l'ordre de la liste.
    const ordre = [...sons].sort((a, b) => f(a) - f(b) || (a.id < b.id ? -1 : 1));
    return new Map(ordre.map((s, i) => [s.id, 0.5 * f(s) + (0.5 * i) / Math.max(1, ordre.length - 1)]));
  };
  const [parX, parY] = [melees(x), melees(y)];
  return new Map(sons.map((s) => [s.id, { x: parX.get(s.id) ?? 0, y: parY.get(s.id) ?? 0 }]));
}

/** Le son d'une piste, prêt à garder dans la sonothèque : tout ce que « chargerSon » y poserait. */
export function sonDeLaPiste(p: Projet, tranche: number, fiche: FicheSon): FichierSon {
  const piste: Piste | undefined = p.pistes[tranche];
  if (piste === undefined) throw new ErreurOperation(`no sound on channel ${tranche}`);
  const sans = (v: Reglages, garder: (id: string) => boolean): Reglages => {
    const e = Object.entries(v).filter(([id]) => garder(id));
    return e.length === 0 ? VIDE : Object.fromEntries(e);
  };
  return {
    ...fiche,
    son: { ...piste.son, nom: '', origine: '' },
    // Un fût coupé ou écouté seul, sa note : c'est le jeu du morceau.
    futs: estUnKit(tranche, piste)
      ? piste.futs.map((f) => sans(f.reglages, (id) => !id.startsWith('fut_jeu.') && id !== NOTE_DU_FUT))
      : null,
    ...(estUnKit(tranche, piste) && piste.futs.some((f) => f.echantillon !== undefined)
      ? { echantillons: piste.futs.map((f) => f.echantillon ?? null) }
      : {}),
    effets: piste.effets,
    tranche: sans(piste.tranche, (id) => ENVOIS.some((e) => e === id)),
  };
}

/** Les fils d'un son que mène cette macro (0 à 7), en source ou en « via ». */
export function filsDeLaMacro(son: Son, rang: number): readonly Fil[] {
  return son.fils.filter(
    (f): f is Fil => f !== null && (f.source === `macro${rang + 1}` || f.reglages['fil.via'] === rang + 1),
  );
}

/** Un son importé qui n'est aucun son d'usine exact, contre le plus proche : l'écart de IMPORT.md (« proches »), en %.
 * Sous le premier seuil (un volume, un envoi qu'on a bougé), c'est encore lui. Sous le second, il en vient ; au-delà,
 * le plus proche ne veut plus rien dire : des réglages tirés au hasard ne tombent jamais à moins de 24 %. */
export const ECART_LE_MEME = 1;
export const ECART_D_APRES = 15;

/** Le son d'usine d'où vient le son importé de cette piste, et s'il l'est encore ; null s'il en est trop loin. */
export function sonProche(p: Projet, tranche: number): { readonly nom: string; readonly leMeme: boolean } | null {
  const v = p.pistes[tranche]?.ds.proche;
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const { nom, ecart } = v as Objet;
  if (typeof nom !== 'string' || typeof ecart !== 'number' || ecart > ECART_D_APRES) return null;
  return { nom, leMeme: ecart <= ECART_LE_MEME };
}
