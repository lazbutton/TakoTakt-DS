# TakoTakt Atelier, l'app Mac de TakoTakt DS : make -C mac
#
#   make -C mac            tout : les contrats, le moteur, l'app (dans mac/build/)
#   make -C mac essais     tous les essais ; doit finir à 0 échec et sans avertissement
#   make -C mac essais-moteur   le moteur seul : ses essais tels quels, puis sous les sanitaires
#   make -C mac essais-app      l'app seule : types, forme, essais unitaires, app entière
#   make -C mac essais-moteur-tel-quel, essais-moteur-adresse, essais-moteur-temps-reel, essais-app-unitaires,
#       essais-app-entiere [PART=1/2]   les parts de « essais » que la CI passe de front (.github/workflows/atelier.yml)
#   make -C mac cadence    les images sautées de l'interface, à compter sur une machine calme
#   make -C mac lancer     ouvre l'app
#   make -C mac paquet     build/paquet/publier/ : l'app et son DMG, signés « ad hoc »
#   make -C mac essais-paquet   construit les trois formes du paquet, puis les essaie (hors de « essais »)
#   make -C mac fuzz       des fichiers et des messages hostiles, dix minutes par cible (hors de « essais »)
#   make -C mac contrats   vérifie les contrats, fabrique le C++ et le TypeScript
#   make -C mac figer      note les identifiants nouveaux dans contrats/figes/ (à committer)
#   make -C mac moteur     build/moteur/atelier-moteur et ses essais (atelier-essais)
#   make -C mac app        build/app/, que lance Electron
#   make -C mac ecoute     écrit les sons à écouter dans build/ecoute/
#   make -C mac banc       les mesures du banc
#   make -C mac maquettes  refait les photos de référence (mac/maquettes/*.png)
#   make -C mac maquettes-grille  refait celles de la nouvelle interface (mac/maquettes/grille/)
#   make -C mac maquettes-compo   refait celles de Compo, repensé (mac/maquettes/compo/)
#   make -C mac midi      l'outil des appareils MIDI, à lancer à la main, les appareils branchés :
#                          les ports ; QUOI="ecouter 60" : ce qui arrive ; QUOI="allumer apc" : ses pads
#   make -C mac moteur-ios le moteur en bibliothèque pour l'app iPhone (moteur/src/embarque/LISEZMOI.md) : l'appareil et le
#                          simulateur, dans build/moteur-ios/
#   make -C mac lab-ios    TakoTakt Lab en bibliothèque pour la même app (iphone/lab/), dans build/lab-ios/
#   make -C mac propre     efface build/ et le code fabriqué
#
# Aucun essai ne joue de son ni n'ouvre de fenêtre visible. Le clang de LLVM, s'il est là
# (LLVM=/opt/homebrew/opt/llvm), ajoute les essais sous RealtimeSanitizer.
#
# FILS : le nombre de compilations à la fois (par défaut, les cœurs de la machine). Quand plusieurs
# sessions travaillent sur la même machine : make -C mac essais FILS=3.

BUILD := build
LLVM ?= /opt/homebrew/opt/llvm
PYTHON ?= python3
FILS ?= $(shell sysctl -n hw.ncpu 2>/dev/null || echo 4)

.PHONY: tout essais essais-contrats essais-moteur essais-app essais-paquet fuzz cadence contrats figer moteur \
	moteur-adresse moteur-temps-reel app lancer paquet ecoute banc maquettes maquettes-grille maquettes-compo midi propre

tout: contrats moteur app

contrats:
	@$(PYTHON) contrats/generer.py --compter

figer:
	@$(PYTHON) contrats/generer.py --figer --compter

# Compile le moteur dans build/$(1) avec les options de CMake $(2). Ce que dit la compilation va
# dans build/$(1).log ; il ne s'affiche que si elle échoue, ou si elle avertit (l'éditeur de liens
# compris) : un avertissement est un échec.
define compiler
	@mkdir -p $(BUILD)
	@(cmake -S moteur -B $(BUILD)/$(1) -G "Unix Makefiles" $(2) && cmake --build $(BUILD)/$(1) --parallel $(FILS)) \
		> $(BUILD)/$(1).log 2>&1 || (cat $(BUILD)/$(1).log; echo "$(1) : la compilation échoue"; exit 1)
	@if grep -q "warning" $(BUILD)/$(1).log; then grep -B2 -A6 "warning" $(BUILD)/$(1).log; \
		echo "$(1) : la compilation avertit"; exit 1; fi
endef

moteur: contrats
	$(call compiler,moteur,)

moteur-adresse: contrats
	$(call compiler,moteur-adresse,-DATELIER_SANITAIRE=adresse)

