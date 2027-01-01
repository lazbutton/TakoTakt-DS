// TRACKS : une ligne par bras. Son signe (le toucher dit ce qu'il est), son nom et son son, la mesure qu'il joue, et
// l'entend-on. Le trait dessous est son volume : on glisse sur la ligne. Dessous : TYPE, SOLO, COPY, REMOVE, pour celui
// qu'on a choisi. En haut, la pieuvre les tient tous : elle joue ce qu'ils jouent, et un doigt sur elle en choisit un.
import { reglage } from '../../../../gen/registre';
import { mesuresDeLaBoucle, nomDeLaPiste, valeurParmi, type Piste } from '../../../../modele';
import { enPhrase } from '../../../ecrans/pas/phrase';
import { atelier } from '../../../etat/atelier.svelte';
import { sonEntendu } from '../../../etat/vues';
import { court } from '../../../pupitre/ecrans/lettres.js';
import { quiJoue } from '../../../pupitre/pages';
import { BOUCLE as LOOP } from '../../../textes/bras-boucle';
import { PAS as MOTS } from '../../../textes/bras-pas';
import { BRAS } from '../../../textes/bras-socle';
import { BRAS_MAX } from '../../cadre';
import { bras } from '../../etat.svelte';
import { rangeeDActes } from '../../feuilles/type/types';
import {
  copier,
  couper,
  estSeule,
  isoler,
  leVolume,
  oter,
  reglerLeVolume,
  seCopie,
  sEntend,
  sOte,
  typeDe,
} from '../../gestes';
import { imprime } from '../../imprime/imprime.svelte';
import type { Contexte, Page } from '../../page';
import { signe } from '../../signes';
import {
  AMBRE,
  BLANC,
  barre,
  CLAIR,
  coupe,
  couleurDuBras,
  ETEINT,
  FAIBLE,
  grain,
  largeurMot,
  lib,
  MOT,
  mot,
  plus,
  rond,
  sous,
  trait,
} from '../../traits';
import { pageDeLOnglet } from '../../trouver.svelte';
import { attendue, jouee, luA } from '../../pas/jouee';
import { PAS, pasGardes } from './pas';

/** Une ligne, au plus ; ce que prend la rangée du bas. */
const [LIGNE, BAS] = [34, 32];
/** Le nom et le volume commencent là ; la course du volume. */
const [NOM, COURSE] = [36, 192];
/** Les seize pas : le premier, et l'écart. */
const [PREMIER, ECART] = [112, 5.8];
const LETTRES = MOTS.lettres;

export const page: Page = {
  besoins: () => ({ page: 272, bande: 0, rail: false }),
  dessiner(X, y, h) {
    const r = Math.min(LIGNE, (h - BAS) / BRAS_MAX);
    const { places } = atelier;
    // Les lettres ne se montrent que si l'une dit quelque chose : un morceau qui n'a que des A n'en a pas besoin.
    const lettres = places.some(varie);
    for (const [i, t] of places.entries()) ligne(X, y + i * r, r, i + 1, t, lettres);
    if (places.length < BRAS_MAX) {
      const [yy, m] = [y + places.length * r, y + (places.length + 0.5) * r];
      plus(X.E, 17, m, CLAIR, 5);
      lib(X.E, NOM, m - 4, BRAS.ajouter);
      X.cible(4, yy, 248, r, { nom: 'ajouter un bras', faire: () => bras.ouvrir('neuf') });
    }
    const t = atelier.piste;
    const a = BRAS.actes;
    rangeeDActes(
      X,
      y + BRAS_MAX * r + 1,
      h - BRAS_MAX * r - 1,
      [
        { mot: a.type, faire: () => bras.ouvrir('type') },
        { mot: a.seule, faire: () => isoler(t), la: estSeule(t) },
        { mot: a.copier, faire: seCopie(t) ? () => copier(t) : null },
        { mot: a.oter, faire: sOte(t) ? () => oter(t) : null },
      ],
      couleurDuBras(bras.place),
      false,
    );
  },
  dessin: () => ({
    ecran: 'tablette-joue',
    molette: -1,
    tranche: atelier.piste,
    cle: 'qui joue',
    etat: (p, d) => ({ v: [0, 0, 0, 0], ...quiJoue(p, d, atelier.piste, atelier.joue) }),
  }),
  surLeDessin: () => ({
    nom: 'dessin',
    suivre: (x) => {
      const { places } = atelier;
      const t = places[brasSous(x, places.length)];
      if (t !== undefined && t !== atelier.piste) bras.choisir(t);
    },
  }),
};

/** Le bras sous ce point du dessin, de 0 à n − 1 : l'écart de leurs touches est celui de « tablette-joue ». */
export function brasSous(x: number, n: number): number {
  const ecart = n > 4 ? (n > 6 ? 102 : 98) / (n - 1) : 31;
  return Math.min(Math.max(Math.round((x - 64) / ecart + (n - 1) / 2), 0), Math.max(n - 1, 0));
}

