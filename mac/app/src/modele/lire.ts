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
  PLACES_DE_PLUGIN,
  PLUGIN,
  POINTS_MAX,
  RANGS_DES_ACCORDS,
  SAMPLE_FREQUENCES,
  SAMPLE_SECONDES_MAX,
  SORTES,
  SORTES_DE_SON_DE_FUT,
  TRANCHES_DE_PISTE,
  VIDE,
  type BoutonTenu,
  type Bus,
  octetsEnBase64,
  type Echantillon,
  type SampleSerre,
  type Effet,
  type Fil,
  type Fut,
  type GardeDeSorte,
  type Gardes,
  type Json,
  type Nomme,
  type Origine,
  type Pas,
  type Piste,
  type PluginPose,
  type Projet,
  type Reglages,
  type SampleDePiste,
  type Scene,
  type Son,
  type SonDuFut,
  type BoucleImprimee,
} from './projet';
import { VARIATIONS_PAR_PISTE } from './variations';

export const FORMAT = 'takotakt-atelier';
export const VERSION_PROJET = 10;
/** Ce qu'écrit un projet, selon ce qu'il porte (versionDe, ecrire.ts) : la 3 ne dit de plus que les kits d'une autre piste
 * que la batterie, la 4 que les plugins, la 5 que les samples des fûts, la 6 que les sons du Lab, la 7 que les synthés
 * en plugin, la 8 que les bras imprimés, la 9 que les pas au-delà de soixante-quatre, les scènes au-delà de huit, et ce qu'une
 * scène retient à elle : un tempo, des sons ; la 10 que les suites d'accords des sections, et qu'elles repartent. */
export const VERSION_SANS_KIT_DE_PLUS = 2;
export const VERSION_DES_KITS = 3;
export const VERSION_DES_PLUGINS = 4;
export const VERSION_DES_SAMPLES = 5;
export const VERSION_DES_SONS_DU_LAB = 6;
export const VERSION_DES_SYNTHES = 7;
export const VERSION_DES_IMPRESSIONS = 8;
export const VERSION_DES_HUIT_LETTRES = 9;
export const VERSION_DES_SUITES = 10;
/** Bien plus qu'un projet plein, qui tient dans un mégaoctet, états des plugins et samples à part (ETATS_MAX, projet.ts) ; au-delà, ce n'en est pas un. Plus haut, un fichier fait
 * exprès prendrait des gigaoctets à la page, et le projet ouvert partirait avec elle. */
export const TAILLE_MAX = 18 * 1024 * 1024;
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
    super(ou === '' ? message : `${ou}: ${message}`);
  }
}

type Objet = Readonly<Record<string, Json>>;

function refuser(ou: string, quoi: string): never {
  throw new ErreurProjet('contenu', quoi, ou);
}

/** Ce qui ferait trébucher la suite : trop profond, un nombre sans fin, une clé qui touche au prototype. */
export function verifierJson(v: unknown, ou = '', profondeur = 0): Json {
  if (profondeur > PROFONDEUR_MAX) return refuser(ou.slice(0, 80), 'too many levels');
  if (typeof v === 'number' && !Number.isFinite(v)) return refuser(ou, 'a finite number is expected');
  if (Array.isArray(v)) v.forEach((x, i) => verifierJson(x, `${ou}[${i}]`, profondeur + 1));
  else if (typeof v === 'object' && v !== null) {
    for (const [cle, x] of Object.entries(v)) {
      const la = ou === '' ? cle : `${ou}.${cle}`;
      if (cle === '__proto__') return refuser(la, 'forbidden key');
      verifierJson(x, la, profondeur + 1);
    }
  }
  return v as Json;
}

function objet(v: Json | undefined, ou: string): Objet {
  if (v === undefined) return VIDE;
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return refuser(ou, 'an object is expected');
  return v as Objet;
}

function texte(v: Json | undefined, ou: string): string {
  if (v === undefined) return '';
  return typeof v === 'string' ? v : refuser(ou, 'some text is expected');
}

