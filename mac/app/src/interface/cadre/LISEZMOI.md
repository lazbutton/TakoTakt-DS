# cadre : ce qui entoure tous les écrans

D'après `fenetre`, `barre`, `colonne`, `entete` et `dock` de `outils/maquettes_mac_base.py`.

| Fichier                               | Quoi                                                                                                                                                              |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Cadre.svelte`                        | la fenêtre entière, la teinte de la piste (`--piste`), les touches du Mac                                                                                         |
| `Barre.svelte`, `Reglable.svelte`     | le projet et son menu, annuler, la lecture, la capture, la position, le tempo, le swing, l'accord, l'horloge (INT, EXT), la charge, les voix, la sortie, l'export |
| `Colonne.svelte`, `CartePiste.svelte` | les cinq pistes, les retours, Mixage, Importer                                                                                                                    |
| `Motif.svelte`                        | seize pas en miniature                                                                                                                                            |
| `EntetePiste.svelte`                  | les cinq onglets, le son, le côté DS ou Atelier, Varier, Garder                                                                                                   |
| `EntetePage.svelte`                   | le titre d'une page sans piste ; ce qu'elle a à droite se pose dedans                                                                                             |
| `DockPiste.svelte`                    | les macros, les molettes et le clavier, ou les pads                                                                                                               |
| `Annonces.svelte`                     | ce qui arrive au moteur, ce qui vient de se faire (`atelier.annoncer`)                                                                                            |
| `boite.ts`                            | ce que dit la boîte du son : le son de la piste ; à la batterie, le fût qu'on règle et son modèle (« Kick Rond »)                                                 |
| `Vide.svelte`                         | la place d'un écran pas encore fait                                                                                                                               |
| `ecrans.ts`                           | trouve les écrans                                                                                                                                                 |
| `clavierMac.ts`                       | les touches qui jouent, d'après leur place (`event.code`)                                                                                                         |

## Poser un écran

Écrire `ecrans/<nom>/Ecran.svelte`. C'est tout : `ecrans.ts` le trouve, il n'y a rien à inscrire. Les noms : `son`, `modulation`, `effets`, `pas`, `sonotheque` (les onglets), `batterie` (l'onglet Son de la batterie), `mixage`. Tant que le fichier manque, `Vide` tient sa place.

- L'écran reçoit une colonne souple : à 1440 × 900, 1200 × 642 sous les onglets (de y = 108 à y = 750), dock compris dehors ; sans dock (Mixage), 1200 × 780. Sa racine prend `flex: 1; min-height: 0`.
- Pour une piste, les onglets et le dock sont déjà là : l'écran n'en dessine pas. Une page sans piste (Mixage) commence par `<EntetePage titre="…">`.
- La piste choisie : `atelier.piste`. Sa teinte est déjà posée. Le même écran sert les cinq pistes et n'est pas refait quand on en change : lire la piste dans un `$derived`, pas une fois pour toutes.
- Lire et régler : voir `../etat/LISEZMOI.md`.

## Les touches

Espace lit et arrête. ⌘N, ⌘O, ⌘S, ⇧⌘S, ⌘E, ⌘Z, ⇧⌘Z. La rangée du milieu joue les blanches, celle du dessus les noires, les deux premières touches du bas changent d'octave ; à la batterie, la rangée du milieu frappe les fûts. Un écran qui veut une touche pour lui l'arrête par `preventDefault` : le cadre la laisse. Un bouton touché à la souris rend le focus, pour qu'Espace reste à la lecture.

## À savoir

- La barre réserve la largeur du plus long accord de la progression : la touche de lecture ne bouge jamais. Son milieu est donc plus à gauche que sur les maquettes quand un accord a un long nom.
- **Les voix** : le moteur dit le total des deux côtés, qui en ont 32 chacun. La barre l'écrit sur 32 quand les quatre pistes d'instrument sont du même côté, sur 64 quand elles sont partagées (`voixAuPlus`, `etat/vues.ts`) ; la bulle le détaille.
- Sous 1400 px de large, le swing s'efface, puis « de la DS » et les diodes des voix, puis « dans 4 t. ». Sous 860 px de haut, les cartes se tassent. `essais/app/cadre.test.ts` vérifie que rien ne sort de la fenêtre, à la plus petite taille (1180 × 760) aussi.
- La capture s'allume en rouge quand quelque chose vient d'être joué à la main sur la piste pendant la lecture (`atelier.capturer`). INT / EXT est un bouton ; en EXT, une horloge reçue l'allume en vert, et le tempo montré est le sien.
- **La charge rougit**, avec un point, quand des fils de calcul ne sont pas prioritaires (`magasin.fils`) : sa bulle le dit, Réglages › Son dit quoi faire. Le point tient dans l'écart : rien ne se pousse.
- La place des trois feux et l'écart avant la droite sont des éléments (`::before`), pas des marges intérieures : celles-ci compteraient dans le partage, et le milieu serait un demi-point à droite.
- Une piste que la scène coupe s'éteint comme une piste coupée (`atelier.entendues`) ; sa bulle dit que c'est la scène, et son bouton Couper ne bouge pas.
- **Une macro et un bouton de clavier MIDI** : clic droit sur la macro, « Apprendre un bouton MIDI », puis on tourne le bouton (Échap renonce). Apprise, son numéro est citron et sa bulle dit quel bouton. La liste entière : Réglages › Claviers.
- Le son précédent et suivant, Varier et Garder sont ceux de la sonothèque (`../ecrans/sonotheque/`) ; le nom est celui qu'on écoute, suivi de « écoute » ou « modifié ». Une variation chargée garde le sien (« Brume, variation 3 »), et n'est « modifiée » qu'une fois retouchée. À la batterie, précédent et suivant vont d'un kit à l'autre, et Varier fait varier le kit. DS | ATELIER règle `piste.cote` (S20). Les cinq fûts que la DS n'a pas ne sont grisés que du côté DS.
