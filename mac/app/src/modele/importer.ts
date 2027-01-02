// D'un projet de la DS à un projet .atelier. L'entrée est le JSON d'« atelier-moteur --importer »
// (mac/contrats/IMPORT.md), et le .sds lui-même, que le projet garde.
//
// Ce qui se joue (tempo, accords, pas, scènes, coupures) devient des réglages de l'Atelier. Les sons de la DS restent
// tels quels dans « ds », à côté de leur traduction, que donne le champ « atelier » de l'import (S14).
//
// Un morceau peut nommer des sons du Lab (« samples », depuis la version 8 de la DS) : l'app les lit sur la carte et les
// donne ici. La voix de l'Atelier le joue, d'un trait, par grains ou en table d'ondes (« nuage.lecture »). Un nuage qui puise
// dans deux samples, elle ne sait pas : la piste reste à la console, qui le joue comme la DS. Celui qui manque : la piste joue
// ses oscillateurs, comme sur une DS dont la carte ne l'a pas.
//
// Les cinq pistes arrivent du côté de l'Atelier (S217) : « piste.cote » y est à sa valeur par défaut, et ne s'écrit
// donc pas. La console ne joue plus un morceau repris que si on le demande (« DS original », aLaConsole dans
// continu.ts). Un morceau repris avant dit 0 dans son fichier, et y reste.
import { borner, FUTS, NOMBRES, reglage, type IdReglage } from '../gen/registre';
import { modeleDuSonDs } from './futs/ds';
import { estSds, ErreurProjet, FORMAT, lireContenu, verifierJson, VERSION_PROJET } from './lire';
import { allegerSonLab, lireSonLab, sonsNommes, type SonLab } from './sonLab';
import {
  BATTERIE,
  DE_LA_SORTE,
  ETATS_MAX,
  MOTIFS,
  nombreDeLaSuite,
  SORTES,
  SAMPLE_SECONDES_MAX,
  VIDE,
  versBase64,
  type Json,
  type Projet,
  type Reglages,
} from './projet';

/** Les réglages d'un son de la DS : ceux d'aujourd'hui, ou les 40 d'un import d'avant la version 10 de ses projets. */
const NB_PARAMS = 68;
const NB_PARAMS_V9 = 40;
const PISTES_DS = 4;
const FUTS_DS = 3;
/** L'octave 3 de la DS est celle de C3 = 60, le 0 de l'Atelier. */
const OCTAVE_DS = 3;
/** Les impulsions d'une noire : l'égrenage de la DS se compte ainsi. */
const PPQN = 24;
const [ACCORDS, BASSE, ARPEGE, MELODIE] = [0, 1, 2, 3];
/** Le mélange des oscillateurs (P_MIX), qui dit à un sample de partir de sa boucle quand il est à fond (DEPART_BOUCLE). */
const [P_MIX, DEPART_BOUCLE] = [4, 127];
/** La lecture d'un nuage (G_LECTURE, le premier de ses octets), quand elle est par grains. */
const PAR_GRAINS = 1;

/** Un objet de l'import. Un champ qui manque ou qui n'est pas ce qu'il devrait est une erreur ; un champ de plus
 * s'ignore. */
class Lu {
  private constructor(
    private readonly o: Readonly<Record<string, Json>>,
    private readonly ou: string,
  ) {}

  static de(v: Json | undefined, ou: string): Lu {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw faute(ou, 'an object is expected');
    return new Lu(v as Readonly<Record<string, Json>>, ou);
  }
  private la(champ: string): string {
    return this.ou === '' ? champ : `${this.ou}.${champ}`;
  }
  brut(champ: string): Json | undefined {
    return Object.hasOwn(this.o, champ) ? this.o[champ] : undefined;
  }
  entier(champ: string): number {
    return entier(this.brut(champ), this.la(champ));
  }
  texte(champ: string): string {
    const v = this.brut(champ);
    if (typeof v !== 'string') throw faute(this.la(champ), 'some text is expected');
    return v;
  }
  objet(champ: string): Lu {
    return Lu.de(this.brut(champ), this.la(champ));
  }
  /** Une liste d'au moins n éléments. */
  liste<T>(champ: string, n: number, un: (v: Json, ou: string) => T): T[] {
    return liste(this.brut(champ), this.la(champ), n, un);
  }
}

