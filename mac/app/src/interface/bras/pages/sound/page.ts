// SOUND : le son du bras choisi. ‹ son nom › (le toucher ouvre la liste) ; ses groupes ; huit réglages. FX : les huit places
// de la chaîne et les quatre molettes de l'effet choisi. Un kit : ses huit kits, ses molettes, celles du fût choisi. En
// haut, le dessin du réglage qu'on a choisi, et on le règle là. Les lois sont dans ../../sound/ (son LISEZMOI.md).
import { estUneBoucle } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { futs } from '../../../etat/futs.svelte';
import { nomCourt } from '../../../etabli/sections/sound/ciel';
import { kitDeLaPiste, lesKits } from '../../../etabli/sections/sound/etapes/kit/gestes.svelte';
import { court } from '../../../pupitre/ecrans/lettres.js';
import { FUTS } from '../../../pupitre/lecture';
import { pageDeQuiJoue } from '../../../pupitre/pages';
import { BOUCLE as LOOP } from '../../../textes/bras-boucle';
import { SOUND as T } from '../../../textes/bras-sound';
import { dessinDeLaBoucle, doigtDeLaBoucle, laBoucleEntiere, leNomDeLaBoucle } from '../../boucle/entiere';
import { bras } from '../../etat.svelte';
import type { Contexte, Page } from '../../page';
import { DOIGT } from '../../place';
import { dessinerUneCase, LARGEUR } from '../../sound/case';
import { casesDeLEffet, eteindre, libreDe, PLACES, placesDe } from '../../sound/chaine';
import { montre, sound } from '../../sound/etat.svelte';
import { casesDe, groupesDe } from '../../sound/groupes';
import { doigtSurLeDessin, enHaut, leDessin } from '../../sound/haut';
import type { Case } from '../../sound/instrument';
import { deplacer } from '../../sound/mener';
import { prendre, voisin } from '../../sound/prendre';
import type { Teinte } from '../../toile';
import {
  barre,
  BLANC,
  chevron,
  choix,
  CLAIR,
  coupe,
  couleurDuBras,
  deroule,
  ETEINT,
  FAIBLE,
  grain,
  largeurMot,
  lib,
  MOT,
  mot,
  plus,
  sous,
  trait,
} from '../../traits';

const [MARGE, LARGE] = [4, 248];
/** Une place de la chaîne fait la largeur d'un bras. */
const PLACE = LARGE / PLACES;

export const page: Page = {
  // Deux rangées de pads sous un kit : un doigt chacune, sur le plus petit téléphone aussi.
  besoins: () => ({ page: 158, bande: sound.kit ? 60 : 58, rail: true }),
  dessiner(X, y, h) {
    const doigt = DOIGT / X.E.s;
    const hl = Math.max(Math.min(34, h * 0.2), Math.min(doigt, h * 0.25));
    const teinte = couleurDuBras(bras.place);
    const boucle = estUneBoucle(montre(), atelier.piste);
    if (boucle) leNomDeLaBoucle(X, y, hl);
    else leNom(X, y, hl);
    lesGroupes(X, y + hl, hl, teinte, boucle);
    const [y2, reste] = [y + 2 * hl, h - 2 * hl];
    const { lieu } = sound;
    const id = sound.groupe.id;
    if (boucle && id !== 'fx') laBoucleEntiere(X, y2, reste);
    else if (id === 'kit') {
      const r = Math.min(Math.max(reste * 0.3, doigt), reste / 3);
      lesHuitKits(X, y2, r, teinte);
      rangee(X, y2 + 2 * r, reste - 2 * r, casesDe(montre(), lieu), teinte);
    } else if (id === 'fx') {
      laChaine(X, y2, reste / 2, teinte);
      lEffet(X, y2 + reste / 2, reste / 2, teinte);
    } else {
      const cases = casesDe(montre(), lieu);
      rangee(X, y2, reste / 2, cases.slice(0, 4), teinte);
      rangee(X, y2 + reste / 2, reste / 2, cases.slice(4), teinte);
    }
  },
  dessin() {
    if (enBoucle()) return dessinDeLaBoucle();
    if (sound.groupe.id === 'kit' && bras.croix === null) return quiJoueDuKit();
    return leDessin();
  },
  surLeDessin: () => {
    if (enBoucle()) return doigtDeLaBoucle();
    return sound.groupe.id === 'kit' && bras.croix === null ? null : doigtSurLeDessin();
  },
};
/** Une boucle n'a que deux groupes : elle, et ses effets (../../boucle/). */
const enBoucle = (): boolean => sound.groupe.id !== 'fx' && estUneBoucle(atelier.projet, atelier.piste);
/** La pieuvre à la batterie : ce que montre un kit dont on ne règle rien. */
export const quiJoueDuKit = () => enHaut({ page: pageDeQuiJoue(atelier.piste, 'joue-batterie', () => atelier.joue) });

function rangee(X: Contexte, y: number, h: number, cases: readonly Case[], teinte: Teinte): void {
  for (const [i, m] of cases.entries())
    if (m !== null) dessinerUneCase(X, MARGE + i * LARGEUR, y, h, m, sound.lieu, teinte);
}

/** ‹ le son › : celui d'à côté dans sa famille ; son nom ouvre la liste. */
function leNom(X: Contexte, y: number, h: number): void {
  const { E } = X;
  const m = y + h / 2;
  const nom = coupe(court(nomCourt(montre(), atelier.piste), 20), 140, 2);
  chevron(E, 14, m, -1);
  chevron(E, 242, m, 1);
  const w = mot(E, 124, m - 5, nom, { n: BLANC, a: 'c' });
  deroule(E, 124 + w / 2 + 7, m - 2);
  X.cible(MARGE, y, 44, h, { nom: 'son d’avant', faire: () => voisin(-1) });
  X.cible(208, y, 44, h, { nom: 'son d’après', faire: () => voisin(1) });
  X.cible(48, y, 160, h, { nom: 'la liste des sons', faire: () => bras.ouvrir('sons') });
}

