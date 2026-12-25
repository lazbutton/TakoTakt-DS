# Le son en grand

Le tiroir qu'ouvre « Sculpter », au pied du panneau du son : le son de la piste choisie, en entier. Il couvre la grille et le panneau (inertes, assombris), laisse la bande des pistes. Sa place vient de `modes.taille.tiroirs.son`.

Rien n'y est refait : le fil du son, les pages, « Ce qui bouge » et « Essayer » sont ceux de `modes/tiroirs/son/sculpter/` (son `LISEZMOI.md`), avec le même état (`sculpter`). Une page changée là change ici.

## Hors « Expert » : une page (S213)

« Shape » n'ouvre que L'essentiel (« Essentials » à l'écran), et tout ce qui se touche est dessus.

| Hors « Expert »                                            | Avec lui, en plus                                               |
| ---------------------------------------------------------- | --------------------------------------------------------------- |
| la tête : ‹ le nom du son ›, Garder, « Shape » qui replie  | Varier à huit, Croiser, Macros, DS et ATELIER                   |
| L'essentiel, **les effets de la piste dans une rangée**    | le fil du son et ses quatre autres pages ; pas cette rangée     |
| un kit : son fil (le kit, ses huit fûts) et la page du fût | le chemin de ses effets et de ses fils (« The rest »)           |
| le petit clavier, dans la tête                             | « Modulation » et « Link », à côté du clavier, au bas du tiroir |

- `sculpter.page` ne rend que `essentiel`, et `fut` pour un kit ; la page gardée (`sculpter.page`, `sculpter.page.kit`) attend qu'Expert revienne. `sculpter.aller` vers une page cachée mène à L'essentiel.
- Quitter Expert ferme le volet des macros et lâche la source qu'on tenait.
- Le nom du son ouvre la feuille `sons`, avec ou sans Expert.
- DS et ATELIER ne se montrent que pour un son que la console sait jouer (`aUnSonDs`). Hors Expert, si la DS joue la piste, une ligne au-dessus de la page le dit : le fil, qui le disait, n'y est plus.
- Le nom d'une rangée ne se glisse plus sur un réglage : rien ne se lie hors Expert.
- La rangée des effets : `sculpter/LISEZMOI.md`, « Les effets, dans L'essentiel ».

| Fichier         | Ce qu'il fait                                                                                                                           |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `Tiroir.svelte` | le cadre ; sur une tranche vide, la tête seule                                                                                          |
| `Tete.svelte`   | la piste, le son d'avant et d'après, Varier, Croiser, Garder, Macros, DS et ATELIER (les cinq pistes de la DS), « Sculpter » qui replie |
| `Dedans.svelte` | le fil, la page, ce qui bouge et le clavier                                                                                             |
| `hauteurs.ts`   | la hauteur sous laquelle chaque page défile au lieu de se tasser                                                                        |

Textes : `textes/compo-son-en-grand.ts`, et ceux de Sculpter.

## Les macros

« Macros », dans la tête, ouvre le volet du panneau du son (`zones/son/VoletDesMacros.svelte`), dans le coin du tiroir : son mode d'emploi est dans `zones/son/LISEZMOI.md`, « Assigner une macro ». Il s'efface pendant que la macro attend son réglage.

## Se replier

Par « Sculpter » dans la tête, Échap, un clic sur ce qui est assombri, ou un changement de mode. Échap sert d'abord à ce qui est en cours : poser la source qu'on tient, fermer la palette « Lier », finir le glissé d'un effet.

« Sortie », au bout du fil, déplie le tiroir du mixage.

## Ce qui tient

En Expert :

Les pages ont été dessinées pour 1408 × 578. Ici elles se tassent jusqu'à leur hauteur minimale (`hauteurs.ts`, plus basse dans une fenêtre de 820 de haut au plus), puis défilent ; rien ne se coupe. La page du fût se serre sous 440 (cellules et rangées sans leur air). Entre parenthèses, ce qui défile.

| Fenêtre     | Place de la page | L'essentiel | Source      | Filtres     | Mouvement   | Effets     | Kit : L'essentiel | Kit : le fût |
| ----------- | ---------------- | ----------- | ----------- | ----------- | ----------- | ---------- | ----------------- | ------------ |
| 2560 × 1440 | 533              | tient       | tient       | tient       | tient       | tient      | tient             | tient        |
| 1440 × 900  | 408              | tient       | tient       | tient       | tient       | tient      | tient             | tient        |
| 1920 × 1080 | 343              | tient       | défile (2)  | tient       | tient       | tient      | défile (22)       | défile (57)  |
| 1180 × 760  | 268              | défile (72) | défile (47) | défile (47) | défile (52) | défile (2) | défile (67)       | défile (132) |

La page Mouvement du kit (120) tient partout. À 1920 × 1080 la place est plus basse qu'à 1440 × 900 : la bande des pistes y porte les tranches.

Hors Expert (`mac/build/simple-sculpter.txt`, refait par l'essai) :

| Fenêtre                             | L'essentiel | Kit : L'essentiel | Kit : le fût |
| ----------------------------------- | ----------- | ----------------- | ------------ |
| les cinq de 1440 × 900 et au-dessus | tient       | tient             | tient        |
| 1180 × 760                          | défile (24) | défile (20)       | défile (48)  |

Ce qui défile à 1180 × 760 est le bas de la rangée des effets. Le nombre d'effets n'y change rien.

## Essayer

`ATELIER_ESSAIS=app npx vitest run essais/app/simple-sculpter` : hors Expert, la page aux six tailles, le focus, les gestes de la rangée d'effets, les vingt-cinq effets, puis un effet posé, réglé, déplacé, coupé et retiré devant le vrai moteur.

`ATELIER_ESSAIS=app npx vitest run essais/app/compo-son-en-grand` : en Expert, chaque page aux quatre tailles (captures dans `mac/build/essais-app/`, relevé dans `mac/build/ecarts-son-en-grand.txt`), chaque page réglée puis annulée, l'écart avec les six planches `grille/Sculpter…` (il se relève, il ne juge plus), rejouées à la place qu'avaient les pages (le tiroir agrandi pour l'occasion ; aux tailles réelles les rangées sont tassées, une comparaison point à point n'aurait pas de sens), et un réglage avec le vrai moteur.