moteur-temps-reel: contrats
	$(call compiler,moteur-temps-reel,-DATELIER_SANITAIRE=temps-reel -DCMAKE_CXX_COMPILER=$(LLVM)/bin/clang++)

# Les dépendances de l'app, telles que package-lock.json les fige.
app/node_modules/.installe: app/package.json app/package-lock.json
	@cd app && npm ci --no-audit --no-fund --loglevel=error
	@touch $@

app: contrats app/node_modules/.installe
	@cd app && node outils/construire.mjs

lancer: moteur app
	@cd app && npx electron ../build/app

ifneq ($(wildcard $(LLVM)/bin/clang++),)
TEMPS_REEL := moteur-temps-reel
endif

essais: essais-moteur essais-app
	@echo "mac : tous les essais passent"

essais-contrats: contrats
	@$(PYTHON) contrats/essais.py

# Le moteur seul. Pour une fiche qui n'écrit qu'un module du son : le pilote passe tout à la fusion.
essais-moteur: essais-contrats moteur moteur-adresse $(TEMPS_REEL)
	@$(BUILD)/moteur/atelier-essais
	@echo "avec AddressSanitizer et UBSan :" && $(BUILD)/moteur-adresse/atelier-essais --court
ifdef TEMPS_REEL
	@echo "avec RealtimeSanitizer :" && $(BUILD)/moteur-temps-reel/atelier-essais --court
else
	@echo "RealtimeSanitizer : sauté, pas de clang de LLVM dans $(LLVM)"
endif

# L'app seule, avec le moteur tel quel (ses essais le lancent). Pour une fiche qui n'écrit qu'un
# écran : le pilote passe tout à la fusion.
essais-app: essais-contrats moteur app
	@cd app && npm run --silent verifier
	@cd app && npx vitest run
	@cd app && ATELIER_ESSAIS=app npx vitest run

# Les parts de « essais » que la CI passe de front, parce qu'il ne tient plus dans la limite d'un seul travail
# (.github/workflows/atelier.yml). Elles ne font rien de plus ni de moins que essais-moteur et essais-app : ce qui
# s'ajoute à l'une de ces deux-là s'ajoute ici. Sans le clang de LLVM, essais-moteur-temps-reel échoue au lieu de
# sauter : la CI ne doit pas croire qu'elle a passé.
.PHONY: essais-moteur-tel-quel essais-moteur-adresse essais-moteur-temps-reel essais-app-unitaires essais-app-entiere

essais-moteur-tel-quel: essais-contrats moteur
	@$(BUILD)/moteur/atelier-essais

essais-moteur-adresse: moteur-adresse
	@echo "avec AddressSanitizer et UBSan :" && $(BUILD)/moteur-adresse/atelier-essais --court

essais-moteur-temps-reel: moteur-temps-reel
	@echo "avec RealtimeSanitizer :" && $(BUILD)/moteur-temps-reel/atelier-essais --court

essais-app-unitaires: essais-contrats moteur app
	@cd app && npm run --silent verifier
	@cd app && npx vitest run

# PART=1/2 : la première moitié des fichiers d'essai, telle que Vitest les répartit (--shard) ; sans PART, tous.
essais-app-entiere: moteur app
	@cd app && ATELIER_ESSAIS=app npx vitest run $(if $(PART),--shard=$(PART))

# Les images sautées par l'interface se comptent à l'heure de l'écran : une machine chargée les fait
# mentir, donc elles ne sont pas dans « essais ». À passer quand rien d'autre ne tourne.
cadence: app
	@cd app && ATELIER_ESSAIS=app ATELIER_CADENCE=1 npx vitest run essais/app/galerie.test.ts -t "la boucle d"

# Le paquet de l'app : build/paquet/publier/, l'app et son DMG pour puce Apple, signés « ad hoc ». La vraie
# signature et la notarisation sont un geste de l'utilisateur (app/ressources/LISEZMOI.md), jamais d'une session.
paquet: moteur app
	@cd app && node outils/paquet.mjs

# Les trois formes du paquet, puis leurs essais : celle à publier regardée sans la lancer ; celle d'essai (la même,
# avec le témoin dans son archive) lancée fenêtre cachée ; la gardée (celle à publier, qui finit au moment de créer
# sa fenêtre) pour ce qu'une app publiée écoute. Hors de « essais » : un DMG de 118 Mo à chaque fois, et un outil
# qu'electron-builder télécharge au premier.
essais-paquet: moteur app/node_modules/.installe
	@cd app && npm run --silent essai:paquet

