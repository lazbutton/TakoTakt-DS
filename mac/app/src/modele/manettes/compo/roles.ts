// Les rôles des manettes dans la fenêtre à deux modes : (ce qu'on retient, ce que l'app montre, les réglages, ce qui
// arrive) → (ce qu'on retient, ce que l'app doit faire). Ceux des planches compo/CompoDuo, CompoApc, CompoMinilab,
// CompoReperes et CompoGrandMelodie, et leurs mots.
//
// L'APC écrit et mène les pistes, le MiniLab joue et règle le son ; chacun garde son rôle, seul ou non. Rien ici ne
// lève : un message absurde ne fait rien.
import { ACCUEIL_APC, ADIEU_APC, commandeApc, placesDesFaders, quitteSession } from '../apc';
import {
  ACCUEIL_MINILAB,
  ADIEU_MINILAB,
  commandeMinilab,
  estUneTouche,
  pressionDesPads,
  programmeAnnonce,
} from '../minilab';
import type { Commande, Evenement, Exclusif, Message, NomAppareil, Octets } from '../types';
import { APC_NEUVE, demander, enApc, enMinilab, MINILAB_NEUF, rester } from './etat';
import { accorder, toucher } from './pas';
import { recevoirApc, REPRENDRE_LES_PADS, taire } from './roles-apc';
import { presser, recevoirMinilab, tenir } from './roles-minilab';
import type { Action, Etat, Image, Reglages, Suite } from './types';

const ACCUEIL: Readonly<Record<NomAppareil, readonly Octets[]>> = { apc: ACCUEIL_APC, minilab: ACCUEIL_MINILAB };
/** Ce qu'il faut envoyer à un appareil avant de le laisser : quand l'app se ferme, ou qu'on cesse de l'utiliser. */
export const ADIEU: Readonly<Record<NomAppareil, readonly Octets[]>> = { apc: ADIEU_APC, minilab: ADIEU_MINILAB };

/** Un appareil arrive, ou revient : le saluer, puis tout allumer. */
export function brancher(e: Etat, appareil: NomAppareil): Suite {
  const sans = debrancher(e, appareil);
  const etat: Etat =
    appareil === 'apc'
      ? { ...sans.etat, apc: { ...APC_NEUVE, branche: true } }
      : { ...sans.etat, minilab: { ...MINILAB_NEUF, branche: true } };
  const salut = ACCUEIL[appareil].map((octets): Action => ({ faire: 'envoyer', appareil, octets }));
  return demander(etat, ...sans.actions, ...salut, { faire: 'rallumer', appareil });
}

/** Un appareil s'en va, au besoin en plein geste : ce qu'il tenait se rend, le rôle qu'il gardait s'oublie. */
export function debrancher(e: Etat, appareil: NomAppareil): Suite {
  if (appareil === 'minilab') {
    const energie: readonly Action[] = e.minilab.energie === 0 ? [] : [{ faire: 'energie', dose: 0 }];
    return demander({ ...e, minilab: MINILAB_NEUF }, ...e.minilab.tenus.flatMap((k) => tenir(k, 0)), ...energie);
  }
  const reste = Object.values(e.apc.tenus);
  return demander({ ...e, apc: APC_NEUVE }, ...reste.flatMap((t, k) => taire(t, reste.slice(k + 1))));
}

const octet = (v: number): boolean => Number.isInteger(v) && v >= 0 && v <= 127;

/** Le bouton, le pad ou la molette d'où vient ce message : ce qu'on a appris d'abord, le profil ensuite. */
export function commandeDe(m: Message, r: Reglages): Commande | null {
  const appris = r.appris.find(
    (a) => a.appareil === m.appareil && a.sorte === m.sorte && a.canal === m.canal && a.numero === m.numero,
  );
  if (appris !== undefined) return appris.commande;
  return m.appareil === 'apc' ? commandeApc(m) : commandeMinilab(m);
}

/** Un événement arrive. « i » est ce que l'app montre à cet instant : la refaire après chaque suite d'actions. */
export function recevoir(e: Etat, i: Image, r: Reglages, ev: Evenement): Suite {
  if (ev.sorte === 'touche') {
    return e.minilab.branche && octet(ev.note) && octet(ev.velocite) ? toucher(e, i, ev) : rester(e);
  }
  if (!e[ev.appareil].branche) return rester(e);
  if (ev.sorte === 'exclusif') return ecouter(e, ev);
  if (!octet(ev.numero) || !octet(ev.valeur)) return rester(e);
  if (pressionDesPads(ev)) {
    return ev.appareil === 'apc' ? rester(e) : demander(e, ...e.minilab.tenus.flatMap((k) => presser(k, ev.valeur)));
  }
  const c = commandeDe(ev, r);
  // Une touche n'arrive telle quelle que pendant qu'on tient une frappe d'un kit (surfaceDuMinilab).
  if (c === null) return estUneTouche(ev) && ev.valeur > 0 ? accorder(e, i, ev.numero) : rester(e);
  return ev.appareil === 'apc' ? recevoirApc(e, i, c, ev.valeur) : recevoirMinilab(e, i, c, ev);
}

/** Ce qu'un appareil dit de lui-même. L'app marche sans : elle en sait seulement plus tôt. */
function ecouter(e: Etat, { appareil, octets }: Exclusif): Suite {
  if (appareil === 'minilab') {
    const programme = programmeAnnonce(octets);
    return rester(programme === null ? e : enMinilab(e, { programme }));
  }
  if (quitteSession(octets)) return demander(e, ...REPRENDRE_LES_PADS);
  const places = placesDesFaders(octets);
  if (places === null || !places.every(octet)) return rester(e);
  // Où est chaque fader : le premier geste sait déjà s'il est passé sur la valeur.
  return rester(enApc(e, { faders: e.apc.faders.map((f, k) => ({ ...f, place: (places[k] ?? 0) / 127 })) }));
}
