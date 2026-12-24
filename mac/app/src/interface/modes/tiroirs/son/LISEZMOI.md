# Le son en grand

Le tiroir qu'ouvre « Sculpter », au pied du panneau du son : le son de la piste choisie, en entier. Il couvre la grille et le panneau (inertes, assombris), laisse la bande des pistes. Sa place vient de `modes.taille.tiroirs.son`.

Rien n'y est refait : le fil du son, les pages, « Ce qui bouge » et « Essayer » sont ceux de `modes/tiroirs/son/sculpter/` (son `LISEZMOI.md`), avec le même état (`sculpter`). Une page changée là change ici.

| Fichier         | Ce qu'il fait                                                                                                                           |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `Tiroir.svelte` | le cadre ; sur une tranche vide, la tête seule                                                                                          |
| `Tete.svelte`   | la piste, le son d'avant et d'après, Varier, Croiser, Garder, Macros, DS et ATELIER (les cinq pistes de la DS), « Sculpter » qui replie |
| `Dedans.svelte` | le fil, la page, ce qui bouge et le clavier ; ce que faisait `Lieu.svelte` de la fenêtre d'aujourd'hui                                  |
| `hauteurs.ts`   | la hauteur sous laquelle chaque page défile au lieu de se tasser                                                                        |

Textes : `textes/compo-son-en-grand.ts`, et ceux de Sculpter.

## Les macros

« Macros », dans la tête, ouvre le volet du panneau du son (`zones/son/VoletDesMacros.svelte`), dans le coin du tiroir : son mode d'emploi est dans `zones/son/LISEZMOI.md`, « Assigner une macro ». Il s'efface pendant que la macro attend son réglage.

## Se replier

Par « Sculpter » dans la tête, Échap, un clic sur ce qui est assombri, ou un changement de mode. Échap sert d'abord à ce qui est en cours : poser la source qu'on tient, fermer la palette « Lier », finir le glissé d'un effet.

« Sortie », au bout du fil, menait à `lieux.aller('mixer')`, l'écran Mixer d'aujourd'hui : ici le clic est pris avant et déplie le tiroir du mixage.

## Ce qui tient

Les pages ont été dessinées pour 1408 × 578. Ici elles se tassent jusqu'à leur hauteur minimale (`hauteurs.ts`, plus basse dans une fenêtre de 820 de haut au plus), puis défilent ; rien ne se coupe. La page du fût se serre sous 440 (cellules et rangées sans leur air). Entre parenthèses, ce qui défile.

| Fenêtre     | Place de la page | L'essentiel | Source      | Filtres     | Mouvement   | Effets     | Kit : L'essentiel | Kit : le fût |
| ----------- | ---------------- | ----------- | ----------- | ----------- | ----------- | ---------- | ----------------- | ------------ |
| 2560 × 1440 | 533              | tient       | tient       | tient       | tient       | tient      | tient             | tient        |
| 1440 × 900  | 408              | tient       | tient       | tient       | tient       | tient      | tient             | tient        |
| 1920 × 1080 | 343              | tient       | défile (2)  | tient       | tient       | tient      | défile (22)       | défile (57)  |
| 1180 × 760  | 268              | défile (72) | défile (47) | défile (47) | défile (52) | défile (2) | défile (67)       | défile (132) |

La page Mouvement du kit (120) tient partout. À 1920 × 1080 la place est plus basse qu'à 1440 × 900 : la bande des pistes y porte les tranches.

## Essayer

`ATELIER_ESSAIS=app npx vitest run essais/app/compo-son-en-grand` : chaque page aux quatre tailles (captures dans `mac/build/essais-app/`, relevé dans `mac/build/ecarts-son-en-grand.txt`), chaque page réglée puis annulée, les six planches `grille/Sculpter…` rejouées à la place qu'avaient les pages (le tiroir agrandi pour l'occasion ; aux tailles réelles les rangées sont tassées, une comparaison point à point n'aurait pas de sens), et un réglage avec le vrai moteur.
