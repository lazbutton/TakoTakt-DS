// SOUND : finir le son d'un bras. De sa ligne, à gauche, il se déroule en chaîne ; l'étape choisie vient en grand, avec ses
// réglages. `sound` de la maquette (outils/maquettes_bureau/source/sound.js). Tout ce qui fait quelque chose est dans
// ../../sound/.
import { atelier } from '../../../etat/atelier.svelte';
import { poserUnDessin } from '../../dessin';
import { comparer } from '../../sound/comparer';
import { leRuban, TITRE, titreDuRuban } from '../../sound/ruban';
import { leSpectre } from '../../sound/spectre';
import { dessinDuGroupe } from '../../panneaux/reglage/groupe';
import { filHorsDElle, laChaine } from '../../sound/chaine';
import { leChoix, toucheDuChoix } from '../../sound/choix';
import { leCote } from '../../sound/cote';
import { montre, son } from '../../sound/etat.svelte';
import { lesGreffons } from '../../sound/greffons';
import { AVANT, debutDuFil, JOUER, placeDeSound, type PlaceDeSound } from '../../sound/place';
import { bureau } from '../../etat.svelte';
import type { Lieu, Zone } from '../../page';
import { ligneDuBras, type Boite, type Place } from '../../place';
import { poserLeDessin } from '../../panneaux/reglage/dessin';
import { CLAIR, trait } from '../../traits';

/** Jusqu'au bord droit de la fenêtre, où le fil redescend ; sans la colonne des bras, il a besoin de sa place à gauche. */
function ouTout({ y, h, x: debut }: Boite, P: Place): PlaceDeSound {
  const x = Math.max(debut, AVANT);
  const bras = P.bras === null ? null : ligneDuBras(P.bras, Math.max(bureau.place - 1, 0));
  return placeDeSound(
    { x, y, l: P.L - x, h },
    { bus: son.bus !== null, depart: bras === null ? undefined : bras.y + bras.h - 4 },
  );
}

export const lieu: Lieu = {
  // L'écho, la réverbe, ALL : aucun bras n'y est choisi, et rien ne s'y joue au clavier.
  besoins: () =>
    son.bus === null ? { bras: true, droite: false, bas: JOUER } : { bras: false, droite: false, bas: 0 },
  bas: () => 'jouer',
  page: () => `${son.bus ?? ''} ${son.choix ?? ''} ${son.etape} ${son.page}`,
  zones(b, P) {
    if (atelier.places.length === 0) return [];
    const L = ouTout(b, P);
    const chaine = [...laChaine(L), ...filHorsDElle(L)];
    if (son.choix !== null) return [...chaine, ...leChoix(L.dessous)];
    const dessin: Zone = {
      nom: 'le grand dessin',
      ...L.dessin,
      air: [4, 0, 4, 0],
      dessiner(X) {
        if (son.lier === null) return poserLeDessin(X, 0, 0, L.dessin.z, montre(), son.groupe);
        // On y cherche un réglage à mener : le dessin se regarde, et ne se tire pas.
        const d = dessinDuGroupe(son.groupe.lire(montre()), null);
        if (d !== null)
          poserUnDessin(X, { ...d.page, ...(d.dessin === undefined ? {} : { sien: d.dessin }) }, 0, 0, L.dessin.z);
      },
    };
    const { ruban: r } = L;
    const pasAPas: readonly Zone[] = [
      { nom: 'le titre du ruban', ...r, h: TITRE, air: [0, 0, 4, 0], dessiner: titreDuRuban },
      { nom: 'le ruban', ...r, y: r.y + TITRE, h: r.h - TITRE, air: [1, 0, 2, 2], dessiner: leRuban },
    ];
    return [
      ...chaine,
      dessin,
      ...(son.lier === null && son.bus === null ? pasAPas : []),
      { nom: 'le spectre', ...L.spectre, air: [1, 0, 2, 0], dessiner: leSpectre },
      ...leCote(L.cote),
      ...(son.bus === null
        ? [
            { nom: 'comparer', ...L.comparer, air: [0, 0, 6, 0], dessiner: comparer } satisfies Zone,
            ...(lesGreffons()?.ailleurs?.(L.ailleurs) ?? []),
          ]
        : []),
    ];
  },
  /** Le départ du fil est dans la colonne des bras. */
  traverser(X, P) {
    if (atelier.places.length > 0)
      trait(X.E, debutDuFil(ouTout(P.milieu, P)), CLAIR, { teinte: son.teinte, gras: 1.1 });
  },
  touche(e) {
    if (bureau.saisie !== null) return false;
    if (son.choix !== null) return toucheDuChoix(e);
    if (e.key === 'Escape' && son.lier !== null) {
      son.finirDeLier();
      return true;
    }
    if (e.key === 'Escape' && son.bus !== null) return bureau.aller('mix');
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    if (e.key === 'ArrowLeft') son.voisine(-1);
    else if (e.key === 'ArrowRight') son.voisine(1);
    else return false;
    return true;
  },
};
