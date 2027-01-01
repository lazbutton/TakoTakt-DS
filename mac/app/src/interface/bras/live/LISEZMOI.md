# bras/live : ce qu'on joue en LIVE (S531, S532)

Le doigt sur le son (TOUCH), les quatre gestes tenus sous toutes les pages de LIVE, et ce que MIX et TOUCH partagent. Les pages sont `../pages/touch/` et `../pages/mix/`. Rien d'ici ne va au morceau, sauf le volume, couper, écouter seul, et les molettes de KNOBS.

| Fichier             | Quoi                                                                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `loi.ts`            | sans écran : ce que demande un doigt en (u, v), et ce que le moteur en fait (les lois de `Live::regler`, `mac/moteur/src/live/live.cpp`)  |
| `tenus.svelte.ts`   | ce qu'un doigt tient : `surface` (TOUCH), `prendre` (BREAK, ROLL, STUTTER, WASH), `toutRendre` ; `suivreLeLive` les rend quand on s'en va |
| `bande.ts`          | les quatre gestes, à la place de ce qu'on joue en COMPO (`../bande.svelte.ts` y renvoie en LIVE)                                          |
| `dessin.ts`         | l'effet en haut : café, ricochets, colline, cathédrale, avec la valeur que le moteur a vraiment                                           |
| `volumes.svelte.ts` | les volumes que tiennent plusieurs doigts (MIX) : entendus tant qu'on les tient, écrits au lever                                          |
| `knobs.ts`          | KNOBS, sans écran : qui suit une molette, d'où part chaque bras, le bout de la course, ce que rend BACK                                   |
| `knobs.svelte.ts`   | ce que tiennent les doigts sur ces molettes, et le morceau tel qu'il était en ouvrant                                                     |
| `molettes.ts`       | les huit à l'écran, et leur dessin ; le Mac les pose aussi (`../../bureau/live/jouer.ts`)                                                 |
| `noms.ts`           | les noms des bras en colonnes, une taille pour tous                                                                                       |

## À savoir

- **Tout se rend** : un doigt levé, repris, sorti de l'écran, un appel, l'app derrière (`doigts.toutLever`) ; un autre onglet, COMPO, une feuille, le téléphone tourné (`suivreLeLive`, posé par `../poser.ts`). Le doigt resté posé après un changement de page ne tient plus rien : il faut le reposer.
- **Ce qui est tenu se lit dans `live.doses`**, jamais dans un état à nous : un moteur neuf a tout au repos, et l'écran le montre.
- **Deux doigts** sur le même geste : il ne se rend qu'au dernier. Sur la surface, le premier posé mène ; le second attend.
- **Aucun bras visé : tout ce qui sort**, retours compris. Un bras du côté DS ne se vise pas. Les gestes du bas prennent toujours tout.
- **En ouvrant TOUCH**, une visée à dose nulle (le Flanger, que rien ne tient ici) fait construire au moteur son second étage : 9 ms et 30 Mo, pas sous le doigt. Quitter la page rend les pistes et les axes.
- **Le doigt levé, l'écho et la réverbe finissent seuls** : les axes restent où ils étaient, sinon leur queue changerait de hauteur.
- **STUTTER est le Gel** (la double croche d'avant le geste, qui tourne), **WASH l'Infini** : ceux de la maquette. ROLL demande la batterie ; sans elle, il est éteint.
- **Huit doigts, huit volumes** : tenus, ils s'entendent sans être écrits ; levé, chacun s'écrit, un « défaire » (`../sousledoigt.svelte.ts`). `volumes.svelte.ts` n'a que ce qui est aux curseurs : partir d'où l'on est.
- **Un volume se prend où il est** : le doigt compte d'où il s'est posé, et un toucher ne fait que choisir le bras.
- **KNOBS** (le « Control All ») : une molette pour tous les bras visés, sinon tous ceux qui se visent. Elle compte de combien elle a bougé, pas une valeur ; un trait par bras, sur sa jauge, dit où il en est. CUTOFF mène TONE sur un kit ; RESO et VIBRATO n'y touchent pas ; une molette réassignée (un autre nom) ne suit pas.
- **Les écarts** tiennent au bout de la course, d'un geste à l'autre aussi (`vrais`), tant que rien d'autre n'a bougé la valeur : un « défaire » les oublie. Un bras au bout attend donc que les autres l'aient rejoint.
- **Ce qui s'écrit** : `macro.valeur` du bras, ou ce que la scène qu'on entend en retient. Un bras sans macros les reçoit avec ce qu'on y tourne, du même « défaire », à deux doigts aussi (`tourner`) : posées avant, le second doigt coupait le geste en deux.
- **BACK** rend les huit de tous, scènes comprises, comme en arrivant sur la page avec KNOBS ; changer de mot et y revenir repart de là.
- **Une loi changée dans `live.cpp`** se reporte dans `loi.ts`.

Essais : `essais/unitaires/bras-live.test.ts`, `essais/unitaires/knobs.test.ts`, `essais/app/bras-knobs.test.ts`, `essais/app/bureau-knobs.test.ts`, `essais/app/bras-mix.test.ts`, `essais/app/bras-live.test.ts` (deux sinus, la Basse et la Mélodie : le spectre de ce qui sort dit ce que devient chacun ; ses mesures et ses photos dans `mac/build/bras-photos/`).
