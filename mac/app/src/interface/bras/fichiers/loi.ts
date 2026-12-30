// D'un fichier de son à ce que joue un bras, sans écran :
//
//   sonDuFichier      un instrument : le fichier à la place de son premier oscillateur, à la hauteur qu'on y entend
//   futDuFichier      un fût : quatre secondes au plus (futs, « Un sample »)
//   boucleDuFichier   un bras de type LOOP : coupée en huit, au tempo du morceau
//   sonDuLab          un son fait au Lab, tel que le moteur l'a relu (contrats/IMPORT.md, « Un son du Lab »)
import { NOMBRES } from '../../../gen/registre';
import {
  deBase64,
  ecrireSonLab,
  FREQUENCE_VRAIE,
  lireSonLab,
  SAMPLE_SECONDES_MAX,
  SON_VIDE,
  versBase64,
  type Boucle,
  type Echantillon,
  type Fil,
  type FichierSon,
  type Reglages,
  type Sorte,
} from '../../../modele';
import { SampleRefuse, tailler, type Sons } from '../../ecrans/batterie/sample';
import { crete, doser, enDb, etirer, force, hauteur, refaire, trancher } from './onde';

/** Ce qu'un instrument garde d'un fichier, en secondes : deux mégaoctets du morceau au plus, en stéréo. */
export const SECONDES = 12;
/** La crête où l'on ramène un fichier, et de combien on monte au plus un son enregistré très bas, en dB. */
const [HAUT, MONTE] = [-0.5, 24];
/** Où s'entend une note seule, et une boucle entière, à côté des sons de l'app (−23 LUFS chacun), en dB. */
const [UNE_NOTE, UNE_BOUCLE] = [-23.5, -21];
/** Là où joue chaque type de bras. */
const REGISTRES: Readonly<Record<Sorte, number>> = { accords: 60, basse: 36, arpege: 60, melodie: 72, batterie: 60 };
const DO3 = 60;

/** Un instrument tout neuf qui porte ce son. */
const fiche = (nom: string, note: number, reglages: Reglages, octets: Uint8Array): FichierSon => ({
  nom,
  famille: 'textures',
  caracteres: [],
  description: '',
  auteur: '',
  note,
  ds: '',
  pousseDe: '',
  son: { ...SON_VIDE, reglages, sample: { nom: nom.slice(0, 80), boucle: 0, envers: 0, octets: versBase64(octets) } },
  futs: null,
  effets: [],
  tranche: {},
});

/** Il se laisse finir quand on lâche la touche : un coup de charley, un stab. En ms. */
const relacher = (ms: number): number => Math.round(Math.min(Math.max(ms / 2, 80), 1500));
const aLaCrete = (s: Sons): Sons => doser(s, Math.min(HAUT - enDb(crete(s)), MONTE));

/** « sorte » : le bras qui le prend. Sa note est la bonne, à l'octave de ce bras : une cloche sur une basse reste une cloche, au
 * lieu de descendre de trois octaves. Un son sans hauteur s'y entend tel quel, au milieu. */
export function sonDuFichier(
  sons: Sons,
  nom: string,
  sorte: Sorte = 'accords',
): { readonly son: FichierSon; readonly coupe: boolean } {
  // Du silence avant, une minute après : on n'en refait que ce qui peut servir.
  const court = trancher(sons, 0, Math.min(sons.voies[0]?.length ?? 0, Math.round((SECONDES + 20) * sons.frequence)));
  const pret = aLaCrete(refaire(court, FREQUENCE_VRAIE));
  const { son, coupe } = tailler(pret, SECONDES);
  const octets = deBase64(son.octets);
  const trames = octets.length / 2 / son.canaux;
  const lue = hauteur(pret);
  const la = REGISTRES[sorte];
  const racine = lue === null ? la : lue + 12 * Math.round((la - lue) / 12);
  const zone = { racine, derniere: 127, tete: trames, boucle: 0, octets };
  return {
    coupe,
    son: fiche(
      nom,
      Math.round(racine),
      {
        // Le fichier a son attaque à lui.
        'env_ampli.attaque': 0,
        'env_ampli.relache': relacher((1000 * trames) / FREQUENCE_VRAIE),
        'ampli.volume': enPourCent(UNE_NOTE - force(pret)),
        'ampli.velocite': 50,
      },
      ecrireSonLab({ nom, canaux: son.canaux, zones: [zone] }),
    ),
  };
}
const enPourCent = (db: number): number => Math.round(1000 * 10 ** (Math.min(db, 0) / 20)) / 10;

export function futDuFichier(sons: Sons, nom: string): { readonly echantillon: Echantillon; readonly coupe: boolean } {
  const { son, coupe } = tailler(sons);
  return { echantillon: { nom, ...son }, coupe };
}

// --- Une boucle ------------------------------------------------------------------------------------------------------

/** Ce qu'un fichier dit de lui-même : son tempo dans son nom, ses temps dans son en-tête (« acid », des boucles vendues en
 * paquets). */
