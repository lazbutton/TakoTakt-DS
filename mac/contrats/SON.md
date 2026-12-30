# Un son de la sonothèque

Un fichier par son : `mac/sons/<famille>/<nom>.json` pour les sons d'usine, le même fichier pour « Mes sons ». Son identifiant est son chemin sans l'extension : `nappes/choeur`. L'app le lit et l'écrit par `mac/app/src/modele/sons.ts` ; le moteur (`mac/moteur/src/outils/son.*`) aussi, pour fabriquer et mesurer sans l'app. Les deux écrivent les mêmes octets.

```
{
  "format": "takotakt-son", "version": 1,
  "nom": "Chœur",
  "famille": "nappes",
  "caracteres": ["doux", "large"],
  "description": "voix, large",                 // deux mots pour la liste
  "auteur": "TakoTakt",
  "note": 60,                                   // là où il est à sa place : on l'écoute et on le mesure là
  "ds": "Chœur",                                // le son de la DS dont il vient, s'il en vient
  "pousse_de": "nappes/choeur",                 // le son dont il est la version poussée, si c'en est une
  "son": { "reglages": { … }, "fils": [ … ], "dessins": { … }, "macros": [ … ] },
  "futs": [ { "reglages": { … } }, … ],         // un kit : ses fûts, à la place d'un instrument ; un fût peut y porter
                                                // un « echantillon » (PROJET.md, « Un sample »)
  "effets": [ { "sorte": "exciteur", "reglages": { … } }, … ],
  "tranche": { "tranche.envoi_echo": 39.0625 }
}
```

## Les règles

- **Celles de `PROJET.md` valent ici** : des réglages par identifiant, dans leur unité ; seul ce qui s'écarte de la valeur par défaut ; ce que cette version ne connaît pas se garde et se réécrit ; une clé vide ne s'écrit pas ; le même son donne les mêmes octets.
- **`son`** a la forme du son d'une piste d'un projet (`lireSon`, sans `nom` ni `origine`) : c'est ce qu'attend `poser_son`. **`futs`** est ce qu'il attend pour la batterie ; un son est un kit s'il en a.
- **`son.sample`** : le son du Lab que joue une piste reprise de la DS (`PROJET.md`, « Un son du Lab »), avec ses `octets` : un son gardé l'emporte en entier.
- **`effets`** : la chaîne qui fait partie du son, dans les huit emplacements de la piste, dans l'ordre. Charger un son remplace la chaîne de la piste, vide comprise (et les verrous des pas qui visaient l'ancienne s'en vont).
- **`tranche`** : ses envois, vers l'écho et vers la réverbe, rien d'autre. **Le volume, le pano, le muet sont au mixage** : charger un son n'y touche pas. Son niveau est dans le son.
- **`famille`** : `nappes`, `basses`, `claviers`, `solos`, `cloches`, `percussions`, `bruitages`, `textures`, `voix`, `kits`. **`caracteres`** : `doux`, `sombre`, `brillant`, `large`, `sale`, `metal`, `bois`, `souffle`. On n'ajoute qu'à la fin de ces listes (`sons.ts` et `son.h`, les deux ; un essai les compare par les fichiers).
- **Huit macros nommées.** Dans un son d'usine (`mac/sons/`), ce sont les huit d'`app/src/modele/huit.ts` (`HUIT_D_UN_INSTRUMENT`, ou `HUIT_D_UN_KIT` pour un kit), dans cet ordre : `huit_chaque_son_les_porte_dans_l_ordre` les lit tous. Un son à soi les nomme comme il veut. À sa valeur de repos, une macro ne change rien : à 0, elle ajoute ; à 50, avec un `fil.decalage` de −50, elle va des deux côtés.
- **L'intensité est la même pour tous** : −23 LUFS à ±1, sur la phrase, le fader à 0 dB, la vraie crête sous 0 dB. Cinq pistes à −23 en font −16 : ce que mesure la démo de la DS.

## Un son chargé dans un projet

`chargerSon` en fait une opération (un seul geste à annuler). Le projet garde dans `son.nom` le nom du son et dans `son.origine` son identifiant (`nappes/choeur`), pour retrouver d'où il vient. Il garde le son entier, pas un renvoi : un son d'usine qui change ne change pas les projets.

## L'index

`mac/sons/index.json`, refait par le moteur : la fiche de chaque son, sans ses réglages, et ce qu'on en a mesuré.

- `empreinte` : celle des octets du fichier (FNV-1a, 64 bits). Un essai la refait : un fichier changé sans refaire l'index échoue.
- `mesures` : `attaque` (ms, jusqu'à 70 % de son plus fort), `duree` (ms, jusqu'à 30 dB sous son plus fort, la note tenue une seconde), `brillance` (Hz, le centre de son spectre), `largeur` (% de côté dans la puissance : 0, mono), `intensite` (LUFS), `crete` (la vraie crête, dB). L'attaque et la durée d'un kit sont celles de son fût du milieu, chacun frappé seul : celles de sa phrase le mettraient parmi les nappes sur la carte.
- `forme` : le volume de la note en 44 colonnes de 50 ms, de 0 à 100.
- Un son poussé est dans l'index comme les autres, avec `pousse_de`.

## Une version de plus

**La version 2** (S731) n'est écrite que par un son qui porte un long sample (`PROJET.md`, « Un long sample ») ; les autres restent à la 1, à l'octet près, et rien n'est à traduire de l'une à l'autre. Aucun son d'usine n'en porte.

Un réglage, un effet, une clé de plus, un caractère ou une famille ne changent pas la version. Une clé qui change de sens ou de place, si :

1. Monter `VERSION_SON` (`sons.ts`, et `son.h`) et mettre dans `MIGRATIONS_SON`, sous le numéro de l'ancienne, ce qui fait d'un fichier de l'ancienne un fichier de la nouvelle. Un son d'avant se relit donc toujours, et s'enregistre dans la nouvelle.
2. Refaire les sons d'usine (`mac/sons/LISEZMOI.md`) : le moteur ne lit que la version en cours.
3. Garder un fichier de l'ancienne dans `vecteurs/sons/` : un essai le relit.

Un son d'une version plus récente que l'app est refusé, et l'erreur le dit.
