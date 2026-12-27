// Le MiniLab 3 : l'instrument (planche compo/CompoMinilab). « Il joue la piste choisie, choisit et règle son son, et
// tient le live. » Le même rôle en Compo et en Live.
import { deNorme, reglage, versNorme } from '../../../gen/registre';
import { auMorceau } from '../../projet';
import { DOSE_AU_REPOS_DU_DOIGT, doseDeLaPression, MILIEU, programmeDe } from '../minilab';
import { pousser, tourner } from '../prises';
import { EFFETS_DOSES, EFFETS_TENUS, type Commande, type Message } from '../types';
import { demander, enMinilab, mener, neuf, remplacer, rester, RIEN } from './etat';
import { verrouiller } from './pas';
import { choisirLaPiste } from './roles-apc';
import type { Action, Etat, Image, Suite } from './types';
import { moletteDe, pisteChoisie, sortesPermises, viser, voisine } from './vues';

export function recevoirMinilab(e0: Etat, i: Image, c: Commande, m: Message): Suite {
  const programme = programmeDe(m) ?? e0.minilab.programme;
  const e = programme === e0.minilab.programme ? e0 : enMinilab(e0, { programme });
  const v = m.valeur;
  switch (c.nom) {
    case 'shift':
      return rester(enMinilab(e, { shift: v > 0 }));
    case 'molette':
      return tournerUneMacro(e, i, c.n, v);
    case 'fader':
      return doser(e, i, c.n, v / 127);
    case 'pad':
      if (c.n < 8) return padDuLive(e, c.n, m);
      return m.sorte === 'note' && v > 0 && i.scenes[c.n - 8] !== undefined
        ? demander(e, { faire: 'lancer', scene: c.n - 8 })
        : rester(e);
    case 'centrale':
      return v === MILIEU ? rester(e) : tournerLaMolette(e, i, v > MILIEU ? 1 : -1, c.n === 1);
    case 'bande':
      return menerLEnergie(e, i, v);
    case 'pousser':
      return v > 0 && c.n === 0 ? appuyerLaMolette(e, i) : rester(e);
    case 'shift_pad':
      return v > 0 ? shiftEtUnPad(e, i, c.n, m.heure) : rester(e);
    default:
      return rester(e);
  }
}

// --- Le son --------------------------------------------------------------------------------------------------

/** « Les huit molettes : les huit macros. Aucune valeur ne saute quand on change de piste. » Un kit : les huit du fût
 * choisi, ou ses macros, comme le panneau. */
function tournerUneMacro(e: Etat, i: Image, k: number, a: number): Suite {
  const avant = e.minilab.molettes[k] ?? null;
  const apres = enMinilab(e, { molettes: remplacer(e.minilab.molettes, k, a) });
  const [p, macro] = [pisteChoisie(i), moletteDe(i, k)];
  if (p === null || macro === null) return rester(apres);
  const verrou = verrouiller(apres, i, p, k, avant, a);
  if (verrou !== null) return verrou;
  const { adresse, valeur } = macro;
  const regle = reglage(adresse.id);
  const v = versNorme(regle, valeur);
  const w = tourner(avant, a, v);
  if (w === v) return rester(apres);
  const etat = mener(apres, `molette ${p.tranche} ${adresse.id} ${adresse.rang}`);
  return demander(etat, { faire: 'regler', adresse, valeur: deNorme(regle, w), geste: etat.geste });
}

/** « Tourner : écouter le son suivant. » Avec Shift : la piste d'à côté. Une piste de plus demandée : sa sorte. */
function tournerLaMolette(e: Etat, i: Image, sens: 1 | -1, shift: boolean): Suite {
  if (shift) {
    const autre = voisine(i, sens);
    return autre === null ? rester(e) : choisirLaPiste(e, i, autre);
  }
  if (i.nouvelle !== null) {
    const sortes = sortesPermises(i);
    const ici = sortes.indexOf(i.nouvelle.sorte);
    // Une sorte qui n'est plus permise : la première venue. Aux deux bouts, elle s'arrête.
    const sorte = ici < 0 ? sortes[0] : sortes[ici + sens];
    return sorte === undefined ? rester(e) : demander(e, { faire: 'sorte', sorte });
  }
  const p = pisteChoisie(i);
  if (p === null) return rester(e);
  return i.kit?.onglet === 'fut'
    ? demander(e, { faire: 'son_fut', ...viser(p), fut: i.kit.choisi, sens })
    : demander(e, { faire: 'son', ...viser(p), sens });
}

/** « Appuyer : le garder. » Une piste de plus demandée : la créer. */
function appuyerLaMolette(e: Etat, i: Image): Suite {
  if (i.nouvelle !== null) {
    const { place, sorte } = i.nouvelle;
    if (!sortesPermises(i).includes(sorte)) return rester(e);
    const etat = neuf(e);
    return demander(etat, { faire: 'creer', place, sorte, geste: etat.geste });
  }
  const p = pisteChoisie(i);
  if (p === null) return rester(e);
  return i.kit?.onglet === 'fut'
    ? demander(e, { faire: 'garder_fut', ...viser(p), fut: i.kit.choisi })
    : demander(e, { faire: 'garder_son', ...viser(p) });
}

