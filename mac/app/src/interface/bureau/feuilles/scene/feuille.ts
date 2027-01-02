// La feuille d'une scène (S733), ouverte depuis LIVE : son tempo, et son son. Ce qu'on tourne ici n'est qu'à elle, un
// rond le dit : la loi est celle de l'iPhone (bras/scenes/son.svelte.ts), les cases aussi.
import { ecrireCible, nomDeLaPiste } from '../../../../modele';
import { bras } from '../../../bras/etat.svelte';
import { avancer, mener, type Meneur } from '../../../bras/pas/mener';
import { actesDeLaCase, casesDeLaScene } from '../../../bras/scenes/cases';
import { ecrite } from '../../../bras/scenes/ecrire.svelte';
import { ecrireEnScene, groupesDeScene, retenusDe, retient, sonDeScene } from '../../../bras/scenes/son.svelte';
import { dessinerUneCase, HAUTEUR, LARGEUR } from '../../../bras/sound/case';
import type { Montre } from '../../../bras/sound/montre';
import { atelier } from '../../../etat/atelier.svelte';
import { nomsDesScenes } from '../../../pupitre/morceau';
import { SCENES as T } from '../../../textes/bras-scenes';
import { ACCORDS } from '../../../textes/compose-accords';
import { lesLignes } from '../../compose/accords/lire';
import { quiJouentLesMemes } from '../../compose/accords/loi';
import { bureau } from '../../etat.svelte';
import type { Contexte, Lieu } from '../../page';
import { onTape, poserLeChamp, taperCela } from '../../taper';
import { BLANC, bouton, CLAIR, couleurDuBras, coupe, court, ETEINT, lib, MOT, mot, rond, sous, largeurMot, trait } from '../../traits'; // prettier-ignore

const LARGE = 560;
const [GAUCHE, TETE, LIGNE, GROUPES, CASE, PIED] = [170, 48, 28, 34, 52, 34] as const;
const [COURSE, CRAN] = [90 * 2, 14 * 8];

export const feuille: Lieu = {
  besoins: () => ({ bras: false, droite: false, bas: 0 }),
  zones(b) {
    const x = b.x + (b.l - LARGE) / 2;
    const y = b.y + 30;
    return [
      { nom: 'la scène et ses bras', x, y, l: GAUCHE, h: b.h - 40, air: [10, 10, 0, 0], dessiner: aGauche },
      { nom: 'son son', x: x + LARGE - 4 * LARGEUR, y, l: 4 * LARGEUR, h: b.h - 40, air: [0, 10, 10, 0], dessiner: aDroite }, // prettier-ignore
    ];
  },
};

function aGauche(X: Contexte, l: number): void {
  const { E } = X;
  const k = ecrite.scene;
  const nom = coupe(nomsDesScenes(atelier.projet)[k] ?? '', l, 2.4);
  mot(E, 0, 0, nom, { n: BLANC, z: 2.4 });
  const tempo = casesDeLaScene(atelier.projet, k)[3];
  if (tempo !== undefined)
    dessinerUneCase(X, 0, TETE - 14, CASE, tempo, LIEU, couleurDuBras(bureau.place), actesDeLaCase(tempo));
  lesAccords(X, LARGEUR + 12, l);
  const haut = TETE + CASE;
  for (const [i, t] of atelier.places.entries()) {
    const y = haut + i * LIGNE;
    const la = t === atelier.piste;
    const dit = coupe(court(nomDeLaPiste(atelier.projet, t), 24), l - 20, 1.7);
    mot(E, 0, y + 7, dit, { n: la ? BLANC : MOT, z: 1.7 });
    if (la) sous(E, 0, largeurMot(dit, 1.7), y + 22, { n: BLANC, teinte: couleurDuBras(i + 1) });
    if (retient(atelier.projet, k, t)) rond(E, l - 10, y + 13, 2, BLANC);
    X.cible(-6, y, l, LIGNE, { nom: `bras ${i + 1}`, faire: () => bureau.choisir(t) });
  }
}

/** Les degrés qu'on y entend, et les sections qui jouent les mêmes : ils se changent dans COMPOSE, où l'on dit pour quelles sections. */
function lesAccords({ E }: Contexte, x: number, l: number): void {
  const p = atelier.projet;
  const k = ecrite.scene;
  const dits = (lesLignes(p)[k]?.accords ?? []).map((a) => a.dit).join(' ');
  lib(E, x, TETE - 4, ACCORDS.harmonie, { n: MOT, z: 1.25 });
  lib(E, x, TETE + 7, coupe(dits, l - x - 4, 1.5), { n: CLAIR });
  const memes = quiJouentLesMemes(p, k).map((s) => nomsDesScenes(p)[s] ?? '');
  if (memes.length > 0) lib(E, x, TETE + 19, coupe(ACCORDS.aussi(memes.length > 2 ? ACCORDS.autres(memes.length) : memes.join(' · ')), l - x - 4, 1), { n: MOT, z: 1 }); // prettier-ignore
}

