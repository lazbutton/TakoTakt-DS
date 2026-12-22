# Ce qui est fait

Les fiches finies de `mac/PLAN.md`, dans l'ordre, avec ce qu'elles ont mesuré. Une session n'a pas à lire ce fichier : ce qu'elle doit savoir est dans `mac/CLAUDE.md` et dans le `LISEZMOI.md` de son dossier.

## S00 · Le socle et les contrats : Fable 5.2, `high` (22 décembre 2026)

- **Les contrats** (`mac/contrats/`) : le registre (495 réglages dans 52 modules, les 25 effets compris), les adresses (tranche, rang, identifiant), le protocole (36 messages), les vecteurs (177 valeurs, 41 trames, relus et réécrits à l'identique par le générateur, le C++ et le TypeScript), `generer.py` et ses 31 essais, `PROJET.md`. Ce qui est figé (`figes/`) ne peut plus changer de sens : le générateur le refuse.
- **Le moteur** : `atelier-moteur` ouvre sa prise, vérifie le secret, répond au bonjour, répond `ignore` à ce qu'il ne connaît pas, s'arrête quand son entrée standard se ferme. 16 essais, passés tels quels, puis avec AddressSanitizer et UBSan, puis avec RealtimeSanitizer.
- **L'app** : une fenêtre aux teintes des maquettes, qui lance le moteur et affiche sa version. 244 essais unitaires, 3 de l'app entière (fenêtre cachée, sans carte son), dont « l'app tuée net ne laisse aucun moteur ».
- **Les neuf photos de référence** (`mac/maquettes/`, 1,7 Mo), prises par la fenêtre cachée d'Electron, et `comparer.ts`.
- `make -C mac essais` : 0 échec, sans avertissement, en 25 secondes.
- Vérifié par le pilote : le périmètre (rien hors de `mac/` et du workflow), les essais sur l'arbre fusionné, les photos et la capture de la fenêtre.

Ce qui s'écarte de la fiche :
- ESLint lit le code avec TypeScript 6 (`typescript-6`) : typescript-eslint ne lit pas encore TypeScript 7, que le reste utilise.
- Deux licences d'outils hors de la liste, sans que rien d'eux soit embarqué : lightningcss (MPL-2.0, par vite) et minimatch (BlueOak-1.0.0, par eslint). Acceptées pour des outils.
- La prise du moteur est dans le dossier temporaire de l'utilisateur : un chemin de prise Unix ne dépasse pas 103 octets.

Pas vérifié : la fenêtre visible à l'œil (seulement sa capture, fenêtre cachée).
