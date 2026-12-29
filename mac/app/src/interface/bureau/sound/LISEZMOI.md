# sound : finir le son d'un bras (S620)

Le lieu SOUND (`../lieux/sound/lieu.ts` ne fait que ranger les zones). De la ligne du bras, un fil se déroule en chaîne : ses étapes, puis ses effets ; celle qu'on choisit vient en grand, ses réglages à droite.

| Fichier          | Quoi                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------- |
| `etapes.ts`      | sans écran : les étapes d'un bras, leurs pages, les réglages de chacune (un `Groupe` de `../panneaux/reglage/`)     |
| `effets.ts`      | sans écran : les vingt-cinq par famille ; `inserer`, `remplacer`, `oter`, `basculer` ; tous les réglages d'un effet |
| `etat.svelte.ts` | `son` : l'étape, la page, ce qu'on choisit ; poser, ranger, ôter                                                    |
| `place.ts`       | où va chaque chose, et le fil                                                                                       |
| `chaine.ts`      | les vignettes sur le fil                                                                                            |
| `choix.ts`       | choisir un effet : une rangée par famille, un nom qu'on tape                                                        |
| `cote.ts`        | à droite : le nom du son, les pages (les fûts d'un kit), les réglages, TURN OFF, SWAP, REMOVE                       |
| `enLigne.ts`     | dans COMPO, sous les réglages du bras : ALL SETTINGS, et une ligne par effet                                        |
| `greffons.ts`    | **le contrat des plugins** (S622) : ce qu'ils ajoutent au choix d'un effet, à la chaîne, au panneau                 |

- **Une étape est un nom** : `osc`, `filtre`, `env`, `lfo` ; `kit`, `fut` ; `boucle` ; `synthe` ; `fx3`, l'effet de l'emplacement 3. La chaîne du modèle a des trous, l'écran n'en montre pas : `pris(p, tranche)` donne les emplacements dans l'ordre. Une étape qui n'existe plus retombe sur celle d'avant.
- **Il y a toujours un réglage choisi** (`phareDe`) : c'est lui que le grand dessin montre, et que MOVED BY et le ruban prennent.
- **Un effet a tous ses réglages** : les quatre de son dessin, puis les autres dans l'ordre du registre. Un réglage ajouté au registre s'y montre seul. Une vitesse calée se tourne par divisions, à sa place ; l'égaliseur a trois pages.
- **Un double clic** rend le réglage tel que le son l'avait quand on l'a pris (`avant`, `../../etabli/sections/sound/garde.svelte.ts`) ; celui d'un effet venu depuis, sa valeur du registre.
- **Ranger** passe par `deplacer_effet` : ce qui visait l'effet (un LFO, un pas) le suit. Le moteur efface le bras 5 ms, à l'entrée de chaque effet : −105 dB au-dessus de 3,5 kHz sous une note tenue. Tiré de plusieurs places d'un coup, rien ne se perd (`moteur/src/effets/LISEZMOI.md`).
- **Ce que l'iPhone laisse de côté** (`LAISSES`, `../../bras/sound/groupes.ts`) l'est ici aussi, sauf les enveloppes : le grain du bruit et du sub, la phase d'un oscillateur, l'ordre des filtres ne se règlent que dans l'ancienne fenêtre.
- **Une image** (`mac/build/bureau-sound-image-*.txt`) : 1,3 ms en lecture, 2,6 en réglant, à 2560 × 1440 comme au plus petit.
