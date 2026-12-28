// La liste des sons du bras choisi : ses familles, et douze noms par page, sous leur ciel de douze étoiles. Un doigt passe
// de l'un à l'autre et chacun s'entend ; le dernier est pris quand il se lève. Parcourir une famille n'écrit rien. Un kit
// n'a que des kits, et la pieuvre à la batterie.
import type { Entree } from '../../../ecrans/sonotheque/catalogue';
import { nomSansVariation } from '../../../ecrans/sonotheque/charger';
import { sonotheque } from '../../../ecrans/sonotheque/sonotheque.svelte';
import { atelier } from '../../../etat/atelier.svelte';
import { auCiel, CIEL, CONSTELLATIONS, etoileSous, sonsDe } from '../../../etabli/sections/sound/ciel';
import { court } from '../../../pupitre/ecrans/lettres.js';
import { pageDuCiel } from '../../../pupitre/pages';
import { ETABLI_PICK } from '../../../textes/etabli-sound';
import { SOUND as T } from '../../../textes/bras-sound';
import { bras } from '../../etat.svelte';
import type { Contexte, Page } from '../../page';
import { DOIGT } from '../../place';
import { quiJoueDuKit } from '../../pages/sound/page';
import { cielEpure } from '../../sound/epure';
import { lacher, viser } from '../../sound/essayer';
import { montre, sound } from '../../sound/etat.svelte';
import { enHaut } from '../../sound/haut';
import { parcours } from '../../sound/parcours.svelte';
import { COLONNES, laPage, LIGNES, nomSous, PAR_PAGE, pagesDe, placeDuNom } from '../../sound/sons';
import type { Teinte } from '../../toile';
import { BLANC, choix, CLAIR, couleurDuBras, largeurMot, MOT, mot, sous } from '../../traits';

const [MARGE, LARGE] = [4, 248];
/** Les neuf familles, sur deux rangs. */
const PAR_RANG = 5;
/** Une rangée au moins, en unités : 44 points sur le plus petit iPhone. */
const RANGEE = 30;
/** Un numéro de page. */
const NUMERO = 30;

const CIEL_NU = cielEpure();
const ceux = (): readonly Entree[] => sonsDe(sound.kit ? 'kits' : (CONSTELLATIONS[parcours.ou.famille] ?? ''));

export const feuille: Page = {
  besoins: () => ({ page: 7 * RANGEE, bande: 0, rail: true }),
  dessiner(X, y, h) {
    const teinte = couleurDuBras(bras.place);
    const doigt = DOIGT / X.E.s;
    const hf = sound.kit ? 0 : 2 * Math.max(h * 0.135, doigt);
    const hb = Math.max(h * 0.145, doigt);
    if (hf > 0) lesFamilles(X, y, hf, teinte);
    lesNoms(X, y + hf, h - hf - hb, teinte);
    leBas(X, y + h - hb, hb, teinte);
  },
  dessin() {
    if (sound.kit) return quiJoueDuKit();
    const tranche = atelier.piste;
    const page = pageDuCiel(tranche, (p) => {
      const la = auCiel(p, tranche);
      const { famille, page: ou } = parcours.ou;
      const chezLui = la.famille === famille && Math.floor(la.rang / PAR_PAGE) === ou;
      // Une page où n'est pas son son : le ciel, sans nom.
      return chezLui ? la : { ...la, famille, rang: ou * PAR_PAGE, variation: 0, nom: '' };
    });
    return enHaut({ page, dessin: CIEL_NU });
  },
  surLeDessin() {
    if (sound.kit) return null;
    return {
      nom: 'dessin',
      suivre(x, y, debut) {
        const { famille, page } = parcours.ou;
        const l = ceux();
        const rang = etoileSous(famille, page * PAR_PAGE, l.length, x, y);
        const dehors = y < CIEL.haut - PRES || y > CIEL.bas + PRES;
        viser(rang === null ? null : (l[rang] ?? null), debut, dehors);
      },
      lacher,
    };
  },
};
/** Au-delà de ces bords, le doigt est sorti du ciel. */
const PRES = 7;

function lesFamilles(X: Contexte, y: number, h: number, teinte: Teinte): void {
  const r = h / 2;
  const { familles } = ETABLI_PICK;
  const siens = [familles.slice(0, PAR_RANG), familles.slice(PAR_RANG)];
  for (const [j, rang] of siens.entries()) {
    const l = LARGE / rang.length;
    for (const [i, nom] of rang.entries()) {
      const f = j * PAR_RANG + i;
      const x = MARGE + i * l;
      choix(X.E, x + l / 2, y + j * r + r / 2 - 6, nom, f === parcours.ou.famille, { teinte });
      X.cible(x, y + j * r, l, r, { nom: `famille ${f + 1}`, faire: () => parcours.aller(f, 0) });
    }
  }
}

function lesNoms(X: Contexte, y: number, h: number, teinte: Teinte): void {
  const { E } = X;
  const l = ceux();
  const { page } = parcours.ou;
  // Un son de la DS n'a pas d'origine : celui dont il est proche porte son nom.
  const sien = sonotheque.deLaPiste(montre(), atelier.piste)?.son.id;
  const [lc, r] = [LARGE / COLONNES, h / LIGNES];
  for (const { rang, x: e } of laPage(l, page)) {
    const [c, k] = placeDuNom(rang);
    const nom = court(nomSansVariation(e.son.nom), 16);
    const z = Math.min(1.6, (lc - 8) / largeurMot(nom, 1));
    const [x, m] = [MARGE + c * lc + 4, y + (k + 0.5) * r];
    const la = e.son.id === sien;
    const w = mot(E, x, m - 2.5 * z - 1, nom, { z, n: la ? BLANC : CLAIR });
    if (la) sous(E, x, x + w, m + 8, { n: BLANC, teinte });
  }
  X.cible(MARGE, y, LARGE, h, {
    nom: 'les noms',
    suivre(u, v, debut) {
      const [a, b] = [(u - MARGE) / LARGE, (v - y) / h];
      const rang = nomSous(l.length, page, a, b);
      viser(rang === null ? null : (l[rang] ?? null), debut, a < -0.02 || a > 1.02 || b < -0.05 || b > 1.05);
    },
    lacher,
  });
}

function leBas(X: Contexte, y: number, h: number, teinte: Teinte): void {
  const n = pagesDe(ceux().length);
  const m = y + h / 2 - 5;
  const { famille, page } = parcours.ou;
  const libre = n > 1 ? LARGE - n * NUMERO : LARGE;
  mot(X.E, MARGE + libre / 2, m, T.fini, { n: BLANC, a: 'c' });
  X.cible(MARGE, y, libre, h, { nom: 'fini', faire: () => bras.fermer() });
  if (n < 2) return;
  for (let i = 0; i < n; i++) {
    const x = MARGE + libre + i * NUMERO;
    choix(X.E, x + NUMERO / 2, m, String(i + 1), i === page, { z: 2, teinte, n: MOT });
    X.cible(x, y, NUMERO, h, { nom: `page ${i + 1}`, faire: () => parcours.aller(famille, i) });
  }
}
