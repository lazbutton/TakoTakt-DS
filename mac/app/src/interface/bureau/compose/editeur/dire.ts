// Ce que l'éditeur dit, sans écran : où s'entend aussi ce qu'on écrit, et qui change avec. Une section ne change jamais sans
// que son nom soit ici : avant qu'on écrive quand on le sait déjà (plus de place), au même geste sinon.
import {
  caseDuBras,
  chezElle,
  estUneBoucle,
  lesSections,
  quiPartagent,
  VARIATIONS_PAR_PISTE,
  type Projet,
} from '../../../../modele';
import { ECRIRE as T } from '../../../textes/compose-ecrire';

/** Ce que vient de faire le dernier geste, dans cette section et pour ce bras ; ce qui n'a pas eu lieu est vide. */
export interface Fait {
  readonly neuf: boolean;
  readonly avec: readonly number[];
  readonly recouvre: readonly number[];
  readonly attendaient: readonly number[];
  readonly rallume: boolean;
  /** La phrase fait maintenant tant de pas, dans toutes les sections ; « refuse » : il n'y avait pas la place. */
  readonly longueur: { readonly pas: number; readonly refuse: boolean } | null;
}
export const RIEN_DE_FAIT: Fait = {
  neuf: false,
  avec: [],
  recouvre: [],
  attendaient: [],
  rallume: false,
  longueur: null,
};

/** Des mots et des sections : la ligne serre les noms quand la place manque (texteDe). */
export interface Part {
  readonly sections: readonly number[];
  readonly mots: (noms: string) => string;
}
export interface Dit {
  readonly parts: readonly Part[];
  /** D'autres sections changent, ou le geste n'a pas pu se faire : cela se voit. */
  readonly fort: boolean;
  /** Le bras se tait ici : la ligne sait le rallumer. */
  readonly rallumer: boolean;
}
const mots = (s: string): Part => ({ sections: [], mots: () => s });
const avecNoms = (sections: readonly number[], f: (noms: string) => string): Part => ({ sections, mots: f });
const LETTRES = Array.from({ length: VARIATIONS_PAR_PISTE }, (_, i) => String.fromCharCode(65 + i));

/** Combien de motifs différents ce bras fait entendre. */
const combienDeMotifs = (p: Projet, tranche: number): number =>
  new Set(
    lesSections(p).flatMap(({ rang }) => {
      const c = caseDuBras(p, rang, tranche);
      return c?.joue === true ? [c.depart] : [];
    }),
  ).size;

/** null : rien à dire, ce motif n'est qu'à elle. */
export function ceQuIlDit(p: Projet, section: number, tranche: number, fait: Fait | null): Dit | null {
  const la = caseDuBras(p, section, tranche);
  if (la === null) return null;
  const aussi = (l: readonly number[]): Part => avecNoms(l, T.avec);
  const plein = (): Part => mots(estUneBoucle(p, tranche) ? T.boucle : T.plein);
  if (fait !== null) {
    const parts: Part[] = [];
    if (fait.longueur?.refuse === true)
      parts.push(mots(T.pasLaPlace(fait.longueur.pas)), mots(T.motifs(combienDeMotifs(p, tranche))));
    if (fait.neuf) parts.push(mots(T.neuf));
    if (fait.recouvre.length > 0) parts.push(mots(T.recouvre(fait.recouvre.map((l) => LETTRES[l]).join(' '))));
    if (fait.attendaient.length > 0) parts.push(avecNoms(fait.attendaient, T.attendaient));
    if (fait.longueur?.refuse === false) parts.push(mots(T.partout(fait.longueur.pas)));
    if (fait.rallume) parts.push(avecNoms([section], T.joue));
    if (fait.avec.length > 0) parts.unshift(aussi(fait.avec));
    if (parts.length > 0)
      return {
        parts,
        fort: fait.avec.length + fait.attendaient.length > 0 || fait.longueur?.refuse === true,
        rallumer: false,
      };
  }
  const chez = chezElle(p, section, tranche);
  if (chez !== null && chez.avec.length > 0)
    return { parts: [aussi(chez.avec), plein()], fort: true, rallumer: !la.joue };
  // Ceux qui le gardent pour plus tard le perdraient : aucune ne s'entend encore.
  if (chez !== null && chez.lettre === null && la.joue)
    return { parts: [avecNoms(chez.attendaient, T.partage), plein()], fort: true, rallumer: false };
  if (!la.joue) return { parts: [avecNoms([section], T.muet)], fort: false, rallumer: true };
  const memes = quiPartagent(p, section, tranche);
  return memes.length === 0
    ? null
    : { parts: [avecNoms(memes, T.partage), mots(T.deviendra)], fort: false, rallumer: false };
}

/** La ligne écrite, dans ce que mesure « tient ». Trop longue, elle laisse d'abord ce qui n'est pas un nom, puis les derniers
 * noms, qu'elle compte. */
export function texteDe(d: Dit, nom: (section: number) => string, tient: (s: string) => boolean): string {
  const ecrire = (parts: readonly Part[], garde: number): string =>
    parts
      .map(({ sections, mots: f }) => {
        const l = sections.slice(0, garde).map(nom);
        const reste = sections.length - l.length;
        return f([l.join(T.et), ...(reste > 0 ? [T.autres(reste)] : [])].join(' '));
      })
      .join(T.separe);
  let parts = d.parts;
  for (;;) {
    const s = ecrire(parts, Infinity);
    if (tient(s)) return s;
    if (parts.length <= 1) break;
    // Une section qui change, ou qui perd son motif, se lit encore quand le reste ne tient plus.
    const sansNom = parts.findLastIndex((x) => x.sections.length === 0);
    parts = parts.toSpliced(sansNom < 0 ? -1 : sansNom, 1);
  }
  const premiere = parts;
  for (let garde = (premiere[0]?.sections.length ?? 1) - 1; garde > 1; garde--) {
    const s = ecrire(premiere, garde);
    if (tient(s)) return s;
  }
  return ecrire(premiere, 1);
}