const cases = (): readonly (Montre | null)[] => sonDeScene.cases(atelier.projet, atelier.piste);
const cible = (m: Montre): string => ecrireCible(m.adresse.id, m.adresse.rang);
const retenue = (m: Montre): boolean => cible(m) in retenusDe(atelier.projet, ecrite.scene, atelier.piste);
const choisie = (): Montre | null => {
  const l = cases();
  return l.find((c) => c?.id === bras.croix) ?? l.find((c) => c !== null && !c.vain) ?? null;
};
const meneur: Meneur = {
  lire: (id) => cases().find((c) => c?.id === id) ?? null,
  ecrire: (o, depart, numero) => ecrireEnScene(o, depart, numero),
};
/** « dessinerUneCase » demande un lieu de SOUND, dont elle ne se sert que sans « siens ». */
const LIEU = { tranche: 0, groupe: 'main', page: 0, fut: 0, place: 0 } as const;
const actes = (m: Montre) => ({
  nom: `réglage ${m.id}`,
  faire() {
    const la = bras.croix === m.id;
    bras.croix = m.id;
    if (la && !m.vain) avancer(meneur, m.id);
  },
  glisser(d: number, _: number, g: { readonly numero: number }) {
    bras.croix = m.id;
    mener(meneur, g.numero, m.id, d / (m.choix === null ? COURSE : CRAN));
  },
  ...taperCela({ lire: () => cases() }, m, ecrireEnScene),
});

function aDroite(X: Contexte, l: number): void {
  const { E } = X;
  const tranche = atelier.piste;
  lib(E, l, 6, T.quElle, { n: CLAIR, a: 'd', z: 1.25 });
  groupes(X, TETE - 14, l);
  const teinte = couleurDuBras(bureau.place);
  for (const [i, m] of cases().slice(0, 8).entries()) {
    if (m === null) continue;
    const [x, y] = [(i % 4) * LARGEUR, TETE - 14 + GROUPES + Math.floor(i / 4) * CASE];
    const tape = onTape(m.id);
    dessinerUneCase(X, x, y, CASE, tape ? { ...m, dit: '', jauge: () => undefined } : m, LIEU, teinte, actes(m));
    if (tape) poserLeChamp(E, x, y + (CASE - HAUTEUR) / 2, LARGEUR);
    if (retenue(m)) rond(E, x + LARGEUR - 7, y + CASE / 2 - 16, 2, BLANC);
  }
  const y = TETE - 14 + GROUPES + 2 * CASE + 12;
  const rendre = (cibles: readonly string[]): void =>
    atelier.faire({
      op: 'ensemble',
      nom: 'scene',
      operations: cibles.map((c) => ({ op: 'retenir', scene: ecrite.scene, tranche, cible: c, valeur: null })),
    });
  const m = choisie();
  const tenus = Object.keys(retenusDe(atelier.projet, ecrite.scene, tranche));
  const faire = m !== null && retenue(m) ? () => rendre([cible(m)]) : null;
  bouton(X, 0, y, 90, PIED, T.rendre, faire, { a: 'g', n: MOT });
  bouton(X, 100, y, 70, PIED, T.toutRendre, tenus.length > 0 ? () => rendre(tenus) : null, { a: 'g', n: MOT });
  bouton(X, l - 60, y, 60, PIED, T.actes.fini, () => bureau.fermer(), { a: 'g', n: BLANC });
}

function groupes(X: Contexte, y: number, l: number): void {
  const { E } = X;
  const tranche = atelier.piste;
  const siens = groupesDeScene(atelier.projet, tranche);
  const ici = sonDeScene.groupe(atelier.projet, tranche);
  const w = l / siens.length;
  for (const [k, g] of siens.entries()) {
    const cx = (k + 0.5) * w;
    const la = g.id === ici.id;
    const dit = coupe(g.nom, w - 4, 1.6);
    mot(E, cx, y + 8, dit, { a: 'c', n: la ? BLANC : MOT, z: 1.6 });
    if (la) sous(E, cx - largeurMot(dit, 1.6) / 2, cx + largeurMot(dit, 1.6) / 2, y + 23, { n: BLANC });
    if (la && g.pages > 1)
      for (let i = 0; i < g.pages; i++) {
        const x = cx - (6 * g.pages) / 2 + i * 6;
        const n = i === sonDeScene.page(g) ? BLANC : ETEINT;
        trait(E, [[x + 1, y + 28], [x + 5, y + 28]], n, { gras: 0.9 }); // prettier-ignore
      }
    X.cible(k * w, y, w, GROUPES, { nom: `groupe ${g.id}`, faire: () => sonDeScene.aller(g, la) });
  }
}
