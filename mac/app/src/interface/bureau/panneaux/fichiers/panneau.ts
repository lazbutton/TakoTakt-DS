// À droite de FILES : le fichier qu'on entend (sinon celui que le bras joue), sa forme et ce qu'on en sait. Avec KEYS, ceux
// qu'on a cochés.
import { fichiers } from '../../../bras/fichiers/fichiers.svelte';
import { FICHIERS } from '../../../textes/bras-fichiers';
import { BUREAU_FICHIERS as T } from '../../../textes/bureau-fichiers';
import { banque } from '../../banque/etat.svelte';
import { bureau } from '../../etat.svelte';
import type { Contexte, Panneau } from '../../page';
import { BLANC, CLAIR, coupe, couleurDuBras, court, FAIBLE, mot, MOT, trait } from '../../traits';

const [ONDE, HAUTE] = [64, 96] as const;

export const panneau: Panneau = {
  zones: (b) => [{ ...b, nom: 'fichiers, celui qu’on entend', dessiner }],
};

function dessiner(X: Contexte, l: number): void {
  const { E } = X;
  // Ce qu'un clic essaie est ce que « enHaut » montre ; sinon, le fichier que le bras joue.
  const ici = fichiers.enHaut;
  if (ici === null) {
    if (!banque.enregistre) mot(E, 12, 16, T.cliquer, { n: MOT, z: 1.5 });
    return;
  }
  const { x, lu } = ici;
  mot(E, 12, 16, coupe(court(x.nom, 30), l - 24, 1.7), { n: BLANC, z: 1.7 });
  const dits =
    lu === null
      ? [FICHIERS.enCours]
      : [
          ...(lu.mesures === null ? [] : [FICHIERS.mesures(lu.mesures)]),
          ...(lu.tempo === null ? [] : [FICHIERS.bpm(lu.tempo)]),
          ...(lu.mesures === null ? [FICHIERS.secondes(lu.secondes)] : []),
        ];
  mot(E, 12, 36, dits.join('  '), { n: MOT, z: 1.5 });
  const w = l - 24;
  const teinte = couleurDuBras(bureau.place);
  if (lu === null)
    trait(E, [[12, ONDE + HAUTE / 2], [12 + w, ONDE + HAUTE / 2]], FAIBLE); // prettier-ignore
  else
    for (const [i, v] of lu.forme.entries()) {
      const xx = 12 + ((i + 0.5) * w) / lu.forme.length;
      const d = (v * HAUTE) / 2;
      trait(E, [[xx, ONDE + HAUTE / 2 - d], [xx, ONDE + HAUTE / 2 + d]], CLAIR, { teinte, gras: 1.2 }); // prettier-ignore
    }
  if (fichiers.facon !== 'touches') return;
  for (const [i, c] of fichiers.coches.entries())
    mot(E, 12, ONDE + HAUTE + 22 + i * 16, coupe(court(c.nom, 30), w, 1.5), { n: c.chemin === x.chemin ? BLANC : CLAIR, z: 1.5 }); // prettier-ignore
}
