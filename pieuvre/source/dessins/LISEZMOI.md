# Porter un dessin de JavaScript en C

Le modèle : `iris.c`, d'après `maquette/dessins-ds/iris.js`. Un dessin, un fichier du même nom.

## La signature, la même pour tous

```c
void dessin_iris(const vue_t *V, const etat_t *E, const musique_t *M);
```

- `V` : la toile. 128 × 64 points, déjà vidée par celui qui appelle, posée en haut (`vue_dessin(HAUT, 4, 18)`). On n'en sort pas : la découpe est faite. Pour changer de teinte ou de fenêtre, on prend une copie (`vue_t F = vue_fenetre(V, 0, 0, 127, 40);`), il n'y a rien à remettre.
- `E` : ce qu'il montre. `v[4]`, dans les unités de sa `FICHE`, ce qui lui donne sa forme ; `dits[4]`, ces valeurs telles que l'écran du bas les écrit (« 3.2K ») : `dit(E, i, t)` rend le texte, ou le nombre s'il n'y en a pas ; `actif`, la valeur qu'on règle (−1 : aucune) ; `piste`, celle qui le fait vivre ; `cachette`, la pieuvre (0 à 255) ; `nom` ; `plus`, une structure à lui, déclarée dans son `.h` s'il en faut une.
- `M` : ce qui joue vraiment, relevé une fois par image dans le séquenceur. `position` et tous les âges en 1/256 de pas. C'est elle qui remplace `musique.js` : `note(piste, t)` devient `M->note[E->piste]`, `frappe(f, t)` `M->coup[f]`, `niveau(i, t)` `M->niveau[i]`, `pas(t)` `M->position / 256`. Ce qui bouge sans musique (une recherche) suit `M->horloge`.

Même état, même musique : même image. Un dessin ne se souvient de rien, sauf de ce qui ne change jamais.

