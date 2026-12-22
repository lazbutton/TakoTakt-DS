# lien : la prise du moteur et le protocole de son côté

- `serveur.*` : la prise Unix, le secret, le bonjour, l'arrêt quand l'entrée standard se ferme. Il n'attend jamais l'app : ce qu'elle ne lit pas reste dans une file ; la position et les niveaux se jettent plutôt que de s'y ajouter.
- `moteur.*` : ce que le moteur fait de chaque message (`recu`), et ce qu'il dit de lui-même (`dire`). **Apprendre un message au moteur, c'est l'ajouter à `recu`** ; le reste répond `ignore`.
- `export.*` : l'export, dans un autre processus (`--rendre`) : la musique continue, et le fichier est celui de `--rendre`.

## Ce que fait chaque message, par la console DS

| Message | Ce qu'il fait |
|---|---|
| `projet_debut` … `projet_fin` | Un projet entier. Rien ne change avant la fin ; alors la console charge son `ds_projet` (vide s'il n'en a pas), puis prend les réglages ci-dessous, **partis de leurs valeurs par défaut** : une piste coupée dans le `.sds` et pas dans le projet s'entend. Répond `position` (au début, à l'arrêt) |
| `ds_projet` seul | Charge ce projet, tel que la DS le joue (l'écoute d'Importer), et arrête la lecture. Répond `position`, ou `erreur` 3 et rien ne change |
| `transport` | Lit depuis cette mesure (déjà en lecture : repart de là), ou arrête |
| `scene` | Attend selon le départ du projet, ou `morceau.depart` |
| `note`, `frappe`, `tout_relacher` | Le clavier et les pads. La DS a trois fûts : les autres ne font rien |
| `reglage`, `reglages` | `tranche.muet` et `tranche.solo` (tranches 0 à 4), `morceau.tempo`, `morceau.swing`, `morceau.depart`, et `fut_jeu.muet` (rangs 0 à 2). Les autres sont vérifiés, puis attendent S06 |
| `sorties_lire`, `sortie` | Répondent `sorties`. Une sortie qui ne s'ouvre pas : `erreur` 4, et celle d'avant reste |
| `exporter` | Le projet tel qu'on l'entend (coupures, écoute seule, tempo). `mesures` 0 : un tour. `frequence` 0 : 48 000. Un seul à la fois |

Ce qu'il dit, trente fois par seconde au plus, et seulement s'il y a du neuf : au repos il se tait. `position`, `niveaux` et `voix` sont ceux de ce qu'on **entend**, le retard de la carte compris.

- `position` : à l'arrêt, elle garde l'endroit où la lecture s'est arrêtée.
- `niveaux` : tranches 0 à 4 (les pistes, sans leur écho), 5 (le retour d'écho), 7 (le général) ; les trois fûts. L'intensité et la vraie crête valent −200 (S19). Un sinus au plus fort fait 0 dB de crête et −3 dB en RMS.
- `voix` : le total est celui des voix du synthé, sur 32 ; le cinquième nombre est celui des fûts qui sonnent, hors du total.
- `charge` : deux fois par seconde, tant que ça joue.

La carte s'ouvre au premier son demandé et se ferme après une minute de repos : ouverte, elle empêcherait le Mac de dormir.
