# Reprendre le travail

Pour une session d'IA qui arrive sans rien savoir. Relevé le 31 décembre 2026, à la fin de `mac/PLAN-PAS-ET-PRISES.md`. Ce fichier dit où on en est : quand une de ses lignes cesse d'être vraie, la corriger ou l'ôter.

## Lire dans cet ordre

1. `CLAUDE.md` : les règles, les commandes, la carte du code. La machine passe avant « fini ».
2. `PROJETS.md` : les projets, ce qu'ils partagent (formats, ports, noms).
3. Les règles de la zone touchée : `mac/CLAUDE.md` (l'Atelier, Mac et iPhone), `labo/CLAUDE.md` (le Lab), `pieuvre/CLAUDE.md` (l'interface de la DS).
4. Le dernier plan, `mac/PLAN-PAS-ET-PRISES.md` : ses notes « Ce que laisse la session N » disent ce qui a été fait, mesuré et pas vérifié.

L'utilisateur parle français et veut des réponses courtes, sans jargon. Il suit le coût de chaque session.

## Où on en est

- `main` porte tout le plan « des pas et des prises » (S720 à S790) : conditions par pas, métronome, CHOP et KEYS, huit variations de 128 pas, seize scènes avec leur son et leur tempo (`.atelier` version 9), samples d'une minute, grains et tables d'ondes, MAKE sur le Mac.
- Installés à la main le 31 décembre 2026 : **TakoTakt Atelier** sur le Mac (`/Applications`) et sur l'iPhone 14 Pro de l'utilisateur.
- Publiés (releases GitHub) : `iphone-1426`, `3ds-1424`, `roms-1264`. Rien n'a été publié depuis.

**Ne pas publier l'app iPhone de la console DS, ni la 3DS, ni les ROM depuis `main`** avant d'avoir fusionné `claude/confident-raman-934de3` : `iphone-1426` en vient, et `main` n'a pas ses sons. La publication ferait reculer l'app que l'utilisateur a. L'utilisateur veut d'ordinaire les deux publications après chaque push vers `main` (`CLAUDE.md`) : celui du 31 décembre n'en a pas eu, pour cette raison.

## Le travail qui n'est pas dans `main`

| Branche | Sur GitHub | Ce qu'elle porte |
|---|---|---|
| `claude/confident-raman-934de3` | oui | La DS : 96 sons de batterie, 159 instruments, choisis à l'oreille (2 commits, 30 décembre). Conflits à prévoir : `.gitignore`, `essais/Makefile`, `pieuvre/source/ui/textes.c`, `source/coeur/fabrique.h` |
| `claude/quirky-einstein-c6faa4` | oui | Une ligne de `PROJETS.md` |
| `claude/sharp-pike-b7e575` | non | Le visualiseur de la box, installé sur le téléphone : le reprendre avant de réinstaller la box |
| `claude/practical-blackwell-c1d791` | non | Séquenceur : un accord égrené finit toujours |
| `claude/laughing-lovelace-9bf7b1` | non | Sauvegarde : l'écran de l'iPad (Aquarium) |
| `claude/moon` | non | Sauvegarde d'un morceau |
| `claude/labo-l00-socle-03a6f3` | non | Un vieil essai du Lab |

Les fusionner se décide avec l'utilisateur. Ne supprimer ni branche ni worktree sans sa demande.

## Ce qui reste

### 1. 19 essais à fenêtre en échec (sur 1 271)

Tout le reste est à zéro : moteur (normal, AddressSanitizer, RealtimeSanitizer), contrats, types, forme, essais sans fenêtre. Les causes ci-dessous sont des pistes, sauf quand « vu » est écrit. Fichiers dans `mac/app/essais/app/`.