# Le fuzz (S44) : chaque cible du moteur dix minutes, une à la fois (libFuzzer : il y faut le clang de LLVM, que
# lancer.py prend dans $(LLVM)), puis le modèle de l'app. Une heure et demie, hors de « essais » : à passer avant une
# sortie, et quand un lecteur de fichier ou un message change. Ce qu'il a déjà trouvé est rejoué par « essais ».
fuzz: contrats app/node_modules/.installe
	@LLVM=$(LLVM) $(PYTHON) moteur/essais/fuzz/lancer.py --secondes 600 --fils $(FILS)
	@cd app && ATELIER_FUZZ=600 npx vitest run essais/unitaires/fuzz.test.ts --testTimeout=0

ecoute: moteur
	@mkdir -p $(BUILD)/ecoute
	@$(BUILD)/moteur/atelier-essais --ecoute $(BUILD)/ecoute

banc: moteur
	@$(BUILD)/moteur/atelier-essais --banc

# Les photos de référence. Il y faut les deux captures de la DS que montrent Importer et Style
# (pieuvre/essais/captures/, par l'essai d'interface de la DS), puis les maquettes elles-mêmes.
maquettes: app/node_modules/.installe
	@$(MAKE) -C ../pieuvre/essais interface > /dev/null
	@mkdir -p ../pieuvre/essais/captures/interface && cd ../pieuvre/essais/captures/interface && ../../interface > /dev/null
	@$(PYTHON) ../outils/maquettes_mac.py > /dev/null
	@cd app && npm run --silent maquettes

# Celles de la nouvelle interface (mac/PLAN-INTERFACE.md), et le morceau qu'elles montrent.
maquettes-grille: app/node_modules/.installe
	@$(PYTHON) ../outils/maquettes_grille.py > /dev/null
	@cd app && npm run --silent maquettes -- grille
	@cp ../build/maquettes-grille/donnees.json maquettes/grille/donnees.json

# Celles de Compo, repensé (mac/PLAN-COMPO.md), à leurs tailles, et le morceau qu'elles montrent.
maquettes-compo: app/node_modules/.installe
	@$(PYTHON) ../outils/maquettes_compo.py > /dev/null
	@cd app && npm run --silent maquettes -- compo
	@cp ../build/maquettes-compo/donnees.json maquettes/compo/donnees.json

# L'outil des appareils MIDI (moteur/src/outils/LISEZMOI.md). Il ouvre de vrais ports : c'est l'outil de
# l'utilisateur, l'app fermée. Aucun essai ne le lance.
midi: moteur
	@$(BUILD)/moteur/atelier-moteur --midi $(QUOI)

propre:
	rm -rf $(BUILD) moteur/gen app/src/gen

# TakoTakt Lab en bibliothèque (S711), pour la même app : build/lab-ios/<iphoneos ou iphonesimulator>/libtakotakt-lab.a.
.PHONY: lab-ios
lab-ios:
	@for p in $(SORTES); do $(MAKE) --no-print-directory -C iphone/lab -j$(FILS) PLATEFORME=$$p || exit 1; done

# Le moteur en bibliothèque (S400), pour l'iPhone et l'iPad, puis pour leur simulateur : build/moteur-ios/<iphoneos ou
# iphonesimulator>/libatelier-embarque.a. SORTES=iphonesimulator : l'un des deux seulement. Elle ne se lie que si rien n'y
# manque (embarque-lien), et rien n'y vient d'AppKit ni ne lance de programme.
SORTES ?= iphoneos iphonesimulator
.PHONY: moteur-ios
moteur-ios: $(addprefix moteur-ios-,$(SORTES))

moteur-ios-%: contrats
	@mkdir -p $(BUILD)/moteur-ios
	$(call compiler,moteur-ios/$*,-DCMAKE_SYSTEM_NAME=iOS -DCMAKE_OSX_SYSROOT=$* -DCMAKE_OSX_ARCHITECTURES=arm64 -DCMAKE_OSX_DEPLOYMENT_TARGET=17.0)
	@if nm -u $(BUILD)/moteur-ios/$*/libatelier-embarque.a | grep -E "posix_spawn|_NS(App|Window|View|Screen|Event|Menu)"; then \
		echo "moteur-ios/$* : ce qui est au-dessus n'est pas pour un téléphone"; exit 1; fi

# L'app de l'iPhone et de l'iPad (S403) : le moteur pour iOS, la page, la démo, puis l'app, pas signée. Après quoi le projet
# iphone/Atelier.xcodeproj se lance depuis Xcode. Le simulateur, la signature : iphone/iphone.sh.
.PHONY: iphone
iphone:
	@FILS=$(FILS) iphone/iphone.sh --compiler
