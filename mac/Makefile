# TakoTakt Atelier, l'app Mac de TakoTakt DS : make -C mac
#
#   make -C mac            tout : les contrats, le moteur, l'app (dans mac/build/)
#   make -C mac essais     tous les essais ; doit finir à 0 échec et sans avertissement
#   make -C mac lancer     ouvre l'app
#   make -C mac contrats   vérifie les contrats, fabrique le C++ et le TypeScript
#   make -C mac figer      note les identifiants nouveaux dans contrats/figes/ (à committer)
#   make -C mac moteur     build/moteur/atelier-moteur et ses essais (atelier-essais)
#   make -C mac app        build/app/, que lance Electron
#   make -C mac ecoute     écrit les sons à écouter dans build/ecoute/
#   make -C mac banc       les mesures du banc
#   make -C mac maquettes  refait les photos de référence (mac/maquettes/*.png)
#   make -C mac propre     efface build/ et le code fabriqué
#
# Aucun essai ne joue de son ni n'ouvre de fenêtre visible. Le clang de LLVM, s'il est là
# (LLVM=/opt/homebrew/opt/llvm), ajoute les essais sous RealtimeSanitizer.

BUILD := build
LLVM ?= /opt/homebrew/opt/llvm
PYTHON ?= python3

.PHONY: tout essais contrats figer moteur moteur-adresse moteur-temps-reel app lancer ecoute banc maquettes propre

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
	@(cmake -S moteur -B $(BUILD)/$(1) -G "Unix Makefiles" $(2) && cmake --build $(BUILD)/$(1) --parallel) \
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

essais: contrats moteur moteur-adresse $(TEMPS_REEL) app
	@$(PYTHON) contrats/essais.py
	@$(BUILD)/moteur/atelier-essais
	@echo "avec AddressSanitizer et UBSan :" && $(BUILD)/moteur-adresse/atelier-essais --court
ifdef TEMPS_REEL
	@echo "avec RealtimeSanitizer :" && $(BUILD)/moteur-temps-reel/atelier-essais --court
else
	@echo "RealtimeSanitizer : sauté, pas de clang de LLVM dans $(LLVM)"
endif
	@cd app && npm run --silent verifier
	@cd app && npx vitest run
	@cd app && ATELIER_ESSAIS=app npx vitest run
	@echo "mac : tous les essais passent"

ecoute: moteur
	@mkdir -p $(BUILD)/ecoute
	@$(BUILD)/moteur/atelier-essais --ecoute $(BUILD)/ecoute

banc: moteur
	@$(BUILD)/moteur/atelier-essais --banc

# Les photos de référence. Il y faut les deux captures de la DS que montrent Importer et Style
# (essais/captures/, par l'essai d'interface de la DS), puis les maquettes elles-mêmes.
maquettes: app/node_modules/.installe
	@$(MAKE) -C ../essais interface > /dev/null
	@cd ../essais && mkdir -p captures && ./interface > /dev/null
	@$(PYTHON) ../outils/maquettes_mac.py > /dev/null
	@cd app && npm run --silent maquettes

propre:
	rm -rf $(BUILD) moteur/gen app/src/gen
