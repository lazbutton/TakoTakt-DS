# L'import d'un projet de la DS : le JSON entre le moteur et l'app

`atelier-moteur --importer fichier.sds` relit un projet de la DS (`projet_relire`, toutes ses versions) et l'écrit en JSON sur sa sortie standard. L'app (`mac/app/src/modele/`) en fait un projet `.atelier`. Ce fichier est le contrat entre les deux : le moteur l'écrit (S01), le modèle le lit (S04).

## La règle

C'est un vidage fidèle de `projet_t` (`source/coeur/projet.h`), sans rien interpréter :

- **Les mêmes noms** que les champs des structures du C. Une structure devient un objet, un tableau un tableau, un `char nom[]` une chaîne, tout le reste un nombre entier.
- **Ne s'écrivent pas** : `magie`, `taille`, et tout champ `reserve…`.
- **Les tableaux sont coupés à leur longueur utile** : `accords` à `nb_accords`, `scenes` à `nb_scenes`, les `pas` d'une piste à sa `longueur`, ceux de la batterie à la sienne, chaque `progressions` à son `nb_progressions`.
- **Un son** (`patch_t`) est le tableau `patch` de ses `NB_PARAMS` valeurs, dans l'ordre des `P_…` de `source/coeur/synthe.h`.
- **La batterie** : `pas` est un tableau par fût (`NB_FUTS`), `son` aussi, `echo` et `modele` un nombre par fût.
- **Les sons du Lab** (version 8) : `samples` nomme celui de chaque piste, `samples2` le second de son nuage, `samples_futs` celui de chaque fût ; `""` : aucun. Un nom est celui d'un fichier `.son`, sans son extension : ni le moteur ni ce vidage ne le lisent, c'est l'app qui le cherche sur la carte. `places` (la place de chaque pas dans un nuage) est coupé comme les `pas`.

- **Les accords de chaque scène** (version 11) : `accords` est la progression A ; `progressions`, les sept autres, B à H, dans l'ordre, vide pour celle qui n'est pas écrite ; `progression` d'une scène, celle qu'elle joue, de 0 (A) à 7 (H). L'app en fait les huit premières suites du morceau, aux mêmes lettres (`accord.*` de rang suite × 16 + place, `morceau.nb_accords_b` à `_h`, `scene.suite`). `scene` : celle où était la DS, d'où repart sa lecture ; l'app en fait la section qu'on montre, d'où repart LOOP (`ecran`, « compose.section »). Un import d'avant n'a pas ces champs : tout joue A, depuis la première scène.

S'y ajoutent, en tête :

- `"format": "takotakt-ds"` ;
- `"version"` : celle du fichier relu (1 à `PROJET_VERSION`) ;
- `"fichier"` : son nom, sans dossier ;
- `"prereglages"` : pour chaque piste, le nom du son d'usine de la DS dont le `patch` est exactement celui-là, ou `null` ;
- `"proches"` : pour chaque piste, le son d'usine le plus proche de son `patch` et ce qui l'en sépare : `{"nom": "Reese", "ecart": 12.87}`. L'écart est la moyenne, sur les 68 réglages, de leur différence en part de leur course (un choix différent, une onde, un filtre, un mode, compte pour toute la course), en % ; 0 : c'est lui, et `prereglages` le nomme aussi ;
- `"atelier"` : les réglages de l'Atelier qui redonnent les mêmes sons (plus bas) ;
- `"avec_sample"` : pour chaque piste, `null`, ou la même chose que sa place dans `atelier.pistes` si elle joue bien le son du Lab qu'elle nomme (plus bas).

Un champ de plus dans `projet_t` (une version de plus du `.sds`) s'ajoute ici de lui-même. Le lecteur ignore un champ qu'il ne connaît pas.

## Sa forme

