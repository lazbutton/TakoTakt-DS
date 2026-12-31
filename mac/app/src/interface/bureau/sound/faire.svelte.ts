// MAKE (S752) : du fichier que joue un bras, par les calculs de TakoTakt Lab, une corde (PLUCK), une voix (TALK), une nappe
// (PAD) ou une bande (TAPE). Le résultat est un sample comme un autre, avec les réglages que le Lab lui donne ; les effets,
// le mixage et les pas du bras restent. Un seul « défaire » rend le fichier d'avant.
import { allegerSonLab, sampleDeLaPiste, type Projet, type SampleDePiste } from '../../../modele';
import type { TypeCuit } from '../../../pont/api';
import { lireLeRelu, sonDuLab } from '../../bras/fichiers/loi';
import { atelier } from '../../etat/atelier.svelte';
import { serrerLeSon, sonDuSample, zoneDuMilieu } from '../../etat/serre.svelte';
import { SOUND as T } from '../../textes/bureau-sound';
import { briques } from '../../etabli/briques.svelte';

export const TYPES: readonly TypeCuit[] = ['pluck', 'talk', 'pad', 'tape'];

/** Ce qu'on peut donner au Lab : un seul son, pas une table d'ondes ni des tranches. */
export function seFabrique(p: Projet, tranche: number): boolean {
  const s = sampleDeLaPiste(p, tranche);
  const lu = s === undefined ? null : sonDuSample(s);
  return lu !== null && lu.zones.length === 1 && !lu.table;
}

/** Le WAV que le Lab importe : les échantillons tels quels. */
function enWav(x: Int16Array, canaux: number, frequence: number): Uint8Array<ArrayBuffer> {
  const o = new Uint8Array(44 + 2 * x.length);
  const v = new DataView(o.buffer);
  const mot = (i: number, m: string): void => [...m].forEach((c, k) => v.setUint8(i + k, c.charCodeAt(0)));
  mot(0, 'RIFF');
  v.setUint32(4, o.length - 8, true);
  mot(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, canaux, true);
  v.setUint32(24, frequence, true);
  v.setUint32(28, 2 * canaux * frequence, true);
  v.setUint16(32, 2 * canaux, true);
  v.setUint16(34, 16, true);
  mot(36, 'data');
  v.setUint32(40, 2 * x.length, true);
  x.forEach((e, i) => v.setInt16(44 + 2 * i, e, true));
  return o;
}

/** Le nom du son fait : celui du fichier et son type, dans les 23 octets d'un .son, sans rien qu'un fichier refuse. */
export function nomDuFait(nom: string, type: TypeCuit): string {
  const propre = nom.normalize('NFC').replaceAll(/[\p{Cc}/\\]+/gu, ' ').replace(/^[. ]+/u, '').trim() || 'Sample'; // prettier-ignore
  const octets = (s: string): number => new TextEncoder().encode(s).length;
  let base = '';
  for (const c of propre) {
    if (octets(base + c) + type.length + 1 > 23) break;
    base += c;
  }
  return `${base.trim()} ${type}`;
}

/** Les échantillons d'un long sample se déplient : on les attend, quelques secondes au plus. */
async function echantillons(s: SampleDePiste): Promise<Int16Array | null> {
  for (let i = 0; i < 100; i++) {
    const lu = sonDuSample(s);
    const x = lu === null ? null : zoneDuMilieu(lu)?.x;
    if (x !== null && x !== undefined) return x;
    await new Promise((ok) => setTimeout(ok, 100));
  }
  return null;
}

const rater = (quoi: string): void => void briques.passer('annonce-oups', { quoi }, 2.2);

export class Fabrique {
  /** Celui qui se fait ; null : rien. */
  enRoute = $state<TypeCuit | null>(null);

  async faire(type: TypeCuit): Promise<void> {
    const { piste: tranche } = atelier;
    const s = sampleDeLaPiste(atelier.projet, tranche);
    const lab = window.atelier.lab;
    if (this.enRoute !== null || s === undefined || lab === undefined) return;
    this.enRoute = type;
    try {
      const [lu, x] = [sonDuSample(s), await echantillons(s)];
      if (lu === null || x === null) return rater(T.faire.rate);
      const r = await lab.cuire(type, nomDuFait(s.nom, type), enWav(x, lu.canaux, lu.frequence));
      if (!r.ok) return rater(r.detail === 'short' ? T.faire.court : T.faire.rate);
      const relu = lireLeRelu(r.relu);
      if (relu === null) return rater(T.faire.rate);
      const fait = await serrerLeSon(sonDuLab(relu, Uint8Array.from(allegerSonLab(r.octets))));
      // Le temps de calculer, le bras a pu prendre autre chose, ou le morceau changer.
      const piste = atelier.projet.pistes[tranche];
      if (piste === undefined || sampleDeLaPiste(atelier.projet, tranche) !== s) return;
      const { sample, ...reste } = fait.son;
      if (sample === undefined) return rater(T.faire.rate);
      const son = { ...piste.son, ...reste, sample, nom: fait.nom, origine: `lab/${type}` };
      atelier.faire({ op: 'poser_son', tranche, son });
    } finally {
      this.enRoute = null;
    }
  }
}
export const fabrique = new Fabrique();
