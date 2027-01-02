# Reprendre le travail

Pour une session d'IA qui arrive sans rien savoir. Relevé le 1er janvier 2027 au soir, le plan des posts fini. Ce fichier dit où on en est : quand une de ses lignes cesse d'être vraie, la corriger ou l'ôter.

## Lire dans cet ordre

1. `CLAUDE.md` : les règles, les commandes, la carte du code. La machine passe avant « fini ».
2. `PROJETS.md` : les projets, ce qu'ils partagent (formats, ports, noms).
3. Les règles de la zone touchée : `mac/CLAUDE.md` (l'Atelier, Mac et iPhone), `labo/CLAUDE.md` (le Lab), `pieuvre/CLAUDE.md` (l'interface de la DS).
4. **Le dernier plan, `PLAN-POSTS.md`**, fini le 1er janvier 2027 : ses fiches disent ce que chacune laisse. Aucun plan n'est en cours.
5. Le plan d'avant, `mac/PLAN-PAS-ET-PRISES.md` : ses notes « Ce que laisse la session N » disent ce qui a été fait, mesuré et pas vérifié.

L'utilisateur parle français et veut des réponses courtes, sans jargon. Il suit le coût de chaque session.

## Où on en est

- `main` porte le plan « des pas et des prises » (S720 à S790) et, depuis la fusion de `claude/confident-raman-934de3`, les sons de la DS choisis à l'oreille : 159 instruments, 61 kicks, 51 caisses, 54 charleys.
- Publiés le 1er janvier 2027 à 22 h, du même commit (releases GitHub) : `iphone-2064`, `3ds-2064`, `roms-2064`. Les premières à n'avoir que l'interface de `pieuvre/`, la 3DS comprise.
- Vérifié pour ces versions : le code de la DS, du Lab, de l'app iPhone et de la 3DS est, au fichier près, celui que la session du retrait de l'interface a essayé (`b4791ecc`, 0 échec ; huit sauts d'une ROM à l'autre dans melonDS) ; le cœur, la carte, l'interface et le Lab repassés le soir de la publication, 0 échec. L'Atelier : 3 386 essais sans fenêtre, le moteur sur ce que la réunion touche, le tour des écrans du Mac, les six tailles d'iPhone ; sa passe entière est laissée à GitHub. Rien n'a été écouté, ni essayé sur une console.
- Mis à jour le 1er janvier 2027 : l'Atelier sur le Mac et l'iPhone (à 22 h, avec tout le plan des posts), la carte R4 (la version 2064, le 2 janvier à 0 h 55) et la box (avec son visualiseur). L'app iPhone de la console se met à jour depuis ses Réglages.
- **Dans `main`, pas encore dans ces deux apps** (le 2 janvier, trouvé par les essais de GitHub) : la flèche de PICK ne va plus à une autre piste (l'iPad) ; un bras défait pendant qu'on le touche, ou sous la feuille qui parle de lui, ne laisse plus une page noire (l'iPhone et le Mac) ; un double clic sur la carte des sons choisit toujours, même quand le son met du temps à venir (l'ancienne fenêtre du Mac).
- L'interface d'avant (`source/ds/ui.c`) est retirée du code depuis le 1er janvier 2027 : la DS, l'iPhone, l'iPad mini et la 3DS compilent toutes `pieuvre/source/`. La 3DS est publiée avec elle ; l'iPad n'a pas été réinstallé.
- **Le plan des posts est fait** (1er janvier 2027) : accords et LINK, notes courtes, motifs, couches du kick, Multi, KNOBS, CATCH à huit mesures, enregistrer, jouer une machine et la passer dans les effets. Dit en clair dans `mac/LISEZMOI.md`. Rien n'a été écouté ; aucun vrai micro, aucune machine.
- L'Atelier garde ses 65 sons « DS » (dont Souffle, Vagues et Robot, retirés de la DS) ; les nouveaux instruments n'y sont pas ajoutés.

## Le travail qui n'est pas dans `main`

Tout est fusionné (le 1er janvier 2027), sauf `claude/moon`, **à dessein jamais poussée** : elle contient le rendu audio d'un morceau du commerce (le dépôt est public). Son morceau « See You Soon » est dans `main` ; ses trois instruments (Sub pompé, Maracas, Tom sourd) n'y sont pas : les ajouter rebat le tirage au hasard du Lab, qui sort alors des sons muets (`labo/essais/hasard.c`).

Ne supprimer ni branche ni worktree sans la demande de l'utilisateur.

## Ce qui reste

### 1. Sur l'iPhone, par l'utilisateur

- **Le banc** : appui long sur l'icône, « Bench », « Sound engine only », ligne « Grains ». Visé : moins de 80 %.
- **Écouter et toucher** : les grains, un sample d'une minute (AAC, boucle, coupes), un morceau plein enregistré en passant derrière, les huit lettres, les seize scènes, le son d'une scène.

Sur le Mac : la page GRAINS, MAKE (SOUND › OSC), la carte des fûts, les scènes à l'APC mini, un morceau aller et retour avec l'iPhone. Sur la DS : les nouveaux instruments et sons de batterie. Rien de tout cela n'a été écouté.

### 2. Enregistrer et jouer ses machines, par l'utilisateur

- **Sur l'iPhone** : une prise de quatre mesures au haut-parleur, au casque à fil, au casque Bluetooth ; que le son continue une fois le micro fermé.
- **Sur le Mac** : la question du micro au premier REC SAMPLE, puis une prise ; l'entrée choisie dans SETTINGS.
- **Ses machines** : une TD-3 (la force où elle accentue, le glissé, les CC qu'elle écoute), puis le même bras qui la joue et reprend son son. Le temps qu'elle met à répondre n'est pas compté.
- **Multi**, à l'oreille : les aigus n'ont pas de modèle.

### 3. Ce que le Mac n'a pas

`mac/app/src/interface/bureau/RESTE.md` : ce qui attend le choix de l'utilisateur.

## Vérifier

Une partie à la fois, deux fils, la sortie dans un fichier. Depuis `mac/` :

```sh
FILS=2 make essais-contrats
FILS=2 make essais-moteur-tel-quel    # puis -adresse, puis -temps-reel : 20 à 25 min chacun
FILS=2 make essais-app-unitaires
FILS=2 make essais-app-entiere        # près de 2 h
```

Sur GitHub, le passage « Atelier » part à chaque push de `main` qui touche `mac/`, le cœur ou les essais.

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
- Les essais à fenêtre se figent quand l'écran du Mac s'éteint : les lancer sous `caffeinate -dimu`.
- **Un seul travail lourd à la fois** : huit sessions qui compilaient ensemble ont fait redémarrer le Mac (1er janvier 2027).
- Après un redémarrage, `node` peut être une version trop vieille (l'app veut la 24) : ESLint échoue avec « registerHooks ».
- La ROM de `pieuvre/` doit garder 2 800 000 octets libres (`CLAUDE.md`, « Batterie ») : il lui reste moins de 2 Ko de marge.
- Publier : Docker est celui de l'app Kiri (`open -a Kiri`) ; le premier certificat « Apple Development » du trousseau est périmé, prendre celui de `security find-identity -v -p codesigning`.
