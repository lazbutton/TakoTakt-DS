# ipad : l'app de l'écran, pour un iPad mini 2

TakoTakt Aquarium. Une vitre plein écran autour de la page que l'Atelier sert (`../app/src/aquarium/`) : elle trouve le Mac sur le Wi-Fi (Bonjour, `_takotakt._tcp`), charge sa page, garde l'écran allumé. Sans Mac, elle montre la copie qu'elle porte : le téléphone à ficelle, personne au bout.

Écrite pour iOS 12.5.8, la dernière version d'un iPad mini 2 (A7, arm64). Xcode 27 ne sait plus rien d'iOS 12, mais son compilateur et son éditeur de liens, si : `Makefile`, sans projet. Elle marche aussi sur un iPad plus récent.

- `make -C mac app` d'abord : la copie de la page vient de là. Puis `make -C mac/ipad` (`simulateur` : pour la voir sur le Mac).
- `EQUIPE=<équipe Apple> mac/ipad/ipad.sh --signer [profil]`, puis `--installer`, l'iPad branché et déverrouillé. Il faut un profil de développement qui porte cet iPad : son identifiant s'enregistre sur developer.apple.com. `--journal 20` : ce que l'app écrit, dont la cadence de la page.
- **Sans app** : l'adresse de Réglages › iPad s'ouvre dans Safari ; Partager › Sur l'écran d'accueil la met en plein écran. Il ne manque que deux choses : trouver le Mac toute seule, et ne pas s'endormir.
- La page du Mac n'est demandée qu'une fois la copie à l'écran : plus tôt, la copie passe devant elle.
- Vérifié sur un vrai iPad mini 2 (iOS 12.5.8) : elle s'installe, trouve le Mac sur le Wi-Fi, charge sa page et la montre à toute la définition de l'écran ; quand le Mac change de port, elle le retrouve seule. Un morceau joué par l'Atelier (caché et muet, dans un essai) s'y affiche entre 54 et 60 images par seconde. **Pas vérifié** : l'Atelier installé, avec ce que macOS demande la première fois qu'on l'allume.

`installer.c` : l'installeur, le même que celui de l'app TakoTakt DS de l'iPad mini 1 (branche `claude/hopeful-leavitt-e467cf`).