function lesGroupes(X: Contexte, y: number, h: number, teinte: Teinte, boucle: boolean): void {
  const { E } = X;
  const groupes = groupesDe(sound.kit).filter((g) => !boucle || g.id === 'kit' || g.id === 'fx');
  const l = LARGE / groupes.length;
  const ici = sound.groupe;
  for (const [k, g] of groupes.entries()) {
    const cx = MARGE + (k + 0.5) * l;
    const la = g.id === ici.id || (boucle && (g.id === 'fx') === (ici.id === 'fx'));
    // Un fût se nomme : ses molettes ne sont qu'à lui.
    const nom = g.id === 'fut' ? (FUTS[futs.choisi] ?? g.nom) : boucle && g.id === 'kit' ? LOOP.groupe : g.nom;
    const [yy, bas] = [y + h / 2 - 5, y + h / 2 + 8];
    if (la && g.pages > 1) {
      // Un trait par page, celle où l'on est allumée.
      const w = largeurMot(nom, 1.5);
      lib(E, cx, yy, nom, { n: BLANC, a: 'c' });
      const pas = Math.max(w, g.pages * 6) / g.pages;
      const x0 = cx - (pas * g.pages) / 2;
      for (let i = 0; i < g.pages; i++) {
        const sienne = i === sound.page;
        trait(E, [[x0 + i * pas + 1.2, bas], [x0 + (i + 1) * pas - 1.2, bas]], sienne ? BLANC : ETEINT, { gras: sienne ? 1.1 : 0.8, teinte: sienne ? teinte : null }); // prettier-ignore
      }
    } else choix(E, cx, yy, nom, la, { teinte });
    if (g.id === 'fx' && !la && placesDe(montre(), atelier.piste).some((q) => q.sorte !== null && q.allume))
      grain(E, cx, bas, CLAIR, 0.9, teinte);
    X.cible(MARGE + k * l, y, l, h, { nom: `groupe ${g.id}`, faire: () => sound.aller(g) });
  }
}

function lesHuitKits(X: Contexte, y: number, r: number, teinte: Teinte): void {
  const ici = kitDeLaPiste();
  for (const [i, { entree, nom }] of lesKits().slice(0, 8).entries()) {
    const [x, yy] = [MARGE + (i % 4) * LARGEUR, y + Math.floor(i / 4) * r];
    const z = Math.min(1.5, (LARGEUR - 5) / largeurMot(nom, 1));
    choix(X.E, x + LARGEUR / 2, yy + r / 2 - 5, nom, entree.son.id === ici, { teinte, n: CLAIR, z });
    X.cible(x, yy, LARGEUR, r, { nom: `kit ${nom}`, faire: () => void prendre(entree) });
  }
}

// --- FX -----------------------------------------------------------------------------------------------

function laChaine(X: Contexte, y: number, h: number, teinte: Teinte): void {
  const { E } = X;
  const tranche = atelier.piste;
  const places = placesDe(montre(), tranche);
  const libre = libreDe(places);
  for (const [k, q] of places.entries()) {
    const x = MARGE + k * PLACE;
    const [cx, m] = [x + PLACE / 2, y + h / 2];
    const la = k === sound.place;
    const nom = `effet ${k + 1}`;
    const ouvrir = (): void => {
      sound.place = k;
      bras.ouvrir('effets');
    };
    if (la) sous(E, cx - 11, cx + 11, m + 9, { n: BLANC, teinte });
    if (q.sorte === null) {
      if (k === libre) plus(E, cx, m - 1, la ? BLANC : CLAIR, 4);
      else grain(E, cx, m - 1, la ? MOT : ETEINT);
      X.cible(x, y, PLACE, h, { nom, faire: ouvrir });
      continue;
    }
    const bref = coupe(q.bref, PLACE - 2, 1.32);
    (q.allume || q.plugin ? mot : barre)(E, cx, m - 4.5, bref, {
      z: 1.32,
      a: 'c',
      n: la ? BLANC : q.allume ? CLAIR : FAIBLE,
    });
    X.cible(x, y, PLACE, h, {
      nom,
      faire: () => {
        if (la && !q.plugin) ouvrir();
        else {
          sound.place = k;
          bras.croix = null;
        }
      },
      // Tenir l'éteint, comme on coupe un bras ; le tirer l'emmène.
      long: () => {
        const o = eteindre(atelier.projet, tranche, k);
        if (o !== null) atelier.faire(o);
      },
      valeur: () => k,
      glisser: (d, v0, g) => {
        sound.place = deplacer(g.numero, tranche, v0, Math.round(v0 + d / PLACE));
        bras.croix = null;
      },
    });
  }
}

function lEffet(X: Contexte, y: number, h: number, teinte: Teinte): void {
  const { E } = X;
  const q = placesDe(montre(), atelier.piste)[sound.place];
  if (q === undefined || q.sorte === null) {
    plus(E, 100, y + h / 2, CLAIR);
    mot(E, 112, y + h / 2 - 5, T.effet, { n: CLAIR });
    X.cible(MARGE, y, LARGE, h, { nom: 'choisir un effet', faire: () => bras.ouvrir('effets') });
  } else if (q.plugin) lib(E, 128, y + h / 2 - 4, T.surLeMac, { n: FAIBLE, a: 'c' });
  else rangee(X, y, h, casesDeLEffet(montre(), atelier.piste, sound.place), teinte);
}