function faute(ou: string, quoi: string): ErreurProjet {
  return new ErreurProjet('import', quoi, ou);
}

/** Le son d'une piste : ses réglages, dans l'ordre des P_…. */
function patchDe(p: Lu): number[] {
  const brut = p.brut('patch');
  return p.liste('patch', Array.isArray(brut) && brut.length === NB_PARAMS_V9 ? NB_PARAMS_V9 : NB_PARAMS, entier);
}

function entier(v: Json | undefined, ou: string): number {
  if (typeof v !== 'number' || !Number.isInteger(v)) throw faute(ou, 'a whole number is expected');
  return v;
}

function liste<T>(v: Json | undefined, ou: string, n: number, un: (v: Json, ou: string) => T): T[] {
  if (!Array.isArray(v)) throw faute(ou, 'a list is expected');
  if (v.length < n) throw faute(ou, `${v.length} items, ${n} expected`);
  return (v as readonly Json[]).map((x, i) => un(x, `${ou}[${i}]`));
}

/** Des réglages, dans leurs bornes. */
function valeurs(paires: Partial<Record<IdReglage, number>>): Record<string, number> {
  return Object.fromEntries(Object.entries(paires).map(([id, v]) => [id, borner(reglage(id as IdReglage), v)]));
}

function pasDe(piste: number): (v: Json, ou: string) => Json {
  return (v, ou) => {
    const s = Lu.de(v, ou);
    const val = s.entier('val');
    return valeurs({
      'pas.actif': s.entier('on'),
      'pas.velocite': s.entier('vel'),
      'pas.duree': s.entier('duree'),
      'pas.chance': s.entier('prob'),
      ...(piste === MELODIE ? { 'pas.note': val } : {}),
      ...(piste === BASSE ? { 'pas.degre': val } : {}),
    });
  };
}

function frappe(v: Json, ou: string): Json {
  const s = Lu.de(v, ou);
  return valeurs({
    'frappe.actif': s.entier('on'),
    'frappe.velocite': s.entier('vel'),
    'frappe.chance': s.entier('prob'),
    // Un pas de batterie compte ses frappes là où une piste compte sa durée.
    'frappe.roulement': s.entier('duree'),
  });
}

/** Les sons du Lab qui sont là : ce qu'on en sait, et leurs octets pour le morceau, en base 64. */
type SonsLus = Readonly<Record<string, { readonly son: SonLab; readonly octets: string }>>;

/** Relit et allège ceux qu'on a trouvés, dans l'ordre où le morceau les nomme. Ce qui ne se lit pas manque ; ce qui ne
 * tiendrait pas dans un morceau aussi (ETATS_MAX). */
function relireSons(noms: readonly string[], sons: Readonly<Record<string, Uint8Array>>): SonsLus {
  const lus: Record<string, { son: SonLab; octets: string }> = {};
  let poids = 0;
  for (const nom of noms) {
    const fichier = sons[nom];
    if (nom === '' || fichier === undefined || Object.hasOwn(lus, nom)) continue;
    const son = lireSonLab(fichier);
    if (son === null) continue;
    const octets = versBase64(allegerSonLab(fichier));
    if (poids + octets.length > ETATS_MAX) continue;
    poids += octets.length;
    lus[nom] = { son, octets };
  }
  return lus;
}

/** Les noms d'une liste de l'import ; un import d'avant les samples n'en a pas. */
const nomsDe = (v: Lu, champ: string, n: number): readonly string[] =>
  v.brut(champ) === undefined
    ? Array.from({ length: n }, () => '')
    : v.liste(champ, n, (x) => (typeof x === 'string' ? x : ''));

/** Le son d'usine le plus proche, que dit l'import ; rien, si c'est lui (« prereglage » le nomme) ou s'il ne le dit pas. */
function procheDe(v: Json | undefined): Json | undefined {
  if (!estObjet(v) || typeof v.nom !== 'string' || typeof v.ecart !== 'number') return undefined;
  return { nom: v.nom, ecart: v.ecart };
}

