// Les seize pas d'un bras qui suit l'harmonie : les accords, la basse, l'arpège. Deux rangées de huit.
//
//   toucher      un pas vide se pose, et se choisit ; un pas écrit se choisit ; le pas choisi s'ôte
//   tenir        tant qu'on le tient, le dessin du haut règle le son de ce pas seul (verrous.ts)
//
// Le trait d'un pas dit sa force et sa durée ; en tirets, il ne joue pas toujours (sa chance, sa condition), ou n'est que
// proposé ; éteint pendant la lecture, ce n'est pas son tour ; après le trait de fin, la boucle ne le lit pas ; de petits points, il roule ; un rond, il a un réglage à lui.
import { vibration } from '../../etabli/bande/vibration.svelte';
import { reglage, type IdReglage } from '../../../gen/registre';
import { PAS_PAR_VARIATION, PAS_VIDE, pasEcrit, sorteDe, tenueDe, valeurParmi, type Pas } from '../../../modele';
import { nomDeNote } from '../../composants/touches';
import { Partition } from '../../ecrans/pas/partition';
import { atelier } from '../../etat/atelier.svelte';
import { ouSuite, surLaSection } from '../../etat/suite.svelte';
import { pageDe, pageDUnPas } from '../../pupitre/pages';
import { PAS as T } from '../../textes/bras-pas';
import type { Actes } from '../doigts';
import { bras } from '../etat.svelte';
import { sEntend } from '../gestes';
import type { Contexte, DessinDuHaut, Page } from '../page';
import { DOIGT } from '../place';
import { dessinDUnPas, sansCadre } from '../sound/epure';
import { montre } from '../sound/etat.svelte';
import { cadre, BLANC, CLAIR, couleurDuBras, FAIBLE, FOND, forme, grain, lib, MOT, nombre, rond, sous, trait } from '../traits'; // prettier-ignore
import { surLaDalle } from './doigt';
import { entendre } from './entendre';
import { ici } from './ici.svelte';
import { ligne, LIGNE } from './ligne';
import { dessinDuPanneau, doigtDuPanneau, panneau } from './panneau';
import { TULIPES, type Coup } from './tulipes';
import { seTait } from './tours';
import { dessinTenu, suiteTenue } from './verrous';
import { colonnesLues, laMesure, surLaMesure, tete } from './vue';

const [MARGE, COLONNE, PAR_RANGEE] = [4, 31, 8];
const v = (x: Pas, id: IdReglage): number => valeurParmi(x.reglages, reglage(id));
const actif = (x: Pas): boolean => v(x, 'pas.actif') !== 0;

export const pas: Page = {
  besoins: () => ({ page: 172, bande: 58, rail: true }),
  dessiner(X, y, h) {
    const doigt = DOIGT / X.E.s;
    const reste = h - LIGNE;
    const hp = Math.max(doigt, Math.min(40, reste * 0.205));
    lesSeize(X, y, hp);
    ligne(X, y + 2 * hp, LIGNE);
    panneau(X, y + 2 * hp + LIGNE, Math.min(96, reste - 2 * hp), 2);
  },
  dessin() {
    const tranche = atelier.piste;
    return ici.tenu === null ? (dessinDuPanneau() ?? leMotif(tranche)) : dessinTenu(tranche, ici.tenu);
  },
  surLeDessin() {
    const tranche = atelier.piste;
    const { tenu } = ici;
    if (tenu !== null) return surLaDalle(() => suiteTenue(tranche, tenu));
    return doigtDuPanneau() ?? leDoigtDuMotif(tranche);
  },
};

// --- Les pas --------------------------------------------------------------------------------------------

