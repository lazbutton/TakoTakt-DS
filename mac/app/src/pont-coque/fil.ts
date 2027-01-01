// TakoTakt Atelier : une Coque faite d'un fil de texte, pour une coque écrite hors de la page (Swift sur l'iPhone, le
// lanceur des essais sur le Mac). Les règles du fil sont dans coque.ts, « Le fil » ; ce fichier en est le bout de la
// page : il numérote les demandes, attend leurs réponses, met les octets en base64 et les en sort.
//
// La coque n'est pas à croire plus qu'il ne faut : une nouvelle de travers est laissée, une réponse de travers devient
// un échec, et rien ne lève.
import type { Echec, RaisonFichier, Resultat } from '../pont/api';
import { deBase64, versBase64 } from './base64';
import type {
  Coque,
  Demande,
  DemandeDeFichier,
  Entree,
  EntreeCommune,
  FichierDonne,
  MomentDeVie,
  Nouvelle,
  Pose,
  SuiteDuTuyau,
  VersionDeCote,
} from './coque';

const RAISONS: ReadonlySet<string> = new Set<RaisonFichier>([
  'annule',
  'absent',
  'interdit',
  'trop_grand',
  'lecture',
  'ecriture',
  'carte_ds',
  'attend',
  'moteur',
  'illisible',
  'refuse',
]);
const POSES: ReadonlySet<string> = new Set<Pose>(['fait', 'change', 'absent', 'pris']);
const MARQUE = /^[0-9a-f]{64}$/;
const MOMENTS: ReadonlySet<string> = new Set<MomentDeVie>(['devant', 'derriere', 'memoire', 'casque']);

/** Une demande qui attend sa réponse, sans son numéro : le fil le pose. */
type Attendue = Demande extends infer D ? (D extends { n: number } ? Omit<D, 'n'> : never) : never;
type SansReponse = Exclude<Demande, { n: number }>;
type Objet = Record<string, unknown>;

/**
 * Un nom venu du système, en lettres composées (NFC). Un Mac et un iPhone rendent volontiers « é » en deux caractères, et
 * leur disque tient les deux écritures pour le même fichier : sans cela, deux noms pareils à l'œil ne seraient pas égaux
 * ici, et un nom « libre » remplacerait un fichier qui existe.
 */
const compose = (nom: string): string => nom.normalize('NFC');
const objet = (v: unknown): Objet | null => (typeof v === 'object' && v !== null ? (v as Objet) : null);
const refus = (detail: string): Echec => ({ ok: false, raison: 'refuse', detail });

export interface CoqueParFil {
  readonly coque: Coque;
  /** Ce que la coque appelle : à poser sous window.coque.dire. */
  dire(nouvelle: Nouvelle | string): void;
}

