// SOUND : le son du bras choisi. ‹ son nom › (le toucher ouvre la liste) ; ses groupes ; huit réglages. FX : les huit places
// de la chaîne et les quatre molettes de l'effet choisi. Un kit : huit des kits, ses molettes, celles du fût choisi (là,
// ‹ son nom › est celui du son de ce fût). En
// haut, le dessin du réglage qu'on a choisi, et on le règle là. Les lois sont dans ../../sound/ (son LISEZMOI.md).
import { estUneBoucle, joueLEntree, joueUneMachine, sonDuFut } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { futs } from '../../../etat/futs.svelte';
import { nomCourt } from '../../../etabli/sections/sound/ciel';
import { kitDeLaPiste, lesKits, redire } from '../../../etabli/sections/sound/etapes/kit/gestes.svelte';
import { brasEntree } from '../../../etat/bras-entree.svelte';
import { court } from '../../../pupitre/ecrans/lettres.js';
import { FUTS } from '../../../pupitre/lecture';
import { pageDeQuiJoue } from '../../../pupitre/pages';
import { BOUCLE as LOOP } from '../../../textes/bras-boucle';
import { ENTREE } from '../../../textes/bras-entree';
import { MACHINE } from '../../../textes/machine';
import { SAMPLE } from '../../../textes/bras-sample';
import { SOUND as T } from '../../../textes/bras-sound';
import { dessinDeLaBoucle, doigtDeLaBoucle, laBoucleEntiere, leNomDeLaBoucle } from '../../boucle/entiere';
import { bras } from '../../etat.svelte';
import { estAMoi, fichiers } from '../../fichiers/fichiers.svelte';
import { imprime } from '../../imprime/imprime.svelte';
import type { Contexte, Page } from '../../page';
import { DOIGT } from '../../place';
import { LARGEUR } from '../../sound/case';
import { placesDe } from '../../sound/chaine';
import { montre, sound } from '../../sound/etat.svelte';
import { laChaine, lEffet, rangeeDeCases, type UneChaine } from '../../sound/fx';
import { faireLeGeste, GESTES, laDecoupe, sePeut, type Geste } from '../../sound/decoupe.svelte';
import { accorderAuMorceau, laTonique } from '../../sound/couches';
import { ceQuIlEntend, enUneLigne, niveauDeLEntree } from '../../sound/entree';
import { casesDe, deSonFichier, groupesDe, laCouche, surUneDecoupe } from '../../sound/groupes';
import { doigtSurLeDessin, enHaut, leDessin } from '../../sound/haut';
import { voisinDuFut } from '../../sound/fut.svelte';
import { brancher, leCanal, lesSorties, ouJoue } from '../../sound/machine';
import { redireLeSample } from '../../sound/mener';
import { prendre, voisin } from '../../sound/prendre';
import type { Teinte } from '../../toile';
import {
  BLANC,
  chevron,
  choix,
  CLAIR,
  coupe,
  couleurDuBras,
  deroule,
  ETEINT,
  grain,
  largeurMot,
  lib,
  MOT,
  mot,
  trait,
} from '../../traits';

const [MARGE, LARGE] = [4, 248];
/** La hauteur de TUNE TO KEY, sous les huit cases du corps : un doigt. */
const ACCORDER = 30;

