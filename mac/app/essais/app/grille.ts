// De quoi mener la nouvelle fenêtre dans un essai de l'app entière : l'ouvrir devant le vrai moteur (ou le faux) avec
// le morceau des maquettes, passer à la nouvelle interface par le menu Présentation, puis la manier avec ce que
// parcours.ts donne déjà (toucher, touche, regler, lire, sonne, tait, crete, annuler…), qui trouve tout par son
// aria-label. Le mode d'emploi : src/interface/fenetre/LISEZMOI.md, « Dans un essai ».
import { TRANCHES } from '../../src/gen/registre';
import type { Lieu, Mode } from '../../src/interface/etat/lieux.svelte';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import type { Projet } from '../../src/modele';
import { morceau } from '../unitaires/morceau';
import { FAUX_MOTEUR } from './lancer';
import { BASSE, BATTERIE, MELODIE, partir, s, type Depart, type Parcours } from './parcours';

export { morceau };

export interface Grille extends Parcours {
  /** Va dans ce lieu par la barre, et attend ce qui s'y montre (le dossier de lieux/). */
  lieu(lieu: Lieu, montre?: string): Promise<void>;
  mode(mode: Mode): Promise<void>;
  /** Choisit une piste dans la boucle : elle a son dock. */
  choisir(tranche: number): Promise<void>;
  /** Ce que la fenêtre dit d'elle : le lieu montré, le mode, la feuille ouverte. */
  ou(): Promise<{ lieu: string; mode: string; feuille: string | null }>;
}

export interface DepartDeGrille extends Omit<Depart, 'projet'> {
  /** Le projet à ouvrir ; sans rien : le morceau des maquettes. null : le projet neuf de l'app. */
  projet?: Projet | null;
  /** Devant le faux moteur (essais/app/faux-moteur.ts) : il parle le protocole mais ne joue rien. Sans projet. */
  faux?: boolean;
}

const FENETRE_LA = `document.documentElement.dataset.interface === 'nouvelle' && document.querySelector('.fenetre.grille') !== null`;

/** Les gestes de la nouvelle fenêtre, sur un parcours qui la montre déjà. */
export function enGrille(p: Parcours): Grille {
  const g: Grille = {
    ...p,
    lieu: async (lieu, montre = lieu) => {
      await p.app.page(
        `[...document.querySelectorAll('header nav button')].find((b) => b.innerText.trim() === ${s(FENETRE.lieux.noms[lieu])}).click()`,
      );
      await p.attendre(`le lieu ${montre}`, `document.querySelector('.fenetre').dataset.lieu === ${s(montre)}`);
    },
    mode: async (mode) => {
      const rang = mode === 'complet' ? 1 : 0;
      await p.app.page(`document.querySelectorAll('header [role=radiogroup] [role=radio]')[${rang}].click()`);
      await p.attendre(`le mode ${mode}`, `document.querySelector('.fenetre').dataset.mode === ${s(mode)}`);
    },
    choisir: async (tranche) => {
      const piste = TRANCHES[tranche]?.nom ?? '';
      await p.toucher(FENETRE.boucle.choisir(piste));
      await p.attendre(
        `le dock de ${piste}`,
        `document.querySelector('[aria-label=${s(FENETRE.dock.nom(piste))}]') !== null`,
      );
    },
    ou: () =>
      p.app.page(`(() => {
        const f = document.querySelector('.fenetre');
        return { lieu: f.dataset.lieu, mode: f.dataset.mode, feuille: document.querySelector('[data-feuille]')?.dataset.feuille ?? null };
      })()`),
  };
  return g;
}

/** L'app telle qu'elle s'ouvre sans projet : la nouvelle fenêtre, au départ. */
export async function auDepart(nom: string, depart: Omit<Depart, 'projet' | 'interface'> = {}): Promise<Grille> {
  const g = enGrille(await partir(nom, { ...depart, interface: 'nouvelle' }));
  const la = `document.querySelector('[data-feuille="depart"]') !== null`;
  // Venue du menu Présentation, et non du lancement, elle ne le montre pas d'elle-même.
  if (!(await g.app.page<boolean>(la))) {
    await g.app.page(`document.querySelector('header .projet').click()`);
    await g.toucher(FENETRE.barre.depart);
  }
  await g.attendre('le départ', la);
  return g;
}

