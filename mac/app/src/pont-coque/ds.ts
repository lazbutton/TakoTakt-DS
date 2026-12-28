// TakoTakt Atelier : Pont.ds dans une coque (S411). Un téléphone n'a ni lecteur de carte ni Wi-Fi vers la DS : un `.sds`
// y arrive en fichier, donné par une autre app (« Ouvrir avec ») ou choisi dans le sélecteur du système. Il ne va pas
// dans le dossier de l'app : pont-coque le garde le temps de l'import, et le morceau qui en sort l'emporte.
//
// Le relire, c'est au moteur : sur le Mac un programme à part (`atelier-moteur --importer`), ici ce que la coque en
// donne hors du tuyau (Coque.moteur.importer, atelier_importer dans une app), sans rien changer à ce qui joue.
import { sonsNommes } from '../modele/sonLab';
import type { DossierSds, Echec, FichierSds, Pont } from '../pont/api';
import type { Coque, FichierDonne } from './coque';
import { SDS_MAX } from './fichiers';

/** Un son du Lab : comme sur le Mac (principal/ds.ts). */
const SON_MAX = 16 * 1024 * 1024;
/** Combien de `.sds` on garde à la fois : une carte en porte cinquante au plus, et chacun fait quelques Ko. */
const GARDES_MAX = 200;

const echec = (raison: Echec['raison'], detail: string): Echec => ({ ok: false, raison, detail });
/** Sans dossier ni extension. */
const nomDe = (fichier: string): string => fichier.slice(fichier.lastIndexOf('/') + 1).replace(/\.[^.]*$/, '');
const estUnSds = (o: Uint8Array): boolean =>
  o.length <= SDS_MAX && new TextDecoder('latin1').decode(o.subarray(0, 4)) === 'SYDS';

export interface DsDeCoque {
  ds: Pont['ds'];
  /** Garde un `.sds` reçu : la liste d'un seul fichier, que ds.importer sait lire. */
  garderUnSds(fichier: FichierDonne): DossierSds;
}

export function dsDeCoque(coque: Coque): DsDeCoque {
  /** Les `.sds` qu'on tient, par le « chemin » donné à l'interface : un jeton, pas un fichier. */
  const gardes = new Map<string, { nom: string; octets: Uint8Array; sons: ReadonlyMap<string, Uint8Array> }>();
  let numero = 0;

  function garder(f: FichierDonne, sons: ReadonlyMap<string, Uint8Array>): FichierSds {
    const nom = nomDe(f.nom);
    // Un jeton que rien d'autre ne porte : deux fichiers de même nom ne se confondent pas.
    const chemin = `sds:${++numero}/${nom}`;
    gardes.set(chemin, { nom, octets: f.octets, sons });
    // Les plus anciens s'en vont : l'interface ne les montre plus.
    for (const vieux of gardes.keys()) {
      if (gardes.size <= GARDES_MAX) break;
      gardes.delete(vieux);
    }
    return { chemin, nom, taille: f.octets.length, modifie: Date.now() };
  }

  const ds: Pont['ds'] = {
    // La carte de la DS : un téléphone n'a pas de lecteur.
    cartes: () => Promise.resolve([]),
    suivreCartes: () => () => undefined,
    // Pas de dossier à choisir : des fichiers, dans le sélecteur du système. Les sons du Lab (`.son`) choisis avec eux
    // vont aux projets qui les nomment.
    choisirDossier: async () => {
      const r = await coque.systeme.demanderFichier({ extensions: ['sds', 'son'], plusieurs: true });
      if (!r.ok) return r;
      // La carte de la DS ne distingue pas Aurora.son d'aurora.son.
      const sons = new Map(
        r.fichiers
          .filter((f) => /\.son$/i.test(f.nom) && f.octets.length <= SON_MAX)
          .map((f) => [nomDe(f.nom).toLowerCase(), f.octets]),
      );
      const fichiers = r.fichiers
        .filter((f) => /\.sds$/i.test(f.nom) && estUnSds(f.octets))
        .map((f) => garder(f, sons))
        .sort((a, b) => a.nom.localeCompare(b.nom, 'en', { numeric: true }));
      return { ok: true, dossier: { nom: 'Files', chemin: '', fichiers } };
    },
    importer: async (chemin) => {
      const garde = typeof chemin === 'string' ? gardes.get(chemin) : undefined;
      if (garde === undefined) return echec('refuse', 'not a .sds from one of the app’s lists');
      const relu = await coque.moteur.importer(garde.octets, `${garde.nom}.sds`);
      if (!relu.ok) return relu;
      let projet: unknown;
      try {
        projet = JSON.parse(relu.json);
      } catch (e) {
        return echec('illisible', String(e));
      }
      const sons: Record<string, Uint8Array> = {};
      for (const nom of sonsNommes(projet)) {
        const octets = garde.sons.get(nom.toLowerCase());
        if (octets !== undefined) sons[nom] = octets;
      }
      return { ok: true, projet, sds: garde.octets, sons };
    },
    // Les écrans de la DS se dessinent par un programme à part (atelier-apercu), qu'une app n'a pas.
    apercu: () => Promise.resolve(echec('refuse', 'no DS preview in a shell')),
    // Le Wi-Fi des DS : l'app n'écoute pas, et le dit. Rien n'arrive, rien n'est arrivé.
    ecouterLeWifi: () => Promise.resolve({ ecoute: 'non', adresses: [], arrive: null, fini: null }),
    suivreLeWifi: () => () => undefined,
    recus: () => Promise.resolve({ nom: '', chemin: '', fichiers: [] }),
  };

  return {
    ds,
    garderUnSds: (fichier) => {
      const f = garder(fichier, new Map());
      return { nom: f.nom, chemin: '', fichiers: [f] };
    },
  };
}
