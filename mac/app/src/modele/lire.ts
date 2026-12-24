// Lire un fichier .atelier : sa version, ses migrations, sa validation. Tout ce qui ne va pas lève une
// ErreurProjet, et rien d'autre : ce qu'elle dit nomme l'endroit du fichier.
import { NOMBRES, reglageNomme } from '../gen/registre';
import {
  BATTERIE,
  deBase64,
  ecrireCible,
  estUnKit,
  LFOS,
  lireCible,
  NOMME_VIDE,
  parTranche,
  PAS_VIDE,
  pisteVide,
  POINTS_MAX,
  TRANCHES_DE_PISTE,
  VIDE,
  type Bus,
  type Effet,
  type Fil,
  type Fut,
  type Json,
  type Nomme,
  type Origine,
  type Pas,
  type Piste,
  type Projet,
  type Reglages,
  type Son,
} from './projet';

export const FORMAT = 'takotakt-atelier';
export const VERSION_PROJET = 3;
/** Ce qu'écrit un projet, selon ce qu'il porte (versionDe, ecrire.ts) : la 3 ne dit de plus que les kits d'une autre piste
 * que la batterie. */
export const VERSION_SANS_KIT_DE_PLUS = 2;
export const VERSION_DES_KITS = 3;
/** Bien plus qu'un projet plein, qui tient dans un mégaoctet ; au-delà, ce n'en est pas un. Plus haut, un fichier fait
 * exprès prendrait des gigaoctets à la page, et le projet ouvert partirait avec elle. */
export const TAILLE_MAX = 8 * 1024 * 1024;
const PROFONDEUR_MAX = 64;

/** illisible : pas du JSON ; format : pas un projet ; version : d'une app plus récente ; contenu : abîmé ;
 * import : ce qu'a rendu l'import de la DS ne va pas. */
export type CodeErreurProjet = 'illisible' | 'format' | 'version' | 'contenu' | 'import';

export class ErreurProjet extends Error {
  override readonly name = 'ErreurProjet';
  constructor(
    readonly code: CodeErreurProjet,
    message: string,
    /** L'endroit du fichier : « pistes[2].son.fils[0].source », ou rien. */
    readonly ou = '',
  ) {
    super(ou === '' ? message : `${ou} : ${message}`);
  }
}

type Objet = Readonly<Record<string, Json>>;

function refuser(ou: string, quoi: string): never {
  throw new ErreurProjet('contenu', quoi, ou);
}

/** Ce qui ferait trébucher la suite : trop profond, un nombre sans fin, une clé qui touche au prototype. */
export function verifierJson(v: unknown, ou = '', profondeur = 0): Json {
  if (profondeur > PROFONDEUR_MAX) return refuser(ou.slice(0, 80), 'trop de niveaux');
  if (typeof v === 'number' && !Number.isFinite(v)) return refuser(ou, 'un nombre fini est attendu');
  if (Array.isArray(v)) v.forEach((x, i) => verifierJson(x, `${ou}[${i}]`, profondeur + 1));
  else if (typeof v === 'object' && v !== null) {
    for (const [cle, x] of Object.entries(v)) {
      const la = ou === '' ? cle : `${ou}.${cle}`;
      if (cle === '__proto__') return refuser(la, 'clé interdite');
      verifierJson(x, la, profondeur + 1);
    }
  }
  return v as Json;
}

function objet(v: Json | undefined, ou: string): Objet {
  if (v === undefined) return VIDE;
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return refuser(ou, 'un objet est attendu');
  return v as Objet;
}

function texte(v: Json | undefined, ou: string): string {
  if (v === undefined) return '';
  return typeof v === 'string' ? v : refuser(ou, 'un texte est attendu');
}

