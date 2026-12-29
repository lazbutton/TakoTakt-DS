# reglage : un réglage, son dessin, sa ligne, sa valeur (S602)

La même pièce partout dans la fenêtre du Mac : COMPO montre les huit molettes d'un son (`../son/`), SOUND (S620) une étape de la chaîne, MIX (S623) une tranche. On écrit un **groupe** ; la ligne, le dessin et la souris viennent avec.

| Fichier     | Quoi                                                                                                                    |
| ----------- | ----------------------------------------------------------------------------------------------------------------------- |
| `groupe.ts` | `Groupe` : ce qu'il montre, ce que fait un double clic ; quel dessin, quel réglage sous la souris. Des lois, sans écran |
| `ligne.ts`  | `poserUneLigne`, `poserLesLignes` (rangs de quatre) : le mot, la valeur, la jauge à la teinte du bras                   |
| `dessin.ts` | `poserLeDessin` : le dessin du réglage qu'on tient                                                                      |
| `mener.ts`  | le geste, le même des deux côtés : un seul numéro, un seul « défaire »                                                  |

```ts
// Une tranche de MIX. « montrer » fait un réglage de toute adresse du registre : son nom, sa course, ce qu'on lit, son dessin.
const tranche = (t: number): Groupe => ({
  lire: (p) =>
    (['tranche.pano', 'tranche.envoi_reverbe', 'tranche.volume'] as const).map((id) =>
      montrer(p, { tranche: t, rang: 0, id }),
    ),
});
// Une étape de SOUND : les cases de l'iPhone, telles quelles.
const etape = (lieu: Lieu): Groupe => ({ lire: (p) => casesDe(p, lieu) });

// Dans une zone ; le dessin dans la sienne : il se refait à chaque image tant que la lecture tourne.
poserLesLignes(X, 4, 0, g.lire(montre()), g, { teinte: couleurDuBras(bureau.place) });
poserLeDessin(X, 4, 6, 248 / 128, montre(), g);
```

## Ce que fait la souris

- **La ligne** : tirer règle (90 unités font toute la course, 14 un choix de plus) ; cliquer choisit, et passe au suivant un choix déjà pris ; double-cliquer remet un nombre (sur un choix, deux clics vifs avancent deux fois) ; la molette tourne. ⇧ : dix fois plus fin.
- **Le dessin** : ses quatre colonnes sont ses quatre molettes. Appuyer y prend celle qui est dessous ; le reste est pareil, un peu plus lent. Tant que rien n'est choisi, il montre celui du premier réglage, rien d'allumé.
- **Au bout de sa course**, le réglage attend la souris : revenir le bouge tout de suite.

## À savoir

- **Un réglage est une `Montre`** (`../../../bras/sound/montre.ts`) : une photo du projet, relue à chaque image et à chaque pas d'un geste. `bureau.croix` est son `id` (`macro.valeur@0`), LE cadre de l'écran.
- **`remettre`** : sans lui, un double clic rend la valeur de départ du registre. Ce n'est pas la bonne partout : une macro se repose à 0, 50 ou 100 selon le son (`reposDeLaMacro`, `../son/huit.ts`), et SOUND voudra sans doute la valeur du son tel qu'on l'a pris. Rendre null s'il y est déjà : sinon un « défaire » pour rien.
- **`avant`** : ce qu'il faut au projet pour qu'on y écrive (les macros d'un son qui n'en a pas), du même « défaire ». **`apres`** : à l'arrêt, faire entendre ce qu'on règle.
- **Éteint** (`vain`) : il ne ferait rien. Il se montre en gris et ne se touche pas, de sa ligne ni du dessin.
- **Pas là** : le point d'un réglage qui bouge tout seul et le mode qui le relie (S621). Leur place est `ligne.ts`, sur la jauge.
- Essais : `essais/unitaires/bureau-regler.test.ts` (les lois) ; `essais/app/bureau-regler.test.ts` (devant le vrai moteur : chaque réglage change ce qu'il rend). Un groupe neuf passe par les deux.
