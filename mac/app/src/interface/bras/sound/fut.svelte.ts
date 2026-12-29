// Le son d'un seul fût, sur un kit : ses modèles (ceux de la DS et de l'Atelier), puis le sien dans chaque kit d'usine.
// Dans le groupe DRUM de SOUND, ‹ son nom › est celui du fût choisi, et sa feuille est cette liste-là. Un doigt y passe d'un
// son à l'autre et chacun s'entend ; le dernier est pris quand il se lève, d'un seul « défaire ». La loi d'essayer.ts, sans
// fichier à lire : ces sons sont déjà là (sons/futs.json).
import { aUnKit, prendreUnFut, sonDuFut, sonsDuFut, type Projet, type SonDUsine } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { futs } from '../../etat/futs.svelte';
import { pageDuRang } from './sons';

/** Ses modèles, puis les kits. */
const RAYONS = [0, 1] as const;
export type Rayon = (typeof RAYONS)[number];
export const sonsDuRayon = (f: number, rayon: Rayon): readonly SonDUsine[] =>
  sonsDuFut(f).filter((s) => (s.sorte === 'kit') === (rayon === 1));
/** Comme il se lit dans la liste : un modèle par son nom, celui d'un kit par le nom du kit. */
export const nomDansLaListe = (s: Pick<SonDUsine, 'sorte' | 'nom' | 'de'>): string =>
  s.sorte === 'kit' ? s.de : s.nom;
const pareil = (a: Pick<SonDUsine, 'sorte' | 'nom' | 'de'>, b: SonDUsine): boolean =>
  a.sorte === b.sorte && a.nom === b.nom && a.de === b.de;

/** Où est le son qu'a ce fût ; rang −1 : retouché en un autre, ou à soi. */
export function ouEstIl(p: Projet, tranche: number, f: number): { readonly rayon: Rayon; readonly rang: number } {
  const lui = sonDuFut(p, tranche, f);
  for (const rayon of RAYONS) {
    const rang = sonsDuRayon(f, rayon).findIndex((s) => pareil(lui, s));
    if (rang >= 0) return { rayon, rang };
  }
  return { rayon: 0, rang: -1 };
}
/** Celui d'à côté, dans son rayon, en faisant le tour ; d'un son à soi : le premier ou le dernier modèle. */
export function aCote(p: Projet, tranche: number, f: number, sens: -1 | 1): SonDUsine | null {
  const { rayon, rang } = ouEstIl(p, tranche, f);
  const l = sonsDuRayon(f, rayon);
  return l[rang < 0 ? (sens > 0 ? 0 : l.length - 1) : (rang + sens + l.length) % l.length] ?? null;
}

const enLecture = (): boolean => atelier.joue;
const frapper = (f: number): void => {
  // En lecture, la boucle le joue.
  if (!enLecture()) futs.toucher(f, { entendre: true });
};
export function prendreCeSon(s: SonDUsine, tranche = atelier.piste): void {
  const p = atelier.projet;
  if (p.pistes[tranche] === undefined || !aUnKit(p, tranche)) return;
  atelier.finirEssai();
  atelier.faire(prendreUnFut(p, tranche, s.fut, s));
  if (atelier.piste === tranche) frapper(s.fut);
}
export function voisinDuFut(sens: -1 | 1): void {
  const s = aCote(atelier.projet, atelier.piste, futs.choisi, sens);
  if (s !== null) prendreCeSon(s);
}

/** La page de la liste qu'on regarde : celle du son du fût, tant qu'on n'est pas allé ailleurs. */
class ParcoursDuFut {
  private alle = $state.raw<{ readonly cle: string; readonly rayon: Rayon; readonly page: number } | null>(null);
  private get cle(): string {
    const { rayon, rang } = ouEstIl(atelier.projet, atelier.piste, futs.choisi);
    return `${atelier.piste} ${futs.choisi} ${rayon} ${rang}`;
  }
  get ou(): { readonly rayon: Rayon; readonly page: number } {
    const { cle } = this;
    if (this.alle?.cle === cle) return this.alle;
    const { rayon, rang } = ouEstIl(atelier.projet, atelier.piste, futs.choisi);
    return { rayon, page: pageDuRang(rang) };
  }
  aller(rayon: Rayon, page: number): void {
    this.alle = { cle: this.cle, rayon, page };
  }
}
export const parcoursDuFut = new ParcoursDuFut();

// --- Le doigt ------------------------------------------------------------------------------------------------------------

/** Un doigt qui reste ce temps-là sur un son l'entend avant de le prendre, en ms. */
const TENIR = 160;
let doigt: { readonly tranche: number; vise: SonDUsine | null; entendu: boolean } | null = null;
let attente: ReturnType<typeof setTimeout> | undefined;

function entendre(s: SonDUsine): void {
  if (doigt === null || atelier.piste !== doigt.tranche || !aUnKit(atelier.projet, doigt.tranche)) return;
  doigt.entendu = true;
  atelier.essayer(prendreUnFut(atelier.projet, doigt.tranche, s.fut, s));
  frapper(s.fut);
}
/** Le doigt est sur ce son ; null : entre deux, on garde le dernier ; « dehors » : il n'en vise plus aucun. */
export function viserUnSon(s: SonDUsine | null, debut: boolean, dehors = false): void {
  if (debut) {
    lacherLeSon(true);
    doigt = { tranche: atelier.piste, vise: s, entendu: false };
    if (s !== null) attente = setTimeout(() => entendre(s), TENIR);
    return;
  }
  if (doigt === null) return;
  if (dehors) {
    clearTimeout(attente);
    doigt.vise = null;
    if (doigt.entendu) atelier.finirEssai();
    doigt.entendu = false;
    return;
  }
  if (s === null || s === doigt.vise) return;
  clearTimeout(attente);
  doigt.vise = s;
  entendre(s);
}
/** « annule » : le système a repris le doigt. */
export function lacherLeSon(annule: boolean): void {
  clearTimeout(attente);
  const d = doigt;
  doigt = null;
  if (d === null) return;
  if (!annule && d.vise !== null) prendreCeSon(d.vise, d.tranche);
  else if (d.entendu) atelier.finirEssai();
}