/** Une liste, complétée jusqu'à n par le vide ; un null y est une place libre. */
function liste<T>(v: Json | undefined, ou: string, n: number, vide: T, un: (v: Json, ou: string) => T): readonly T[] {
  if (v === undefined) v = [];
  if (!Array.isArray(v)) return refuser(ou, 'une liste est attendue');
  const l = v as readonly Json[];
  if (l.length > n) return refuser(ou, `${l.length} éléments, ${n} au plus`);
  return Array.from({ length: n }, (_, i) => {
    const x = l[i];
    return x === undefined || x === null ? vide : un(x, `${ou}[${i}]`);
  });
}

/** Les clés que cette version ne connaît pas, gardées telles quelles. */
function autres(o: Objet, connues: readonly string[]): { readonly autres?: Reglages } {
  const inconnues = Object.entries(o).filter(([cle]) => !connues.includes(cle));
  return inconnues.length === 0 ? {} : { autres: Object.fromEntries(inconnues) };
}

/** Une valeur : un nombre pour un réglage connu, n'importe quoi pour un autre. */
function valeur(id: string, v: Json, ou: string): Json {
  if (reglageNomme(id) !== undefined && typeof v !== 'number') return refuser(ou, 'un nombre est attendu');
  return v === 0 ? 0 : v; // −0 s'écrirait 0
}

/** Des réglages. Une valeur hors des bornes reste écrite telle quelle (une version plus neuve a pu les élargir) :
 * c'est à la lecture qu'elle y est ramenée. Celle par défaut ne se garde pas. */
export function lireReglages(v: Json | undefined, ou: string): Reglages {
  const paires = Object.entries(objet(v, ou)).map(([id, x]) => [id, valeur(id, x, `${ou}.${id}`)] as const);
  const ecarts = paires.filter(([id, x]) => {
    const r = reglageNomme(id);
    return r === undefined || r.retire || x !== r.defaut;
  });
  return ecarts.length === 0 ? VIDE : Object.fromEntries(ecarts);
}

function lireVerrous(v: Json | undefined, ou: string): Reglages {
  const paires = Object.entries(objet(v, ou)).map(([cle, x]) => {
    const c = lireCible(cle);
    return [ecrireCible(c.id, c.rang), valeur(c.id, x, `${ou}.${cle}`)] as const;
  });
  return paires.length === 0 ? VIDE : Object.fromEntries(paires);
}

/** Un pas : ses réglages à plat (leur nom a un point), ses verrous, le reste. */
function lirePas(v: Json, ou: string): Pas {
  const o = objet(v, ou);
  const reglages = Object.fromEntries(Object.entries(o).filter(([cle]) => cle.includes('.')));
  const pas: Pas = {
    reglages: lireReglages(reglages, ou),
    verrous: lireVerrous(o.verrous, `${ou}.verrous`),
    ...autres(o, ['verrous', ...Object.keys(reglages)]),
  };
  return pas.reglages === VIDE && pas.verrous === VIDE && pas.autres === undefined ? PAS_VIDE : pas;
}

function lireNomme(v: Json, ou: string): Nomme {
  const o = objet(v, ou);
  return {
    nom: texte(o.nom, `${ou}.nom`),
    reglages: lireReglages(o.reglages, `${ou}.reglages`),
    ...autres(o, ['nom', 'reglages']),
  };
}

export function lireEffet(v: Json, ou: string): Effet {
  const o = objet(v, ou);
  const sorte = texte(o.sorte, `${ou}.sorte`);
  if (sorte === '') return refuser(`${ou}.sorte`, 'il manque la sorte de l’effet');
  return { sorte, reglages: lireReglages(o.reglages, `${ou}.reglages`), ...autres(o, ['sorte', 'reglages']) };
}

function lireFil(v: Json, ou: string): Fil {
  const o = objet(v, ou);
  const source = texte(o.source, `${ou}.source`);
  const cible = texte(o.cible, `${ou}.cible`);
  if (source === '') return refuser(`${ou}.source`, 'il manque la source du fil');
  if (cible === '') return refuser(`${ou}.cible`, 'il manque la cible du fil');
  const c = lireCible(cible);
  return {
    source,
    cible: ecrireCible(c.id, c.rang),
    reglages: lireReglages(o.reglages, `${ou}.reglages`),
    ...autres(o, ['source', 'cible', 'reglages']),
  };
}

