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

Il se déclare d'une ligne dans `dessins.h` : `dessin_t dessin_iris;`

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

## La marche à suivre

1. **Lire le JavaScript et ses usages dans `pages.js`.** Ne porter que ce que le jeu montre : l'iris a perdu son nom, son cartouche et sa cachette, que la page Son ne lui demande jamais. Le dire en tête du fichier.
2. **Trier ce qui se calcule.**
   - *Jamais à l'exécution* : ce qui ne dépend de rien se met dans un `static const`.
   - *Une fois* : ce qui se calcule et ne change pas (la bague de l'iris, le hasard de ses grains), dans un `static` rempli au premier appel.
   - *Une fois par image* : ce qui est commun à plusieurs traits. Les sept lames de l'iris ont le même profil : il est calculé une fois, puis tourné sept fois.
   - *À chaque trait* : le reste, avec le moins de points possible.
3. **Peu de points.** En JavaScript une courbe a un point tous les demi-points ; il en faut un tous les deux ou trois. `arc` choisit seul. Une droite : deux points. Le crayon réunit ce qui est aligné, mais chaque point calculé se paie.
4. **Les tableaux** : `static`, ou petits (64 points au plus) sur la pile, qui est courte. Un dessin n'en appelle jamais un autre au milieu d'un trait.
5. **Comparer** (plus bas), puis **mesurer** (`banc/`) : 6 ms par image pour un dessin animé, dix images par seconde. Une ligne coûte 1,2 µs par pixel de long ; un vrai angle, une vingtaine de µs de plus ; un grain, 11 µs. Au-delà de 6 ms, appeler `dessin_pause` entre deux traits : le crayon ne garde rien en cours d'un appel à l'autre.

## Vérifier

Dans `essais/references.mjs`, une planche par état qui compte : au repos, tout au plus haut, tout au plus bas, une valeur tournée, un instant où ça bouge ; et l'état de la page, déjà dans `maquette/reference/`. Pour la musique, remplacer les notes de `musique.js` par celles qu'on donne au C, comme pour l'iris. Puis le même état en C dans l'essai, et :

```c
conforme("iris-repos", &ecran_image[HAUT][0][0], ACCENT_ROSE, "reference/iris-repos.png", 0, 0, 256, 192, MOYEN_DESSIN);
```

Ce que disent les chiffres, et quoi regarder : `essais/LISEZMOI.md`.

## La pieuvre (`poulpe.h`)

Elle est portée une seule fois, dans `poulpe.c` : un dessin ne la redessine jamais. Seule sa version en trait fin existe (`T.hd`) ; dans le JavaScript, sauter ce qui est sous `T.hd ? … : …` du côté des points.

| En JavaScript | En C |
|---|---|
| `{ x, y, r }`, avec `rot`, `ex`, `ey` | `poulpe_t C = poulpe(x, y, r);` puis `C.rot = TOUR(0.02);` |
| `tete(C)`, `place(C, u, v)` | `poulpe_tete(P, &C)`, `poulpe_place(&C, u, v)` |
| `corps(C, g, d)`, `joindre(…, { k, fort })` | `poulpe_corps(P, &C, g, ng, d, nd)`, `poulpe_joindre(…, k, fort)` |
| `bras(C, 1, { sol, main, coude })` | `bras_t B = bras_vers(sol, main, coude); poulpe_bras(P, &C, 1, &B)` ; sans `main`, `bras_au_sol(sol)` ; sans rien, `bras_pose(&C)` |
| `regard(T, C, 'rire', { du, dv })` | `poulpe_regard(V, &C, RIRE, du, dv)` |
| `yeux(T, C, { og, od, … })` | `poulpe_yeux(V, &C, true, false, …)` |
| `pieuvre(…)`, `nageuse(…)`, `huitBras(…)` | `poulpe_debout`, `poulpe_nageuse`, `poulpe_huit_bras` |
| `mini(T, x, y, { pose: 'pend', r: 3.4 })` | `mini_t M = mini_pose(PEND); M.r = PT(3.4); poulpe_mini(V, x, y, &M)` |
| `temps: pas(t) / 4` | `M.temps = position / 4` |
| `souple(P)`, `onde(P)`, `adoucir(P, 0.7)` | les mêmes, qui écrivent dans un tableau |

Une différence avec le JavaScript : lui adoucit le trait d'un bout à l'autre, le C seulement autour du cou, le seul endroit anguleux. Les bras qu'on lui donne doivent donc déjà être des courbes : `souple` ou `onde`, pas trois points à angle vif. Une ligne anguleuse passe par `adoucir`.

Deux dessins prennent des morceaux du sien (`pieuvre-chut`, `pieuvre-enregistre` écrivent leurs propres bras) : ce qui leur est propre reste dans leur fichier.
