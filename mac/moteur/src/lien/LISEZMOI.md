# lien : la prise du moteur et le protocole de son côté

- `serveur.*` : la prise Unix, le secret, le bonjour, l'arrêt quand l'entrée standard se ferme. Il n'attend jamais l'app : ce qu'elle ne lit pas reste dans une file ; la position et les niveaux se jettent plutôt que de s'y ajouter.
- `moteur.*` : ce que le moteur fait de chaque message (`recu`), et ce qu'il dit de lui-même (`dire`). **Apprendre un message au moteur, c'est l'ajouter à `recu`** ; le reste répond `ignore`.
- `export.*` : l'export, dans un autre processus (`--rendre`) : la musique continue, et le fichier est celui de `--rendre`.

## Ce que fait chaque message

Deux côtés jouent : la console DS, et le moteur Atelier (`noyau/atelier.h`). `piste.cote` dit qui joue chaque piste (0 : la DS ; 1 : l'Atelier, par défaut). Un réglage va aux deux : chacun prend ce qu'il joue.

| Message | Ce qu'il fait |
|---|---|
| `projet_debut` … `projet_fin` | Un projet entier, des deux côtés. Le moteur Atelier le construit à côté et l'échange à la fin, sans bloquer le son. Rien ne change avant la fin ; alors la console charge son `ds_projet` (vide s'il n'en a pas), puis prend les réglages ci-dessous, **partis de leurs valeurs par défaut** : une piste coupée dans le `.sds` et pas dans le projet s'entend. Répond `position` (au début, à l'arrêt) |
| `ds_projet` seul | Charge ce projet, tel que la DS le joue (l'écoute d'Importer) : ses cinq pistes passent du côté DS. Arrête la lecture. Répond `position`, ou `erreur` 3 et rien ne change |
| `transport` | Lit depuis cette mesure (déjà en lecture : repart de là), ou arrête |
| `scene` | Attend selon le départ du projet, ou `morceau.depart` |
| `note`, `frappe` | Le clavier et les pads, au côté de leur piste. La DS a trois fûts : les autres ne font rien de son côté |
| `tout_relacher` | Des deux côtés |
| `effet`, `effet_deplacer` | Le moteur Atelier pose, retire (sorte 0), déplace un effet. Une sorte que personne ne fait encore : `ignore` (quoi 2, la tranche, l'emplacement, la sorte) |
| `fil`, puis `fil.*` par `reglage` | La table des fils de modulation de la piste, dans le moteur Atelier |
| `lfo_dessin` | Le dessin d'un LFO d'une piste, gardé par le moteur Atelier (`lot.dessins`) ; sans point : retiré |
| `molette` | La molette de hauteur, celle de modulation, le toucher d'une piste du côté Atelier |
| `reglage`, `reglages` | La console suit `tranche.muet` et `tranche.solo` (tranches 0 à 4 ; l'écoute seule l'emporte sur le muet), `piste.cote`, `morceau.tempo`, `morceau.swing`, `morceau.depart`, `fut_jeu.muet` (rangs 0 à 2). Le moteur Atelier prend tout ce qui a une place dans la table d'une tranche (l'instrument, les fûts, les effets posés, les macros, la tranche), `fil.*` et `morceau.tempo`. Les pas, les accords, les scènes attendent le séquenceur (S08) |
| `sorties_lire`, `sortie` | Répondent `sorties`. Une sortie qui ne s'ouvre pas : `erreur` 4, et celle d'avant reste |
| `exporter` | Le projet tel qu'on l'entend (coupures, écoute seule, tempo). `mesures` 0 : un tour. `frequence` 0 : 48 000. Un seul à la fois |

Ce qu'il dit, trente fois par seconde au plus, et seulement s'il y a du neuf : au repos il se tait. `position`, `niveaux` et `voix` sont ceux de ce qu'on **entend**, le retard de la carte compris.

- `position` : à l'arrêt, elle garde l'endroit où la lecture s'est arrêtée.
- `niveaux` : tranches 0 à 4 (les pistes ; du côté DS sans leur écho, du côté Atelier après leur fader), 5 et 6 (les retours : l'écho de la console et ce que l'Atelier y envoie), 7 (le général de l'Atelier, par où passe aussi le son de la console) ; les fûts (les trois de la DS, ou les huit de l'Atelier si la batterie est de son côté). L'intensité et la vraie crête valent −200 (S19). Un sinus au plus fort fait 0 dB de crête et −3 dB en RMS.
- `voix` : le total est celui des voix des deux côtés (32 chacun au plus) ; le cinquième nombre est celui des fûts qui sonnent, hors du total.
- `charge` : deux fois par seconde, tant que ça joue. Le temps de calcul de la console, plus le temps passé par le moteur Atelier dans le fil du son.

Pas encore reçus : `verrou` (S08), `ecoute` (S19).

La carte s'ouvre au premier son demandé et se ferme après une minute de repos : ouverte, elle empêcherait le Mac de dormir.