function pisteDe(
  v: Json,
  ou: string,
  t: number,
  tempo: number,
  prereglage: string | null,
  proche: Json | undefined,
  nomme: string,
  sample: SampleJoue | null,
): Json {
  const p = Lu.de(v, ou);
  const mode = p.entier('mode');
  const sorte = SORTES[t] ?? 'melodie';
  return {
    adresse: t,
    ...DE_LA_SORTE[sorte],
    ...(sample !== null && !sample.ici ? { reglages: { 'piste.cote': 0 } } : {}),
    ds: {
      patch: patchDe(p),
      prereglage,
      ...(prereglage === null && proche !== undefined ? { proche } : {}),
      ...(nomme === '' ? {} : { sample: nomme }),
      canal: p.entier('canal'),
      sortie: p.entier('sortie'),
    },
    son:
      sample === null ? { nom: prereglage ?? '' } : { nom: sample.nom, ...(sample.ici ? { sample: sample.ici } : {}) },
    motif: {
      ...MOTIFS[sorte],
      ...valeurs({
        'motif.longueur': p.entier('longueur'),
        'motif.octave': p.entier('octave'),
        ...(t === ACCORDS ? { 'motif.egrenage': (mode * 60_000) / (tempo * PPQN) } : {}),
        ...(t === ARPEGE ? { 'motif.sens': mode, 'motif.octaves': p.entier('etendue') } : {}),
      }),
    },
    pas: p.liste('pas', 1, pasDe(t)),
    tranche: valeurs({ 'tranche.muet': p.entier('muet') }),
  };
}

/** Le son du Lab d'une piste : son nom à l'écran, et ce que la voix de l'Atelier en joue ; rien si c'est à la console. */
interface SampleJoue {
  readonly nom: string;
  readonly ici: Reglages | null;
}

/** Le sample d'un fût : sa première zone, jouée une fois à sa fréquence, comme sur la DS ; une minute au plus ici. */
function sampleDuFut(nom: string, son: SonLab): Json {
  const zone = son.zones[0]?.octets ?? new Uint8Array();
  const trames = Math.min(zone.length / (2 * son.canaux), SAMPLE_SECONDES_MAX * son.frequence);
  const octets = zone.slice(0, Math.floor(trames) * 2 * son.canaux);
  return { nom, frequence: son.frequence, canaux: son.canaux, octets: versBase64(octets) };
}

function batterieDe(b: Lu, samples: readonly string[], etouffe: readonly number[], sons: SonsLus): Json {
  const pas = b.liste('pas', FUTS_DS, (v, ou) => liste(v, ou, 1, frappe));
  const son = b.liste('son', FUTS_DS, (v, ou) => liste(v, ou, 4, entier));
  const modele = b.liste('modele', FUTS_DS, entier);
  const muets = b.entier('muets');
  return {
    adresse: BATTERIE,
    ...DE_LA_SORTE.batterie,
    ds: {
      son,
      modele,
      echo: b.liste('echo', FUTS_DS, entier),
      volume: b.entier('volume'),
      envoi: b.entier('envoi'),
      canal: b.entier('canal'),
      sortie: b.entier('sortie'),
      ...(samples.some((n) => n !== '') ? { samples } : {}),
    },
    motif: valeurs({ 'motif.longueur': b.entier('longueur') }),
    futs: FUTS.map(([, note], f) => {
      const [accord = 0, declin = 0, timbre = 0, volume = 0] = son[f] ?? [];
      const sample = sons[samples[f] ?? ''];
      return {
        reglages: valeurs({
          'fut.note': note,
          ...(f < FUTS_DS
            ? {
                'fut.modele': modeleDuSonDs(modele[f] ?? 0),
                'fut.ds_accord': accord,
                'fut.ds_declin': declin,
                'fut.ds_timbre': timbre,
                'fut.ds_volume': volume,
                'fut_jeu.muet': (muets >> f) & 1,
                'fut.groupe': etouffe[f] ?? 0,
              }
            : {}),
        }),
        frappes: pas[f] ?? [],
        ...(sample === undefined ? {} : { echantillon: sampleDuFut(sample.son.nom, sample.son) }),
      };
    }),
    tranche: valeurs({ 'tranche.muet': b.entier('muet') }),
  };
}