```json
{
  "format": "takotakt-ds", "version": 9, "fichier": "demo.sds",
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
  "scenes": [ { "nom": "Intro", "cycle": 4, "jouent": 255, "progression": 0 } ],
  "samples": ["ma_prise", "", "", ""], "grains": [ [32 octets], … ], "places": [ [0, 0, …], … ],
  "samples2": ["", "", "", ""], "envers": [0, 0, 0, 0], "samples_futs": ["", "", ""], "etouffe": [0, 0, 0], "echo_grain": [0, 0, 0, 0],
  "progressions": [ [ { "fond": 9, … } ], [], [], [], [], [], [] ], "nb_progressions": [1, 0, 0, 0, 0, 0, 0], "scene": 0,
  "prereglages": ["Flûte", null, null, null],
  "proches": [ {"nom": "Flûte", "ecart": 0}, {"nom": "Reese", "ecart": 12.87}, {"nom": "Chœur", "ecart": 4.04}, {"nom": "Caisse", "ecart": 3.01} ],
  "atelier": { "pistes": [ … ], "retours": [ … ] },
  "avec_sample": [ { "son": { … }, "tranche": { … } }, null, null, null ]
}
```

Les valeurs ci-dessus sont un exemple de forme, pas la démo : le vrai vidage de la démo est `vecteurs/import/demo.json`, écrit par le moteur.

## Le champ `atelier`

Un `.atelier` partiel (`PROJET.md`), que l'app pose par-dessus le projet qu'elle fait du reste : objet dans objet, liste place par place. Il ne porte que ce qui s'écarte des valeurs par défaut du registre, dans l'unité de chaque réglage. Le moteur le calcule (`mac/moteur/src/outils/importer_son.*`) en refaisant le calcul en entiers de la console ; ce qui est mesuré contre elle, et ce qui s'en écarte : `mac/moteur/essais/tels_quels/LISEZMOI.md`.

```json
"atelier": {
  "pistes": [
    { "son": { "reglages": { "osc1.fin": -2.088268, "osc1.onde": 3, "osc1.phase": 1, "filtre1.type": 7, "filtre1.coupure": 3279.981, "env_ampli.attaque": 37.61205,
                             "melange.unisson": 1, "melange.bruit_sorte": 3, "melange.glisse_loi": 1 },
               "fils": [ { "source": "lfo1", "cible": "osc1.fin", "reglages": { "fil.quantite": 0.5859375, "fil.sens": 1 } } ] },
      "tranche": { "tranche.volume": -23.81306, "tranche.envoi_echo": 31.25, "tranche.envois_avant": 1 } },
    … quatre pistes, puis la batterie :
    { "futs": [ { "reglages": { "fut_corps.accord": 51.71647, "fut_corps.chute": 29.62435, "fut_couleur.volume": 94.74866, "fut_couleur.echo": 25 } }, {…}, {…} ],
      "tranche": { "tranche.volume": -1.938 } }
  ],
  "retours": [ { "effets": [ { "sorte": "echo", "reglages": { "echo.temps_pas": 3, "echo.retour": 35.15625, "echo.coupe_haut": 5579.21, "echo.melange": 100 } } ],
                 "tranche": { "tranche.volume": -5.242239 } } ]
}
```

