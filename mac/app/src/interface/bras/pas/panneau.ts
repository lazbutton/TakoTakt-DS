// Les réglages du pas choisi, sur une rangée ; sur deux, ceux que sa piste a pour elle dessous. Le même panneau sous les pas
// et sous la grille :
//
//   panneau(X, y, h, 1)      VEL, LENGTH (NUDGE pour un kit), CHANCE, WHEN, ROLL
//   panneau(X, y, h, 2)      et STRUM, OCTAVE… d'après le type de la piste
//   dessinDuPanneau()        le dessin du réglage qu'on y a choisi ; null : aucun, à la page de montrer le sien
//   doigtDuPanneau()         le doigt sur ce dessin
//
// Une case est celle de SOUND : elle se touche, se glisse, et le dessin du haut la règle. Le réglage choisi le reste quand
// on change de pas.
import { type IdReglage } from '../../../gen/registre';
import { estUneBoucle, sorteDe, valeurDe, type Projet, rangDeFrappe } from '../../../modele';
import { nomDeNote } from '../../composants/touches';
import { Partition } from '../../ecrans/pas/partition';
import { atelier } from '../../etat/atelier.svelte';
import type { Conditionne } from '../../../modele/conditions';
import { pageDUneFrappe, pageDUnPas } from '../../pupitre/pages';
import { PAS as T } from '../../textes/bras-pas';
import { casesDeLaBoucle, leRuban } from '../boucle/cases';
import type { Actes } from '../doigts';
import { bras } from '../etat.svelte';
import type { Contexte, DessinDuHaut } from '../page';
import { dessinerUneCase, LARGEUR } from '../sound/case';
import { CHOIX_PAR_TRAVERSEE, PAR_TRAVERSEE } from '../sound/course';
import { dessinDUnPas, sansCadre } from '../sound/epure';
import { montre as leProjet, sound } from '../sound/etat.svelte';
import { enHaut } from '../sound/haut';
import { dessinDe, montrer, type Dessin, type Montre, type Plus } from '../sound/montre';
import { couleurDuBras } from '../traits';
import { surLaDalle } from './doigt';
import { ici } from './ici.svelte';
import { laLongueur } from './longueur';
import { avancer, mener, type Meneur } from './mener';
import { dessinDesTours, jaugeDesTours, motDeLaCondition } from './tours';
import { surLaMesure } from './vue';

const MARGE = 4;
/** Le chemin d'un doigt pour toute la course d'un nombre, et pour un choix de plus, en unités : ceux d'une case du son. */
const [COURSE, CRAN] = [90, 14];

/** Le dessin d'un réglage du pas, sur la mesure qu'on montre. « molette » : celle des quatre qui s'allume. */
const duPas = (tranche: number, molette: number, ecran: 'oiseaux' | 'nid'): Dessin => {
  const page = surLaMesure(pageDUnPas(tranche, ici.pas, molette, ecran));
  return { page, dessin: dessinDUnPas(page.ecran) };
};
const deLaFrappe = (tranche: number, molette: number): Dessin => {
  const page = surLaMesure(pageDUneFrappe(tranche, rangDeFrappe(ici.fut, ici.pas), molette));
  return { page, dessin: sansCadre(page.ecran) };
};

/** Une case du panneau. Son nom est celui du réglage, sans son rang : on change de pas, elle reste choisie. */
function la(p: Projet, tranche: number, rang: number, id: IdReglage, plus: Plus & { dit?: string } = {}): Montre {
  const { dit, ...reste } = plus;
  const m = montrer(p, { tranche, rang, id }, reste);
  return { ...m, id, ...(dit === undefined ? {} : { dit }) };
}