/** Une scène : ce qui joue, bit par bit (les quatre pistes, la batterie, ses trois fûts). */
function scene(v: Json, ou: string): Json {
  const s = Lu.de(v, ou);
  const jouent = s.entier('jouent');
  const cibles: readonly IdReglage[] = [
    'scene.accords',
    'scene.basse',
    'scene.arpege',
    'scene.melodie',
    'scene.batterie',
    'scene.fut1',
    'scene.fut2',
    'scene.fut3',
  ];
  return {
    nom: s.texte('nom'),
    reglages: {
      ...valeurs({ 'scene.cycle': s.entier('cycle') }),
      ...suiteDe(s),
      ...Object.fromEntries(cibles.map((id, i) => [id, (jouent >> i) & 1])),
    },
  };
}

/** Ses accords : la progression qu'elle joue est la suite de même rang ; A ne s'écrit pas, un import d'avant ne la dit pas. */
const suiteDe = (s: Lu): Json & object =>
  s.brut('progression') === undefined || s.entier('progression') === 0
    ? {}
    : valeurs({ 'scene.suite': s.entier('progression') });

function accord(v: Json, ou: string): Json {
  const a = Lu.de(v, ou);
  return valeurs({
    'accord.fondamentale': a.entier('fond'),
    'accord.qualite': a.entier('qualite'),
    'accord.renversement': a.entier('renv'),
    'accord.voicing': a.entier('voicing'),
    'accord.octave': a.entier('octave') - OCTAVE_DS,
    'accord.duree': a.entier('duree'),
  });
}

const estObjet = (v: Json | undefined): v is Reglages => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Pose « plus » par-dessus « base » : objet dans objet, liste place par place ; un null y laisse la base. */
function fusionner(base: Json | undefined, plus: Json | undefined): Json {
  if (plus === undefined || plus === null) return base ?? null;
  if (estObjet(base) && estObjet(plus)) {
    const cles = new Set([...Object.keys(base), ...Object.keys(plus)]);
    return Object.fromEntries([...cles].map((c) => [c, fusionner(base[c], plus[c])]));
  }
  if (Array.isArray(base) && Array.isArray(plus)) {
    const [b, q] = [base as readonly Json[], plus as readonly Json[]];
    return Array.from({ length: Math.max(b.length, q.length) }, (_, i) => fusionner(b[i], q[i]));
  }
  return plus;
}

/**
 * Le projet d'un .sds. Lève une ErreurProjet (code « import ») si l'import ne se lit pas.
 * @param vidage ce qu'écrit « atelier-moteur --importer », texte ou déjà relu
 * @param sds les octets du fichier de la DS
 * @param fichiers les sons du Lab qu'on a trouvés, par le nom que leur donne le morceau
 */