// --- Le live, même en Compo ------------------------------------------------------------------------------------

/** « Filtre, écho, réverbe, distorsion, sur tout le morceau. En bas, ils ne font rien. » */
function doser(e: Etat, i: Image, k: number, place: number): Suite {
  const [avant, effet] = [e.minilab.faders[k], EFFETS_DOSES[k]];
  if (avant === undefined || effet === undefined) return rester(e);
  const { fader, pris } = pousser(avant, effet, place, i.doses[k] ?? 0);
  const etat = enMinilab(e, { faders: remplacer(e.minilab.faders, k, fader) });
  return pris ? demander(etat, { faire: 'doser', effet, dose: place }) : rester(etat);
}

/** De chaque côté du milieu de la bande, ce qui vaut encore « comme c'est écrit » : un doigt n'y tombe pas juste. */
const AUTOUR_DU_MILIEU = 5;
export function energieDeLaBande(v: number): number {
  const ecart = v - MILIEU;
  if (Math.abs(ecart) <= AUTOUR_DU_MILIEU) return 0;
  const course = (ecart > 0 ? 127 - MILIEU : MILIEU) - AUTOUR_DU_MILIEU;
  return (ecart - Math.sign(ecart) * AUTOUR_DU_MILIEU) / course;
}
/** « La bande : Energy. Au milieu : comme c'est écrit. » Elle va droit où le doigt se pose. */
function menerLEnergie(e: Etat, i: Image, v: number): Suite {
  if (i.kit === null) return rester(e);
  const energie = energieDeLaBande(v);
  return energie === e.minilab.energie
    ? rester(e)
    : demander(enMinilab(e, { energie }), { faire: 'energie', dose: energie });
}

export const tenir = (k: number, dose: number): readonly Action[] => {
  const effet = EFFETS_TENUS[k];
  return effet === undefined ? RIEN : [{ faire: 'tenir', effet, dose }];
};
export const presser = (k: number, pression: number): readonly Action[] => tenir(k, doseDeLaPression(pression));

/** « Huit effets, tant qu'on tient. Plus on appuie, plus c'est fort. » */
function padDuLive(e: Etat, k: number, m: Message): Suite {
  const tenu = e.minilab.tenus.includes(k);
  if (m.sorte === 'pression') return tenu ? demander(e, ...presser(k, m.valeur)) : rester(e);
  if (m.sorte !== 'note' || m.valeur > 0 === tenu) return rester(e);
  const tenus = tenu ? e.minilab.tenus.filter((x) => x !== k) : [...e.minilab.tenus, k];
  return demander(enMinilab(e, { tenus }), ...tenir(k, tenu ? 0 : DOSE_AU_REPOS_DU_DOIGT));
}

// --- Shift et un pad --------------------------------------------------------------------------------------------

/** « Compo ou Live, stop, lecture, ●, tap. » Arp, Pads et Programme sont à l'appareil, qui n'en dit rien. */
function shiftEtUnPad(e: Etat, i: Image, k: number, heure: number | undefined): Suite {
  switch (k) {
    case 3:
      return demander(e, { faire: 'aller', mode: i.mode === 'compo' ? 'live' : 'compo' });
    case 4:
      return demander(e, { faire: 'arreter' });
    case 5:
      return i.lit ? rester(e) : demander(e, { faire: 'lire' });
    case 6:
      return demander(e, { faire: 'garder' });
    case 7:
      return heure === undefined || !Number.isFinite(heure) ? rester(e) : taper(e, heure);
    default:
      return rester(e);
  }
}

/** Au-delà, un tap commence un autre compte (ms). */
const TAP_OUBLIE = 2000;
/** Il en faut quatre pour un tempo, qui suit ensuite les quatre derniers. */
const TAPS = 4;

function taper(e: Etat, heure: number): Suite {
  const dernier = e.taps.at(-1);
  const suite = dernier !== undefined && heure > dernier && heure - dernier < TAP_OUBLIE;
  const taps = suite ? [...e.taps, heure].slice(-TAPS) : [heure];
  const [premier, compte] = [taps[0] ?? heure, taps.length];
  if (compte < TAPS) return rester({ ...e, taps });
  const adresse = auMorceau('morceau.tempo');
  const { min, max } = reglage(adresse.id);
  const bpm = Math.round((60_000 * 10 * (compte - 1)) / (heure - premier)) / 10;
  const etat = mener({ ...e, taps }, 'tap');
  const valeur = Math.min(Math.max(bpm, min), max);
  return demander(etat, { faire: 'regler', adresse, valeur, geste: etat.geste });
}