function duPasChoisi(p: Projet, tranche: number): readonly Montre[] {
  const { rang } = ici;
  const kit = atelier.kit;
  const boucle = estUneBoucle(p, tranche);
  const v = (id: IdReglage): number => valeurDe(p, { tranche, rang, id });
  const vain = v(kit ? 'frappe.actif' : 'pas.actif') === 0;
  const c = T.cases;
  const quand = (id: Conditionne): Montre => {
    const condition = v(id);
    const fut = kit ? ici.fut : undefined;
    const dessin = dessinDesTours({ tranche, rang, id }, ici.ecrit, fut);
    return {
      ...la(p, tranche, rang, id, { nom: c.condition, vain, dessin, dit: motDeLaCondition(condition) }),
      jauge: jaugeDesTours(condition, tranche, ici.ecrit, fut),
    };
  };
  if (kit) {
    const une = (id: IdReglage, nom: string, molette: number, dit?: string): Montre =>
      la(p, tranche, rang, id, {
        nom,
        vain,
        // Une tranche se voit sur le ruban, pas parmi des fûts qu'elle n'a pas.
        dessin: boucle ? leRuban(tranche, id === 'frappe.velocite' ? 3 : -1) : deLaFrappe(tranche, molette),
        ...(dit === undefined ? {} : { dit }),
      });
    return [
      une('frappe.velocite', c.velocite, 2),
      une('frappe.decalage', c.decalage, -1),
      une('frappe.chance', c.chance, -1),
      quand('frappe.condition'),
      une('frappe.roulement', c.roulement, 3, T.fois(v('frappe.roulement'))),
    ];
  }
  const un = (id: IdReglage, nom: string, molette: number, ecran: 'oiseaux' | 'nid', dit?: string): Montre =>
    la(p, tranche, rang, id, {
      nom,
      vain,
      dessin: duPas(tranche, molette, ecran),
      ...(dit === undefined ? {} : { dit }),
    });
  return [
    un('pas.velocite', c.velocite, 3, 'oiseaux'),
    { ...laLongueur(p, tranche, rang, { nom: c.duree, vain, dessin: duPas(tranche, 2, 'oiseaux') }), id: 'pas.duree' },
    un('pas.chance', c.chance, 0, 'nid'),
    quand('pas.condition'),
    un('pas.roulement', c.roulement, 1, 'nid', T.fois(v('pas.roulement'))),
  ];
}
/** Ce que la piste a pour elle, d'après son type. */
function deLaPiste(p: Projet, tranche: number): readonly Montre[] {
  const { rang } = ici;
  const c = T.cases;
  const motif = (id: IdReglage, nom: string, dit?: string): Montre => {
    const d = dessinDe(p, { tranche, rang: 0, id });
    const dessin = { ...d, dessin: sansCadre(d.page.ecran) };
    return la(p, tranche, 0, id, { nom, dessin, ...(dit === undefined ? {} : { dit }) });
  };
  const vain = valeurDe(p, { tranche, rang, id: 'pas.actif' }) === 0;
  const pousse = (): Montre =>
    la(p, tranche, rang, 'pas.decalage', { nom: c.decalage, vain, dessin: duPas(tranche, 2, 'nid') });
  switch (sorteDe(p, tranche)) {
    case 'accords':
      return [motif('motif.egrenage', c.egrenage), motif('motif.octave', c.octave), pousse()];
    case 'basse': {
      const piste = p.pistes[tranche];
      const hauteur = piste === undefined ? 'accord' : new Partition(p.morceau, piste, tranche).hauteur;
      const v = (id: IdReglage): number => valeurDe(p, { tranche, rang, id });
      const dessin = duPas(tranche, 1, 'oiseaux');
      // Une basse suit l'accord, ou joue ses notes ; une troisième façon, l'arpège, se règle par son ordre.
      const note =
        hauteur === 'degre'
          ? la(p, tranche, rang, 'pas.degre', { nom: c.note, vain, dessin, dit: T.degres[v('pas.degre')] ?? '' })
          : hauteur === 'note'
            ? la(p, tranche, rang, 'pas.note', { nom: c.note, vain, dessin, dit: nomDeNote(v('pas.note')) })
            : motif('motif.sens', c.ordre, ordre(p, tranche));
      const glisse = la(p, tranche, rang, 'pas.glisse', { nom: c.glisse, vain, dessin: duPas(tranche, 3, 'nid') });
      return [note, motif('motif.octave', c.octave), pousse(), glisse];
    }
    case 'arpege':
      return [
        motif('motif.sens', c.ordre, ordre(p, tranche)),
        motif('motif.octaves', c.etendue),
        motif('motif.division', c.vitesse),
        motif('motif.octave', c.octave),
      ];
    default:
      return estUneBoucle(p, tranche) ? casesDeLaBoucle(p, tranche) : [];
  }
}
const ordre = (p: Projet, tranche: number): string =>
  T.ordres[valeurDe(p, { tranche, rang: 0, id: 'motif.sens' })] ?? '';

