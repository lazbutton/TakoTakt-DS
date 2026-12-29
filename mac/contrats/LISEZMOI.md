# contrats : ce contre quoi le moteur et l'app sont codés

Trois contrats, écrits une fois ici ; le C++ et le TypeScript en sont **fabriqués** (`generer.py`), jamais écrits à la main des deux côtés.

| Fichier | Quoi |
|---|---|
| `reglages/*.json`, `reglages/effets/*.json` | le registre des réglages : un fichier par module |
| `adresses.json` | où vit un réglage : les tranches, les portées, les sources de modulation, la grille |
| `messages.json` | le protocole entre l'app et le moteur |
| `vecteurs/` | des valeurs et des trames écrites d'avance, que `generer.py`, le C++ et le TypeScript lisent et écrivent pareil |
| `figes/` | ce qui est figé : chaque identifiant, son code, son genre, son unité ; chaque message, ses champs |
| `DOSSIER.md` | le dossier d'iCloud Drive que le Mac, l'iPhone et l'iPad partagent : sa forme, et ce qui se passe quand deux appareils changent le même morceau |
| `PROJET.md` | les grandes lignes du fichier `.atelier` |
| `VERS-DS.md` | un morceau écrit pour la DS : ce que l'app demande au moteur, ce qu'il répond (l'import à l'envers) |
| `generer.py` | vérifie tout, fabrique `mac/moteur/gen/` et `mac/app/src/gen/` (non suivis par git) |
| `essais.py` | les essais du générateur : chaque faute est refusée |

`make -C mac contrats` vérifie et fabrique ; `make -C mac figer` note ce qui est nouveau.

## Un réglage

```json
{"n": 2, "id": "coupure", "nom": "Cutoff", "genre": "continu", "unite": "Hz", "min": 20, "max": 20000,
 "defaut": 20000, "courbe": "exp", "ecriture": "frequence", "se_module": true, "se_verrouille": true}
```

- **Son identifiant** est `préfixe.id` : `filtre1.coupure`. C'est lui qu'on écrit dans le code (`reglage('filtre1.coupure')`, `reg::id::filtre1_coupure`) et dans un projet. **Son code** (celui du module × 256 + `n`) voyage dans le protocole.
- **Il ne change jamais de sens et ne disparaît jamais.** `generer.py` refuse un identifiant figé qui a disparu, changé de code, de genre, d'unité, ou perdu des choix. Un réglage de trop reste, avec `"retire": true`. Un `n` ne se réutilise pas.
- Un module à plusieurs exemplaires (`osc1`, `osc2`, `osc3`) s'écrit une fois, avec ses `instances` ; `defauts` donne une valeur par défaut propre à l'une.
- `genre` : `continu`, `entier`, `choix` (la valeur est le rang du choix ; on n'ajoute qu'à la fin) ou `bascule` (0 ou 1).
- **Sa valeur est dans son unité** (Hz, ms, dB, %, demi-tons…), partout : dans un projet, dans le protocole, dans le moteur. `courbe` dit seulement où elle tombe sur la jauge, de 0 à 1 : `lin`, `exp` (avec un `plancher` si le minimum est 0 : la jauge part du plancher, et vaut 0 tout en bas), `puis` (avec `exposant`), `points` (des paires place, valeur).
- `ecriture` : comment elle s'écrit. `nombre` (par défaut : deux chiffres sous 1, un sous 10, aucun au-delà, ou `decimales`), `frequence` (Hz puis kHz), `duree` (ms puis s), `pano` (L 12, 0, R 30), `note` (C3 = 60, comme la DS), `fraction` (6/16, avec `diviseur`), `fois` (×3), `etapes` (A–E, avec `etapes`). `signe` met un + ; `texte_min` remplace le minimum (« Off », « −∞ »), `texte_max` le maximum (« Off » : un coupe-haut à 20 kHz) ; `centre` dit d'où part la jauge.
- **L'écran parle anglais** : `nom`, `nom_long`, `note`, `choix`, `etapes`, `texte_min` et `texte_max` se disent en anglais, les nombres prennent le point. `unite` reste celle du contrat (elle est figée) ; le code fabriqué écrit `st` pour `dt`, `voices` pour `voix`, `bars` pour `mesures`, `beats` pour `temps`, `steps` pour `pas`, au singulier quand un entier vaut 1 (`UNITES_ECRITES` de `generer.py`). `app/essais/unitaires/registre-anglais.test.ts` refuse une lettre accentuée ou une virgule décimale dans ce que le registre fait lire.
- `se_module` : un fil de modulation ou une macro peut le viser. `se_verrouille` : un pas peut le verrouiller. `se_lisse` : il glisse vers sa valeur (vrai pour tout réglage continu, sauf mention).
- `synchro: ["synchro", "division"]` : la bascule et le réglage qui le remplacent quand il se cale sur le tempo.
- `note` : ce qu'il faut savoir du réglage. Elle est dans le TypeScript (`reglage(id).note`). Commencée par « No effect », elle dit que le moteur ne le suit pas encore : sa cellule se grise et la montre. L'écrire pour l'utilisateur, donc, sans chemin de fichier.
- `ds` : le réglage de la DS qu'il continue (`P_COUPURE`), pour l'import (S14).
- La **façade** d'un module (ses huit cellules) : ses huit premiers réglages, ou `facade` (avec `pages` pour l'Égaliseur, dont la première cellule choisit la bande).

