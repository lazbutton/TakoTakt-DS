// TakoTakt Atelier : Pont.sons dans une coque (S710). Les sons à soi vivent dans le dossier de l'app, que Fichiers montre :
//
//   Samples/          un coup, une note, une voix. Choisis dans le sélecteur du système, ou posés là depuis Fichiers
//   Loops/            ce qui tourne au tempo
//   takotakt/sons/    ce qu'on a fait au Lab (les `.son` de la DS)
//
// Un dossier dans l'un des deux premiers (un paquet de samples) se lit aussi, sans descendre plus bas. Rien n'est gardé ici :
// la liste est celle du dossier au moment où on la demande.
import { SON_OCTETS_MAX, type Echec, type Pont, type Resultat, type SonAMoi, type SorteDeSonAMoi } from '../pont/api';
import { nomDeFichier } from '../pont/noms';
import type { Coque } from './coque';
import { SONS } from './fichiers';

export const DOSSIERS = { sample: 'Samples', boucle: 'Loops', lab: 'takotakt/sons' } as const satisfies Record<
  SorteDeSonAMoi,
  string
>;
const SORTES = ['sample', 'boucle', 'lab'] as const;

const echec = (raison: Echec['raison'], detail: string): Echec => ({ ok: false, raison, detail });
const extensionDe = (nom: string): string => /\.([^.]+)$/.exec(nom)?.[1]?.toLowerCase() ?? '';
const vaPour = (sorte: SorteDeSonAMoi, nom: string): boolean =>
  sorte === 'lab' ? extensionDe(nom) === 'son' : (SONS as readonly string[]).includes(extensionDe(nom));
const estUnWav = (o: Uint8Array): boolean =>
  o.length > 44 && String.fromCharCode(...o.subarray(0, 4), ...o.subarray(8, 12)) === 'RIFFWAVE';
const sansExtension = (nom: string): string => nom.slice(nom.lastIndexOf('/') + 1).replace(/\.[^.]*$/, '');
/** Un fichier du Lab se nomme comme sur la carte de la DS : « ma_prise_2 ». */
const nomDe = (sorte: SorteDeSonAMoi, chemin: string): string =>
  sorte === 'lab' ? sansExtension(chemin).replaceAll('_', ' ') : sansExtension(chemin);
/** La sorte d'un chemin que lister() a donné ; null : ce n'en est pas un. */
const sorteDe = (chemin: unknown): SorteDeSonAMoi | null =>
  typeof chemin === 'string'
    ? (SORTES.find((s) => chemin.startsWith(`${DOSSIERS[s]}/`) && vaPour(s, chemin)) ?? null)
    : null;