export function importerProjet(
  vidage: unknown,
  sds: Uint8Array,
  fichiers: Readonly<Record<string, Uint8Array>> = {},
): Projet {
  let brut = vidage;
  if (typeof vidage === 'string') {
    try {
      brut = JSON.parse(vidage);
    } catch {
      throw new ErreurProjet('import', 'the DS import can’t be read');
    }
  }
  const v = Lu.de(verifierJson(brut), '');
  if (v.brut('format') !== 'takotakt-ds') throw new ErreurProjet('import', 'this is not the import of a DS song');
  const base64 = versBase64(sds);
  if (!estSds(base64)) throw new ErreurProjet('import', 'this file is not a DS song');

  const tempo = borner(reglage('morceau.tempo'), v.entier('tempo'));
  const nbAccords = v.entier('nb_accords');
  const nbScenes = v.entier('nb_scenes');
  // Les progressions B à H (depuis la version 11), chacune à sa place : une liste vide, elle n'est pas écrite.
  const progressions =
    v.brut('progressions') === undefined
      ? []
      : v.liste('progressions', 0, (l, ou) => liste(l, ou, 0, accord).slice(0, NOMBRES.accords));
  const ecrites = progressions.slice(0, NOMBRES.suites - 1);
  const derniere = ecrites.findLastIndex((l) => l.length > 0);
  const accords = [v.liste('accords', nbAccords, accord).slice(0, NOMBRES.accords), ...ecrites.slice(0, derniere + 1)];
  // La scène où était la DS, d'où repart sa lecture : ici, la section qu'on montre, d'où repart LOOP.
  const enCours = v.brut('scene') === undefined ? 0 : v.entier('scene');
  const noms = v.liste('prereglages', PISTES_DS, (n) => (typeof n === 'string' ? n : null));
  const proches = v.brut('proches') === undefined ? [] : v.liste('proches', PISTES_DS, (p) => p);
  const pistes = v.liste('pistes', PISTES_DS, (p) => p).slice(0, PISTES_DS);
  const samples = nomsDe(v, 'samples', PISTES_DS);
  const seconds = nomsDe(v, 'samples2', PISTES_DS);
  const samplesDesFuts = nomsDe(v, 'samples_futs', FUTS_DS);
  const sons = relireSons(sonsNommes(brut), fichiers);
  const nuages = v.brut('grains') === undefined ? [] : v.liste('grains', PISTES_DS, (x, ou) => liste(x, ou, 1, entier));
  const envers = v.brut('envers') === undefined ? [] : v.liste('envers', PISTES_DS, entier);
  const etouffe = v.brut('etouffe') === undefined ? [] : v.liste('etouffe', FUTS_DS, entier);
  const seul = v.entier('solo') !== 0;
  /** Un seul instrument : toutes les pistes jouent le son de la première, son sample compris. */
  const sampleDe = (t: number): SampleJoue | null => {
    const de = seul ? 0 : t;
    const nom = samples[de] ?? '';
    const lu = sons[nom];
    if (lu === undefined) return null;
    if (nuages[de]?.[0] === PAR_GRAINS && sons[seconds[de] ?? ''] !== undefined) return { nom: lu.son.nom, ici: null };
    const mix = patchDe(Lu.de(pistes[de], `pistes[${de}]`))[P_MIX];
    return {
      nom: lu.son.nom,
      ici: { nom, boucle: mix === DEPART_BOUCLE ? 1 : 0, envers: envers[de] ?? 0, octets: lu.octets },
    };
  };
  const joues = pistes.map((_, t) => sampleDe(t));
  const fichier: Json = {
    format: FORMAT,
    version: VERSION_PROJET,
    nom: v.texte('nom'),
    origine: {
      ds: v.texte('fichier'),
      sds: base64,
      ...(Object.keys(sons).length === 0
        ? {}
        : { sons: Object.fromEntries(Object.entries(sons).map(([nom, x]) => [nom, x.octets])) }),
      version: v.entier('version'),
      echo_temps: v.entier('echo_temps'),
      echo_retour: v.entier('echo_retour'),
      echo_niveau: v.entier('echo_niveau'),
      volume: v.entier('volume'),
      solo: v.entier('solo'),
    },
    ...(enCours === 0 ? {} : { ecran: { 'compose.section': enCours } }),
    morceau: {
      reglages: valeurs({
        'morceau.tempo': tempo,
        'morceau.swing': v.entier('swing'),
        'morceau.tonique': v.entier('tonique'),
        'morceau.mode': v.entier('mode'),
        'morceau.nb_accords': nbAccords,
        ...Object.fromEntries(ecrites.flatMap((l, g) => (l.length > 0 ? [[nombreDeLaSuite(g + 1), l.length]] : []))),
        'morceau.septiemes': v.entier('septiemes'),
        'morceau.horloge': v.entier('horloge'),
        'morceau.envoi_horloge': v.entier('envoi_horloge'),
        'morceau.depart': v.entier('depart'),
        'morceau.nb_scenes': nbScenes,
      }),
      // Une seule suite : ses accords, sans place vide après eux.
      accords:
        accords.length === 1
          ? (accords[0] ?? [])
          : accords.flatMap((l) => [...l, ...Array.from({ length: NOMBRES.accords - l.length }, () => VIDE)]),
      scenes: v.liste('scenes', nbScenes, scene),
    },
    pistes: [
      ...pistes.map((p, t) => {
        // Le son d'usine le plus proche est celui d'oscillateurs qu'on n'entend pas.
        const sample = joues[t] ?? null;
        const [nom, proche] = sample === null ? [noms[t] ?? null, procheDe(proches[t])] : [null, undefined];
        return pisteDe(p, `pistes[${t}]`, t, tempo, nom, proche, samples[seul ? 0 : t] ?? '', sample);
      }),
      batterieDe(v.objet('batterie'), samplesDesFuts, etouffe, sons),
    ],
  };
  // Les réglages qui redonnent les sons : ceux d'une piste qui joue son sample, à la place de ceux de ses oscillateurs ; et
  // d'un fût qui en joue un, tout ce qui n'est pas lui se tait, à son volume de la DS.
  const atelier = v.brut('atelier');
  const avecSample = v.brut('avec_sample');
  const deLaPiste = (x: Json, t: number): Json =>
    joues[t]?.ici && Array.isArray(avecSample) ? ((avecSample as readonly Json[])[t] ?? x) : x;
  const reprises =
    estObjet(atelier) && Array.isArray(atelier.pistes)
      ? { ...atelier, pistes: (atelier.pistes as readonly Json[]).map(deLaPiste) }
      : atelier;
  const volumes = v.objet('batterie').liste('son', FUTS_DS, (x, ou) => liste(x, ou, 4, entier));
  const futs = samplesDesFuts.map((nom, f): Json =>
    sons[nom] === undefined
      ? null
      : {
          reglages: {
            'fut.couches': 1,
            'fut_echantillon.actif': 1,
            'fut_claque.actif': 0,
            'fut_bruit.actif': 0,
            'fut_couleur.actif': 0,
            'fut_couleur.volume': (100 * (volumes[f]?.[3] ?? 0)) / 127,
          },
        },
  );
  const avecLesFuts = futs.every((f) => f === null)
    ? reprises
    : fusionner(reprises, { pistes: [null, null, null, null, { futs }] });
  const complet = estObjet(avecLesFuts) ? fusionner(fichier, avecLesFuts) : fichier;
  try {
    return lireContenu(complet as Readonly<Record<string, Json>>);
  } catch (e) {
    if (e instanceof ErreurProjet) throw new ErreurProjet('import', `the DS import doesn’t work out (${e.message})`);
    throw e;
  }
}

