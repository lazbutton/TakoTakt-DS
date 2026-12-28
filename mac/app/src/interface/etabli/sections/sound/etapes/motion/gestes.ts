// Ce que font les huit molettes de MOTION, et REMOVE. Tout passe par atelier.faire, sous le numéro de geste que donne la
// brique : un glissé, une annulation. Ce qui se décide est dans liens.ts et lfo.ts.
import type { Operation } from '../../../../../../modele';
import { nouveauGeste } from '../../../../../composants/gestes';
import { retirerFil } from '../../../../../ecrans/modulation/fils';
import { atelier } from '../../../../../etat/atelier.svelte';
import { etabli } from '../../../../../etat/etabli.svelte';
import { magasin } from '../../../../../etat/magasin.svelte';
import { reglage } from '../../../../../../gen/registre';
import { MOTION as T } from '../../../../../textes/etabli-motion';
import { annoncer } from '../../../../annonces/annoncer';
import { tourner, type MoletteLibre } from '../../../../brique';
import { caler, changerDeDivision, changerDeForme } from './lfo';
import {
  butSuivant,
  changerDeBut,
  changerDeSource,
  courbeDe,
  creer,
  creuser,
  DEPARTS,
  doser,
  lienDe,
  LFOS,
  LIENS,
  liensDe,
  plusLoin,
  type Lien,
  type NomDeBut,
} from './liens';

/** Les noms des deux écrans sur la page. */
export const ECRAN_LFO = 'bateau';
export const ECRAN_LIEN = 'marionnette';

const liens = (): readonly Lien[] => liensDe(atelier.projet, atelier.piste);
function faire(operations: readonly Operation[] | Operation | null, geste: number): void {
  if (operations === null) return;
  for (const o of 'op' in operations ? [operations] : operations) atelier.faire(o, geste);
}

/** Le lien tel qu'il était quand on a commencé à tourner. */
let depart: { geste: number; lien: Lien } | null = null;
let refuse = 0;

/** Un lien de plus, et l'écran des liens le montre. Les quatre sont pris : rien ne change, et elle le dit, une fois. */
function poser(source: string, but: NomDeBut | null, geste: number, quantite?: number): void {
  const o = creer(atelier.projet, atelier.piste, source, but, quantite);
  if (o !== null) {
    faire(o, geste);
    montrer(source);
  } else if (liens().length >= LIENS && refuse !== geste) {
    refuse = geste;
    void annoncer('annonce-plateau', { quoi: T.pleins });
  }
}
/** Ce que le LFO emmène se lit aussi sur la marionnette, à côté : elle montre ce lien. */
function montrer(source: string): void {
  const i = liens().findLastIndex((l) => l.source === source);
  if (i >= 0 && i < LIENS) etabli.regler(ECRAN_LIEN, i);
}

function doserLe(l: Lien, geste: number, vers: (cible: string, q: number) => number): void {
  for (const { rang, fil } of l.fils) {
    const id = { tranche: atelier.piste, rang, id: 'fil.quantite' } as const;
    const [q, w] = [atelier.valeur(id), vers(fil.cible, atelier.valeur(id))];
    if (w !== q) atelier.regler(id, w, geste);
  }
}
function changerLeBut(source: string, l: Lien | null, crans: number, geste: number): void {
  const but = butSuivant(atelier.projet, atelier.piste, source, l, crans);
  if (but === null) return;
  if (l === null) return poser(source, but, geste);
  if (but === l.but.cle) return;
  if (depart?.geste !== geste) depart = { geste, lien: l };
  faire(changerDeBut(atelier.projet, atelier.piste, l, but, depart.lien), geste);
}

/** SHAPE, RATE, DEPTH et TO du LFO « k » (de 0 à 3). */
export function molettesDuLfo(k: number, calee: boolean): readonly MoletteLibre[] {
  const lfo = LFOS[k] ?? 'lfo1';
  const sien = (): Lien | null => lienDe(liens(), lfo);
  const forme = (crans: number, geste: number): void =>
    faire(changerDeForme(atelier.projet, atelier.piste, lfo, crans), geste);
  const but = (crans: number, geste: number): void => {
    changerLeBut(lfo, sien(), crans, geste);
    montrer(lfo);
  };
  return [
    { choix: true, tourner: forme, toucher: (_, geste) => forme(1, geste) },
    {
      choix: calee,
      tourner(crans, geste) {
        if (calee) return faire(changerDeDivision(atelier.projet, atelier.piste, lfo, crans), geste);
        const id = { tranche: atelier.piste, rang: 0, id: `${lfo}.vitesse` } as const;
        atelier.regler(id, tourner(reglage(id.id), atelier.valeur(id), crans), geste);
      },
      toucher: (_, geste) => faire(caler(atelier.projet, atelier.piste, lfo), geste),
    },
    {
      tourner(crans, geste) {
        const l = sien();
        if (l !== null) doserLe(l, geste, (cible, q) => creuser(cible, q, crans));
        else if (crans > 0) poser(lfo, null, geste);
      },
      toucher(deux, geste) {
        const l = sien();
        if (deux && l !== null) doserLe(l, geste, () => 0);
      },
    },
    { choix: true, tourner: but, toucher: (_, geste) => but(1, geste) },
  ];
}

/** FROM, TO, AMOUNT et CURVE du lien « k » (de 0 à 3) ; à une place vide, les trois premières en posent un. */
export function molettesDuLien(k: number): readonly MoletteLibre[] {
  const lien = (): Lien | null => liens()[k] ?? null;
  const source = (crans: number, geste: number): void => {
    const l = lien();
    if (l !== null) faire(changerDeSource(atelier.projet, atelier.piste, l, crans), geste);
    else poser(plusLoin(DEPARTS, null, crans) ?? LFOS[0], null, geste);
  };
  const but = (crans: number, geste: number): void => {
    const l = lien();
    changerLeBut(l?.source ?? LFOS[0], l, crans, geste);
  };
  const courbe = (crans: number, geste: number): void => {
    const l = lien();
    if (l === null) return;
    const n = reglage('fil.courbe').choix.length;
    const v = (((courbeDe(l) + crans) % n) + n) % n;
    for (const { rang } of l.fils) atelier.regler({ tranche: atelier.piste, rang, id: 'fil.courbe' }, v, geste);
  };
  return [
    { choix: true, tourner: source, toucher: (_, geste) => source(1, geste) },
    { choix: true, tourner: but, toucher: (_, geste) => but(1, geste) },
    {
      tourner(crans, geste) {
        const l = lien();
        if (l !== null) doserLe(l, geste, (cible, q) => doser(cible, q, crans));
        else poser(LFOS[0], null, geste);
      },
      toucher(deux, geste) {
        const l = lien();
        if (deux && l !== null) doserLe(l, geste, () => 0);
      },
    },
    { choix: true, tourner: courbe, toucher: (_, geste) => courbe(1, geste) },
  ];
}

/** REMOVE : le lien s'en va, sans que ce qui sonne ne saute (retirerFil ramène d'abord sa quantité à zéro). */
export function retirerLeLien(k: number): void {
  const geste = nouveauGeste();
  for (const { rang } of liens()[k]?.fils ?? []) retirerFil(atelier, magasin, atelier.piste, rang, geste);
}