| Essai | Nombre | Ce qu'il dit | Piste |
|---|---|---|---|
| `etabli-socle`, `etabli-ipad`, `etabli-bande`, `etabli-kit` | 10 | « lieu … svelte-e5nsfq dépasse » à KIT | La rangée des kits (`interface/etabli/sections/sound/etapes/kit/Etape.svelte`, « les huit kits ») en reçoit 21 depuis le 29 décembre. L'établi est un écran resté aux bornes d'avant (`interface/etendue.ts`) : lui en donner huit, ou laisser la rangée défiler |
| `sonotheque-moteur` | 1 | 8 kits attendus, 21 reçus | Vu : l'essai date d'avant les 21 kits |
| `futs-panneau` | 1 | « jamais vu : un mélange » | La carte des fûts compte 640 sons depuis les 29 et 30 décembre : un point glissé tombe autrement |
| `futs-parcours` | 1 | `'mele'` attendu, `'modele'` ou `'kit'` reçu | Idem |
| `futs-sample` | 1 | `undefined` au lieu de 45340 | ‹ › ne retrouve pas le sample gardé en vingt touches : sans doute trop de sons à traverser |
| `parcours-ecrans` | 1 | « jamais vu : les modèles » | Idem |
| `coque` | 1 | Le pont a `lab` en plus | Vu : ajouté exprès (S752), mettre la liste à jour |
| `double-clic` | 1 | « The file is too big » jamais dit | Vu : il attend la limite de 8 Mo, c'est `TAILLE_MAX` (`modele/lire.ts`) |
| `bureau-tour` | 1 | À 1180 × 760, COMPO 2 : le cadre de `pas.degre` passe sur ROOT | Vu : un vrai défaut d'écran. `interface/bureau/compo/reglages.ts` ; relevé dans `mac/build/bureau-tour.txt`, `PHOTOS=1180` pour les captures |
| `wifi` | 1 | « as is » au lieu de « DS » sur un sample reçu de la console | Pas regardé : peut-être un vrai défaut |

Les quatre essais `futs-*` et `parcours-ecrans` échouaient aussi avec l'ancien `mac/sons/futs.json`.

### 2. Sur l'iPhone, par l'utilisateur

- **Le banc** : appui long sur l'icône, « Bench », « Sound engine only », ligne « Grains ». Visé : moins de 80 %.
- **Écouter et toucher** : les grains, un sample d'une minute (AAC, boucle, coupes), un morceau plein enregistré en passant derrière, les huit lettres, les seize scènes, le son d'une scène.

Sur le Mac : la page GRAINS, MAKE (SOUND › OSC), la carte des fûts, les scènes à l'APC mini, un morceau aller et retour avec l'iPhone. Rien de tout cela n'a été écouté.

### 3. Seulement sur sa demande

- L'entrée son et les machines externes : S740 à S761, dans le plan.
- Ce que le Mac n'a pas : `mac/app/src/interface/bureau/RESTE.md`.

## Vérifier

Une partie à la fois, deux fils, la sortie dans un fichier. Depuis `mac/` :

```sh
FILS=2 make essais-contrats
FILS=2 make essais-moteur-tel-quel    # puis -adresse, puis -temps-reel : 20 à 25 min chacun
FILS=2 make essais-app-unitaires
FILS=2 make essais-app-entiere        # près de 2 h
```

Sur GitHub, le passage « Atelier » part à chaque push de `main` qui touche `mac/`, le cœur ou les essais. Tant que les 19 échecs restent, ses deux parts « app » ne peuvent pas être vertes ; les deux passages d'avant avaient échoué faute de machines chez GitHub (`gh run rerun <numéro> --failed`).

Un seul essai à fenêtre :

```sh
FILS=2 make moteur app && cd app && ATELIER_ESSAIS=app npx vitest run essais/app/wifi
```

## Installer (à la demande de l'utilisateur)

- **iPhone**, depuis `mac/` : `FILS=2 EQUIPE=<équipe> iphone/iphone.sh --signer`, puis `APPAREIL=<identifiant> iphone/iphone.sh --installer`. L'équipe est le champ OU du certificat « Apple Development » du trousseau ; l'appareil, `xcrun devicectl list devices`. Installer par-dessus, ne jamais désinstaller (ses morceaux y sont). Ni l'équipe ni l'identifiant ne s'écrivent dans le dépôt.
- **Mac** : `FILS=2 make paquet`, puis `mac/app/ressources/LISEZMOI.md`, « L'installer sur ce Mac ». Copier à côté, `codesign --verify --deep --strict`, échanger, l'ancienne à la corbeille. Si l'app est ouverte, demander.

## Pièges rencontrés

- Le moteur ne garde que 4 096 demandes d'ondes en attente (`batterie/ondes.cpp`) : en demander plus d'un coup les perd sans le dire.
- La carte des fûts (`outils/futs.cpp`) amplifie le dernier bit de ses mesures : la brillance s'y arrondit au hertz. Après un changement, `build/moteur/atelier-moteur --mesurer-futs sons` refait `sons/futs.json`, et les deux compilations doivent le retrouver (`atelier-essais futs_les_sons`).
- Les écrans d'avant (`interface/modes/`, `interface/etabli/`) restent à 64 pas, quatre lettres et huit scènes : `interface/etendue.ts`.
- Le dépôt est public : avant de pousser, chercher équipe, identifiant d'appareil, noms et chemins personnels dans les objets poussés (`git log -p` ne montre pas les fusions).
