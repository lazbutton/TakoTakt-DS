# maquettes : les photos de référence

Les neuf planches des maquettes, à 1440 de large : huit écrans de 1440 × 900 (`Main`, `Modulation`, `Effets`, `Sonotheque`, `Batterie`, `Pas`, `Mixage`, `Importer`) et la planche de style (`Style`, 1440 × 1672). L'interface se compare à elles : `comparerAMaquette` de `mac/app/essais/captures/comparer.ts`.

Elles sont photographiées par la fenêtre cachée d'Electron (`mac/app/outils/photographier.mjs`), à une image par pixel, avec la police Inter que l'app embarque : le même moteur de rendu que l'app. `make -C mac maquettes` les refait d'après `outils/maquettes_mac.py` ; une maquette retouchée se rephotographie, puis se committe.

`Main.png` est l'écran Son. Les mesures et les teintes exactes sont dans `outils/maquettes_mac_base.py`.