export function sonsDeCoque({ dossier, systeme, moteur }: Coque): NonNullable<Pont['sons']> {
  async function ceuxDe(sorte: SorteDeSonAMoi): Promise<SonAMoi[]> {
    const racine = DOSSIERS[sorte];
    const la = await dossier.lister(racine);
    if (!la.ok) return [];
    const sous = await Promise.all(
      la.entrees
        .filter((e) => e.dossier && sorte !== 'lab')
        .map(async (d) => {
          const r = await dossier.lister(`${racine}/${d.nom}`);
          return r.ok ? r.entrees.map((e) => ({ ...e, nom: `${d.nom}/${e.nom}` })) : [];
        }),
    );
    return [...la.entrees, ...sous.flat()]
      .filter((e) => !e.dossier && vaPour(sorte, e.nom))
      .map((e) => ({ chemin: `${racine}/${e.nom}`, nom: nomDe(sorte, e.nom), sorte, modifie: e.modifie }))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'en', { numeric: true, sensitivity: 'base' }));
  }
  // Un rangement à la fois : deux prises ne visent pas le même nom libre.
  let rangement: Promise<unknown> = Promise.resolve();
  async function unDePlus(sorte: SorteDeSonAMoi, base: string, wav: Uint8Array): Promise<Resultat<{ son: SonAMoi }>> {
    const racine = DOSSIERS[sorte];
    const la = await dossier.lister(racine);
    if (!la.ok) return la;
    const pris = new Set(la.entrees.map((e) => e.nom.toLowerCase()));
    let n = 1;
    const fichier = (): string => `${base}${n === 1 ? '' : ` ${n}`}.wav`;
    while (pris.has(fichier().toLowerCase())) n++;
    const chemin = `${racine}/${fichier()}`;
    const ecrit = await dossier.ecrire(chemin, wav);
    if (!ecrit.ok) return ecrit;
    const son = (await ceuxDe(sorte)).find((s) => s.chemin === chemin);
    return son === undefined ? echec('illisible', chemin) : { ok: true, son };
  }
  async function lire(chemin: string): Promise<Resultat<{ octets: Uint8Array<ArrayBuffer> }>> {
    if (sorteDe(chemin) === null) return echec('refuse', 'not one of your sounds');
    const r = await dossier.lire(chemin);
    if (!r.ok) return r;
    return r.octets.length > SON_OCTETS_MAX
      ? echec('trop_grand', chemin)
      : { ok: true, octets: Uint8Array.from(r.octets) };
  }

  return {
    lister: async () => (await Promise.all(SORTES.map(ceuxDe))).flat(),
    importer: async (sorte) => {
      const r = await systeme.demanderFichier({ extensions: SONS, plusieurs: true });
      if (!r.ok) return r;
      const racine = DOSSIERS[sorte];
      const la = await dossier.lister(racine);
      if (!la.ok) return la;
      const pris = new Map(la.entrees.map((e) => [e.nom.toLowerCase(), e.taille]));
      const chemins: string[] = [];
      let rate: Echec | null = null;
      for (const f of r.fichiers) {
        if (!vaPour(sorte, f.nom)) continue;
        if (f.octets.length > SON_OCTETS_MAX) {
          rate = echec('trop_grand', f.nom);
          continue;
        }
        const [base, extension] = [nomDeFichier(sansExtension(f.nom)) || 'Sample', extensionDe(f.nom)];
        for (let n = 1; ; n++) {
          const nom = `${base}${n === 1 ? '' : ` ${n}`}.${extension}`;
          const taille = pris.get(nom.toLowerCase());
          // Le même, choisi deux fois : il est déjà là.
          if (taille !== undefined && taille !== f.octets.length) continue;
          const ecrit =
            taille === undefined ? await dossier.ecrire(`${racine}/${nom}`, f.octets) : { ok: true as const };
          if (ecrit.ok) {
            pris.set(nom.toLowerCase(), f.octets.length);
            chemins.push(`${racine}/${nom}`);
          } else rate = ecrit;
          break;
        }
      }
      // Un seul de travers n'empêche pas les autres.
      if (chemins.length === 0) return rate ?? echec('illisible', 'no sound among them');
      const voulus = new Set(chemins.map((c) => c.toLowerCase()));
      return { ok: true, sons: (await ceuxDe(sorte)).filter((s) => voulus.has(s.chemin.toLowerCase())) };
    },
    lire,
    retirer: (chemin) =>
      sorteDe(chemin) === null ? Promise.resolve(echec('refuse', 'not one of your sounds')) : dossier.retirer(chemin),
    lireDuLab: async (chemin) => {
      const lu = await lire(chemin);
      if (!lu.ok) return lu;
      const r = await moteur.importer(lu.octets, sansExtension(chemin));
      if (!r.ok) return r;
      try {
        return { ok: true, octets: lu.octets, relu: JSON.parse(r.json) as unknown };
      } catch (e) {
        return echec('illisible', String(e));
      }
    },
    ouvrirLeLab: () => systeme.ouvrirLeLab(),
    ranger: async (sorte, nom, wav) => {
      if (sorte === 'lab') return echec('refuse', 'not a sound of the Lab');
      if (!estUnWav(wav)) return echec('illisible', 'not a WAV');
      if (wav.length > SON_OCTETS_MAX) return echec('trop_grand', nom);
      const r = rangement.then(() => unDePlus(sorte, nomDeFichier(nom) || 'Take', wav));
      rangement = r.catch(() => undefined);
      return r;
    },
  };
}