/** Ouvre l'app, son projet, puis la nouvelle fenêtre. */
export async function ouvrirLaGrille(nom: string, depart: DepartDeGrille = {}): Promise<Grille> {
  const { projet, faux = false, env, ...reste } = depart;
  const aOuvrir = faux || projet === null ? undefined : (projet ?? morceau());
  const p = await partir(nom, {
    ...reste,
    interface: 'nouvelle',
    ...(aOuvrir === undefined ? {} : { projet: aOuvrir }),
    env: { ...(faux ? { ATELIER_MOTEUR: FAUX_MOTEUR } : {}), ...env },
  });
  await p.attendre('la nouvelle fenêtre', FENETRE_LA);
  // Sans projet, le départ s'ouvre au lancement : Échap revient à celui de l'app.
  if (aOuvrir === undefined && (await p.app.page(`document.querySelector('[data-feuille="depart"]') !== null`)))
    await p.touche('Escape', {}, '[data-feuille]');
  await p.attendre('aucune feuille', `document.querySelector('[data-feuille]') === null`);
  return enGrille(p);
}

const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;

/** Tous les lieux, dans les deux modes : comment y aller, et le nom de leur photo. */
export async function partout(g: Grille, faire: (ou: string) => Promise<void>): Promise<void> {
  await g.mode('simple');
  await g.lieu('composer');
  for (const [t, nom] of [
    [BASSE, 'basse'],
    [BATTERIE, 'batterie'],
  ] as const) {
    await g.choisir(t);
    await faire(`simple-composer-${nom}`);
  }
  await g.toucher(FENETRE.boucle.choisirProgression);
  await faire('simple-accords');
  await g.choisir(BASSE);
  await g.lieu('jouer');
  await faire('simple-jouer');
  await g.mode('complet');
  await g.lieu('composer', 'composer-complet');
  await g.choisir(MELODIE);
  await faire('complet-composer');
  await g.choisir(BATTERIE);
  await faire('complet-composer-batterie');
  await g.toucher(FENETRE.boucle.choisirProgression);
  await faire('complet-accords');
  await g.choisir(MELODIE);
  await g.lieu('jouer', 'jouer-complet');
  await faire('complet-jouer');
  await g.lieu('sculpter');
  const E = SCULPTER.fil.etages;
  for (const [etage, page] of [
    [E.essentiel, 'essentiel'],
    [E.source, 'source'],
    [E.filtres, 'filtres'],
    [E.mouvement, 'mouvement'],
    [E.effets, 'effets'],
  ] as const) {
    await g.app.page(
      `[...document.querySelectorAll('.fil button, .fil [role=button]')].find((b) => window.nom(b).startsWith(${s(etage)})).click()`,
    );
    await g.attendre(`la page ${page}`, `${q('.sculpter')}.dataset.page === ${s(page)}`);
    await faire(`sculpter-${page}`);
  }
  await g.toucher('Batterie');
  await g.attendre('le kit', `${q(`[aria-label=${s(SCULPTER.fil.kit)}] [aria-label="Kick"]`)} !== null`);
  await g.app.page(`${q(`[aria-label=${s(SCULPTER.fil.kit)}] [aria-label="Kick"]`)}.click()`);
  await g.attendre('le fût', `${q('.sculpter')}.dataset.page === 'fut'`);
  await faire('sculpter-fut');
  await g.toucher('Mélodie');
  await g.lieu('mixer');
  await faire('mixer');
}

/** Ce qui se touche et qu'on ne peut pas atteindre : hors de la fenêtre, ou sous autre chose. L'annonce ne compte pas. */
export const HORS_D_ATTEINTE = `[...document.querySelectorAll('button, [role=button], [role=slider], [role=radio], input')]
  .filter((e) => e.checkVisibility({ opacityProperty: true }) && e.closest('[inert]') === null && e.closest('.annonce, .annonces') === null)
  .filter((e) => {
    const r = e.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    // Ce qui défile dans sa liste n'est pas perdu.
    for (let p = e.parentElement; p !== null; p = p.parentElement) {
      const o = getComputedStyle(p);
      if (/auto|scroll/.test(o.overflowY) && p.scrollHeight > p.clientHeight) return false;
      if (/auto|scroll/.test(o.overflowX) && p.scrollWidth > p.clientWidth) return false;
    }
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return true;
    const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return !(e.contains(vu) || vu?.contains(e)) && vu?.closest('.annonce, .annonces') == null;
  }).map((e) => window.nom(e) || e.className)`;