/** Cette piste joue-t-elle autre chose que sa première mesure ? */
function varie(t: number): boolean {
  const piste = atelier.projet.pistes[t];
  return jouee(t) !== 0 || attendue(t) !== null || (piste !== undefined && estUnePhrase(piste));
}
const estUnePhrase = (p: Piste): boolean => valeurParmi(p.motif, reglage('motif.longueur')) > PAS;

function ligne(X: Contexte, y: number, r: number, place: number, t: number, lettres: boolean): void {
  const { E } = X;
  const p = atelier.projet;
  const piste = p.pistes[t];
  const sorte = typeDe(t);
  if (piste === undefined || sorte === null) return;
  const m = y + r / 2;
  const la = t === atelier.piste;
  const entend = sEntend(t);
  const teinte = couleurDuBras(place);
  const sienne = entend ? teinte : null;

  signe(E, sorte, 17, m - 1, entend ? BLANC : FAIBLE, sienne);
  (entend ? mot : barre)(E, NOM, m - 12, coupe(court(nomDeLaPiste(p, t)), 72, 2), {
    n: la ? BLANC : entend ? CLAIR : FAIBLE,
  });
  // D'un bras du Mac, ce qu'on entend passe avant le nom d'un son qui ne joue pas.
  const duMac = imprime.dit(t);
  const dessous = duMac ?? (sorte === 'boucle' ? LOOP.mesures(mesuresDeLaBoucle(p, t)) : court(sonEntendu(p, t), 20));
  const z = duMac === null ? 1.25 : Math.min(1.25, 70 / largeurMot(dessous, 1));
  lib(E, NOM, m + 1.4, coupe(dessous, 70, z), { n: la || duMac !== null ? CLAIR : FAIBLE, z });

  const bas = y + r - 2.5;
  const v = leVolume(t);
  trait(E, [[NOM, bas], [NOM + COURSE, bas]], 2, { gras: 0.6 }); // prettier-ignore
  if (v > 0)
    trait(E, [[NOM, bas], [NOM + COURSE * v, bas]], la ? BLANC : entend ? MOT : ETEINT, { gras: la ? 1.1 : 0.8, teinte: sienne }); // prettier-ignore

  // La mesure où l'on est, ou la première à l'arrêt.
  const pas = X.joue ? X.pasEntier : -1;
  const forces = pasGardes(p.morceau, enPhrase(piste, jouee(t)), t, Math.floor(Math.max(pas, 0) / PAS));
  for (const [j, f] of forces.entries()) {
    const x = PREMIER + j * ECART;
    const ici = pas >= 0 && j === pas % PAS;
    if (f === 0) grain(E, x, m + 5, ici ? BLANC : ETEINT, 0.8);
    else
      trait(E, [[x, m + 5], [x, m + 2 - 9 * f]], ici ? BLANC : entend ? CLAIR : FAIBLE, { gras: 1.1, teinte: ici ? null : sienne }); // prettier-ignore
  }

  if (lettres) {
    // La mesure qu'on entend, ou celle qui part à la mesure.
    const attend = attendue(t);
    const lue = Math.floor(luA(p, t, piste, Math.max(pas, 0)) / PAS);
    lib(E, 220, m - 4, LETTRES[attend ?? lue] ?? '', { n: attend === null ? MOT : BLANC, a: 'c', teinte: attend === null ? null : AMBRE }); // prettier-ignore
    if (attend !== null) sous(E, 216, 224, m + 7, { attend: true });
  }

  rond(E, 239, m, 5, entend ? BLANC : MOT);
  if (entend) grain(E, 239, m, BLANC, 2.2, teinte);

  X.cible(0, y, 32, r, {
    nom: `type du bras ${place}`,
    faire: () => {
      bras.choisir(t);
      bras.ouvrir('type');
    },
  });
  // Toute la ligne règle le volume ; un toucher choisit le bras, et sur celui qu'on a choisi il ouvre sa page.
  const volume = {
    valeur: () => leVolume(t),
    glisser: (d: number, v0: number, g: { numero: number }) => {
      if (atelier.piste !== t) bras.choisir(t);
      reglerLeVolume(t, v0 + d / COURSE, g.numero);
    },
  };
  const aller = (onglet: 'sound' | 'steps'): void => {
    if (!la) bras.choisir(t);
    if ((la || onglet === 'steps') && pageDeLOnglet(onglet) !== null) bras.aller(onglet);
  };
  X.cible(32, y, 74, r, { nom: `ligne ${place}`, faire: () => aller('sound'), long: () => couper(t), ...volume });
  X.cible(106, y, 116, r, { nom: `pas du bras ${place}`, faire: () => aller('steps'), ...volume });
  X.cible(222, y, 34, r, { nom: `couper ${place}`, faire: () => couper(t) });
}