/** Une liste, complétée jusqu'à n par le vide ; un null y est une place libre. */
function liste<T>(v: Json | undefined, ou: string, n: number, vide: T, un: (v: Json, ou: string) => T): readonly T[] {
  if (v === undefined) v = [];
  if (!Array.isArray(v)) return refuser(ou, 'a list is expected');
  const l = v as readonly Json[];
  if (l.length > n) return refuser(ou, `${l.length} items, ${n} at most`);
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
  if (reglageNomme(id) !== undefined && typeof v !== 'number') return refuser(ou, 'a number is expected');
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

/** Une scène : un nom, des réglages, et ce qu'elle retient de chaque piste (S730). */
function lireScene(v: Json, ou: string): Scene {
  const o = objet(v, ou);
  const sons = Object.entries(objet(o.sons, `${ou}.sons`)).flatMap(([tranche, x]) => {
    const la = `${ou}.sons.${tranche}`;
    if (!TRANCHES_DE_PISTE.some((t) => String(t) === tranche)) return refuser(la, 'no such channel');
    const retenus = lireVerrous(x, la);
    return retenus === VIDE ? [] : [[tranche, retenus] as const];
  });
  return {
    nom: texte(o.nom, `${ou}.nom`),
    reglages: lireReglages(o.reglages, `${ou}.reglages`),
    ...(sons.length === 0 ? {} : { sons: Object.fromEntries(sons) }),
    ...autres(o, ['nom', 'reglages', 'sons']),
  };
}

/** L'identifiant d'une classe VST3, tel que l'écrit le moteur. */
export const estUnIdDePlugin = (id: string): boolean => /^[0-9A-F]{32}$/.test(id);

function lirePlugin(v: Json | undefined, ou: string): PluginPose {
  const o = objet(v, ou);
  const id = texte(o.id, `${ou}.id`);
  if (!estUnIdDePlugin(id)) return refuser(`${ou}.id`, 'the plugin has no valid identity');
  const etat = texte(o.etat, `${ou}.etat`);
  if (!estBase64(etat)) return refuser(`${ou}.etat`, 'the plugin settings kept here are damaged');
  const nom = texte(o.nom, `${ou}.nom`);
  const editeur = texte(o.editeur, `${ou}.editeur`);
  const boutons = liste<BoutonTenu | null>(o.boutons, `${ou}.boutons`, PLACES_DE_PLUGIN, null, lireBoutonTenu);
  return {
    id,
    nom,
    editeur,
    etat,
    ...boutonsPropres(boutons),
    ...autres(o, ['id', 'nom', 'editeur', 'etat', 'boutons']),
  };
}

/** Un numéro de bouton, tel que VST3 les compte : 32 bits. */
export const estUnBouton = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 0xffffffff;

function lireBoutonTenu(v: Json, ou: string): BoutonTenu {
  const o = objet(v, ou);
  if (!estUnBouton(o.bouton)) return refuser(`${ou}.bouton`, 'the plug-in control has no valid number');
  return { bouton: o.bouton, nom: texte(o.nom, `${ou}.nom`), ...autres(o, ['bouton', 'nom']) };
}

/** Les boutons tenus, jusqu'à la dernière place occupée ; la clé n'est pas là quand il n'y en a aucun. */
export function boutonsPropres(boutons: readonly (BoutonTenu | null)[]): Pick<PluginPose, 'boutons'> {
  const n = boutons.findLastIndex((b) => b !== null) + 1;
  return n === 0 ? {} : { boutons: boutons.slice(0, n) };
}

export function lireEffet(v: Json, ou: string): Effet {
  const o = objet(v, ou);
  const sorte = texte(o.sorte, `${ou}.sorte`);
  if (sorte === '') return refuser(`${ou}.sorte`, 'the effect has no type');
  if (sorte === PLUGIN) {
    return {
      sorte,
      reglages: lireReglages(o.reglages, `${ou}.reglages`),
      plugin: lirePlugin(o.plugin, `${ou}.plugin`),
      ...autres(o, ['sorte', 'reglages', 'plugin']),
    };
  }
  return { sorte, reglages: lireReglages(o.reglages, `${ou}.reglages`), ...autres(o, ['sorte', 'reglages']) };
}

/** Le synthé en plugin d'une piste d'instrument, ou de ce qu'elle a laissé dans un type d'instrument. */
function lireSynthe(v: Json | undefined, ou: string, kit: boolean): Pick<Bus, 'synthe'> {
  if (v === undefined) return {};
  if (kit) return refuser(ou, 'a kit is not played by a synth');
  const synthe = lireEffet(v, ou);
  return synthe.sorte === PLUGIN ? { synthe } : refuser(`${ou}.sorte`, 'only a plugin plays a track');
}

/** Au plus deux minutes, à 48 kHz : ce que prend le moteur (piste_imprimee). */
const TRAMES_IMPRIMEES_MAX = 120 * 48_000;
function lireBoucleImprimee(v: Json, ou: string): BoucleImprimee {
  const o = objet(v, ou);
  const entier = (cle: 'variation' | 'impulsions' | 'trames' | 'tete', min: number, max: number): number => {
    const x = o[cle];
    return typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max
      ? x
      : refuser(`${ou}.${cle}`, `a number from ${min} to ${max} is expected`);
  };
  const { gain } = o;
  if (typeof gain !== 'number' || !(Math.abs(gain) <= 96))
    return refuser(`${ou}.gain`, 'the printed loop has no level');
  const octets = texte(o.octets, `${ou}.octets`);
  if (octets === '' || !estBase64(octets)) return refuser(`${ou}.octets`, 'the printed loop kept here is damaged');
  return {
    variation: entier('variation', 0, VARIATIONS_PAR_PISTE - 1),
    impulsions: entier('impulsions', 1, 1 << 20),
    trames: entier('trames', 1, TRAMES_IMPRIMEES_MAX),
    tete: entier('tete', 0, 1 << 16),
    gain,
    octets,
  };
}
/** Un bras imprimé (S642). */
function lireImpression(v: Json | undefined, ou: string, kit: boolean): Pick<Piste, 'imprime'> {
  if (v === undefined) return {};
  if (kit) return refuser(ou, 'a kit is not printed');
  const o = objet(v, ou);
  if (!Array.isArray(o.boucles)) return refuser(`${ou}.boucles`, 'a list is expected');
  const l = o.boucles as readonly Json[];
  if (l.length > VARIATIONS_PAR_PISTE)
    return refuser(`${ou}.boucles`, `${l.length} items, ${VARIATIONS_PAR_PISTE} at most`);
  const boucles = l.map((b, i) => lireBoucleImprimee(b, `${ou}.boucles[${i}]`));
  if (new Set(boucles.map((b) => b.variation)).size < boucles.length)
    return refuser(`${ou}.boucles`, 'two loops for one variation');
  const [cle, ecrit] = [texte(o.cle, `${ou}.cle`), texte(o.ecrit, `${ou}.ecrit`)];
  return { imprime: { cle, ecrit, boucles, ...autres(o, ['cle', 'ecrit', 'boucles']) } };
}

function lireFil(v: Json, ou: string): Fil {
  const o = objet(v, ou);
  const source = texte(o.source, `${ou}.source`);
  const cible = texte(o.cible, `${ou}.cible`);
  if (source === '') return refuser(`${ou}.source`, 'the route has no source');
  if (cible === '') return refuser(`${ou}.cible`, 'the route has no target');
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
  if (!Array.isArray(points)) return 'a list of points is expected';
  if (points.length > POINTS_MAX) return `${points.length} points, ${POINTS_MAX} at most`;
  let avant = 0;
  for (const p of points as readonly Json[]) {
    const [x, y, c] = Array.isArray(p) && p.length === 3 ? (p as readonly Json[]) : [];
    if (typeof x !== 'number' || typeof y !== 'number' || typeof c !== 'number') return 'a point has three numbers';
    if (!(x >= avant && x <= 1)) return 'points go from 0 to 1, in order';
    if (!(y >= 0 && y <= 1 && c >= -1 && c <= 1)) return 'a point is out of bounds';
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

/** Du base 64 qui commence comme un son du Lab (« TSON »). Le reste, seul le moteur sait le relire. */
const estUnSonDuLab = (base64: string): boolean => {
  try {
    return String.fromCharCode(...deBase64(base64.slice(0, 8)).subarray(0, 4)) === 'TSON' && estBase64(base64);
  } catch {
    return false;
  }
};

/** Le son du Lab d'une piste. Ses octets sont là, ou avec l'origine du morceau (« deLOrigine »). */
function lireSampleDePiste(
  v: Json | undefined,
  ou: string,
  deLOrigine: Readonly<Record<string, string>>,
): SampleDePiste | null {
  if (v === undefined || v === null) return null;
  const o = objet(v, ou);
  const nom = texte(o.nom, `${ou}.nom`);
  const { boucle = 0, envers = 0 } = o;
  if (boucle !== 0 && boucle !== 1) return refuser(`${ou}.boucle`, '0 or 1 is expected');
  if (envers !== 0 && envers !== 1 && envers !== 2) return refuser(`${ou}.envers`, '0, 1 or 2 is expected');
  const octets = o.octets === undefined ? deLOrigine[nom] : texte(o.octets, `${ou}.octets`);
  if (octets === undefined) return refuser(`${ou}.octets`, 'the Lab sound this track plays is missing');
  if (!estUnSonDuLab(octets)) return refuser(`${ou}.octets`, 'the Lab sound kept here is damaged');
  return { nom, boucle, envers, octets };
}

/** Un son, seul ou dans une piste : la sonothèque garde les siens sous cette forme. « sons » : ceux du Lab que porte
 * l'origine du morceau. */
export function lireSon(v: Json | undefined, ou = 'son', sons: Readonly<Record<string, string>> = {}): Son {
  const o = objet(v, ou);
  const sample = lireSampleDePiste(o.sample, `${ou}.sample`, sons);
  return {
    nom: texte(o.nom, `${ou}.nom`),
    origine: texte(o.origine, `${ou}.origine`),
    reglages: lireReglages(o.reglages, `${ou}.reglages`),
    fils: liste(o.fils, `${ou}.fils`, NOMBRES.fils, null, lireFil),
    dessins: lireDessins(o.dessins, `${ou}.dessins`),
    macros: liste(o.macros, `${ou}.macros`, NOMBRES.macros, NOMME_VIDE, lireNomme),
    ...(sample === null ? {} : { sample }),
    ...autres(o, ['nom', 'origine', 'reglages', 'fils', 'dessins', 'macros', 'sample']),
  };
}

/** D'où vient le son d'un fût. Ce qui ne se lit pas ne nomme rien, et reste au fichier : ce n'est qu'un nom. */
function lireSonDuFut(v: Json | undefined): SonDuFut | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const { nom, sorte, de = '', x, y, ...reste } = v as Objet;
  const s = SORTES_DE_SON_DE_FUT.find((k) => k === sorte);
  if (typeof nom !== 'string' || s === undefined || typeof de !== 'string' || Object.keys(reste).length > 0)
    return null;
  if (x === undefined && y === undefined) return { nom, sorte: s, de };
  const place = (n: Json | undefined): n is number => typeof n === 'number' && n >= 0 && n <= 1;
  return place(x) && place(y) ? { nom, sorte: s, de, x, y } : null;
}

/** Ce qui empêche le moteur de lire ce sample, ou null : le même jugement que echantillon_lisible (batterie/echantillon.cpp). */
export function fauteDuSample(
  e: Pick<Echantillon, 'frequence' | 'canaux' | 'serre'>,
  octets: number,
  secondes = SAMPLE_SECONDES_MAX,
): string | null {
  if (!(e.frequence >= SAMPLE_FREQUENCES.min && e.frequence <= SAMPLE_FREQUENCES.max))
    return 'its rate is out of bounds';
  const parTrame = 2 * e.canaux;
  if (octets === 0 || (e.serre === undefined && octets % parTrame !== 0)) return 'its data is cut short';
  const trames = e.serre?.trames ?? octets / parTrame;
  return trames > secondes * e.frequence + 0.5 ? 'it is longer than one minute' : null;
}

/** Ce que le décodeur rend de trop au début, au plus : le moteur n'en croit pas davantage. */
const TETE_MAX = 65_536;
function lireSerre(v: Json | undefined, ou: string): SampleSerre | null {
  if (v === undefined) return null;
  const { trames, tete } = objet(v, ou);
  const entier = (n: Json | undefined, min: number, max: number): n is number =>
    typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;
  if (!entier(trames, 1, 0xffff_ffff) || !entier(tete, 0, TETE_MAX))
    return refuser(ou, 'the sample kept here is damaged');
  return { trames, tete };
}

/** Le sample d'un fût, dans un projet ou dans un kit. */
export function lireEchantillon(v: Json | undefined, ou: string): Echantillon | null {
  if (v === undefined || v === null) return null;
  const o = objet(v, ou);
  const { frequence, canaux } = o;
  if (typeof frequence !== 'number' || !Number.isInteger(frequence))
    return refuser(`${ou}.frequence`, 'the sample has no rate');
  if (canaux !== 1 && canaux !== 2) return refuser(`${ou}.canaux`, 'a sample is mono or stereo');
  const octets = texte(o.octets, `${ou}.octets`);
  if (!estBase64(octets)) return refuser(`${ou}.octets`, 'the sample kept here is damaged');
  const serre = lireSerre(o.serre, `${ou}.serre`);
  const e = { nom: texte(o.nom, `${ou}.nom`), frequence, canaux, octets, ...(serre && { serre }) } as const;
  const faute = fauteDuSample(e, octetsEnBase64(octets));
  if (faute !== null) return refuser(`${ou}.octets`, `the sample kept here can’t be played: ${faute}`);
  return { ...e, ...autres(o, ['nom', 'frequence', 'canaux', 'serre', 'octets']) };
}

function lireFut(v: Json, ou: string): Fut {
  const o = objet(v, ou);
  const son = lireSonDuFut(o.son);
  const echantillon = lireEchantillon(o.echantillon, `${ou}.echantillon`);
  return {
    reglages: lireReglages(o.reglages, `${ou}.reglages`),
    frappes: liste(o.frappes, `${ou}.frappes`, NOMBRES.pas, PAS_VIDE, lirePas),
    ...(echantillon === null ? {} : { echantillon }),
    ...(son === null ? {} : { son }),
    ...autres(o, ['reglages', 'frappes', 'echantillon', ...(son === null ? [] : ['son'])]),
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

const lireFuts = (v: Json | undefined, ou: string): readonly Fut[] =>
  liste(v, ou, NOMBRES.futs, pisteVide(BATTERIE).futs[0] ?? lireFut({}, ou), lireFut);

/** Ce qu'une piste a laissé dans un autre type (sortes.ts). */
function lireGarde(v: Json, ou: string, kit: boolean, sons: Readonly<Record<string, string>>): GardeDeSorte {
  const o = objet(v, ou);
  const { adresse } = o;
  if (typeof adresse !== 'number' || !TRANCHES_DE_PISTE.includes(adresse) || (!kit && adresse === BATTERIE))
    return refuser(`${ou}.adresse`, 'no such track has this address');
  if (kit && o.pas !== undefined) return refuser(`${ou}.pas`, 'a kit keeps its steps in its drums');
  if (!kit && o.futs !== undefined) return refuser(`${ou}.futs`, 'only a kit has drums');
  // Aucun, ou tous : une liste vide dit que la piste a gardé les siens.
  const desPas = (l: Json | undefined, la: string): readonly Pas[] =>
    l === undefined ? [] : liste(l, la, NOMBRES.pas, PAS_VIDE, lirePas);
  const rangs = (cle: string, n: number): readonly number[] => {
    const l = o[cle] ?? [];
    const bons = Array.isArray(l) && l.every((k) => Number.isInteger(k) && Number(k) >= 0 && Number(k) < n);
    return bons
      ? (l as readonly number[])
      : refuser(`${ou}.${cle}`, `a list of numbers from 0 to ${n - 1} is expected`);
  };
  return {
    adresse,
    reglages: lireReglages(o.reglages, `${ou}.reglages`),
    motif: lireReglages(o.motif, `${ou}.motif`),
    son: lireSon(o.son, `${ou}.son`, sons),
    effets: liste(o.effets, `${ou}.effets`, NOMBRES.emplacements, null, lireEffet),
    ...lireSynthe(o.synthe, `${ou}.synthe`, kit),
    ...lireImpression(o.imprime, `${ou}.imprime`, kit),
    tranche: lireReglages(o.tranche, `${ou}.tranche`),
    ds: objet(o.ds, `${ou}.ds`),
    futs: kit ? lireFuts(o.futs, `${ou}.futs`) : [],
    pas: desPas(o.pas, `${ou}.pas`),
    verrous: desPas(o.verrous, `${ou}.verrous`),
    vides: rangs('vides', VARIATIONS_PAR_PISTE),
    c3: rangs('c3', NOMBRES.pas),
    ...autres(o, [
      ...CLES_BUS,
      'synthe',
      'imprime',
      'adresse',
      'son',
      'motif',
      'pas',
      'futs',
      'ds',
      'verrous',
      'vides',
      'c3',
    ]),
  };
}

function lireGardes(
  v: Json | undefined,
  ou: string,
  sons: Readonly<Record<string, string>>,
): { readonly gardes?: Gardes } {
  const o = objet(v, ou);
  const siennes = SORTES.flatMap((s) =>
    o[s] === undefined ? [] : [[s, lireGarde(o[s], `${ou}.${s}`, s === 'batterie', sons)] as const],
  );
  const gardes: Gardes = { ...Object.fromEntries(siennes), ...autres(o, SORTES) };
  return Object.keys(gardes).length === 0 ? {} : { gardes };
}

function lirePiste(o: Objet, ou: string, tranche: number, sons: Readonly<Record<string, string>>): Piste {
  const reglages = lireReglages(o.reglages, `${ou}.reglages`);
  const kit = estUnKit(tranche, { reglages });
  if (kit && o.pas !== undefined) return refuser(`${ou}.pas`, 'a kit keeps its steps in its drums');
  if (!kit && o.futs !== undefined) return refuser(`${ou}.futs`, 'only a kit has drums');
  return {
    nom: texte(o.nom, `${ou}.nom`),
    teinte: texte(o.teinte, `${ou}.teinte`),
    reglages,
    son: lireSon(o.son, `${ou}.son`, sons),
    motif: lireReglages(o.motif, `${ou}.motif`),
    pas: kit ? [] : liste(o.pas, `${ou}.pas`, NOMBRES.pas, PAS_VIDE, lirePas),
    futs: kit ? lireFuts(o.futs, `${ou}.futs`) : [],
    effets: liste(o.effets, `${ou}.effets`, NOMBRES.emplacements, null, lireEffet),
    ...lireSynthe(o.synthe, `${ou}.synthe`, kit),
    tranche: lireReglages(o.tranche, `${ou}.tranche`),
    ds: objet(o.ds, `${ou}.ds`),
    ...lireImpression(o.imprime, `${ou}.imprime`, kit),
    ...lireGardes(o.gardes, `${ou}.gardes`, sons),
    ...autres(o, [
      ...CLES_BUS,
      'synthe',
      'adresse',
      'nom',
      'teinte',
      'son',
      'motif',
      'pas',
      'futs',
      'ds',
      'imprime',
      'gardes',
    ]),
  };
}

/** Les pistes, dans l'ordre de leurs places ; chacune dit son adresse, la tranche où elle vit. */
function lirePistes(v: Json | undefined, sons: Readonly<Record<string, string>>): Pick<Projet, 'pistes' | 'places'> {
  if (v !== undefined && !Array.isArray(v)) return refuser('pistes', 'a list is expected');
  const l = (v ?? []) as readonly Json[];
  const max = TRANCHES_DE_PISTE.length;
  if (l.length > max) return refuser('pistes', `${l.length} items, ${max} at most`);
  const lues = new Map<number, Piste>();
  for (const [i, x] of l.entries()) {
    const ou = `pistes[${i}]`;
    const o = objet(x, ou);
    const { adresse } = o;
    if (adresse === undefined) return refuser(`${ou}.adresse`, 'the track has no address');
    if (typeof adresse !== 'number' || !TRANCHES_DE_PISTE.includes(adresse))
      return refuser(`${ou}.adresse`, 'no track has this address');
    if (lues.has(adresse)) return refuser(`${ou}.adresse`, 'another track already has this address');
    lues.set(adresse, lirePiste(o, ou, adresse, sons));
  }
  return { pistes: parTranche(lues), places: [...lues.keys()] };
}

function lireOrigine(v: Json | undefined): Origine | null {
  if (v === undefined) return null;
  const o = objet(v, 'origine');
  const sds = texte(o.sds, 'origine.sds');
  if (!estSds(sds)) return refuser('origine.sds', 'the DS song kept here is damaged');
  const sons = Object.entries(objet(o.sons, 'origine.sons')).map(([nom, x]) => {
    const la = `origine.sons.${nom}`;
    const octets = texte(x, la);
    return estUnSonDuLab(octets) ? ([nom, octets] as const) : refuser(la, 'the Lab sound kept here is damaged');
  });
  return {
    ds: texte(o.ds, 'origine.ds'),
    sds,
    ...(sons.length === 0 ? {} : { sons: Object.fromEntries(sons) }),
    ...autres(o, ['ds', 'sds', 'sons']),
  };
}

/** Du base 64 qui commence comme un .sds (« SYDS »). Le reste, seul le moteur sait le relire. */
export function estSds(base64: string): boolean {
  try {
    return String.fromCharCode(...deBase64(base64).subarray(0, 4)) === 'SYDS';
  } catch {
    return false;
  }
}

function estBase64(texte: string): boolean {
  try {
    deBase64(texte);
    return true;
  } catch {
    return false;
  }
}

/** Le contenu d'un fichier de la version en cours. */
export function lireContenu(o: Objet): Projet {
  const morceau = objet(o.morceau, 'morceau');
  const origine = lireOrigine(o.origine);
  return {
    nom: texte(o.nom, 'nom'),
    origine,
    morceau: {
      reglages: lireReglages(morceau.reglages, 'morceau.reglages'),
      accords: liste(morceau.accords, 'morceau.accords', RANGS_DES_ACCORDS, VIDE, lireReglages),
      scenes: liste(morceau.scenes, 'morceau.scenes', NOMBRES.scenes, NOMME_VIDE as Scene, lireScene),
      ...autres(morceau, ['reglages', 'accords', 'scenes']),
    },
    ...lirePistes(o.pistes, origine?.sons ?? {}),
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
  if (v.length > PISTES_V1.length) refuser('pistes', `${v.length} items, ${PISTES_V1.length} at most`);
  const pistes = PISTES_V1.map((une, i) => ({ ...objet(v[i] ?? VIDE, `pistes[${i}]`), adresse: i, ...une }));
  return { ...f, pistes };
}

/** De 2 à 3 : rien à traduire. La 3 dit seulement qu'une piste autre que la batterie peut être un kit (« piste.sorte ») et
 * porter des fûts, ce qu'aucun fichier de la 2 ne dit. */
const versLa3: Migration = (f) => f;

/** De 3 à 4 : rien à traduire non plus. La 4 dit seulement qu'un emplacement peut porter un plugin du Mac. */
const versLa4: Migration = (f) => f;

/** De 4 à 5 : de même. La 5 dit seulement qu'un fût peut porter un sample. */
const versLa5: Migration = (f) => f;

/** De 5 à 6 : de même. La 6 dit seulement qu'une piste peut jouer un son du Lab, et l'origine en porter. */
const versLa6: Migration = (f) => f;

/** De 6 à 7 : de même. La 7 dit seulement qu'une piste peut être jouée par un synthé en plugin. */
const versLa7: Migration = (f) => f;

/** De 7 à 8 : de même. La 8 dit seulement qu'une piste peut porter son impression. */
const versLa8: Migration = (f) => f;

/** De 8 à 9 : de même. La 9 dit seulement qu'un motif peut avoir cent vingt-huit pas, un morceau seize scènes, et une scène un
 * tempo et des sons à elle. Celles d'avant gardent leurs adresses. */
const versLa9: Migration = (f) => f;

/** De 9 à 10 : de même. La 10 dit seulement qu'une scène peut jouer une autre suite d'accords que celle du morceau, et que les
 * sections peuvent repartir de leur premier pas. Les seize accords d'avant sont la suite A, à leurs adresses. */
const versLa10: Migration = (f) => f;

/** Par version de départ. */
export const MIGRATIONS: ReadonlyMap<number, Migration> = new Map([
  [1, versLa2],
  [2, versLa3],
  [3, versLa4],
  [4, versLa5],
  [5, versLa6],
  [6, versLa7],
  [7, versLa8],
  [8, versLa9],
  [9, versLa10],
]);

/** Amène un fichier à la version voulue, une version après l'autre. */
export function migrer(fichier: Objet, vers = VERSION_PROJET, migrations = MIGRATIONS): Objet {
  const v = fichier.version;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) {
    throw new ErreurProjet('version', 'the song version can’t be read', 'version');
  }
  if (v > vers) {
    throw new ErreurProjet(
      'version',
      `this song comes from a newer version of TakoTakt Atelier (format ${v}, ${vers} at most here)`,
    );
  }
  let f = fichier;
  for (let n = v; n < vers; n++) {
    const suivante = migrations.get(n);
    if (suivante === undefined) throw new ErreurProjet('version', `format ${n} can no longer be read`);
    f = { ...suivante(f), version: n + 1 };
  }
  return f;
}

/** Le projet d'un fichier .atelier. Lève une ErreurProjet s'il ne se lit pas. */
export function lireProjet(fichier: string | Uint8Array): Projet {
  if (fichier.length > TAILLE_MAX) throw new ErreurProjet('illisible', 'the file is too big to be a song');
  let brut: unknown;
  try {
    const t = typeof fichier === 'string' ? fichier : new TextDecoder('utf-8', { fatal: true }).decode(fichier);
    brut = JSON.parse(t.replace(/^\ufeff/, ''));
  } catch {
    throw new ErreurProjet('illisible', 'the file is damaged or incomplete: it can’t be read');
  }
  if (
    typeof brut !== 'object' ||
    brut === null ||
    Array.isArray(brut) ||
    !('format' in brut) ||
    brut.format !== FORMAT
  ) {
    throw new ErreurProjet('format', 'this file is not a TakoTakt Atelier song');
  }
  // La version d'abord : un format plus récent se dit, quoi qu'il contienne.
  const o = brut as Objet;
  if (typeof o.version === 'number' && o.version > VERSION_PROJET) migrer(o);
  return lireContenu(migrer(verifierJson(o) as Objet));
}
