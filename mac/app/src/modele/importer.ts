// D'un projet de la DS à un projet .atelier. L'entrée est le JSON d'« atelier-moteur --importer »
// (mac/contrats/IMPORT.md), et le .sds lui-même, que le projet garde.
//
// Ce qui se joue (tempo, accords, pas, scènes, coupures) devient des réglages de l'Atelier. Les sons de la DS restent
// tels quels dans « ds », à côté de leur traduction, que donne le champ « atelier » de l'import (S14).
//
// Les cinq pistes arrivent du côté de l'Atelier (S217) : « piste.cote » y est à sa valeur par défaut, et ne s'écrit
// donc pas. La console ne joue plus un morceau repris que si on le demande (« DS original », aLaConsole dans
// continu.ts). Un morceau repris avant dit 0 dans son fichier, et y reste.
import { borner, FUTS, reglage, type IdReglage } from '../gen/registre';
import { estSds, ErreurProjet, FORMAT, lireContenu, verifierJson, VERSION_PROJET } from './lire';
import {
  BATTERIE,
  DE_LA_SORTE,
  MOTIFS,
  SORTES,
  VIDE,
  versBase64,
  type Json,
  type Projet,
  type Reglages,
} from './projet';

const NB_PARAMS = 40;
const PISTES_DS = 4;
const FUTS_DS = 3;
/** L'octave 3 de la DS est celle de C3 = 60, le 0 de l'Atelier. */
const OCTAVE_DS = 3;
/** Les impulsions d'une noire : l'égrenage de la DS se compte ainsi. */
const PPQN = 24;
const [ACCORDS, BASSE, ARPEGE, MELODIE] = [0, 1, 2, 3];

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
  });
}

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
): Json {
  const p = Lu.de(v, ou);
  const mode = p.entier('mode');
  const sorte = SORTES[t] ?? 'melodie';
  return {
    adresse: t,
    ...DE_LA_SORTE[sorte],
    ds: {
      patch: p.liste('patch', NB_PARAMS, entier),
      prereglage,
      ...(prereglage === null && proche !== undefined ? { proche } : {}),
      canal: p.entier('canal'),
      sortie: p.entier('sortie'),
    },
    son: { nom: prereglage ?? '' },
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

function batterieDe(b: Lu): Json {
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
    },
    motif: valeurs({ 'motif.longueur': b.entier('longueur') }),
    futs: FUTS.map(([, note], f) => {
      const [accord = 0, declin = 0, timbre = 0, volume = 0] = son[f] ?? [];
      return {
        reglages: valeurs({
          'fut.note': note,
          ...(f < FUTS_DS
            ? {
                'fut.modele': modele[f] ?? 0,
                'fut.ds_accord': accord,
                'fut.ds_declin': declin,
                'fut.ds_timbre': timbre,
                'fut.ds_volume': volume,
                'fut_jeu.muet': (muets >> f) & 1,
              }
            : {}),
        }),
        frappes: pas[f] ?? [],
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
      ...Object.fromEntries(cibles.map((id, i) => [id, (jouent >> i) & 1])),
    },
  };
}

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
 */
export function importerProjet(vidage: unknown, sds: Uint8Array): Projet {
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
  const noms = v.liste('prereglages', PISTES_DS, (n) => (typeof n === 'string' ? n : null));
  const proches = v.brut('proches') === undefined ? [] : v.liste('proches', PISTES_DS, (p) => p);
  const pistes = v.liste('pistes', PISTES_DS, (p) => p).slice(0, PISTES_DS);
  const fichier: Json = {
    format: FORMAT,
    version: VERSION_PROJET,
    nom: v.texte('nom'),
    origine: {
      ds: v.texte('fichier'),
      sds: base64,
      version: v.entier('version'),
      echo_temps: v.entier('echo_temps'),
      echo_retour: v.entier('echo_retour'),
      echo_niveau: v.entier('echo_niveau'),
      volume: v.entier('volume'),
      solo: v.entier('solo'),
    },
    morceau: {
      reglages: valeurs({
        'morceau.tempo': tempo,
        'morceau.swing': v.entier('swing'),
        'morceau.tonique': v.entier('tonique'),
        'morceau.mode': v.entier('mode'),
        'morceau.nb_accords': nbAccords,
        'morceau.septiemes': v.entier('septiemes'),
        'morceau.horloge': v.entier('horloge'),
        'morceau.envoi_horloge': v.entier('envoi_horloge'),
        'morceau.depart': v.entier('depart'),
        'morceau.nb_scenes': nbScenes,
      }),
      accords: v.liste('accords', nbAccords, accord),
      scenes: v.liste('scenes', nbScenes, scene),
    },
    pistes: [
      ...pistes.map((p, t) => pisteDe(p, `pistes[${t}]`, t, tempo, noms[t] ?? null, procheDe(proches[t]))),
      batterieDe(v.objet('batterie')),
    ],
  };
  const atelier = v.brut('atelier');
  const complet = estObjet(atelier) ? fusionner(fichier, atelier) : fichier;
  try {
    return lireContenu(complet as Readonly<Record<string, Json>>);
  } catch (e) {
    if (e instanceof ErreurProjet) throw new ErreurProjet('import', `the DS import doesn’t work out (${e.message})`);
    throw e;
  }
}

/** Le projet vient de la DS : la console a de quoi le jouer. */
export const vientDeLaDs = (p: Projet): boolean => p.origine !== null;

/** Le son de la DS d'une piste, tel quel : ses 40 valeurs, dans l'ordre des P_… ; null pour la batterie, ou pour un
 * projet qui ne vient pas de la DS. */
export function patchDs(p: Projet, tranche: number): readonly number[] | null {
  const v = (p.pistes[tranche]?.ds ?? VIDE).patch;
  return Array.isArray(v) && v.every((x) => typeof x === 'number') ? v : null;
}
