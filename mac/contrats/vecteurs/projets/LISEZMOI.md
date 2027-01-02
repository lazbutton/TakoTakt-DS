# projets : des projets `.atelier` écrits d'avance

Chaque version du format garde ici ses fichiers, que toutes les suivantes doivent relire (`app/src/modele/lire.test.ts`). Un fichier d'une version passée ne se modifie plus.

- `v1_neuf.atelier` : un projet neuf.
- `v1_plein.atelier` : un peu de tout, et des choses qu'aucune version ne connaît (un effet, un réglage, une source, des clés), à garder telles quelles.
- `v1_importe.atelier` : l'import de `import_a_la_main.json`. Son `.sds` n'est qu'un en-tête.
- `v2_neuf.atelier`, `v2_plein.atelier`, `v2_importe.atelier` : les trois mêmes en version 2, à l'octet près ce qu'en fait la migration.
- `v2_trois.atelier` : trois pistes, sans batterie, dont l'ordre des places n'est pas celui des tranches ; un nom et une teinte à soi.
- `v2_huit.atelier` : huit pistes, la batterie à la première place ; une piste dupliquée, un fil, un effet, un verrou et deux scènes qui coupent, aux tranches 8, 9 et 10.
- `v3_deux_kits.atelier` (S116) : la batterie, deux kits de plus (aux tranches 8 et 1) et un instrument ; un fût coupé, un fil vers un fût, des verrous sur une frappe, une scène qui coupe un kit et un fût de la batterie. Un projet sans kit de plus s'écrit toujours en version 2 : les fichiers `v2_…` n'ont donc pas de pareil en version 3.
- `v4_plugins.atelier` (S223) : un plugin avec son état après un autre effet, sur une piste, qu'un fil et un verrou visent ; un autre sans état, et une clé inconnue, sur un retour ; un troisième, éteint, au général. Sans plugin, un projet garde sa version d'avant.
- `v4_boutons.atelier` (S640) : un plugin dont la première place tient un bouton, qu'un fil et un verrou mènent, et la quatrième un bouton qu'il n'a pas ; un autre, qui manque, dont la huitième tient le sien à 0.
- `v5_samples.atelier` (S305) : une batterie dont deux fûts portent un sample, l'un mono à 48 kHz, l'autre stéréo à 44,1. Sans sample, un projet garde sa version d'avant. L'essai `futs-sample` l'écrit et le relit.
- `v6_samples.atelier` : l'import de `../import/samples.json` avec `essai.son` : une piste qui le lit depuis sa boucle, une autre transposé un sens sur deux, une qui le lit par grains (jouée ici depuis S751), une dont le sample manque, et un fût qui le joue. L'essai `samples-ds` le refait et compare.
- `v7_synthe.atelier` (S641) : une basse jouée par un synthé en plugin, dont deux places tiennent un bouton, l'une verrouillée par un pas, l'autre menée par un fil ; un arpège devenu un kit, qui a laissé le sien dans ses `gardes`. L'essai `synthe` le relit. Sans synthé, un projet garde sa version d'avant.
- `v8_imprime.atelier` (S642) : la même basse, avec son impression : une boucle d'une mesure à 240, de l'AAC, rendue par `atelier-moteur --imprimer`. L'essai `imprimer` la relit, et la trouve à jour.
- `v9_seize.atelier` (S730) : seize scènes, chacune son tempo, sa lettre de A à H et ce qu'elle retient de la basse et de la batterie ; une basse et un kick de cent vingt-huit pas. L'essai `huit-lettres` le relit, `seize-moteur` le joue. Sans rien de tout cela, un projet garde sa version d'avant.
- `v9_long.atelier` (S731) : deux longs samples rangés en AAC, une boucle de quatre secondes sur une mélodie et cinq secondes sur un kick. L'essai `serre` le relit, et le vrai moteur le joue contre l'original.
- `v10_suites.atelier` (S823) : quatre sections, chacune sa suite d'accords, de longueurs différentes, et qui repartent de leur premier pas. L'essai `compose-suites` le refait et compare. Sans suite à part ni sections qui repartent, un projet garde sa version d'avant.
- `v10_seize_motifs.atelier` (S831) : seize sections, huit bras, et à chacun, dans chacune, un motif de deux mesures à lui (des croches : une lettre, de A à P, par section). L'essai `seize-lettres` le refait et compare, `compose-motifs-moteur` le joue.
- `import_a_la_main.json` : un import de la DS écrit à la main d'après `IMPORT.md`. Les vrais, écrits par le moteur, sont dans `../import/`.
