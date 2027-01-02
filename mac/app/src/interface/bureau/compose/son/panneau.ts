// À droite, tant que tout le son est ouvert : le panneau du bras, tel quel, et son dessin devient celui du réglage de l'étape.
// L'écho, la réverbe ou ALL, que MIX ouvre ici : leur nom à la place de celui du bras, et leurs effets.
import { effetsEnLigne } from '../../effets/enLigne';
import { bureau } from '../../etat.svelte';
import type { Contexte, Panneau, Zone } from '../../page';
import { poserLeDessin } from '../../panneaux/reglage/dessin';
import { dessinDuGroupe, nomme } from '../../panneaux/reglage/groupe';
import { poserLesLignes } from '../../panneaux/reglage/ligne';
import { DESSIN, LARGE, MARGE, SOUS, ZOOM } from '../../panneaux/reglage/place';
import { H_NOM } from '../../panneaux/son/panneau';
import { poserUnDessin } from '../../dessin';
import { leNomDuBus } from '../../sound/cote';
import { etapeDe } from '../../sound/etapes';
import { montre, son } from '../../sound/etat.svelte';

/** Le dessin du réglage choisi : de l'étape, ou l'une des huit molettes du bras. */
function leDessin(X: Contexte): void {
  const p = montre();
  if (son.lier !== null) {
    // On y cherche un réglage à mener : le dessin se regarde, et ne se tire pas.
    const d = dessinDuGroupe(son.groupe.lire(p), null);
    if (d !== null)
      poserUnDessin(X, { ...d.page, ...(d.dessin === undefined ? {} : { sien: d.dessin }) }, MARGE, DESSIN, ZOOM);
    return;
  }
  const g = son.groupe;
  const duBras = son.bus === null && nomme(g, p, bureau.croix) === null && nomme(son.lesHuit, p, bureau.croix) !== null;
  poserLeDessin(X, MARGE, DESSIN, ZOOM, p, duBras ? son.lesHuit : g);
}
/** Ses huit molettes, sous un nom à elles : un seul cadre à l'écran (son.lesHuit). */
function lesHuit(X: Contexte): void {
  const g = son.lesHuit;
  poserLesLignes(X, MARGE, 0, g.lire(montre()), g, { teinte: son.teinte });
}
/** « son, le dessin » d'un instrument ou d'un kit, « boucle, le dessin » d'une boucle. */
const deLEtape = (z: Zone): Zone =>
  z.nom.endsWith(', le dessin')
    ? { ...z, dessiner: leDessin }
    : z.nom === 'son, les huit'
      ? { ...z, dessiner: lesHuit }
      : z;

export const avecToutLeSon = (panneau: Panneau): Panneau => ({
  ...panneau,
  zones(b, P) {
    if (son.bus === null) return panneau.zones(b, P).map(deLEtape);
    const y = SOUS + H_NOM + 8;
    return [
      { ...b, nom: 'le bus, le dessin', h: SOUS, dessiner: leDessin },
      { ...b, nom: 'le bus, le nom', y: b.y + SOUS, h: H_NOM, dessiner: leNomDuBus },
      {
        ...b,
        nom: 'le bus, ses effets',
        y: b.y + y,
        h: b.h - y,
        dessiner: (X, _, h) =>
          X.dans(MARGE, 0, (Y) =>
            effetsEnLigne(Y, son.tranche, LARGE, h, {
              teinte: null,
              ouvrir: (place) => (place === null ? son.choisir('ajouter') : son.aller(etapeDe(place))),
            }),
          ),
      },
    ];
  },
});