/** Ce qui ne va pas dans le dessin d'un LFO, ou null. */
export function fauteDuDessin(points: Json | undefined): string | null {
  if (!Array.isArray(points)) return 'une liste de points est attendue';
  if (points.length > POINTS_MAX) return `${points.length} points, ${POINTS_MAX} au plus`;
  let avant = 0;
  for (const p of points as readonly Json[]) {
    const [x, y, c] = Array.isArray(p) && p.length === 3 ? (p as readonly Json[]) : [];
    if (typeof x !== 'number' || typeof y !== 'number' || typeof c !== 'number') return 'un point a trois nombres';
    if (!(x >= avant && x <= 1)) return 'les points vont de 0 à 1, dans l’ordre';
    if (!(y >= 0 && y <= 1 && c >= -1 && c <= 1)) return 'un point sort de ses bornes';
    avant = x;
  }
  return null;
}

function lireDessins(v: Json | undefined, ou: string): Reglages {
  const paires = Object.entries(objet(v, ou)).filter(([lfo, points]) => {
    if (!LFOS.some((l) => l === lfo)) return true;
    const faute = fauteDuDessin(points);
    if (faute !== null) refuser(`${ou}.${lfo}`, faute);
    return (points as readonly Json[]).length > 0;
  });
  return paires.length === 0 ? VIDE : Object.fromEntries(paires);
}

/** Un son, seul ou dans une piste : la sonothèque garde les siens sous cette forme. */
export function lireSon(v: Json | undefined, ou = 'son'): Son {
  const o = objet(v, ou);
  return {
    nom: texte(o.nom, `${ou}.nom`),
    origine: texte(o.origine, `${ou}.origine`),
    reglages: lireReglages(o.reglages, `${ou}.reglages`),
    fils: liste(o.fils, `${ou}.fils`, NOMBRES.fils, null, lireFil),
    dessins: lireDessins(o.dessins, `${ou}.dessins`),
    macros: liste(o.macros, `${ou}.macros`, NOMBRES.macros, NOMME_VIDE, lireNomme),
    ...autres(o, ['nom', 'origine', 'reglages', 'fils', 'dessins', 'macros']),
  };
}

function lireFut(v: Json, ou: string): Fut {
  const o = objet(v, ou);
  return {
    reglages: lireReglages(o.reglages, `${ou}.reglages`),
    frappes: liste(o.frappes, `${ou}.frappes`, NOMBRES.pas, PAS_VIDE, lirePas),
    ...autres(o, ['reglages', 'frappes']),
  };
}

const CLES_BUS = ['reglages', 'effets', 'tranche'];

function lireBus(v: Json, ou: string): Bus {
  const o = objet(v, ou);
  return {
    reglages: lireReglages(o.reglages, `${ou}.reglages`),
    effets: liste(o.effets, `${ou}.effets`, NOMBRES.emplacements, null, lireEffet),
    tranche: lireReglages(o.tranche, `${ou}.tranche`),
    ...autres(o, CLES_BUS),
  };
}

