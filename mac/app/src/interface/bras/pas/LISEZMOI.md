# bras/pas : STEPS (S520), et ce que les pas et la grille partagent

STEPS montre une mesure du bras choisi. `../pages/steps/page.ts` choisit : une mélodie et un kit se peignent (`../grille/grille.ts`), les accords, la basse et l'arpège ont seize pas (`pas.ts`).

## Ce qui est commun

| Fichier                      | Quoi                                                                                                                                                                                                                                                                                                       |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ici.svelte.ts`              | ce qu'on regarde : la variation, le pas choisi, celui qu'on tient. `ici.ecrit` est le pas parmi les 64, `ici.rang` (et `rangDe(j)`) son rang pour une adresse, celui de la frappe du fût choisi pour un kit                                                                                                |
| `ligne.ts`                   | `ligne(X, y, h)` : quatre des huit lettres (A à D ou E à H, la moitié de celle qu'on regarde ; la retoucher montre sa pareille, sans rien lancer), IDEA, SPREAD ou KEEP, la longueur, vider ; pendant une proposition (`enAttente.la`), AGAIN, KEEP, BACK, ou HITS, OVER, KEEP, BACK. Sa hauteur : `LIGNE` |
| `etaler.ts`, `etaler-ici.ts` | la loi de l'étalement qu'on entend (SPREAD), pour l'iPhone et le Mac ; la sienne ici ; ce qu'il écrit : `modele/etaler.ts`                                                                                                                                                                                 |
| `garder.ts`                  | `aSonSon`, `garderLeSon` : le KEEP d'un pas, pour l'iPhone et le Mac                                                                                                                                                                                                                                       |
| `panneau.ts`                 | `panneau(X, y, h, 1 ou 2)`, `dessinDuPanneau()`, `doigtDuPanneau()` : les réglages du pas choisi, puis ceux de la piste                                                                                                                                                                                    |
| `tours.ts`                   | `seTait`, `jaugeDesTours`, `dessinDesTours` : quand joue un pas, et le tour qui passe ; le Mac s'en sert aussi                                                                                                                                                                                             |
| `vue.ts`                     | `laMesure(p, tranche, variation)` : le morceau comme si la piste ne jouait qu'elle, pour les dessins du Pupitre (`surLaMesure(page)`) ; `tete(tranche, pas)` : où passe la lecture dans la mesure montrée                                                                                                  |
| `jouee.ts`                   | la variation que joue une piste, celle qui l'attend, le pas écrit que lit sa boucle                                                                                                                                                                                                                        |
| `mener.ts`, `doigt.ts`       | un doigt qui règle hors des groupes de SOUND ; un doigt sur le dessin du haut                                                                                                                                                                                                                              |
| `entendre.ts`                | faire entendre un pas qu'on pose, à l'arrêt                                                                                                                                                                                                                                                                |
| `../idee.ts`                 | `idee.possible(tranche)`, `idee.demander(tranche)`                                                                                                                                                                                                                                                         |
| `../../ecrans/pas/phrase.ts` | `enPhrase`, `enMesure` : une piste lue depuis une variation                                                                                                                                                                                                                                                |

Les mots : `textes/bras-pas.ts`.

## Les seize pas

- **Toucher** un pas vide le pose et le choisit (à l'arrêt, il s'entend) ; un pas écrit se choisit ; le pas choisi s'ôte, avec tout ce qu'il portait.
- **Tenir un pas et tourner le dessin** (`verrous.ts`) : le réglage n'est qu'à lui. Celui qu'on tourne est le dernier choisi dans SOUND (`bras.duSon`), la coupure du filtre sinon, ou s'il ne se verrouille pas. Le dessin est celui de SOUND, sur un morceau où le son de la piste porte déjà les verrous de ce pas (`entendu`). Un pas vide se pose du même geste. Le geste reste à son pas même si l'autre doigt le lâche.
- **L'ôter** : tenir le pas et toucher le dessin, sur la molette allumée. Toucher une autre molette la choisit.
- **Le trait** : la lumière dit la force, la longueur la durée (coupée au bout de la rangée) ; en tirets, une chance sous 100 ou un pas seulement proposé ; des points, il roule ; un rond, il a un réglage à lui.
- **Un seul cadre blanc** : celui du pas s'éteint à moitié dès qu'on choisit une case du panneau.
- **Le dessin du haut**, quand rien n'est choisi : les tulipes d'un accord (`tulipes.ts`, qui n'est pas au Pupitre), les oiseaux d'une basse, la grenouille d'un arpège. Un doigt sur les deux premiers suit les pas.
- **WHEN** (S722) : la cinquième case du pas, `pas.condition` ou `frappe.condition` ; la rangée s'y serre. Un pas à condition est en tirets ; pendant la lecture, il s'éteint aux tours où il ne joue pas (ses tours : `modele/conditions.ts`, la loi du moteur, d'après le message `tours`). La jauge de la case montre les tours d'un « 3:4 » et celui qui passe ; choisie, le dessin du haut le dit en mots.
- **Le panneau** : STRUM est `motif.egrenage`, RANGE `motif.octaves`, RATE `motif.division`, NUDGE `pas.decalage`. GLIDE (`pas.glisse`) n'est pas à la maquette ; NOTE dit le degré d'une basse qui suit l'accord, sa note si elle joue les siennes, et devient ORDER si elle arpège.

## Garder, étaler (S724)

- **KEEP d'un pas** : le pas tenu, sinon le choisi, a des réglages à lui (son rond) : KEEP prend la place de SPREAD. Le son de la piste, avec les réglages de ce pas, entre dans « My sounds » (`sonotheque.garderDe`, sur `entendu`), et le bocal dit KEPT. Un frappé de kit aussi. Un verrou sur le volume ou le panoramique de la piste (`tranche.volume`) ne tient pas dans un fichier de son.
- **SPREAD** : HITS coups étalés au mieux sur OVER pas (2 à 16), le rythme répété jusqu'au bout de la mesure. Comme IDEA, cela s'entend sans être écrit : KEEP l'écrit d'un « défaire », BACK ou aller ailleurs le rend. Il n'en reste que des pas ordinaires : les coups déjà là sont repris dans leur ordre avec leurs réglages, ceux de trop s'en vont, une durée ne passe pas sur le coup suivant.

## Les lettres

- **Toucher une lettre de la phrase qui joue la montre, sans rien lancer** : c'est ainsi qu'on écrit la seconde mesure d'une phrase. Une autre lettre y envoie la piste ; tenir une lettre l'y envoie toujours.
- **À l'arrêt**, cela s'écrit (`motif.depart`, un « défaire »). **En jouant**, cela se lance (`atelier.lancerVariation`), part à la mesure et ne s'écrit pas : à l'arrêt la piste reste sur ce qu'on a lancé, mais le fichier n'en garde rien. Si une scène dit une variation, l'arrêt lance la lettre touchée par-dessus elle : la scène l'emporterait sinon sur `motif.depart`.
- **La longueur** : un toucher double (16, 32, 64, puis 16), glisser règle pas à pas. Une mesure vide qu'on gagne redit la phrase ; une mesure écrite se joue telle quelle. Raccourcir n'efface rien : un trait à la teinte du bras dit où la boucle finit, et ce qui est écrit après s'éteint (`colonnesLues`, `vue.ts`, la grille aussi).
- **Les dessins du Pupitre** lisent la variation qui joue (`Instant.variations`, `pupitre/morceau.ts`) : la pieuvre de TRACKS joue les vraies notes.

Essais : `essais/unitaires/bras-pas.test.ts`, `essais/app/bras-pas.test.ts` (photos `steps-…`). `hasard(graine, combien, h, 'steps')` d'`essais/app/bras.ts` : des gestes au hasard qui reviennent à cette page.

**Une variation écrite** (`ecrite.ts`) : un pas y joue, ou y tient un verrou. Les notes que la DS laisse sous des pas éteints ne comptent pas. `aDesNotes` ne regarde que ce qui joue : c'est ce que demande une idée (`../idee-loi.ts`).