Ce qui ne tient pas dans `v` (un motif, un réseau) va dans `plus`, une structure de son `.h` (`pas.h`, l'exemple), et dans la signature que la page donne à `haut_du`.

Il se déclare d'une ligne dans `dessins.h` : `dessin_t dessin_iris;` Ceux des fiches à venir y sont déjà, leur fichier posé vide. La page l'appelle par `haut_du` et `haut_dessin` (`ui/haut.h`, mode d'emploi en tête ; l'exemple : `haut_filtre` de `ui/page_son.h`), jamais directement : ils vident la place, choisissent l'instant, tiennent la cadence.

## Les unités (`trait/calcul.h`)

| En JavaScript | En C |
|---|---|
| un point, `12.5` | `PT(12.5)`, en 1/64 |
| un gris, `15` | `GRIS(15)`, en 1/16 |
| un angle en tours, `0.25` | `TOUR(0.25)`, en 1/65536 ; 0 en haut, sens de la montre |
| une part, `0.6` (`mel`, `lisse`, un niveau) | `PART(0.6)`, 256 pour 1 |
| `Math.sin(t * TOUR)` | `sinus(t)`, 16384 pour 1 |
| `Math.exp(-x)` | `decroit(x)`, x en 1/256 |
| `Math.hypot`, `Math.sqrt` | `longueur`, `racine` : lents, pas dans une boucle |

Les macros prennent une constante à virgule (`PT(2.5)`) ou un entier, variable ou non (`PT(x)`) ; jamais un calcul à virgule sur une variable. `make -C pieuvre/banc` refuse un dessin où il reste de la virgule flottante. Un produit de deux nombres doit tenir en 32 bits : l'essai tourne avec les vérificateurs du compilateur, il s'arrête au premier débordement.

## Les gestes (`trait/trait.h`, `trait/lettres.h`)

| En JavaScript | En C |
|---|---|
| `T.trait(P, n)` | `trait(V, P, nb, GRIS(n))` |
| `T.trait(P, n, { e })` | `trait_epais(…, PART(e))` |
| `T.trait(P, n, { tirets: [1, 1, d] })` | `trait_tirets(…, (tirets_t){ PT(1), PT(1), d })` |
| `T.trait(P, (u) => mel(15, 6, u))` | `trait_degrade(V, P, nb, GRIS(15), GRIS(6))` |
| `T.trait(P, (u, x, y) => …)` | `trait_gris(V, P, nb, gris)`, un gris par point |
| `T.rond`, `T.pt`, `T.carre` | `rond`, `grain`, `carre` |
| des `T.pt` côte à côte | un `carre` : la toile les réunissait toute seule, pas le C |
| `T.cacher(P)`, `T.fenetre(…)` | `cacher(V, P, nb)`, `vue_fenetre(V, …)` |
| `arc`, `bezier`, `sur` | les mêmes, qui écrivent dans un tableau et rendent combien de points |
| `petit(T, x, y, s, n)` | `texte(V, 0, x, y, s, GRIS(n))` |
| `fin(T, x, y, s, r, n)` | `texte(V, r, …)` ; `…AuCentre` : `texte_au_centre`, `…ADroite` : `texte_a_droite` |
| `dits?.[i] ?? String(v[i])` | `dit(E, i, t)` |
| `String(v)`, `+12` | `nombre(t, v, false)`, `nombre(t, v, true)` |
| `hasard(a, b)` | le même nombre, de 0 à 65535, mais il coûte dix sinus |

`bezier(…, 0)` prend elle-même juste assez de points (`BEZIER_POINTS + 1` au plus) : c'est ce qu'il faut presque toujours.

## La pieuvre (`poulpe.h`)

La tête, les bras, les yeux, ses poses : portés une fois pour toutes. Un champ laissé à zéro prend la valeur que la maquette lui donne d'office.

| En JavaScript | En C |
|---|---|
| `{ x, y, r, rot, ex, ey }` | `poulpe_t C = { .x = PT(64), .y = PT(47), .r = PT(9), .rot = TOUR(0.02) }` ; `ex`, `ey` en `PART` |
| `souple(P, n)`, `onde(P, n)` | `souple(vers, P, nb)`, `onde(vers, P, nb)` : elles choisissent `n` ; `COURBE_POINTS` par morceau au plus |
| `place(C, u, v)` | la même, `u` et `v` en `PT` |
| `tete(C)` | `tete(P, &C)`, `TETE_POINTS` au plus ; `T.cacher(tete(C))` : `cacher(V, P, tete(P, &C))` |
| `corps(C, g, d)` | `corps(P, &C, g, ng, d, nd)` |
| `bras(C, c, { sol, main, coude, hanche, pied })` | `bras(P, &C, c, &(cote_t){ .sol = …, .main = &m, … })`, `BRAS_POINTS` au plus |
| `regard(T, C, 'clos', { du, dv, n })` | `regard(V, &C, CLOS, du, dv, gris)` ; `ecart` est dans `poulpe_t` ; `'vide'` : `VIDE` |
| `yeux(T, C, { og, od, du, dv, l, n })` | `yeux(V, &C, og, od, du, dv, PT(l), gris)` ; `l` vaut 2 quand le JavaScript n'en dit rien |
| `pieuvre(T, C, { g, d, sol, humeur, … })` | `pieuvre(V, &C, &g, &d, &(pose_t){ .humeur = RIRE })` ; `sol` va dans chaque côté |
| `nageuse(T, C, { elan, phase, long })` | `nageuse(V, &C, &(nage_t){ PART(elan), TOUR(phase), PT(long) })` ; `elan` n'a pas de valeur d'office (0,5 en JavaScript) |
| `huitBras(C, mains)` | `huit_bras(P, &C, i, main, 0)`, un bras à la fois |
| `mini(T, x, y, { pose, r, du, dv })` | `mini_pieuvre(V, x, y, &(mini_t){ .pose = GUETTE, .r = PT(3.6), .du = PT(0.35) })` (`mini` est le plus petit de deux nombres) |
| … `n` | `.pale = GRIS(15) - n` |
| … `c: -1`, `cache: false` | `.gauche = true`, `.transparente = true` |
| … `temps: pas(t) / 4` | `.temps = (int)(M->position * 32)` : un angle, `TOUR(temps / 2)` |

Pas porté : `adoucir` et `joindre` (ici, `corps` ramène un bras à côté du cou et le crayon arrondit ; à l'œil, pareil). Seuls l'accueil et le nœud de la charge s'en servent encore sans passer par une cuisson. S'il le leur faut, une version en C est dans l'historique : `git show 34eefd5a:pieuvre/source/dessins/poulpe.c`.

Ce qu'elle coûte : la petite, 1,2 ms (0,6 quand elle guette) ; debout, 1,8 ms (r = 4), 2,8 (r = 11), 3,8 (r = 20) ; sa tête seule, 0,4 à 0,9 ; la nageuse, 1,8.

## Les moments

Ce qui passe une seconde ou deux ne se porte pas : l'outil le cuit (`outils/cuire.mjs`, `moments/moments.h`). À porter en C seulement si le dessin dépend d'une valeur, comme `bouteille.c` et `yoyo.c`.

## La marche à suivre

1. **Lire le JavaScript et ses usages dans `pages.js`.** Ne porter que ce que le jeu montre : l'iris a perdu son nom, son cartouche et sa cachette, que la page Son ne lui demande jamais. Le dire en tête du fichier.
2. **Trier ce qui se calcule.**
   - *Jamais à l'exécution* : ce qui ne dépend de rien se met dans un `static const`.
   - *Une fois* : ce qui se calcule et ne change pas (la bague de l'iris, le hasard de ses grains), dans un `static` rempli au premier appel.
   - *Une fois par image* : ce qui est commun à plusieurs traits. Les sept lames de l'iris ont le même profil : il est calculé une fois, puis tourné sept fois.
   - *À chaque trait* : le reste, avec le moins de points possible.
3. **Peu de points.** En JavaScript une courbe a un point tous les demi-points ; il en faut un tous les deux ou trois. `arc` choisit seul. Une droite : deux points. Le crayon réunit ce qui est aligné, mais chaque point calculé se paie.
4. **Une petite forme se tamponne** (`trait/tampon.h`) : le crayon paie chaque coin, un rond de six pixels coûte 290 µs, un oiseau plusieurs fois autant. Un tampon la trace une fois et repose son image, au pixel, en 20 à 60 µs. Les cinq dessins de la page Pas ont passé de 7 à 12 ms à 4 à 6,5 rien qu'avec lui. À faire dès qu'une petite forme revient (un grain non : 10 µs). Une grande forme seule (la grenouille) : non, elle prendrait la place des autres.
5. **Les tableaux** : `brouillon` (`dessins.h`), la feuille commune, le temps d'un trait. Un `static` à soi prend sa place pour toujours, et il en reste peu ; la pile est courte (64 points au plus).
6. **Comparer** (plus bas), puis **mesurer** (`banc/`) : 6 ms par image pour un dessin animé, dix images par seconde. Une ligne coûte une µs par pixel de long ; un vrai angle, une quinzaine de µs de plus ; un grain, 10 µs ; un long trait en tirets, penché ou courbe, quatre fois plus qu'un plein ; `cacher` un rectangle, six fois plus que `vider`. Dix lettres, 0,2 ms ; vider la place du dessin, 0,4. Où passe le temps, fonction par fonction : `outils/profil.sh banc <fiche>`. Au-delà de 6 ms dans le pire cas, appeler `souffler()` entre deux traits : le son reprend la main (rien de ce qu'on trace n'est gardé d'un appel à l'autre).

## Vérifier

Dans `essais/references.mjs`, une planche par état qui compte : au repos, tout au plus haut, tout au plus bas, une valeur tournée, un instant où ça bouge ; et l'état de la page, déjà dans `maquette/reference/`. Pour la musique, remplacer les notes de `musique.js` par celles qu'on donne au C, comme pour l'iris. Puis le même état en C dans l'essai, et :

```c
conforme("iris-repos", &ecran_image[HAUT][0][0], ACCENT_ROSE, "reference/iris-repos.png", 0, 0, 256, 192, MOYEN_DESSIN);
```

Ce que disent les chiffres, et quoi regarder : `essais/LISEZMOI.md`.