function lirePiste(o: Objet, ou: string, tranche: number): Piste {
  const reglages = lireReglages(o.reglages, `${ou}.reglages`);
  const kit = estUnKit(tranche, { reglages });
  if (kit && o.pas !== undefined) return refuser(`${ou}.pas`, 'un kit range ses pas dans ses fûts');
  if (!kit && o.futs !== undefined) return refuser(`${ou}.futs`, 'seul un kit a des fûts');
  const futVide = pisteVide(BATTERIE).futs[0] ?? lireFut({}, ou);
  return {
    nom: texte(o.nom, `${ou}.nom`),
    teinte: texte(o.teinte, `${ou}.teinte`),
    reglages,
    son: lireSon(o.son, `${ou}.son`),
    motif: lireReglages(o.motif, `${ou}.motif`),
    pas: kit ? [] : liste(o.pas, `${ou}.pas`, NOMBRES.pas, PAS_VIDE, lirePas),
    futs: kit ? liste(o.futs, `${ou}.futs`, NOMBRES.futs, futVide, lireFut) : [],
    effets: liste(o.effets, `${ou}.effets`, NOMBRES.emplacements, null, lireEffet),
    tranche: lireReglages(o.tranche, `${ou}.tranche`),
    ds: objet(o.ds, `${ou}.ds`),
    ...autres(o, [...CLES_BUS, 'adresse', 'nom', 'teinte', 'son', 'motif', 'pas', 'futs', 'ds']),
  };
}

/** Les pistes, dans l'ordre de leurs places ; chacune dit son adresse, la tranche où elle vit. */
function lirePistes(v: Json | undefined): Pick<Projet, 'pistes' | 'places'> {
  if (v !== undefined && !Array.isArray(v)) return refuser('pistes', 'une liste est attendue');
  const l = (v ?? []) as readonly Json[];
  const max = TRANCHES_DE_PISTE.length;
  if (l.length > max) return refuser('pistes', `${l.length} éléments, ${max} au plus`);
  const lues = new Map<number, Piste>();
  for (const [i, x] of l.entries()) {
    const ou = `pistes[${i}]`;
    const o = objet(x, ou);
    const { adresse } = o;
    if (adresse === undefined) return refuser(`${ou}.adresse`, 'il manque l’adresse de la piste');
    if (typeof adresse !== 'number' || !TRANCHES_DE_PISTE.includes(adresse))
      return refuser(`${ou}.adresse`, 'aucune piste n’a cette adresse');
    if (lues.has(adresse)) return refuser(`${ou}.adresse`, 'une autre piste a déjà cette adresse');
    lues.set(adresse, lirePiste(o, ou, adresse));
  }
  return { pistes: parTranche(lues), places: [...lues.keys()] };
}

function lireOrigine(v: Json | undefined): Origine | null {
  if (v === undefined) return null;
  const o = objet(v, 'origine');
  const sds = texte(o.sds, 'origine.sds');
  if (!estSds(sds)) return refuser('origine.sds', 'le projet de la DS gardé ici est abîmé');
  return { ds: texte(o.ds, 'origine.ds'), sds, ...autres(o, ['ds', 'sds']) };
}

/** Du base 64 qui commence comme un .sds (« SYDS »). Le reste, seul le moteur sait le relire. */
export function estSds(base64: string): boolean {
  try {
    return String.fromCharCode(...deBase64(base64).subarray(0, 4)) === 'SYDS';
  } catch {
    return false;
  }
}

/** Le contenu d'un fichier de la version en cours. */
export function lireContenu(o: Objet): Projet {
  const morceau = objet(o.morceau, 'morceau');
  return {
    nom: texte(o.nom, 'nom'),
    origine: lireOrigine(o.origine),
    morceau: {
      reglages: lireReglages(morceau.reglages, 'morceau.reglages'),
      accords: liste(morceau.accords, 'morceau.accords', NOMBRES.accords, VIDE, lireReglages),
      scenes: liste(morceau.scenes, 'morceau.scenes', NOMBRES.scenes, NOMME_VIDE, lireNomme),
      ...autres(morceau, ['reglages', 'accords', 'scenes']),
    },
    ...lirePistes(o.pistes),
    retours: liste<Json>(o.retours, 'retours', 2, VIDE, (x) => x).map((r, i) => lireBus(r, `retours[${i}]`)),
    general: lireBus(o.general ?? VIDE, 'general'),
    app: lireReglages(o.app, 'app'),
    ecran: objet(o.ecran, 'ecran'),
    ...autres(o, ['format', 'version', 'nom', 'origine', 'morceau', 'pistes', 'retours', 'general', 'app', 'ecran']),
  };
}