- **Une piste** : `son.reglages` (les oscillateurs, le mélange, le filtre de type DS, les enveloppes, le LFO, l'ampli), `son.fils` (ce que mène le LFO : hauteur, coupure, largeur, volume ; ce que mène `env_mod` : hauteur ou indice de FM), `tranche` (le volume, le pano, l'envoi vers l'écho). Sur la DS une seule enveloppe mène la coupure et les oscillateurs (`P_ENV_MOD`) ; ici `env_filtre` et `env_mod` ont les mêmes réglages, à un bloc de la console près. Un projet à un seul instrument (`solo`) donne à ses quatre pistes le son de la première.
- **Le volume d'une tranche** porte celui du son (`P_VOLUME`) **et celui du projet** (`volume`) : le général de l'Atelier reçoit aussi le son de la console, déjà à son volume, et reste donc à 0 dB.
- **Un son de la DS se reconnaît à trois choix** (S35), écrits pour chaque piste : `melange.unisson` 1 (« Voix » : chaque voix d'un unisson a son sous-oscillateur, son bruit, sa saturation et son filtre, comme sur la console), `melange.bruit_sorte` 3 (« DS » : le bruit s'arrête à 16,4 kHz), `melange.glisse_loi` 1 (« Expo » : la glisse de la console).
- **L'envoi vers l'écho part avant le pano** (`tranche.envois_avant` 1, S46), comme sur la console, pour les quatre pistes. Quand l'unisson est étalé, `tranche.envoi_echo` est plus haut que `P_ECHO` : la console envoie chaque voix entière, une tranche leur mélange déjà étalé.
- **La batterie** : ses trois fûts sont rejoués tels quels (`fut.modele`, `fut.ds_*` : l'app les pose déjà). S'y ajoutent le volume de sa tranche (celui du kit, au carré, et celui du projet), l'envoi de chaque fût vers l'écho, et **les couches qui refont son son** (`fut_corps.*`, `fut_claque.*`, `fut_bruit.*`, `fut_couleur.*` : S35). Tant que `fut.couches` reste à 0, ces couches attendent : le son tel quel ne passe ni par leur saturation, ni par leurs aigus, ni par leur volume. À 1, un seul bouton, elles le remplacent au même niveau.
- **Rien sur le général** : son coupe-continu (`general.continu`, le passe-haut à 5 Hz de la sortie de la console, S35) reste coupé. La console a déjà le sien. C'est l'app qui l'allume, dès qu'une piste est du côté Atelier (`app/src/modele/continu.ts`), donc d'office sur un morceau repris depuis S217 ; « DS original » le coupe, et la console joue alors le morceau comme elle le rend.
- **Le retour Écho** : l'effet `echo` dans son premier emplacement, réglé comme l'écho de la DS, et le volume du retour (`echo_niveau`).
- **Le côté n'y est pas** (`piste.cote`), et l'app ne l'écrit pas non plus (S217) : un morceau repris a ses cinq pistes à l'Atelier. La console les rejoue sur demande, par « DS original » du menu du morceau (`aLaConsole`, dans `app/src/modele/continu.ts`), sans rien écrire.
- **`osc.fin` vaut −2,09 centièmes** au moins : la console joue de tant sous le diapason (elle calcule ses notes pour 32 768 Hz et sort son son à 32 728,5).

## Le champ `avec_sample`

Sur la DS, un sample prend la place des deux oscillateurs, et quelques réglages changent alors de sens : `P_DEMITONS` et `P_DESACCORD` le transposent, `P_MIX` dit seulement d'où part la note (à fond : de la boucle), le mode ne compte plus, et l'enveloppe de modulation ne mène la hauteur qu'en Mix et en Anneau. Le moteur écrit donc deux traductions : `atelier.pistes` pour les oscillateurs, `avec_sample` pour le sample. L'app prend la seconde quand elle a trouvé le fichier et que la voix sait le lire, la première sinon.

Il n'a pas l'écart de −2,09 centièmes des oscillateurs : la DS relit un sample à sa hauteur exacte. (Le sous-oscillateur, lui, l'a sur la DS et pas ici.)

Son bloc `grains` devient les réglages `nuage.*` (S751, `importer_nuage` dans `importer_son.cpp`) : la taille est 5·100^(v/127) ms, la densité 100^(v/127) par seconde, la vitesse (v − 100)·2 %, les places et les écarts v/127 ; la fenêtre va dans `sample.debut` et `sample.fin`. Ses poussées deviennent des fils : le LFO et l'enveloppe du filtre vers `nuage.place`, le LFO vers `nuage.taille`, la vélocité vers `nuage.place` ; gelé, la place ne suit plus que la vélocité. `versDs` fait le chemin inverse (`nuage_du_son`, `vers_ds.cpp`) : les octets reviennent tels quels.

## Un son du Lab seul

Le même import, donné un `.son` au lieu d'un `.sds` (il commence par « TSON ») : l'app de l'iPhone porte le Lab, et prend ses sons un à un.

```
{ "format": "takotakt-lab", "nom": "Ma prise", "sample": 1, "grains": 0, "table": 0,
  "atelier": { "son": { "reglages": { … }, "fils": [ … ] }, "tranche": { … } } }
```

- **`atelier`** a la forme d'une piste du champ du même nom : celle d'`avec_sample` si le fichier porte un sample. Ses `P_DEMITONS`, `P_DESACCORD` et `P_MIX` sont alors remis au neutre, comme le fait TakoTakt DS : le Lab ne les écoute pas.
- **Les échantillons n'y sont pas** : l'app a le fichier, et le donne tel quel au moteur (`son_lab`).
- **`grains`, `table`** : son fichier a un nuage (« GRAI », lu par grains), il est fait de cycles (« TABL »). `atelier` porte alors les réglages `nuage.*` qui le lisent comme la DS.

## En cas d'erreur

Un fichier que `projet_relire` refuse : rien sur la sortie standard, une ligne sur la sortie d'erreur, et un code de sortie différent de zéro.
