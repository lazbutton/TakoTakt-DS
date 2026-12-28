# embarque : le moteur en bibliothèque

- `embarque.cpp` (S400) : la bibliothèque telle qu'une app la lie, dans `atelier-essais`, à côté du moteur du Mac. Sans carte. `atelier-essais embarque`.
- `lien.c` (S400) : elle se lie pour iOS, toutes ses fonctions, depuis du C. Compilé par `make -C mac moteur-ios`.
- `temoin.mm` (S401) : elle joue dans un vrai iOS, sans page ni app, par sa vraie sortie, sans un son. Pas dans `atelier-essais` : il y faut un simulateur, qui passe par son verrou.

```bash
make -C mac moteur-ios SORTES=iphonesimulator FILS=2
mac/build/moteur/atelier-essais --banc embarque_trames
xcrun simctl boot "iPhone 14 Pro"
xcrun simctl spawn "iPhone 14 Pro" "$PWD/mac/build/moteur-ios/iphonesimulator/embarque-temoin" "$PWD/mac/build/temoin/demo.trames" 60
xcrun simctl shutdown "iPhone 14 Pro"
```

`simctl spawn` suffit : le programme tourne sous l'iOS du simulateur, lit les fichiers du Mac, et a droit à la sortie son sans être une app. Un paquet d'app (`simctl install`) n'apporterait que ce qui est à une app : passer derrière, être interrompue pour de vrai. L'appel et le casque sont donc annoncés par le programme lui-même, comme iOS les annonce.