/** Le projet vient de la DS : la console a de quoi le jouer. */
export const vientDeLaDs = (p: Projet): boolean => p.origine !== null;

/** Ce que devient un son du Lab que nomme le morceau de la DS : l'Atelier le joue, la console le joue (un nuage à deux
 * samples), ou son fichier manquait, et la piste joue ses oscillateurs. */
export type SortDuSample = 'ici' | 'console' | 'manque';

/** Les sons du Lab que cette piste nommait sur la DS, et ce qu'ils deviennent. */
export function samplesDeLaDs(
  p: Projet,
  tranche: number,
): readonly { readonly nom: string; readonly sort: SortDuSample }[] {
  const { sample, samples } = p.pistes[tranche]?.ds ?? VIDE;
  const noms = typeof sample === 'string' ? [sample] : Array.isArray(samples) ? (samples as readonly Json[]) : [];
  const la = (nom: string): SortDuSample =>
    p.origine?.sons?.[nom] === undefined
      ? 'manque'
      : tranche === BATTERIE || p.pistes[tranche]?.son.sample !== undefined
        ? 'ici'
        : 'console';
  return noms.flatMap((nom) => (typeof nom === 'string' && nom !== '' ? [{ nom, sort: la(nom) }] : []));
}

/** Le son de la DS d'une piste, tel quel : ses 68 valeurs (40 dans un morceau importé avant la version 10 de la DS), dans l'ordre des P_… ; null pour la batterie, ou pour un
 * projet qui ne vient pas de la DS. */
export function patchDs(p: Projet, tranche: number): readonly number[] | null {
  const v = (p.pistes[tranche]?.ds ?? VIDE).patch;
  return Array.isArray(v) && v.every((x) => typeof x === 'number') ? v : null;
}