/** « poster » : donne un texte à la coque (posteDeLaPage, ou celui d'un essai). */
export function coqueParFil(poster: (texte: string) => void): CoqueParFil {
  let numero = 0;
  const attendues = new Map<number, (reponse: Objet) => void>();
  let tuyau: SuiteDuTuyau | null = null;
  const moments: ((moment: MomentDeVie) => void)[] = [];
  let vieSuivie = false;
  const recus: (() => void)[] = [];
  let recusSuivis = false;
  const changements: (() => void)[] = [];
  let communSuivi = false;

  /** Rend faux si la coque n'est plus là pour l'entendre. */
  function dire(demande: SansReponse): boolean {
    try {
      poster(JSON.stringify(demande));
      return true;
    } catch (e) {
      console.warn('coque : rien ne part', e);
      return false;
    }
  }

  function demander(demande: Attendue): Promise<Objet> {
    return new Promise((ok) => {
      const n = ++numero;
      attendues.set(n, ok);
      try {
        poster(JSON.stringify({ n, ...demande }));
      } catch (e) {
        attendues.delete(n);
        ok({ ...refus(String(e)) });
      }
    });
  }

  /** L'échec que dit une réponse ; null : elle réussit. */
  function echec(r: Objet): Echec | null {
    if (r['ok'] === true) return null;
    const raison = typeof r['raison'] === 'string' && RAISONS.has(r['raison']) ? (r['raison'] as RaisonFichier) : null;
    return { ok: false, raison: raison ?? 'refuse', detail: typeof r['detail'] === 'string' ? r['detail'] : '' };
  }

  async function fait(demande: Attendue): Promise<Resultat<object>> {
    return echec(await demander(demande)) ?? { ok: true };
  }

  /** Des octets donnés par la coque ; null : ce n'en est pas. */
  function octets(v: unknown): Uint8Array<ArrayBuffer> | null {
    if (typeof v !== 'string') return null;
    try {
      return deBase64(v);
    } catch {
      return null;
    }
  }

  function entree(v: unknown): Entree | null {
    const e = objet(v);
    if (e === null || typeof e['nom'] !== 'string' || e['nom'] === '' || e['nom'].includes('/')) return null;
    const nombre = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : 0);
    return {
      nom: compose(e['nom']),
      dossier: e['dossier'] === true,
      taille: nombre(e['taille']),
      modifie: nombre(e['modifie']),
    };
  }

  function entreeCommune(v: unknown): EntreeCommune | null {
    const e = entree(v);
    return e === null ? null : { nom: e.nom, taille: e.taille, modifie: e.modifie, la: objet(v)?.['la'] !== false };
  }
  const marque = (v: unknown): string | null => (typeof v === 'string' && MARQUE.test(v) ? v : null);
  function version(v: unknown): VersionDeCote | null {
    const f = fichier(v);
    const [m, appareil] = [marque(objet(v)?.['marque']), objet(v)?.['appareil']];
    if (f === null || m === null) return null;
    return { ...f, marque: m, appareil: typeof appareil === 'string' ? appareil : '' };
  }

  function fichier(v: unknown): FichierDonne | null {
    const f = objet(v);
    const lus = octets(f?.['octets']);
    if (f === null || lus === null || typeof f['nom'] !== 'string' || f['nom'] === '') return null;
    // Un nom, jamais un chemin : ce qui précède la dernière barre n'est pas à la page.
    return { nom: compose(f['nom'].slice(f['nom'].lastIndexOf('/') + 1)), octets: lus };
  }

  /** Une liste dont chaque élément se lit ; null : pas une liste, ou l'un d'eux est de travers. */
  function liste<T>(v: unknown, lire: (x: unknown) => T | null): T[] | null {
    if (!Array.isArray(v)) return null;
    const lus: T[] = [];
    for (const x of v as unknown[]) {
      const lu = lire(x);
      if (lu === null) return null;
      lus.push(lu);
    }
    return lus;
  }

  const coque: Coque = {
    tuyau: {
      ouvrir: async () => {
        const r = await demander({ quoi: 'tuyau.ouvrir' });
        const non = echec(r);
        if (non !== null) return { ok: false, detail: non.detail };
        if (typeof r['secret'] !== 'string') return { ok: false, detail: 'coque : un moteur sans secret' };
        return { ok: true, secret: r['secret'] };
      },
      ecrire: (o) => void dire({ quoi: 'tuyau.ecrire', octets: versBase64(o) }),
      suivre: (suite) => {
        tuyau = suite;
        return () => {
          if (tuyau === suite) tuyau = null;
        };
      },
    },
    dossier: {
      lister: async (ou) => {
        const r = await demander({ quoi: 'dossier.lister', ou });
        const entrees = liste(r['entrees'], entree);
        return echec(r) ?? (entrees === null ? refus('coque : une liste illisible') : { ok: true, entrees });
      },
      lire: async (nom) => {
        const r = await demander({ quoi: 'dossier.lire', nom });
        const lus = octets(r['octets']);
        return echec(r) ?? (lus === null ? refus('coque : des octets illisibles') : { ok: true, octets: lus });
      },
      ecrire: (nom, o) => fait({ quoi: 'dossier.ecrire', nom, octets: versBase64(o) }),
      retirer: (nom) => fait({ quoi: 'dossier.retirer', nom }),
      deplacer: (de, vers) => fait({ quoi: 'dossier.deplacer', de, vers }),
      faire: (nom) => fait({ quoi: 'dossier.faire', nom }),
      chemin: async (nom) => {
        const r = await demander({ quoi: 'dossier.chemin', nom });
        const non = echec(r);
        if (non !== null) return non;
        return typeof r['chemin'] === 'string' ? { ok: true, chemin: r['chemin'] } : refus('coque : pas de chemin');
      },
    },
    commun: {
      ou: async () => {
        const r = await demander({ quoi: 'commun.ou' });
        const [nom, appareil] = [r['nom'], r['appareil']];
        return (
          echec(r) ?? {
            ok: true,
            nom: typeof nom === 'string' && nom !== '' ? compose(nom) : null,
            appareil: typeof appareil === 'string' ? appareil : '',
            perdu: r['perdu'] === true,
          }
        );
      },
      choisir: async () => {
        const r = await demander({ quoi: 'commun.choisir' });
        const nom = r['nom'];
        return echec(r) ?? (typeof nom === 'string' ? { ok: true, nom: compose(nom) } : refus('coque : pas de nom'));
      },
      oublier: () => fait({ quoi: 'commun.oublier' }),
      lister: async () => {
        const r = await demander({ quoi: 'commun.lister' });
        const entrees = liste(r['entrees'], entreeCommune);
        return echec(r) ?? (entrees === null ? refus('coque : une liste illisible') : { ok: true, entrees });
      },
      lire: async (nom) => {
        const r = await demander({ quoi: 'commun.lire', nom });
        const [lus, m] = [octets(r['octets']), marque(r['marque'])];
        const non = echec(r);
        if (non !== null) return non;
        return lus === null || m === null
          ? refus('coque : des octets illisibles')
          : { ok: true, octets: lus, marque: m };
      },
      poser: async (nom, o, base) => {
        const r = await demander({ quoi: 'commun.poser', nom, octets: versBase64(o), marque: base });
        const [pose, m] = [r['pose'], marque(r['marque'])];
        const non = echec(r);
        if (non !== null) return non;
        return typeof pose !== 'string' || !POSES.has(pose) || m === null
          ? refus('coque : une réponse illisible')
          : { ok: true, pose: pose as Pose, marque: m };
      },
      deplacer: (de, vers) => fait({ quoi: 'commun.deplacer', de, vers }),
      jeter: (nom) => fait({ quoi: 'commun.jeter', nom }),
      conflits: async () => {
        const r = await demander({ quoi: 'commun.conflits' });
        const versions = liste(r['versions'], version);
        return echec(r) ?? (versions === null ? refus('coque : des versions illisibles') : { ok: true, versions });
      },
      resoudre: (nom, m) => fait({ quoi: 'commun.resoudre', nom, marque: m }),
      suivre: (suite) => {
        changements.push(suite);
        if (!communSuivi) communSuivi = dire({ quoi: 'commun.suivre' });
        return () => {
          const i = changements.indexOf(suite);
          if (i >= 0) changements.splice(i, 1);
        };
      },
    },
    systeme: {
      demanderFichier: async (d: DemandeDeFichier) => {
        const r = await demander({ quoi: 'systeme.demander', extensions: [...d.extensions], plusieurs: d.plusieurs });
        const fichiers = liste(r['fichiers'], fichier);
        return echec(r) ?? (fichiers === null ? refus('coque : des fichiers illisibles') : { ok: true, fichiers });
      },
      proposerFichier: (nom) => fait({ quoi: 'systeme.proposer', nom }),
      partager: (nom, commun = false) => fait({ quoi: 'systeme.partager', nom, ...(commun ? { commun } : {}) }),
      vibrer: () => void dire({ quoi: 'systeme.vibrer' }),
      ouvrirLeLab: () => fait({ quoi: 'systeme.lab' }),
      micro: async (poser) => {
        const dite = (await demander({ quoi: 'systeme.micro', demander: poser }))['permission'];
        return dite === 'accordee' || dite === 'a_demander' ? dite : 'refusee';
      },
      suivreRecus: (suite) => {
        recus.push(suite);
        if (!recusSuivis) recusSuivis = dire({ quoi: 'systeme.suivre' });
        return () => {
          const i = recus.indexOf(suite);
          if (i >= 0) recus.splice(i, 1);
        };
      },
      prendreRecu: async () => {
        const r = await demander({ quoi: 'systeme.prendre' });
        const donne = fichier(r['fichier']);
        return echec(r) ?? (donne === null ? refus('coque : un fichier illisible') : { ok: true, fichier: donne });
      },
    },
    vie: {
      suivre: (suite) => {
        moments.push(suite);
        if (!vieSuivie) vieSuivie = dire({ quoi: 'vie.suivre' });
        return () => {
          const i = moments.indexOf(suite);
          if (i >= 0) moments.splice(i, 1);
        };
      },
      titre: (nom) => void dire({ quoi: 'vie.titre', nom }),
      prete: () => void dire({ quoi: 'vie.prete' }),
    },
    moteur: {
      importer: async (sds, nom) => {
        const r = await demander({ quoi: 'moteur.importer', octets: versBase64(sds), fichier: nom });
        const non = echec(r);
        if (non !== null) return non;
        return typeof r['json'] === 'string' ? { ok: true, json: r['json'] } : refus('coque : un import sans texte');
      },
    },
  };

  function entendre(nouvelle: Nouvelle | string): void {
    const m = objet(typeof nouvelle === 'string' ? (JSON.parse(nouvelle) as unknown) : nouvelle);
    if (m === null) return;
    if (typeof m['n'] === 'number') {
      const suite = attendues.get(m['n']);
      attendues.delete(m['n']);
      suite?.(m);
      return;
    }
    switch (m['quoi']) {
      case 'tuyau.recu': {
        const lus = octets(m['octets']);
        // Un paquet illisible, et la suite ne se recolle plus : autant que le moteur reparte.
        if (lus === null) tuyau?.ferme('coque : un paquet illisible');
        else tuyau?.recu(lus);
        break;
      }
      case 'tuyau.ferme':
        tuyau?.ferme(typeof m['detail'] === 'string' ? m['detail'] : '');
        break;
      case 'systeme.recu':
        for (const suite of [...recus]) suite();
        break;
      case 'commun.change':
        for (const suite of [...changements]) suite();
        break;
      case 'vie':
        if (typeof m['moment'] === 'string' && MOMENTS.has(m['moment'])) {
          for (const suite of [...moments]) suite(m['moment'] as MomentDeVie);
        }
        break;
      default:
        // Une coque plus neuve que la page : laissé.
        break;
    }
  }

  return {
    coque,
    dire: (nouvelle) => {
      // Ce qui lèverait ici remonterait dans la coque, qui n'a rien à en faire.
      try {
        entendre(nouvelle);
      } catch (e) {
        console.error('coque : une nouvelle a tout fait tomber', e);
      }
    },
  };
}

/**
 * Comment cette page poste à sa coque ; null : aucune coque autour d'elle. Dans une vue web d'Apple, le gestionnaire
 * de messages « coque » ; ailleurs, la fonction coquePoste que la coque a posée avant la page.
 */
export function posteDeLaPage(page: Window = window): ((texte: string) => void) | null {
  const apple = page.webkit?.messageHandlers?.coque;
  if (apple !== undefined) return (texte) => void apple.postMessage(texte);
  const poste = page.coquePoste;
  if (typeof poste === 'function') return (texte) => poste(texte);
  return null;
}