function lesSeize(X: Contexte, y: number, hp: number): void {
  const { E } = X;
  const tranche = atelier.piste;
  const p = montre();
  const piste = p.pistes[tranche];
  if (piste === undefined) return;
  const { variation } = ici;
  const ecrits = atelier.projet.pistes[tranche]?.pas;
  const teinte = sEntend(tranche) ? couleurDuBras(bras.place) : null;
  const part = new Partition(p.morceau, piste, tranche);
  const lu = X.joue ? tete(tranche, X.pasEntier) : null;
  /** La boucle peut finir avant la mesure : ce qui vient après ne joue pas, et s'éteint. */
  const lues = colonnesLues(tranche, variation);
  const passe = lu === null ? -1 : Math.floor(lu);
  /** Jusqu'où tient la dernière note de la rangée : son trait passe là, pas celui d'un pas vide. */
  let tenu = -1;
  for (let j = 0; j < PAS_PAR_VARIATION; j++) {
    const k = pasEcrit(variation, j);
    const q = piste.pas[k] ?? PAS_VIDE;
    const [x, yy] = [MARGE + (j % PAR_RANGEE) * COLONNE, y + Math.floor(j / PAR_RANGEE) * hp];
    const [m, bas] = [yy + hp / 2, yy + hp / 2 + 8];
    const la = actif(q);
    const apres = j >= lues;
    const choisi = j === ici.pas && bras.feuille === null;
    if (ici.tenu === k) forme(E, x + 1, m - 14, 29, 28, BLANC, { r: 5, teinte });
    // Un seul cadre blanc à l'écran : si c'est une case du panneau qu'on a choisie, celui du pas s'éteint à moitié.
    else if (choisi && bras.croix === null) cadre(E, x + 1, m - 14, 29, 28);
    else if (choisi) forme(E, x + 1, m - 14, 29, 28, FAIBLE, { r: 5 });

    const dit = !la ? '' : ceQuIlDit(part, q);
    if (dit !== '') nombre(E, x + 15.5, m - 7, dit, { z: 0.95, a: 'c', ...(apres ? { n: FOND } : {}) });
    else lib(E, x + 6, m - 10, String(j + 1), { n: apres ? FOND : la || j === passe ? BLANC : j % 4 === 0 ? MOT : FAIBLE }); // prettier-ignore
    if (la) {
      const l = Math.min(tenueDe(q.reglages), PAR_RANGEE - (j % PAR_RANGEE));
      tenu = j + Math.ceil(l) - 1;
      const propose = ecrits !== undefined && ecrits[k] !== q;
      const condition = v(q, 'pas.condition');
      const tirets = propose || v(q, 'pas.chance') < 100 || condition !== 0 ? [2.4, 2.4] : null;
      const tu = X.joue && seTait(condition, tranche, k, X.pasEntier);
      const [n, sienne] = apres ? [FOND, null] : tu ? [FAIBLE, null] : [6 + (9 * v(q, 'pas.velocite')) / 127, teinte];
      trait(
        E,
        [
          [x + 6, bas],
          [l < 1 ? x + 6 + 19 * l : x + 25 + (l - 1) * COLONNE, bas],
        ],
        n,
        { gras: 1.5, teinte: sienne, tirets },
      );
      const fois = v(q, 'pas.roulement');
      if (fois > 1) for (let z = 0; z < fois; z++) grain(E, x + 8 + z * 4, bas + 4, apres ? FOND : CLAIR, 0.8, sienne);
    } else if (j > tenu && !apres) sous(E, x + 7, x + 24, bas);
    if (Object.keys(q.verrous).length > 0) rond(E, x + 25, m - 7.5, 1.8, apres ? FOND : BLANC);
    if (j === lues - 1 && lues < PAS_PAR_VARIATION) trait(E, [[x + COLONNE, m - 13], [x + COLONNE, m + 12]], teinte === null ? FAIBLE : MOT + 2, { gras: 1.1, teinte }); // prettier-ignore
    if (j === passe) grain(E, x + 15.5, m - 12.5, BLANC, 1.3);

    X.cible(x, yy, COLONNE, hp, {
      nom: `pas ${j + 1}`,
      faire: () => toucher(tranche, j),
      long: () => {
        ici.pas = j;
        ici.tenu = k;
      },
      lacher: () => {
        if (ici.tenu === k) ici.tenu = null;
      },
    });
  }
}
/** Ce qu'un pas de basse joue d'autre que la fondamentale : son degré, ou sa note. */
function ceQuIlDit(part: Partition, q: Pas): string {
  if (part.hauteur === 'degre') return v(q, 'pas.degre') === 0 ? '' : (T.degresCourts[v(q, 'pas.degre')] ?? '');
  return part.hauteur === 'note' ? nomDeNote(v(q, 'pas.note')) : '';
}

