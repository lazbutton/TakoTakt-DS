# Le banc de l'app entière (S541)

Ce que coûte l'app sur un téléphone : le son, la page, la mémoire, la chaleur et la batterie, ensemble. Celui du moteur seul est ailleurs (`moteur/src/embarque/banc.h`).

| Fichier                     | Ce qu'il tient                                                                                             |
| --------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `morceau.ts`                | le morceau plein : huit pistes, huit effets chacune, les deux retours ; les sons du banc du moteur         |
| `banc.ts`                   | `preparer`, `phase('song' \| 'touch' \| 'loop' \| 'view', secondes)`, `dire(releves)`                      |
| `../../textes/bras-banc.ts` | la ligne simple (`verdict`) et le texte du fichier, en quarante-deux signes de large                       |
| `mac/iphone/Atelier/Banc/`  | l'app autour : elle ouvre la page du banc, couche le téléphone, relève la mémoire, la chaleur, la batterie |

- **Rien n'en reste** : avant toute chose, `preparer` ôte à sa page le droit d'écrire un fichier ou une préférence. Une page qui a servi au banc se jette ; elle refuse de resservir.
- **Une image en retard** est une image de moins que soixante par seconde. Le coût d'une image est ce que calculent, en tout, ceux qui l'ont demandée ; ce que WebKit met à la peindre n'y est pas.
- **Le pire bloc** vient du message `charge` du moteur, deux fois par seconde. Il peut dépasser 100 % sans un trou : la carte garde un peu d'avance.
- **`window.bancDeLApp()`** le donne ; rien n'en tourne tant qu'on ne l'appelle pas. Il se charge avec la page : à la demande, il en changerait le découpage, donc l'ordre des feuilles de style. Essais : `essais/unitaires/bras-banc.test.ts`, `essais/app/bras-banc.test.ts`, et `iphone.sh --banc` au simulateur.