export const page: Page = {
  // Deux rangées de pads sous un kit : un doigt chacune, sur le plus petit téléphone aussi. Un mot de plus sous BODY.
  besoins: () => ({
    page: surLeCorps() ? 158 + ACCORDER : 158,
    bande: sound.kit || laDecoupe(atelier.projet, atelier.piste) !== null ? 60 : 58,
    rail: true,
  }),
  dessiner(X, y, h) {
    const doigt = DOIGT / X.E.s;
    const hl = Math.max(Math.min(34, h * 0.2), Math.min(doigt, h * 0.25));
    const teinte = couleurDuBras(bras.place);
    const boucle = estUneBoucle(montre(), atelier.piste);
    const machine = joueUneMachine(montre(), atelier.piste);
    if (machine) leNomDeLaMachine(X, y, hl);
    else if (boucle) leNomDeLaBoucle(X, y, hl);
    else if (duFut()) leNomDuFut(X, y, hl);
    else leNom(X, y, hl);
    lesGroupes(X, y + hl, hl, teinte, boucle && !machine);
    const y2 = y + 2 * hl;
    let reste = h - 2 * hl;
    const { lieu } = sound;
    const id = sound.groupe.id;
    if (id === 'machine' && sound.page === 0) laSortie(X, y2, reste, teinte);
    else if (boucle && !machine && id !== 'fx') laBoucleEntiere(X, y2, reste);
    else if (id === 'kit') {
      const r = Math.min(Math.max(reste * 0.3, doigt), reste / 3);
      lesHuitKits(X, y2, r, teinte);
      rangeeDeCases(X, y2 + 2 * r, reste - 2 * r, casesDe(montre(), lieu), lieu, teinte);
    } else if (id === 'fx') {
      const c: UneChaine = {
        tranche: atelier.piste,
        place: sound.place,
        choisir: (k) => void (sound.place = k),
        ouvrir: () => bras.ouvrir('effets'),
        teinte,
      };
      laChaine(X, y2, reste / 2, c);
      lEffet(X, y2 + reste / 2, reste / 2, c);
    } else {
      const cases = casesDe(montre(), lieu);
      const bas = surLeCorps() ? Math.max(ACCORDER, doigt) : 0;
      if (bas > 0) leMotAccorder(X, y2 + reste - bas, bas, teinte);
      reste -= bas;
      rangeeDeCases(X, y2, reste / 2, cases.slice(0, 4), lieu, teinte);
      if (id === 'entree') laLigneDeLEntree(X, y2 + reste / 2, reste / 2, teinte);
      else if (sound.page === 0 && surUneDecoupe(montre(), lieu)) lesGestesDeLaDecoupe(X, y2 + reste / 2, reste / 2);
      else rangeeDeCases(X, y2 + reste / 2, reste / 2, cases.slice(4), lieu, teinte);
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
const enBoucle = (): boolean =>
  sound.groupe.id !== 'fx' && !sound.machine && estUneBoucle(atelier.projet, atelier.piste);
/** La pieuvre à la batterie : ce que montre un kit dont on ne règle rien. */
export const quiJoueDuKit = () => enHaut({ page: pageDeQuiJoue(atelier.piste, 'joue-batterie', () => atelier.joue) });

/** Un bras qui joue une machine : où partent ses notes, à la place du nom de son son. */
function leNomDeLaMachine(X: Contexte, y: number, h: number): void {
  const la = (): boolean => sound.groupe.id === 'machine' && sound.page === 0;
  // S'il l'entend aussi : ce qu'il en entend, dessous.
  const dit = branche() ? enUneLigne() : null;
  const m = y + h / 2;
  mot(X.E, 128, (dit === null ? m : m - 5) - 5, ouJoue(montre(), atelier.piste), { n: BLANC, a: 'c' });
  if (dit !== null) lib(X.E, 128, m + 5, dit, { n: CLAIR, a: 'c', z: 1.32 });
  X.cible(48, y, 160, h, { nom: 'la sortie', faire: () => (la() ? undefined : sound.aLaMachine()) });
}
/** La sortie, son canal, et rendre le bras à ses voix. */
function laSortie(X: Contexte, y: number, h: number, teinte: Teinte): void {
  const { E } = X;
  const tranche = atelier.piste;
  const l = lesSorties(tranche);
  const r = h / 2;
  if (l.length === 0) {
    lib(E, 128, y + r / 2 - 4, MACHINE.brancherLa, { n: MOT, a: 'c' });
  } else {
    lib(E, 128, y + 4, MACHINE.notes, { n: MOT, a: 'c' });
    // Six au plus : au-delà, celles du bout se choisissent sur le Mac.
    const siennes = l.length <= 6 ? l : [...l.slice(0, 5), ...l.slice(5).filter((x) => x.la)].slice(0, 6);
    const w = LARGE / siennes.length;
    for (const [k, s] of siennes.entries()) {
      const x = MARGE + k * w;
      const z = Math.min(2, (w - 8) / largeurMot(s.mot, 1));
      choix(E, x + w / 2, y + r / 2 - 1, s.mot, s.la, { teinte, z, n: CLAIR });
      if (s.choisir !== null) X.cible(x, y, w, r, { nom: `sortie ${k + 1}`, faire: s.choisir });
    }
  }
  rangeeDeCases(X, y + r, r, [leCanal(montre(), tranche)], sound.lieu, teinte);
  choix(E, MARGE + LARGEUR * 2.5 + 31, y + r * 1.5 - 5, MACHINE.ici, false, { teinte, n: CLAIR });
  X.cible(MARGE + LARGEUR, y + r, LARGE - LARGEUR, r, { nom: 'jouer ici', faire: () => brancher(tranche, false) });
}

/** ‹ le son › : celui d'à côté dans sa famille ; son nom ouvre la liste. */
function leNom(X: Contexte, y: number, h: number): void {
  const { E } = X;
  const m = y + h / 2;
  const nom = coupe(court(nomCourt(montre(), atelier.piste), 20), 140, 2);
  chevron(E, 14, m, -1);
  chevron(E, 242, m, 1);
  // D'un bras du Mac, ce qu'on entend se dit dessous.
  const dit = branche() ? enUneLigne() : imprime.dit(atelier.piste);
  const haut = dit === null ? m : m - 5;
  const w = mot(E, 124, haut - 5, nom, { n: BLANC, a: 'c' });
  deroule(E, 124 + w / 2 + 7, haut - 2);
  if (dit !== null)
    lib(E, 124, m + 5, dit, { n: imprime.vientDEtreMuet(atelier.piste) ? BLANC : CLAIR, a: 'c', z: 1.32 });
  // Un son à soi : ceux d'à côté sont dans son dossier.
  const aMoi = (): boolean => estAMoi(atelier.projet, atelier.piste);
  const aller = (sens: -1 | 1) => (): void => (aMoi() ? void fichiers.voisin(sens) : voisin(sens));
  X.cible(MARGE, y, 44, h, { nom: 'son d’avant', faire: aller(-1) });
  X.cible(208, y, 44, h, { nom: 'son d’après', faire: aller(1) });
  X.cible(48, y, 160, h, { nom: 'la liste des sons', faire: () => (aMoi() ? fichiers.ouvrir() : bras.ouvrir('sons')) });
}

/** Le groupe DRUM : on n'y règle qu'un fût, ‹ son nom › est donc celui de ce fût. */
const duFut = (): boolean => sound.groupe.id === 'fut';
function leNomDuFut(X: Contexte, y: number, h: number): void {
  const { E } = X;
  const m = y + h / 2;
  const s = sonDuFut(montre(), atelier.piste, futs.choisi);
  // Celui d'un kit dit lequel : « SHEET », puis « BETON » en petit.
  const nom = coupe(court(s.nom, 20), 140, 2);
  const de = s.sorte === 'kit' ? court(s.de, 12) : '';
  chevron(E, 14, m, -1);
  chevron(E, 242, m, 1);
  const w = mot(E, 124, (de === '' ? m : m - 5) - 5, nom, { n: BLANC, a: 'c' });
  deroule(E, 124 + w / 2 + 7, (de === '' ? m : m - 5) - 2);
  if (de !== '') lib(E, 124, m + 5, de, { n: CLAIR, a: 'c', z: 1.32 });
  X.cible(MARGE, y, 44, h, { nom: 'son du fût d’avant', faire: () => voisinDuFut(-1) });
  X.cible(208, y, 44, h, { nom: 'son du fût d’après', faire: () => voisinDuFut(1) });
  X.cible(48, y, 160, h, { nom: 'la liste des sons', faire: () => bras.ouvrir('sons') });
}

/** Ce bras joue-t-il ce qui entre ? */
const branche = (): boolean => joueLEntree(montre(), atelier.piste);
/** Sous le gain et le côté : ce qu'il entend, son niveau ; et de quoi l'allumer quand il n'entend rien. */
function laLigneDeLEntree(X: Contexte, y: number, h: number, teinte: Teinte): void {
  const { E } = X;
  const { mot: dit, suite, allumer } = ceQuIlEntend();
  const m = y + h / 2;
  mot(E, 14, m - 14, dit, { n: BLANC });
  lib(E, 14, m + 3, coupe(suite, allumer ? 150 : 228, 1.4), { n: CLAIR, z: 1.4 });
  trait(E, [[14, m + 15], [242, m + 15]], ETEINT, { gras: 0.6 }); // prettier-ignore
  const part = niveauDeLEntree();
  if (part > 0) trait(E, [[14, m + 15], [14 + 228 * part, m + 15]], BLANC, { gras: 1, teinte }); // prettier-ignore
  if (!allumer) return;
  choix(E, 206, m - 14, ENTREE.allumer, false, { teinte, n: BLANC });
  X.cible(164, y, 88, h, { nom: 'allumer l’entrée', faire: () => void brasEntree.allumer() });
}

/** La page BODY d'un fût. */
const surLeCorps = (): boolean => laCouche(sound.lieu) === 'corps';
/** TUNE TO KEY, et la note où il va ; souligné quand il y est, éteint pour un fût dont on ne sait pas la note. */
function leMotAccorder(X: Contexte, y: number, h: number, teinte: Teinte): void {
  const { E } = X;
  const p = montre();
  const a = accorderAuMorceau(p, atelier.piste, futs.choisi);
  const [nom, note] = [T.accorder, laTonique(p)];
  const [w, ecart] = [largeurMot(nom, 1.5), 7];
  const x = 128 - (w + ecart + largeurMot(note, 1.5)) / 2;
  const yy = y + h / 2 - 5;
  choix(E, x + w / 2, yy, nom, a !== null && a.operation === null, { teinte, n: a === null ? ETEINT : CLAIR });
  lib(E, x + w + ecart, yy, note, { n: a === null ? ETEINT : MOT });
  if (a === null) return;
  X.cible(MARGE, y, LARGE, h, { nom: 'accorder au morceau', faire: accorder });
}
function accorder(): void {
  const o = accorderAuMorceau(atelier.projet, atelier.piste, futs.choisi)?.operation ?? null;
  if (o === null) return;
  atelier.faire(o);
  redire();
}

/** La place de chaque groupe : la même pour tous ; ou à la mesure de son mot, quand MACHINE et INPUT se toucheraient. */
function partsDesGroupes(noms: readonly string[]): readonly number[] {
  if (!(sound.machine && branche())) return noms.map(() => LARGE / noms.length);
  // (Un mot court garde de quoi le toucher.)
  const mots = noms.map((n) => Math.max(16, largeurMot(n, 1.5)));
  const jeu = (LARGE - mots.reduce((a, b) => a + b, 0)) / noms.length;
  return mots.map((w) => w + jeu);
}
function lesGroupes(X: Contexte, y: number, h: number, teinte: Teinte, boucle: boolean): void {
  const { E } = X;
  const fichier = deSonFichier(montre(), atelier.piste, futs.choisi);
  const groupes = groupesDe(sound.kit, fichier, sound.machine, branche()).filter(
    (g) => !boucle || g.id === 'kit' || g.id === 'fx',
  );
  const parts = partsDesGroupes(groupes.map((g) => g.nom));
  const ici = sound.groupe;
  let x = MARGE;
  for (const [k, g] of groupes.entries()) {
    const l = parts[k] ?? 0;
    const cx = x + l / 2;
    const la = g.id === ici.id || (boucle && (g.id === 'fx') === (ici.id === 'fx'));
    // Un fût se nomme : ses molettes ne sont qu'à lui.
    // Sur une de ses couches, c'est elle qu'on lit ; le fût est éclairé en bas.
    const couche = la ? laCouche(sound.lieu) : null;
    const nom =
      couche !== null
        ? T.couches[couche]
        : g.id === 'fut'
          ? (FUTS[futs.choisi] ?? g.nom)
          : boucle && g.id === 'kit'
            ? LOOP.groupe
            : g.nom;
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
    X.cible(x, y, l, h, { nom: `groupe ${g.id}`, faire: () => sound.aller(g) });
    x += l;
  }
}

/** Sous les quatre cases d'une découpe : ce qu'on fait de ses coupes. */
function lesGestesDeLaDecoupe(X: Contexte, y: number, h: number): void {
  const l = LARGE / GESTES.length;
  const { tranche } = sound.lieu;
  for (const [k, g] of GESTES.entries()) {
    const nom = SAMPLE.gestes[g];
    const oui = sePeut(montre(), tranche, g);
    mot(X.E, MARGE + (k + 0.5) * l, y + h / 2 - 4, nom, { n: oui ? CLAIR : ETEINT, a: 'c', z: 1.5 });
    if (oui) X.cible(MARGE + k * l, y, l, h, { nom: `geste ${g}`, faire: () => gesteDeDecoupe(g) });
  }
}
function gesteDeDecoupe(g: Geste): void {
  const { tranche } = sound.lieu;
  faireLeGeste(tranche, g);
  redireLeSample(tranche);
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
