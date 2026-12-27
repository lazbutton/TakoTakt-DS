// TakoTakt Atelier : Pont.fichiers dans une coque. Les morceaux vivent dans le dossier de l'app, un `.atelier` chacun,
// à plat ; le « chemin » que voit l'interface est le nom du fichier dans ce dossier (« Song.atelier »), jamais un
// chemin de la machine.
//
// La vague 0 (S402) ne fait que ce qui reste dans le dossier : les derniers morceaux, en rouvrir un, l'enregistrer.
// C'est assez pour que l'app s'ouvre sur un morceau posé là et le garde. Ce qui passe par une feuille du système
// (ouvrir, les samples, l'export, « Ouvrir avec ») répond « refuse » en attendant S411, qui reprend ce fichier.
import type { Echec, FichierEcrit, FichierLu, Pont, Recent, Resultat } from '../pont/api';
import { nomDeFichier } from '../pont/noms';
import { DOSSIER_OCTETS_MAX, type Dossier } from './coque';

const EXTENSION = '.atelier';
/** Comme sur le Mac (principal/fichiers.ts). */
const RECENTS_MAX = 12;

const refus = (detail: string): Echec => ({ ok: false, raison: 'refuse', detail });
/** Ce qu'une coque ne fait pas encore : la raison nomme la fiche qui l'apportera. */
const PLUS_TARD = (quoi: string): Promise<Echec> => Promise.resolve(refus(`${quoi}: not in a shell yet (S411)`));

/** Un morceau du dossier : un nom de fichier, à plat, qui finit par « .atelier » et ne se cache pas. */
const estUnMorceau = (chemin: unknown): chemin is string =>
  typeof chemin === 'string' &&
  chemin.length > EXTENSION.length &&
  chemin.endsWith(EXTENSION) &&
  !chemin.includes('/') &&
  !chemin.startsWith('.');
const nomDe = (chemin: string): string => chemin.slice(0, -EXTENSION.length);

export function fichiersDeCoque(dossier: Dossier): Pont['fichiers'] {
  async function lire(chemin: unknown): Promise<Resultat<FichierLu>> {
    if (!estUnMorceau(chemin)) return refus('not a song of the app’s folder');
    const lu = await dossier.lire(chemin);
    if (!lu.ok) return lu;
    try {
      const texte = new TextDecoder('utf-8', { fatal: true }).decode(lu.octets);
      return { ok: true, chemin, nom: nomDe(chemin), texte };
    } catch (e) {
      return { ok: false, raison: 'lecture', detail: String(e) };
    }
  }

  async function ecrire(chemin: string, texte: unknown): Promise<Resultat<FichierEcrit>> {
    if (typeof texte !== 'string') return refus('not a song');
    const octets = new TextEncoder().encode(texte);
    if (octets.length > DOSSIER_OCTETS_MAX) return { ok: false, raison: 'trop_grand', detail: chemin };
    const ecrit = await dossier.ecrire(chemin, octets);
    return ecrit.ok ? { ok: true, chemin, nom: nomDe(chemin) } : ecrit;
  }

  /** Un nom que rien ne porte encore dans le dossier : « Song », puis « Song 2 ». */
  async function cheminLibre(nom: string): Promise<Resultat<{ chemin: string }>> {
    const la = await dossier.lister('');
    if (!la.ok) return la;
    const pris = new Set(la.entrees.map((e) => e.nom.toLowerCase()));
    for (let n = 1; ; n++) {
      const chemin = `${nom}${n === 1 ? '' : ` ${n}`}${EXTENSION}`;
      if (!pris.has(chemin.toLowerCase())) return { ok: true, chemin };
    }
  }

  return {
    ouvrir: () => PLUS_TARD('open'),
    rouvrir: lire,
    regarder: lire,
    ouvrirSons: () => PLUS_TARD('samples'),
    enregistrer: (chemin, texte) =>
      estUnMorceau(chemin) ? ecrire(chemin, texte) : Promise.resolve(refus('not a song of the app’s folder')),
    // Sans feuille du système en vague 0 : dans le dossier, sous un nom libre. Rien n'y est remplacé.
    enregistrerSous: async (nom, texte) => {
      const libre = await cheminLibre(nomDeFichier(typeof nom === 'string' ? nom : '') || 'Untitled');
      return libre.ok ? ecrire(libre.chemin, texte) : libre;
    },
    enregistrerTous: () => PLUS_TARD('import'),
    // Les morceaux du dossier, le dernier écrit d'abord : c'est lui que l'app rouvre en se lançant.
    recents: async () => {
      const la = await dossier.lister('');
      if (!la.ok) return [];
      return la.entrees
        .filter((e) => !e.dossier && estUnMorceau(e.nom))
        .sort((a, b) => b.modifie - a.modifie)
        .slice(0, RECENTS_MAX)
        .map((e): Recent => ({ chemin: e.nom, nom: nomDe(e.nom), present: true, modifie: e.modifie }));
    },
    // Les derniers morceaux sont les fichiers du dossier : il n'y a pas de liste à part à oublier.
    oublierRecents: () => Promise.resolve(),
    exporter: () => PLUS_TARD('export'),
    destination: () => PLUS_TARD('export'),
    prendreRecu: () => Promise.resolve(null),
    lireRecu: () => PLUS_TARD('open with'),
    suivreRecus: () => () => undefined,
  };
}
