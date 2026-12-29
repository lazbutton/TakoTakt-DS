// La première vue : TEMPO, SWING, KEY, SCALE sur le métronome, puis ce qu'on fait du morceau. TAP bat au doigt posé, pas
// levé ; toute une suite de coups ne fait qu'un « défaire ».
import { auMorceau, type Projet } from '../../../../modele';
import { nouveauGeste } from '../../../composants/gestes';
import { atelier } from '../../../etat/atelier.svelte';
import { etagere } from '../../../etabli/sections/song/etagere.svelte';
import { taper } from '../../../etabli/sections/song/lois';
import { pageDe } from '../../../pupitre/pages';
import { SONG as T } from '../../../textes/bras-song';
import type { Actes } from '../../doigts';
import { bras } from '../../etat.svelte';
import { actesDe as actesDuTon, casesDesAccords } from '../../chords/cases';
import type { Contexte, Page } from '../../page';
import { surLaDalle } from '../../pas/doigt';
import { mener, type Meneur } from '../../pas/mener';
import { sansCadre } from '../../sound/epure';
import { dessinerUneCase, LARGEUR } from '../../sound/case';
import { sound } from '../../sound/etat.svelte';
import { enHaut } from '../../sound/haut';
import { montrer, regler, type Montre } from '../../sound/montre';
import { nommer } from '../clavier';
import { morceau } from '../etat.svelte';
import { dessinerLesMots, type Mot } from '../mots';
import { fermeture } from './fermer';

const [CASES, BAS] = [44, 30];
const CADRANS = ['morceau.tempo', 'morceau.swing', 'morceau.tonique', 'morceau.mode'] as const;

/** TEMPO et SWING vont à l'unité, comme l'écran les écrit. */
function aLUnite(p: Projet, id: 'morceau.tempo' | 'morceau.swing', nom: string): Montre {
  const m = montrer(p, auMorceau(id), { nom });
  return {
    ...m,
    id,
    dit: String(Math.round(atelier.valeur(auMorceau(id)))),
    ecrire(vers, depart) {
      const o = m.ecrire(vers, depart);
      if (vers === depart?.place || o?.op !== 'regler' || o.valeur === null) return o;
      const v = Math.round(o.valeur);
      return v === atelier.valeur(o.adresse) ? null : regler(o.adresse, v);
    },
  };
}
const lesDeux = (p: Projet): readonly Montre[] => [
  aLUnite(p, 'morceau.tempo', T.cases.tempo),
  aLUnite(p, 'morceau.swing', T.cases.swing),
];
const meneur: Meneur = {
  lire: (id) => lesDeux(atelier.projet).find((m) => m.id === id) ?? null,
  ecrire: (o, _, numero) => atelier.faire(o, numero),
};
/** Le tour d'un tempo est long : un doigt qui traverse l'écran en fait un tiers. */
const COURSE = 180;
const actesDuTemps = (m: Montre): Actes => ({
  nom: `réglage ${m.id}`,
  faire: () => void (bras.croix = m.id),
  glisser(d, _, g) {
    bras.croix = m.id;
    mener(meneur, g.numero, m.id, d / COURSE);
  },
});
const lesQuatre = (): readonly (readonly [Montre, Actes])[] => {
  const p = atelier.projet;
  const ton = casesDesAccords(p).filter((m) => m.id === 'morceau.tonique' || m.id === 'morceau.mode');
  return [
    ...lesDeux(p).map((m) => [m, actesDuTemps(m)] as const),
    // Changer de tonalité emmène les accords et les notes écrites, comme dans CHORDS.
    ...ton.map((m) => [m, actesDuTon(m)] as const),
  ];
};

let coups: readonly number[] = [];
let geste = 0;
function battre(): () => void {
  const r = taper(coups, performance.now() / 1000);
  if (r.coups.length === 1) geste = nouveauGeste();
  coups = r.coups;
  if (r.tempo !== null) atelier.reglerTempo(r.tempo, geste);
  return () => undefined;
}

function lesMots(): readonly Mot[] {
  const a = T.actes;
  const un = ([mot, quoi]: readonly [string, string], actes: Mot['actes'], dit = quoi): Mot => ({ mot, quoi: dit, actes }); // prettier-ignore
  const coque = etagere.pont() !== null;
  return [
    un(a.taper, { tenir: battre }),
    un(a.nommer, coque ? { faire: () => nommer(T.noms.morceau, atelier.titre, { quoi: 'projet' }) } : null),
    un(a.neuf, { faire: () => morceau.aller('neuf') }),
    un(a.ouvrir, { faire: () => morceau.aller('ouvrir') }),
    un(a.copier, coque ? { faire: () => void etagere.doubler() } : null),
    un(a.oter, coque ? { faire: () => (morceau.question = true) } : null),
    un(a.partager, { faire: () => morceau.aller('partager') }),
    un(a.reglages, { faire: () => morceau.aller('reglages') }),
  ];
}

export const leMorceau: Page = {
  besoins: () => ({ page: CASES + 4 * 38 + BAS, bande: 0, rail: false }),
  dessiner(X: Contexte, y: number, h: number) {
    for (const [i, [m, actes]] of lesQuatre().entries())
      dessinerUneCase(X, 4 + i * LARGEUR, y, CASES, m, sound.lieu, SANS_TEINTE, actes);
    const reste = h - CASES - BAS;
    if (morceau.question) question(X, y + CASES, reste);
    else dessinerLesMots(X, y + CASES, reste, lesMots());
    fermeture(X, y + h - BAS, BAS, T.fini, () => bras.fermer());
  },
  dessin() {
    const m = lesQuatre().find(([q]) => q.id === bras.croix)?.[0];
    const page = m === undefined ? pageDe(atelier.projet, auMorceau('morceau.tempo')) : m.dessin.page;
    return page === null
      ? null
      : { ...enHaut({ page, dessin: sansCadre(page.ecran) }), molette: m === undefined ? -1 : page.molette };
  },
  /** Un toucher choisit la molette qu'il montre là ; glisser règle celle qu'on a choisie, le tempo sinon. */
  surLeDessin: () =>
    surLaDalle(() => ({
      glisser(traversees, numero) {
        const la = lesQuatre().find(([q]) => q.id === (bras.croix ?? 'morceau.tempo'));
        la?.[1].glisser?.(traversees * 256, 0, { numero, x: 0, y: 0 });
      },
      toucher: (k) => void (bras.croix = CADRANS[k] ?? null),
    })),
};
const SANS_TEINTE = [1, 1, 1] as const;

/** REMOVE demande : deux mots, l'un loin de l'autre. */
export function question(X: Contexte, y: number, h: number): void {
  const { partage } = etagere.ici;
  dessinerLesMots(
    X,
    y,
    h,
    [
      { mot: T.non, quoi: etagere.ici.nom, actes: { faire: () => (morceau.question = false) } },
      {
        mot: T.oui,
        quoi: partage ? T.questionPartout : T.question,
        clair: partage,
        actes: { faire: () => void morceau.oter() },
      },
    ],
    1,
  );
}
