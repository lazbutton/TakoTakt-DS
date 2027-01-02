# son : tout le son, à la place des notes (S825)

La règle d'accords, la ligne et l'éditeur s'en vont, la chaîne du bras s'ouvre à leur place ; la carte et la console restent. Ce qui s'y règle est à `../../sound/`, le même que dans SOUND : rien n'est écrit deux fois.

| Fichier           | Quoi                                                                                            |
| ----------------- | ----------------------------------------------------------------------------------------------- |
| `piece.ts`        | la pièce : qui va où (`placeSurPlace`, `../../sound/place.ts`), le clavier                      |
| `panneau.ts`      | à droite : le panneau du bras, son dessin devenu celui de l'étape ; l'écho, la réverbe, ALL     |
| `dire.ts`         | sans écran : ce qu'une étape dit d'elle, allumée ou non, ses deux valeurs                       |
| `niveau.ts`       | le niveau entre deux étapes                                                                     |
| `tirer.svelte.ts` | un effet tiré sur un autre bras s'y copie (`compose.tire`, que prennent la console et la carte) |

- **Entrer** : `son.ouvrir()`. ALL SETTINGS, le nom d'un effet, +, et ce que MIX ouvrait dans SOUND y passent. Depuis l'ancienne page (COMPO), il mène encore à SOUND, jusqu'à la bascule (S832).
- **Sortir** : Échap, NOTES au bout de la chaîne, ou le mot qui a pris la place d'ALL SETTINGS. Échap referme d'abord ce qui est le plus proche : ce qu'on tire, la banque, le choix d'un effet, un réglage qu'on cherche pour un LFO.
- **← et →** vont d'une étape à l'autre ; elles ne changent pas de section.
- **Le réglage choisi** est toujours un de ceux de l'étape, ou l'une des huit molettes du bras, qui restent à droite sous un nom à elles (`son.lesHuit`) : un kit a les mêmes dans son étape, et il n'y a qu'un cadre à l'écran. Les notes revenues, le cadre s'en va s'il n'est plus à l'écran.
- **Sa hauteur** : 306 unités, ce que tient la plus petite fenêtre à huit bras. Là où la fenêtre est large et basse, c'est la carte qui se serre (`cede`, `../place.ts`).
- **La banque ouverte**, il ne reste que la chaîne et les réglages : les vues, le ruban et COMPARE n'ont plus leur largeur.
- **Sous le panneau** : ce que le bras devient ailleurs, et PRINT, à la place des petites vues ; d'un retour ou de ALL, ce qui sort.
- **Le niveau** vient du moteur (« niveaux_etages », 57303, S812) : après chaque étage de la voix, à l'entrée des effets et après chacun, avant le fader, toutes les voix ensemble. Un kit, un plug-in ou un retour commencent à l'entrée des effets. Un bras joué par son impression (PRINT) entre après ses effets : ses points restent vides.
- **Un effet** tiré de côté se range ; tiré vers le haut, ou sorti de la chaîne, il part vers un bras.

Essais : `essais/unitaires/compose-son.test.ts`, `essais/app/compose-son.test.ts`.
