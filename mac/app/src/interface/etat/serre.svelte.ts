// TakoTakt Atelier : les longs samples (S731). Le moteur les range en AAC et les déplie ; ici, on le lui demande. Ce qui se
// range et comment : modele/serre.ts. Le mode d'emploi : LISEZMOI.md, « Un long sample ».
import {
  deBase64,
  debutDeLaZone,
  futASerrer,
  futSerre,
  lireSonLab,
  sonASerrer,
  sonSerre,
  versBase64,
  type Brut,
  type Echantillon,
  type FichierSon,
  type Range,
  type SampleDePiste,
  type SonLab,
} from '../../modele';
import { magasin, type Magasin } from './magasin.svelte';

let jeton = 0;
type Demande = Parameters<Magasin['envoyer']>[0];
type Reponse = Parameters<Parameters<Magasin['entendre']>[0]>[0];

/** Envoie une demande à jeton et attend sa réponse ; null : le moteur n'est pas là, ou il est tombé entre-temps. */
function demander<T>(
  m: Magasin,
  faire: (jeton: number) => Demande,
  lire: (r: Reponse, jeton: number) => T | undefined,
): Promise<T | null> {
  const mien = (jeton = (jeton + 1) % 0x1_0000_0000);
  return new Promise((rendre) => {
    const finir = (r: T | null): void => {
      finEcoute();
      finGuet();
      rendre(r);
    };
    const finEcoute = m.entendre((r) => {
      const x = lire(r, mien);
      if (x !== undefined) finir(x);
    });
    const finGuet = m.auChangement(() => finir(null));
    if (!m.envoyer(faire(mien))) finir(null);
  });
}
async function ranger(b: Brut, m: Magasin): Promise<Range | null> {
  const r = await demander(
    m,
    (n) => ({ type: 'sample_serrer', jeton: n, ...b }),
    (x, n) => (x.type === 'sample_serre' && x.jeton === n ? x : undefined),
  );
  return r === null || r.octets.length === 0 ? null : { trames: r.trames, tete: r.tete, octets: r.octets };
}

/** Ces octets en échantillons. */
export function enEchantillons(o: Uint8Array): Int16Array {
  const la = o.byteOffset % 2 === 0 ? o : o.slice();
  return new Int16Array(la.buffer, la.byteOffset, la.byteLength >> 1);
}

/** Le sample d'un fût, serré s'il est long. Sans moteur, il reste tel quel : plus lourd, il joue pareil. */
export async function serrerLeFut(e: Echantillon, m: Magasin = magasin): Promise<Echantillon> {
  const b = futASerrer(e);
  const r = b === null ? null : await ranger(b, m);
  if (b === null || r === null) return e;
  const serre = futSerre(e, r);
  deplies.donner(serre.octets, enEchantillons(b.octets));
  return serre;
}
/** Un son, son sample serré s'il est long. « croise » : ses zones sont les tranches d'une découpe. */
export async function serrerLeSon(f: FichierSon, croise = 0, m: Magasin = magasin): Promise<FichierSon> {
  const { sample } = f.son;
  if (sample === undefined) return f;
  const son = deBase64(sample.octets);
  const b = sonASerrer(son, croise);
  const r = b === null ? null : await ranger(b, m);
  if (b === null || r === null) return f;
  const serre = sonSerre(son, r, croise);
  const cle = lireSonLab(serre)?.flux?.cle;
  if (cle !== undefined) deplies.donner(cle, enEchantillons(b.octets));
  return { ...f, son: { ...f.son, sample: { ...sample, octets: versBase64(serre) } } };
}

/** Combien de samples dépliés on garde : une minute en stéréo prend onze mégaoctets. */
const GARDES = 4;
/** Le moteur n'a pas répondu (il se relance, le morceau s'ouvre) : on lui redemande. En ms, et combien de fois. */
const [ENCORE, FOIS] = [500, 6];

/** Les longs samples dépliés, pour ce que l'écran en dessine : le premier qui en demande un l'attend, et son dessin se refait. */
export class Deplies {
  private faits = $state.raw<readonly { readonly cle: string; readonly x: Int16Array }[]>([]);
  private enRoute: readonly string[] = [];
  constructor(private readonly m: Magasin = magasin) {}

  /** null : pas encore. « flux » : ce qu'en veut le moteur, demandé une seule fois. */
  du(
    cle: string,
    flux: () => { readonly canaux: 1 | 2; readonly trames: number; readonly tete: number; readonly octets: Uint8Array },
  ): Int16Array | null {
    const fait = this.faits.find((f) => f.cle === cle);
    if (fait !== undefined) return fait.x;
    if (!this.enRoute.includes(cle)) {
      this.enRoute = [...this.enRoute, cle];
      // Hors du dessin qui le demande.
      queueMicrotask(() => void this.chercher(cle, flux()));
    }
    return null;
  }
  donner(cle: string, x: Int16Array): void {
    this.faits = [...this.faits.filter((f) => f.cle !== cle).slice(-(GARDES - 1)), { cle, x }];
  }
  private async chercher(cle: string, flux: ReturnType<Parameters<Deplies['du']>[1]>): Promise<void> {
    for (let i = 0; i < FOIS && !this.faits.some((f) => f.cle === cle); i++) {
      const { canaux, trames, tete, octets } = flux;
      const x = await demander(
        this.m,
        (n) => ({ type: 'sample_deplier', jeton: n, canaux, trames, tete, octets }),
        (r, n) => (r.type === 'sample_deplie' && r.jeton === n ? r.octets : undefined),
      );
      if (x !== null) this.donner(cle, enEchantillons(x));
      else await new Promise((ok) => setTimeout(ok, ENCORE));
    }
    this.enRoute = this.enRoute.filter((c) => c !== cle);
  }
}
export const deplies = new Deplies();

/** Les échantillons d'un fût ; null : il se déplie. */
export function echantillonsDuFut(e: Echantillon): Int16Array | null {
  const { serre, canaux, octets } = e;
  if (serre === undefined) return enEchantillons(deBase64(octets));
  return deplies.du(octets, () => ({ canaux, ...serre, octets: deBase64(octets) }));
}

const lus = new WeakMap<SampleDePiste, SonLab | null>();
/** Ce que dit son fichier, lu une fois. */
export function sonDuSample(s: SampleDePiste): SonLab | null {
  let lu = lus.get(s);
  if (lu === undefined) lus.set(s, (lu = lireSonLab(deBase64(s.octets))));
  return lu;
}
/** Tout son flux, une découpe d'un seul tenant ; null : il se déplie, ou il n'est pas serré. */
export function fluxDeplie({ flux, canaux }: SonLab): Int16Array | null {
  return flux === undefined ? null : deplies.du(flux.cle, () => ({ canaux, trames: flux.trames, tete: flux.tete, octets: flux.octets })); // prettier-ignore
}
/** Les échantillons de sa zone du milieu : celle qu'on dessine ; null : ils se déplient. */
export function zoneDuMilieu(
  lu: SonLab,
): { readonly zone: SonLab['zones'][number]; readonly x: Int16Array | null } | null {
  const k = lu.zones.length >> 1;
  const zone = lu.zones[k];
  if (zone === undefined) return null;
  if (lu.flux === undefined) return { zone, x: enEchantillons(zone.octets) };
  const [tout, de] = [fluxDeplie(lu), debutDeLaZone(lu, k)];
  return { zone, x: tout?.subarray(de * lu.canaux, (de + zone.tete + zone.boucle) * lu.canaux) ?? null };
}
