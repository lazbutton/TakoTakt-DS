// Ce qu'une étape de la chaîne dit d'elle sans qu'on l'ouvre : allumée ou non, et ses deux valeurs (« DS LP », « 98 HZ »). Sans
// écran. Les valeurs sont celles de ses réglages (../../sound/etapes.ts), écrites comme eux.
import { reglage } from '../../../../gen/registre';
import { mesuresDeLaBoucle, valeurDe, type Projet } from '../../../../modele';
import { estAllume, partDe } from '../../../etabli/pieces/chaine/loi';
import { SON as T } from '../../../textes/compose-son';
import { nomDuFut } from '../../compo/kit';
import type { Case, Montre } from '../../panneaux/reglage/groupe';
import { emplacementDe, groupeDe, phareDe, type Etape } from '../../sound/etapes';
import { menes, type Source } from '../../sound/liens';

export interface Dite {
  readonly allumee: boolean;
  /** Deux au plus ; éteinte, OFF. */
  readonly mots: readonly string[];
}
const ETEINTE: Dite = { allumee: false, mots: [T.eteinte] };
const LFOS: readonly Source[] = ['lfo1', 'lfo2', 'lfo3', 'lfo4'];

const haut = (s: string): string => s.toUpperCase();
/** Ce qui se lit avec son unité seule : une fréquence, un temps. */
const SEULES: readonly string[] = ['Hz', 'ms'];
/** « 98 » est 98 HZ, « 3.3K » 3.3 KHZ, « 1.2S » le dit déjà. */
function avecSonUnite(m: Montre): string | null {
  const { unite } = reglage(m.adresse.id);
  if (!SEULES.includes(unite) || !/^[\d.]+[ks]?$/i.test(m.dit)) return null;
  if (/s$/i.test(m.dit)) return haut(m.dit);
  return haut(/k$/i.test(m.dit) ? `${m.dit.slice(0, -1)} k${unite}` : `${m.dit} ${unite}`);
}
/** Un nombre nu, une lettre seule ne disent rien sans leur nom ; une unité, un mot, se lisent seuls. */
const lu = (m: Montre): string => avecSonUnite(m) ?? haut(/[a-z%]{2}|%/i.test(m.dit) ? m.dit : `${m.nom} ${m.dit}`);
const allumee = (...mots: readonly (string | null | undefined)[]): Dite => ({
  allumee: true,
  mots: mots.filter((m): m is string => typeof m === 'string' && m !== ''),
});

/** « fut » : celui qu'on a choisi, pour un kit. */
export function direLEtape(p: Projet, tranche: number, etape: Etape, fut: number): Dite {
  const page = (n: number): readonly Case[] => groupeDe({ tranche, etape, page: n, fut }, p).lire(p);
  const la = (cases: readonly Case[], fin: string): Montre | undefined =>
    cases.find((m): m is Montre => m !== null && m.adresse.id.endsWith(fin));
  const sien = (m: Montre | undefined, devant = ''): string | null =>
    m === undefined ? null : devant === '' ? lu(m) : `${devant} ${avecSonUnite(m) ?? haut(m.dit)}`;

  const i = emplacementDe(etape);
  if (i !== null) {
    if (!estAllume(p, tranche, i)) return ETEINTE;
    const cases = page(0);
    const phare = phareDe(etape, cases);
    const part = cases.find((m) => m !== null && m.adresse.id === partDe(m.adresse.id.split('.')[0] ?? ''));
    return allumee(phare === null ? null : lu(phare), part && part !== phare ? `${haut(part.nom)} ${haut(part.dit)}` : null); // prettier-ignore
  }
  switch (etape) {
    case 'filtre': {
      // Le premier des deux qui est allumé.
      const n = ([1, 2] as const).findIndex((k) => valeurDe(p, { tranche, rang: 0, id: `filtre${k}.actif` }) === 1);
      if (n < 0) return ETEINTE;
      const [type, ouverture] = page(n);
      return allumee(type ? haut(type.dit) : null, ouverture ? lu(ouverture) : null);
    }
    case 'env': {
      const cases = page(0);
      return allumee(sien(la(cases, '.attaque'), T.attaque), sien(la(cases, '.relache'), T.relache));
    }
    case 'lfo': {
      // Celui qui mène quelque chose ; aucun : rien ne bouge.
      const n = LFOS.findIndex((s) => menes(p, tranche, s).length > 0);
      if (n < 0) return ETEINTE;
      const cases = page(n);
      return allumee(sien(la(cases, '.forme')), sien(cases[1] ?? undefined));
    }
    case 'boucle':
      return allumee(T.mesures(mesuresDeLaBoucle(p, tranche)), sien(page(0).find((m) => m !== null) ?? undefined));
    case 'fut':
      return allumee(haut(nomDuFut(p.pistes[tranche], fut)), sien(page(0).find((m) => m !== null && !m.vain) ?? undefined)); // prettier-ignore
    default: {
      const [un, deux] = page(0).filter((m): m is Montre => m !== null && !m.vain);
      if (etape !== 'osc') return allumee(sien(un), sien(deux));
      // Son onde, et où il joue ; à la hauteur de la note, son niveau.
      const ton = la(page(0), '.demi_tons');
      const transpose = ton !== undefined && Number(ton.dit) !== 0;
      return allumee(sien(un), sien((transpose ? ton : la(page(0), 'melange.osc1')) ?? deux));
    }
  }
}