- `famille` : celle d'un effet, sous laquelle la liste des effets le range. Un module de portée `effet` qui n'en a pas n'y paraît pas : `emplacement`, et `plugin` (S203), qui se pose en choisissant un plugin. Ses huit `bouton` (S640) ne disent rien d'eux-mêmes : leur nom, leur unité, leurs crans sont ceux du bouton que tient leur place (`PROJET.md`, « Ses boutons »).

Le code fabriqué donne, des deux côtés et pareil : `borner`, `de_norme` / `deNorme`, `vers_norme` / `versNorme`, `ecrire` (« 3.3 » et « kHz »), `adresse_valide`.

## Ajouter ou changer un réglage

1. Écris-le dans le fichier de son module (un `n` jamais pris, à la fin).
2. `make -C mac figer`, puis committe `figes/` avec ton fichier.
3. Un vecteur dans `vecteurs/valeurs.json` si son écriture est nouvelle.

Chaque session ne touche que les fichiers de ses modules (et leurs `figes/`) : deux sessions ne s'y croisent pas.

## Une adresse

`(tranche, rang, identifiant)`. La portée du module dit quelles tranches et ce que compte le rang (`adresses.json`) : `son` (l'instrument d'une piste : 0 à 3, 8, 9 et 10), `fut` (un fût d'un kit, sur toute piste ; rang : le fût), `effet` (toute tranche ; rang : l'emplacement ; et le 8, au seul module `plugin`, le synthé d'une piste d'instrument : `au_dela`), `pas` (rang : le pas), `frappe` (rang : fût × 64 + pas), `fil` (rang : sa place dans la table des fils), `macro`, `tranche`, `morceau` (tranche 255)…

**Les huit pistes** (S102) sont les tranches de sorte `piste` : 0 à 4, puis 8, 9 et 10, posées à la fin pour qu'aucune adresse ne bouge. Entre les deux, 5 et 6 sont les retours, 7 le général : « la tranche est plus petite que le nombre de pistes » ne dit donc plus qu'elle en est une. Les parcourir : `TRANCHES.filter((t) => t.sorte === 'piste')`. `NOMBRES.pistes_ds` (5) : celles d'un projet de la DS, les tranches 0 à 4. Leur teinte et leur nom, ici, ne sont que ceux d'un départ : le projet dit les siens.

**Un instrument ou un kit** (S116) : une même tranche de piste a les adresses des deux (la batterie, à la tranche 4, celles d'un kit seulement). `piste.sorte` dit lequel joue ; les réglages de l'autre se prennent sans erreur, et attendent. Le dessin entier, et ce qu'un kit porte : `PROJET.md`, « Un kit ».

## Le protocole

Une trame : sa longueur (u32), le code du message (u16), ses champs dans l'ordre ; petit-boutiste. Un code inconnu se saute et se note (`ignore`) ; un réglage inconnu aussi : jamais une erreur. Un message qui change prend un nouveau code ; un message nouveau s'ajoute, se fige (`make -C mac figer`) et prend une trame dans `vecteurs/trames.json`.