export function casesDuPanneau(p: Projet, tranche: number, rangees: 1 | 2): readonly Montre[] {
  return [...duPasChoisi(p, tranche), ...(rangees === 2 ? deLaPiste(p, tranche) : [])];
}
const toutes = (): readonly Montre[] => casesDuPanneau(leProjet(), atelier.piste, 2);
/** Le réglage qu'on y a choisi ; null : aucun. */
const choisie = (): Montre | null => (bras.croix === null ? null : (toutes().find((m) => m.id === bras.croix) ?? null));

const meneur: Meneur = {
  lire: (id) => toutes().find((m) => m.id === id) ?? null,
  ecrire: (o, _, numero) => atelier.faire(o, numero),
};

export function panneau(X: Contexte, y: number, h: number, rangees: 1 | 2): void {
  const ph = h / rangees;
  const p = leProjet();
  dessinerLesCases(X, y, ph, duPasChoisi(p, atelier.piste), meneur);
  if (rangees === 2) dessinerLesCases(X, y + ph, ph, deLaPiste(p, atelier.piste), meneur);
}
/** Une rangée de cases que règle ce meneur : celles du pas, celles d'une boucle entière. */
export function dessinerLesCases(X: Contexte, y: number, h: number, cases: readonly Montre[], par: Meneur): void {
  const teinte = couleurDuBras(bras.place);
  // Cinq sur la rangée d'un pas : elles se serrent.
  const l = Math.min(LARGEUR, (4 * LARGEUR) / cases.length);
  for (const [i, m] of cases.entries())
    // La case de SOUND, avec nos gestes : un pas n'est dans aucun de ses groupes.
    dessinerUneCase(X, MARGE + i * l, y, h, m, sound.lieu, teinte, actesDe(m, par), l);
}
function actesDe(m: Montre, par: Meneur): Actes {
  const parUnite = m.choix === null ? 1 / (m.course ?? COURSE) / PAR_TRAVERSEE : 1 / CRAN / CHOIX_PAR_TRAVERSEE;
  return {
    nom: `réglage ${m.id}`,
    faire: () => (bras.croix === m.id ? avancer(par, m.id) : void (bras.croix = m.id)),
    glisser(d, _, g) {
      if (bras.croix !== m.id) bras.croix = m.id;
      mener(par, g.numero, m.id, d * parUnite);
    },
  };
}

export function dessinDuPanneau(): DessinDuHaut | null {
  const m = choisie();
  return m === null ? null : enHaut(m.dessin);
}
/** Glisser règle ce qu'on a choisi ; un toucher choisit la molette du dessin qui a sa case. */
export function doigtDuPanneau(): Actes | null {
  if (choisie() === null) return null;
  return surLaDalle(() => {
    const m = choisie();
    if (m === null) return null;
    return {
      glisser: (traversees, numero) => mener(meneur, numero, m.id, traversees),
      toucher(molette) {
        const autre = toutes().find(
          (c) => c.dessin.page.ecran === m.dessin.page.ecran && c.dessin.page.molette === molette,
        );
        if (autre !== undefined && !autre.vain) bras.croix = autre.id;
      },
    };
  });
}
