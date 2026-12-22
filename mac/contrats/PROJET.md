# Le projet `.atelier` : les grandes lignes

Le fichier d'un projet de TakoTakt Atelier. S04 l'écrit en entier (`mac/app/src/modele/`), avec sa validation et ses migrations ; ce qui suit est ce que les contrats fixent déjà.

- **Un JSON versionné**, en UTF-8. `"format": "takotakt-atelier"`, `"version": 1`. Une version de plus à chaque changement du format, et un essai relit chaque ancienne (`vecteurs/projets/`).
- **C'est l'app qui le tient.** Elle l'ouvre, l'enregistre, l'annule. Le moteur ne lit jamais de JSON : `compiler` (S04) traduit un projet, ou une opération, en messages du protocole (`messages.json`).
- **Les réglages par identifiant** : `"filtre1.coupure": 3300`. La clé est l'identifiant du registre (`reglages/`), la valeur est dans l'unité du réglage. Jamais de code numérique dans le fichier : les codes ne servent qu'au protocole.
- **Seul ce qui s'écarte de la valeur par défaut s'écrit.** Un réglage absent vaut sa valeur par défaut du registre ; `projet_debut` remet le moteur à ces valeurs, puis seuls les écarts partent.
- **Un identifiant inconnu se garde** (un projet d'une version plus neuve, un réglage retiré) : relu, réécrit tel quel, jamais envoyé au moteur.
- **Ce que le moteur ne lit pas reste dans le fichier** : les noms (projet, scènes, macros, sons), l'origine d'un son, l'état de l'écran.

## Sa forme

```
{
  "format": "takotakt-atelier", "version": 1,
  "nom": "Démo",
  "origine": { "ds": "demo.sds" },            // s'il vient de la DS : le .sds est gardé (ds_projet), pour le bouton DS / Atelier
  "morceau": { "reglages": { "morceau.tempo": 124 },
               "accords": [ { "accord.fondamentale": 11, "accord.qualite": 3, "accord.duree": 8 }, … ],
               "scenes":  [ { "nom": "Intro", "reglages": { "scene.cycle": 4, "scene.melodie": 0 } }, … ] },
  "pistes": [                                  // cinq : Accords, Basse, Arpège, Mélodie, Batterie (tranches 0 à 4)
    { "son": { "nom": "Flûte", "reglages": { "osc1.onde": 3, "filtre1.coupure": 3300 },
               "fils": [ { "source": "lfo2", "cible": "filtre1.coupure", "reglages": { "fil.quantite": 38 } } ],
               "dessins": { "lfo2": [ [0, 1, 0], [0.19, 0, 0] ] },
               "macros": [ { "nom": "Souffle", "valeur": 42 }, … ] },
      "motif": { "motif.longueur": 16 },
      "pas": [ { "pas.actif": 1, "pas.note": 59, "verrous": { "filtre1.coupure": 1900 } }, … ],
      "effets": [ { "sorte": "saturation", "reglages": { "saturation.gain": 12 } }, null, … ],   // huit emplacements
      "tranche": { "tranche.volume": -3.5, "tranche.envoi_echo": 31 } },
    …
    { "futs": [ { "reglages": { "fut.modele": 0, "fut_corps.accord": 52 }, "frappes": [ … ] }, … ],   // la Batterie : huit fûts
      "effets": [ … ], "tranche": { … } }
  ],
  "retours": [ { "effets": [ { "sorte": "echo", … } ], "tranche": { … } }, { … } ],   // Écho, Réverbe (tranches 5 et 6)
  "general": { "effets": [ … ], "tranche": { … }, "reglages": { "general.plafond": -0.3 } }   // tranche 7
}
```

## D'un projet à des messages

| Dans le fichier | Message |
|---|---|
| un réglage | `reglage` (tranche, rang, code, valeur), ou `reglages` pour plusieurs |
| l'effet d'un emplacement | `effet` (sorte : le code de son module), puis ses réglages au rang de l'emplacement |
| un fil | `fil` (sa place dans la table, sa source, le réglage visé), puis `fil.*` au rang de sa place |
| le dessin d'un LFO | `lfo_dessin` |
| un verrou d'un pas | `verrou` |
| le `.sds` d'origine | `ds_projet` |

Un projet entier part entre `projet_debut` et `projet_fin`. Les adresses (tranche, rang) : `adresses.json`.