function toucher(tranche: number, j: number): void {
  const piste = atelier.projet.pistes[tranche];
  if (piste === undefined) return;
  const variation = ici.variationDe(tranche);
  const k = pasEcrit(variation, j);
  const q = piste.pas[k] ?? PAS_VIDE;
  const choisi = ici.pas === j;
  ici.pas = j;
  if (actif(q)) {
    // Ôté, il part avec tout ce qu'il portait ; « défaire » le rend entier.
    if (choisi) atelier.faire({ op: 'poser_pas', tranche, rang: k, pas: [PAS_VIDE] });
    return;
  }
  const part = new Partition(atelier.projet.morceau, piste, tranche);
  // Une piste qui joue ses propres notes reprend celle d'avant, pas un do du milieu du clavier.
  const note = part.hauteur === 'note' ? laDerniereNote(piste.pas, k) : null;
  const pose: Pas = {
    ...q,
    reglages: { ...q.reglages, 'pas.actif': 1, ...(note === null ? {} : { 'pas.note': note }) },
  };
  atelier.faire({ op: 'poser_pas', tranche, rang: k, pas: [pose] });
  // Posé, il se sent ; ôté, non.
  vibration.coup();
  entendre(tranche, variation, j);
}
function laDerniereNote(pas: readonly Pas[], k: number): number | null {
  for (let i = 1; i <= pas.length; i++) {
    const q = pas[(k - i + pas.length) % pas.length];
    if (q !== undefined && actif(q)) return v(q, 'pas.note');
  }
  return null;
}

// --- Le dessin du motif -------------------------------------------------------------------------------------

/** Rien de choisi : ce que joue la mesure. Les tulipes d'un accord, les oiseaux d'une basse, la grenouille d'un arpège. */
function leMotif(tranche: number): DessinDuHaut | null {
  const p = atelier.projet;
  const j = ici.pas;
  switch (sorteDe(p, tranche)) {
    case 'accords':
      return {
        ecran: 'tulipes',
        molette: -1,
        tranche,
        cle: `tulipes ${tranche}`,
        sien: TULIPES,
        etat(q, d) {
          const piste = laMesure(q, tranche, ici.variationDe(tranche)).pistes[tranche];
          const pasDe = piste?.pas.slice(0, PAS_PAR_VARIATION) ?? [];
          const lui = pasDe[j] ?? PAS_VIDE;
          const coups = pasDe.flatMap((x, i): Coup[] =>
            actif(x) ? [{ p: i, f: v(x, 'pas.velocite') / 127, l: tenueDe(x.reglages), c: v(x, 'pas.chance') }] : [],
          );
          const accord =
            piste === undefined ? '' : new Partition(q.morceau, piste, tranche, ouSuite()).accordA(d.pas * 6).nom;
          return {
            v: [j + 1, v(lui, 'pas.velocite'), tenueDe(lui.reglages), Math.round(v(lui, 'pas.chance'))],
            coups,
            accord,
            tete: tete(tranche, d.pas) ?? -1,
          };
        },
      };
    case 'arpege': {
      const page = pageDe(p, { tranche, rang: 0, id: 'motif.sens' });
      return page === null ? null : { ...surLaSection(page), molette: -1, sien: sansCadre(page.ecran) };
    }
    default: {
      const page = surLaMesure(pageDUnPas(tranche, j, -1));
      return { ...page, sien: dessinDUnPas(page.ecran) };
    }
  }
}
/** Un doigt sur ce dessin suit les pas : celui qu'il touche est choisi. */
function leDoigtDuMotif(tranche: number): Actes | null {
  const sorte = sorteDe(atelier.projet, tranche);
  if (sorte !== 'accords' && sorte !== 'basse') return null;
  const [x0, l] = sorte === 'accords' ? [8, 7.5] : [12, 7];
  return { nom: 'dessin', suivre: (x) => void (ici.pas = Math.round((x - x0) / l)) };
}