export interface Dit {
  readonly tempo: number | null;
  readonly temps: number | null;
}
export function ceQuIlDit(nom: string, octets: Uint8Array): Dit {
  return { tempo: tempoDuNom(nom), temps: tempsDeLEnTete(octets) };
}
const [LENT, VITE] = [60, 200];
const plausible = (t: number): boolean => t >= LENT && t <= VITE;
/** « break_120bpm », « BPM 128 », « Top Loop 174 Am » : un nombre à part, entre 60 et 200. */
export function tempoDuNom(nom: string): number | null {
  const dit = /(\d{2,3}(?:[.,]\d+)?)[ _-]?bpm/i.exec(nom) ?? /bpm[ _-]?(\d{2,3}(?:[.,]\d+)?)/i.exec(nom);
  const seuls = [...nom.matchAll(/(?<![\p{L}\d.,])(\d{2,3})(?![\p{L}\d.,])/gu)].map((m) => Number(m[1]));
  const t = dit === null ? seuls.findLast(plausible) : Number(dit[1]?.replace(',', '.'));
  return t !== undefined && plausible(t) ? t : null;
}
/** Le nombre de temps que dit un WAV de ses boucles (« acid ») ; null : il n'en dit rien, ou que c'est un coup seul. */
export function tempsDeLEnTete(o: Uint8Array): number | null {
  const v = new DataView(o.buffer, o.byteOffset, o.byteLength);
  const mot = (i: number): string => String.fromCharCode(...o.subarray(i, i + 4));
  if (o.length < 12 || mot(0) !== 'RIFF' || mot(8) !== 'WAVE') return null;
  for (let i = 12; i + 8 <= o.length;) {
    const taille = v.getUint32(i + 4, true);
    if (mot(i) === 'acid' && taille >= 24 && i + 32 <= o.length) {
      const temps = v.getUint32(i + 20, true);
      return (v.getUint32(i + 8, true) & 1) === 0 && temps > 0 && temps <= 256 ? temps : null;
    }
    i += 8 + taille + (taille % 2);
  }
  return null;
}

export interface Mesures {
  readonly mesures: 1 | 2 | 4;
  /** Ce qu'on en garde, en secondes du fichier. */
  readonly secondes: number;
  /** Une boucle de moins d'une mesure se redit autant de fois. */
  readonly fois: number;
}
/** Combien de mesures dure cette boucle. Elle le dit elle-même ; sinon, celles qui la mettent le plus près du tempo du
 * morceau. Trois mesures en font deux, huit en font quatre : un bras n'a que soixante-quatre pas. */
export function mesuresDe(secondes: number, tempo: number, dit: Dit): Mesures {
  const parTempo = dit.tempo === null ? null : (secondes * dit.tempo) / 60;
  // Un tempo écrit ne vaut que s'il tombe juste, à un huitième de temps près, ou si la boucle traîne une queue.
  const temps = parTempo !== null && parTempo > 0.9 ? parTempo : dit.temps;
  if (temps !== null && plausible((60 * temps) / secondes)) {
    const juste = Math.abs(temps - Math.round(temps)) < 0.13 ? Math.round(temps) : temps;
    const garde = [16, 8, 4, 2, 1].find((x) => juste >= x) ?? 1;
    const s = (garde * secondes) / juste;
    return garde < 4
      ? { mesures: 1, secondes: s, fois: 4 / garde }
      : { mesures: (garde / 4) as 1 | 2 | 4, secondes: s, fois: 1 };
  }
  const ecart = (x: number): number => Math.abs(Math.log2((60 * x) / secondes / tempo));
  const pres = [1, 2, 4, 8, 16, 32].toSorted((a, b) => ecart(a) - ecart(b))[0] ?? 4;
  if (pres < 4) return { mesures: 1, secondes, fois: 4 / pres };
  if (pres > 16) return { mesures: 4, secondes: secondes / 2, fois: 1 };
  return { mesures: (pres / 4) as 1 | 2 | 4, secondes, fois: 1 };
}

const TRANCHES = NOMBRES.futs;
/** Ce que deux tranches partagent, pour qu'on n'entende pas la couture : la règle du moteur (lien/boucle.h). */
const COUTURE = 0.001;
/** Au-delà de ce poids en base 64, elle passe à 32 kHz : la même règle que lui. */
const POIDS = 1.5e6;
const doux = (x: number): number => x * x * (3 - 2 * x);

