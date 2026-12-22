# L'import d'un projet de la DS : le JSON entre le moteur et l'app

`atelier-moteur --importer fichier.sds` relit un projet de la DS (`projet_relire`, toutes ses versions) et l'écrit en JSON sur sa sortie standard. L'app (`mac/app/src/modele/`) en fait un projet `.atelier`. Ce fichier est le contrat entre les deux : le moteur l'écrit (S01), le modèle le lit (S04).

## La règle

C'est un vidage fidèle de `projet_t` (`source/coeur/projet.h`), sans rien interpréter :

- **Les mêmes noms** que les champs des structures du C. Une structure devient un objet, un tableau un tableau, un `char nom[]` une chaîne, tout le reste un nombre entier.
- **Ne s'écrivent pas** : `magie`, `taille`, et tout champ `reserve…`.
- **Les tableaux sont coupés à leur longueur utile** : `accords` à `nb_accords`, `scenes` à `nb_scenes`, les `pas` d'une piste à sa `longueur`, ceux de la batterie à la sienne.
- **Un son** (`patch_t`) est le tableau `patch` de ses `NB_PARAMS` valeurs, dans l'ordre des `P_…` de `source/coeur/synthe.h`.
- **La batterie** : `pas` est un tableau par fût (`NB_FUTS`), `son` aussi, `echo` et `modele` un nombre par fût.

S'y ajoutent, en tête :

- `"format": "takotakt-ds"` ;
- `"version"` : celle du fichier relu (1 à `PROJET_VERSION`) ;
- `"fichier"` : son nom, sans dossier ;
- `"prereglages"` : pour chaque piste, le nom du son d'usine de la DS dont le `patch` est exactement celui-là, ou `null` ;
- `"atelier"` : un objet vide pour l'instant. S14 y mettra, par piste, les réglages de l'Atelier qui redonnent le même son.

Un champ de plus dans `projet_t` (une version de plus du `.sds`) s'ajoute ici de lui-même. Le lecteur ignore un champ qu'il ne connaît pas.

## Sa forme

```json
{
  "format": "takotakt-ds", "version": 7, "fichier": "demo.sds",
  "nom": "Démo", "tempo": 124, "swing": 51, "tonique": 11, "mode": 0, "nb_accords": 3,
  "horloge": 0, "envoi_horloge": 0, "echo_temps": 6, "echo_retour": 50, "echo_niveau": 40,
  "volume": 100, "septiemes": 1, "solo": 0,
  "accords": [ { "fond": 11, "qualite": 3, "renv": 0, "voicing": 0, "octave": 0, "duree": 8 } ],
  "pistes": [
    { "pas": [ { "on": 1, "val": 0, "vel": 100, "duree": 1, "prob": 100 } ],
      "longueur": 16, "canal": 0, "sortie": 1, "octave": 0, "muet": 0, "mode": 0, "etendue": 1,
      "patch": [3, 1, 36, 50] }
  ],
  "batterie": {
    "pas": [ [ { "on": 1, "val": 0, "vel": 100, "duree": 1, "prob": 100 } ], [], [] ],
    "longueur": 16, "canal": 9, "sortie": 1, "muet": 0,
    "son": [ [64, 64, 64, 100], [64, 64, 64, 100], [64, 64, 64, 100] ],
    "echo": [0, 0, 0], "modele": [0, 1, 2], "muets": 0, "volume": 100, "envoi": 0
  },
  "nb_scenes": 1, "depart": 0,
  "scenes": [ { "nom": "Intro", "cycle": 4, "jouent": 255 } ],
  "prereglages": ["Flûte", null, null, null],
  "atelier": {}
}
```

Les valeurs ci-dessus sont un exemple de forme, pas la démo : le vrai vidage de la démo est `vecteurs/import/demo.json`, écrit par le moteur.

## En cas d'erreur

Un fichier que `projet_relire` refuse : rien sur la sortie standard, une ligne sur la sortie d'erreur, et un code de sortie différent de zéro.