// --- Les versions -------------------------------------------------------------------------------

/** D'un fichier d'une version à celui de la suivante. */
export type Migration = (fichier: Objet) => Objet;

/** Les cinq pistes de la version 1, à leur rang. Écrites ici : le contrat peut les renommer, pas un vieux fichier. */
const PISTES_V1 = [
  { nom: 'Accords', teinte: 'rose' },
  { nom: 'Basse', teinte: 'bleu' },
  { nom: 'Arpège', teinte: 'vert' },
  { nom: 'Mélodie', teinte: 'violet' },
  { nom: 'Batterie', teinte: 'cyan' },
];

/** De 1 à 2 : une piste dit son adresse, son nom et sa teinte. La version 1 en avait toujours cinq, dans l'ordre des
 * tranches, et n'écrivait pas les dernières si elles étaient vides. */
function versLa2(f: Objet): Objet {
  const l = f.pistes ?? [];
  if (!Array.isArray(l)) return f; // la lecture le refuse, et dit pourquoi
  const v = l as readonly Json[];
  if (v.length > PISTES_V1.length) refuser('pistes', `${v.length} éléments, ${PISTES_V1.length} au plus`);
  const pistes = PISTES_V1.map((une, i) => ({ ...objet(v[i] ?? VIDE, `pistes[${i}]`), adresse: i, ...une }));
  return { ...f, pistes };
}

/** De 2 à 3 : rien à traduire. La 3 dit seulement qu'une piste autre que la batterie peut être un kit (« piste.sorte ») et
 * porter des fûts, ce qu'aucun fichier de la 2 ne dit. */
const versLa3: Migration = (f) => f;

/** Par version de départ. */
export const MIGRATIONS: ReadonlyMap<number, Migration> = new Map([
  [1, versLa2],
  [2, versLa3],
]);

/** Amène un fichier à la version voulue, une version après l'autre. */
export function migrer(fichier: Objet, vers = VERSION_PROJET, migrations = MIGRATIONS): Objet {
  const v = fichier.version;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) {
    throw new ErreurProjet('version', 'la version du projet est illisible', 'version');
  }
  if (v > vers) {
    throw new ErreurProjet(
      'version',
      `ce projet vient d’une version plus récente de TakoTakt Atelier (format ${v}, ${vers} au plus ici)`,
    );
  }
  let f = fichier;
  for (let n = v; n < vers; n++) {
    const suivante = migrations.get(n);
    if (suivante === undefined) throw new ErreurProjet('version', `le format ${n} ne se relit plus`);
    f = { ...suivante(f), version: n + 1 };
  }
  return f;
}

/** Le projet d'un fichier .atelier. Lève une ErreurProjet s'il ne se lit pas. */
export function lireProjet(fichier: string | Uint8Array): Projet {
  if (fichier.length > TAILLE_MAX) throw new ErreurProjet('illisible', 'le fichier est trop gros pour un projet');
  let brut: unknown;
  try {
    const t = typeof fichier === 'string' ? fichier : new TextDecoder('utf-8', { fatal: true }).decode(fichier);
    brut = JSON.parse(t.replace(/^\ufeff/, ''));
  } catch {
    throw new ErreurProjet('illisible', 'le fichier est abîmé ou incomplet : il ne se lit pas');
  }
  if (
    typeof brut !== 'object' ||
    brut === null ||
    Array.isArray(brut) ||
    !('format' in brut) ||
    brut.format !== FORMAT
  ) {
    throw new ErreurProjet('format', 'ce fichier n’est pas un projet de TakoTakt Atelier');
  }
  // La version d'abord : un format plus récent se dit, quoi qu'il contienne.
  const o = brut as Objet;
  if (typeof o.version === 'number' && o.version > VERSION_PROJET) migrer(o);
  return lireContenu(migrer(verifierJson(o) as Objet));
}