/** Ses huit tranches, au tempo du morceau et à sa hauteur à elle : elle s'étire au lieu de monter ou de descendre. */
export function boucleDuFichier(sons: Sons, nom: string, origine: string, tempo: number, dit: Dit): Boucle {
  const duree = (sons.voies[0]?.length ?? 0) / sons.frequence;
  if (duree < 0.05) throw new SampleRefuse('vide');
  const { mesures, secondes, fois } = mesuresDe(duree, tempo, dit);
  const cible = (mesures * 240) / tempo;
  const [g, d] = sons.voies;
  const mono = d === undefined || (g?.every((x, i) => Math.abs(x - (d[i] ?? 0)) < 1 / 65_536) ?? true);
  const voies = mono ? sons.voies.slice(0, 1) : sons.voies.slice(0, 2);
  const lourde = (cible * 48_000 * 2 * voies.length * 4) / 3 > POIDS;
  const frequence = lourde ? 32_000 : Math.min(Math.max(Math.round(sons.frequence), 32_000), 48_000);
  const gardee = trancher({ ...sons, voies }, 0, Math.round(secondes * sons.frequence));
  if (crete(gardee) < 0.0003) throw new SampleRefuse('vide');
  const total = Math.round(cible * frequence);
  const une = Math.round(total / fois);
  const tiree = etirer(refaire(gardee, frequence), une);
  const niveau = Math.min(UNE_BOUCLE - force(tiree), HAUT - enDb(crete(tiree)), MONTE);
  const { voies: l } = doser(tiree, niveau);
  const c = Math.round(COUTURE * frequence);
  const coupes = Array.from({ length: TRANCHES + 1 }, (_, k) => Math.round((k * total) / TRANCHES));
  const tranches = Array.from({ length: TRANCHES }, (_, k) => {
    const de = coupes[k] ?? 0;
    const trames = (coupes[k + 1] ?? 0) - de + c;
    const octets = new Uint8Array(2 * trames * l.length);
    const v = new DataView(octets.buffer);
    for (let i = 0; i < trames; i++) {
      const reste = trames - i;
      const fondu = i < c ? doux((i + 1) / c) : reste <= c ? 1 - doux(1 - (reste - 1) / c) : 1;
      for (const [w, x] of l.entries()) {
        const y = Math.round((x[(de + i) % une] ?? 0) * fondu * 32_767);
        v.setInt16(2 * (i * l.length + w), Math.min(Math.max(y, -32_768), 32_767), true);
      }
    }
    return versBase64(octets);
  });
  return {
    mesures,
    mesure: 0,
    tempo,
    frequence,
    canaux: l.length === 2 ? 2 : 1,
    gain: 0,
    tranches,
    fichier: { nom, origine },
  };
}

// --- Un son du Lab ---------------------------------------------------------------------------------------------------

/** Ce que dit le moteur d'un son du Lab : ce que devient son patch dans l'Atelier. */
export interface SonRelu {
  readonly nom: string;
  /** Il porte des échantillons ; sinon, ses oscillateurs jouent. */
  readonly sample: boolean;
  readonly son: { readonly reglages: Reglages; readonly fils: readonly Fil[] };
  readonly tranche: Reglages;
}
/** Lit la réponse du moteur ; null : ce n'est pas celle d'un son du Lab. */
export function lireLeRelu(v: unknown): SonRelu | null {
  const objet = (x: unknown): Readonly<Record<string, unknown>> | null =>
    typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Readonly<Record<string, unknown>>) : null;
  const o = objet(v);
  const [atelier, nom] = [objet(o?.['atelier']), o?.['nom']];
  const [son, tranche] = [objet(atelier?.['son']), objet(atelier?.['tranche'])];
  const [reglages, fils] = [objet(son?.['reglages']), son?.['fils']];
  if (o?.['format'] !== 'takotakt-lab' || typeof nom !== 'string' || reglages === null || tranche === null) return null;
  return {
    nom,
    sample: o['sample'] === 1,
    son: { reglages: reglages as Reglages, fils: Array.isArray(fils) ? (fils as Fil[]) : [] },
    tranche: tranche as Reglages,
  };
}
/** Sa première zone, pour un fût, comme sur la DS ; null : il n'a pas d'échantillons. */
export function futDuLab(nom: string, octets: Uint8Array): Echantillon | null {
  const lu = lireSonLab(octets);
  const zone = lu?.zones[0];
  if (lu === null || zone === undefined) return null;
  const trames = Math.min(zone.octets.length / (2 * lu.canaux), SAMPLE_SECONDES_MAX * lu.frequence);
  return {
    nom,
    frequence: lu.frequence,
    canaux: lu.canaux,
    octets: versBase64(zone.octets.slice(0, Math.floor(trames) * 2 * lu.canaux)),
  };
}
/** « octets » : le fichier, allégé. */
export function sonDuLab(r: SonRelu, octets: Uint8Array): FichierSon {
  const db = r.tranche['tranche.volume'];
  const pano = r.tranche['tranche.pano'];
  const reglages: Reglages = {
    ...r.son.reglages,
    // Le volume d'un bras est au mixage : celui du son va avec lui.
    ...(typeof db === 'number' ? { 'ampli.volume': enPourCent(db) } : {}),
    ...(typeof pano === 'number' ? { 'ampli.pano': pano } : {}),
  };
  const envoi = r.tranche['tranche.envoi_echo'];
  const f = fiche(r.nom, DO3, reglages, octets);
  const { sample, ...sansSample } = f.son;
  return {
    ...f,
    son: {
      ...(r.sample && sample !== undefined ? { ...sansSample, sample } : sansSample),
      fils: Array.from({ length: NOMBRES.fils }, (_, i) => r.son.fils[i] ?? null),
    },
    tranche: typeof envoi === 'number' ? { 'tranche.envoi_echo': envoi } : {},
  };
}
