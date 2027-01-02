// Les réglages de CHORDS, comme ceux de SOUND (../sound/montre.ts) : BEATS et INVERT de l'accord qu'on règle, KEY et SCALE du
// morceau, qui emmènent tout ce qui est écrit en notes ; et, sur la flûte seulement, ROOT et TYPE.
import { auMorceau, type Operation, type Projet } from '../../../modele';
import { fluteChoisie, rangChoisi } from '../../etabli/sections/compose/chords/accords';
import { atelier } from '../../etat/atelier.svelte';
import { CHORDS as T } from '../../textes/bras-chords';
import type { Actes } from '../doigts';
import { bras } from '../etat.svelte';
import { avancer, mener, type Meneur } from '../pas/mener';
import { CHOIX_PAR_TRAVERSEE, PAR_TRAVERSEE } from '../sound/course';
import { ensemble, montrer, type Montre } from '../sound/montre';
import { sousLeDoigt } from '../sousledoigt.svelte';
import { dire } from './dire';
import { changerDeGamme, COULEURS, lAccord, nomDe, poser, qualiteDe, fondamentaleDe, transposer } from './loi';

/** Toutes les qualités, dans l'ordre de leurs cinq mots. */
const TYPES = COULEURS.flat();

/** « rang » : l'accord, à son rang entier (modele/suites.ts) ; celui qu'on règle, d'office. */
export function casesDesAccords(p: Projet, rang = rangChoisi()): readonly Montre[] {
  const a = lAccord(p, rang);
  const flute = (molette: number) => ({ page: fluteChoisie(molette) });
  const fixe = (m: Montre, id: string): Montre => ({ ...m, id });
  /** Un geste part toujours du morceau d'alors : passer par douze tons et revenir rend ses notes. */
  const duMorceau = (
    id: 'morceau.tonique' | 'morceau.mode',
    nom: string,
    vers: (q: Projet, v: number) => Operation,
  ) => {
    const m = montrer(p, auMorceau(id), { nom });
    return fixe(
      { ...m, ecrire: (place, depart) => rendrePuis(p, depart?.projet ?? p, place === m.place, vers, place) },
      id,
    );
  };
  const gamme = duMorceau('morceau.mode', T.gamme, changerDeGamme);
  return [
    fixe(montrer(p, auMorceau('accord.duree', rang), { nom: T.temps, dessin: flute(0) }), 'accord.duree'),
    fixe(
      montrer(p, auMorceau('accord.renversement', rang), { nom: T.renversement, dessin: flute(3) }),
      'accord.renversement',
    ),
    duMorceau('morceau.tonique', T.tonique, transposer),
    { ...gamme, dit: T.gammes[gamme.place] ?? gamme.dit },
    fixe(montrer(p, auMorceau('accord.fondamentale', rang), { dessin: flute(1) }), 'accord.fondamentale'),
    {
      ...montrer(p, auMorceau('accord.qualite', rang), { dessin: flute(2) }),
      id: 'accord.qualite',
      place: TYPES.indexOf(qualiteDe(a)),
      ecrire: (place) => {
        const q = TYPES[place];
        return q === undefined || q === qualiteDe(a) ? null : poser(rang, fondamentaleDe(a), q);
      },
      dit: nomDe(fondamentaleDe(a), qualiteDe(a)),
    },
  ];
}
/** Ce qu'il faut écrire pour aller, depuis le morceau « avant », à cette tonalité : ses accords et ses notes d'abord rendus. */
function rendrePuis(
  p: Projet,
  avant: Projet,
  deja: boolean,
  vers: (q: Projet, v: number) => Operation,
  valeur: number,
): Operation | null {
  if (deja) return null;
  if (p === avant) return vers(p, valeur);
  return ensemble([...remettreLeMorceau(p, avant), vers(avant, valeur)]);
}
function remettreLeMorceau(p: Projet, avant: Projet): readonly Operation[] {
  const accords = avant.morceau.accords.flatMap((a, rang) =>
    a === p.morceau.accords[rang] ? [] : [poser(rang, fondamentaleDe(a), qualiteDe(a))],
  );
  const notes = avant.pistes.flatMap((x, tranche): Operation[] =>
    x === undefined || p.pistes[tranche] === undefined || x.pas === p.pistes[tranche].pas || x.pas.length === 0
      ? []
      : [{ op: 'poser_pas', tranche, rang: 0, pas: x.pas }],
  );
  return [...accords, ...notes];
}

/** Ces réglages, sous un doigt. À l'arrêt, l'accord qu'on change s'entend. Un geste garde le meneur qu'il a pris en commençant
 * (../pas/mener.ts), donc son accord : en jouant, la section peut changer sous le doigt. */
export function meneur(): Meneur {
  const rang = rangChoisi();
  return {
    lire: (id) => casesDesAccords(atelier.projet, rang).find((m) => m.id === id) ?? null,
    ecrire(o, depart, numero) {
      sousLeDoigt.ecrire(o, numero);
      if (depart.id !== 'accord.duree') dire();
    },
    revenir: (numero) => sousLeDoigt.ecrire(null, numero),
  };
}
const [COURSE, CRAN] = [90, 14];
export function actesDe(m: Montre): Actes {
  const parUnite = m.choix === null ? 1 / COURSE / PAR_TRAVERSEE : 1 / CRAN / CHOIX_PAR_TRAVERSEE;
  return {
    nom: `réglage ${m.id}`,
    faire: () => (bras.croix === m.id ? avancer(meneur(), m.id) : void (bras.croix = m.id)),
    glisser(d, _, g) {
      if (bras.croix !== m.id) bras.croix = m.id;
      mener(meneur(), g.numero, m.id, d * parUnite);
    },
  };
}
