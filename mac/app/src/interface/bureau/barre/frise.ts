// La frise, sous la barre, là où le lieu la demande (MIX et LIVE) : les sections à leur longueur, sur les mêmes colonnes que
// la carte de COMPOSE, et la tête de lecture ; un clic y mène. Ses noms ne se refont que quand le morceau ou la section
// changent ; la tête a sa zone, devant.
import { BARRE_T } from '../../textes/compose-barre';
import { lecture } from '../compose/lecture.svelte';
import { colonnes } from '../compose/place';
import type { Contexte } from '../page';
import { BLANC, coupe, ETEINT, FOND, lib, MOT, sous, trait } from '../traits';
import { laBarre } from './etat.svelte';

const Z = 1.25;
/** Entre deux traits. */
const ENTRE = 1.5;

const lesParts = (l: number): ReturnType<typeof colonnes> =>
  colonnes(
    laBarre.sections.map((s) => s.mesures),
    l,
  );

export function laFrise(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const y = h - 4;
  for (const [i, part] of lesParts(l).entries()) {
    const section = laBarre.sections[i];
    if (section === undefined) continue;
    const la = laBarre.joue === i;
    const nom = section.nom === '' ? `${i + 1}` : section.nom.toUpperCase();
    lib(E, part.x + 4, 3, coupe(nom, part.l - 8, Z), { n: la ? BLANC : MOT, z: Z });
    const [de, a] = [part.x + ENTRE, part.x + part.l - ENTRE];
    if (laBarre.attendue === i) sous(E, de, a, y, { attend: true });
    else trait(E, [[de, y], [a, y]], la ? BLANC : section.mesures > 0 ? FOND : ETEINT, { gras: la ? 1.4 : 1 }); // prettier-ignore
    X.cible(part.x, 0, part.l, h, { nom: `${BARRE_T.morceau} ${i + 1}`, faire: () => lecture.aller(i) });
  }
}

export function laTete(X: Contexte, l: number, h: number): void {
  const i = laBarre.joue;
  if (i === null) return;
  const part = lesParts(l)[i];
  if (part === undefined) return;
  const x = part.x + part.l * laBarre.avance;
  trait(X.E, [[x, h - 9], [x, h - 1]], BLANC, { gras: 1.4 }); // prettier-ignore
}
