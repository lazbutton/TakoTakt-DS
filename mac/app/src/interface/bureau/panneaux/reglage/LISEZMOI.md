# reglage : un réglage, son dessin, sa ligne, sa valeur (S602)

La même pièce partout dans la fenêtre du Mac : COMPO montre les huit molettes d'un son (`../son/`), SOUND (S620) une étape de la chaîne, MIX (S623) une tranche. On écrit un **groupe** ; la ligne, le dessin et la souris viennent avec.

| Fichier            | Quoi                                                                                                                                          |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `groupe.ts`        | `Groupe` : ce qu'il montre, ce que fait un double clic ; quel dessin, quel réglage sous la souris. Des lois, sans écran                       |
| `ligne.ts`         | `poserUneLigne`, `poserLesLignes` (rangs de quatre) : le mot, la valeur et son unité, la jauge à la teinte du bras, et dessous ses deux bouts |
| `valeur.ts`        | ce qu'un réglage dit autour de son nombre : son unité, ses bornes, où il se repose, ce qu'il vaut en musique. Des lois, sans écran            |
| `course.ts`        | d'où à où ses fils le mènent, et où il en est. Des lois, sans écran                                                                           |
| `regard.svelte.ts` | demande au moteur où en sont les LFO du bras, hors de SOUND et pendant la lecture seulement                                                   |
| `dessin.ts`        | `poserLeDessin` : le dessin du réglage qu'on tient                                                                                            |
| `vivant.ts`        | ce que le moteur mesure fait de ce dessin : l'iris, la nef, le diapason                                                                       |
| `mener.ts`         | le geste, le même des deux côtés : un seul numéro, un seul « défaire »                                                                        |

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

- **La ligne** : tirer règle (90 unités font toute la course, 14 un choix de plus) ; cliquer le mot choisit, et passe au suivant un choix déjà pris ; cliquer le nombre ouvre le champ où le taper (`taperLa`, `../../taper.ts`) ; double-cliquer le mot remet (sur un choix, deux clics vifs avancent deux fois) ; la molette tourne. ⇧ : dix fois plus fin.
- **Le dessin** : ses quatre colonnes sont ses quatre molettes. Appuyer y prend celle qui est dessous ; le reste est pareil, un peu plus lent. Tant que rien n'est choisi, il montre celui du premier réglage, rien d'allumé.
- **Au bout de sa course**, le réglage attend la souris : revenir le bouge tout de suite.

## À savoir

- **Un réglage est une `Montre`** (`../../../bras/sound/montre.ts`) : une photo du projet, relue à chaque image et à chaque pas d'un geste. `bureau.croix` est son `id` (`macro.valeur@0`), LE cadre de l'écran.
- **`remettre`** : sans lui, un double clic rend la valeur de départ du registre. Ce n'est pas la bonne partout : une macro se repose à 0, 50 ou 100 selon le son (`reposDeLaMacro`, `../son/huit.ts`), et SOUND voudra sans doute la valeur du son tel qu'on l'a pris. Rendre null s'il y est déjà : sinon un « défaire » pour rien.
- **`avant`** : ce qu'il faut au projet pour qu'on y écrive (les macros d'un son qui n'en a pas), du même « défaire ». **`apres`** : à l'arrêt, faire entendre ce qu'on règle.
- **Éteint** (`vain`) : il ne ferait rien. Il se montre en gris et ne se touche pas, de sa ligne ni du dessin.
- **L'unité** ne s'écrit que si ce qu'on lit est la valeur du registre (`estDuRegistre`). Un groupe dont le nombre se lit autrement la dit lui-même : `unite: 'st'` sur sa case, ou `''` pour n'en avoir aucune. Elle n'entre jamais dans `dit`.
- **Sous la jauge** : les bornes, puis, si la place reste, ce qu'il vaut en musique, de la façon la plus claire qui tienne (« FIFTH », sinon « 5TH »). Deux vagues devant une division : à peu près, à moins d'un huitième.
- **La course** : le trait large va d'un bout à l'autre de ce que font ses fils ; le point n'est là que pendant la lecture, pour ce que le moteur dit (les LFO, le suiveur). Une enveloppe, une note, une force comptent dans la course, pas dans le point.
- **Le mode qui relie** un réglage à ce qui le fait bouger est dans `../../sound/bouge.ts` (S621).
- Essais : `compose-valeurs` (unitaire et app : S807) ; `essais/unitaires/bureau-regler.test.ts` (les lois) ; `essais/app/bureau-regler.test.ts` (devant le vrai moteur : chaque réglage change ce qu'il rend). Un groupe neuf passe par les deux.
