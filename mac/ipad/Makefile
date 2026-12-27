# TakoTakt Aquarium : l'écran de l'Atelier, pour un iPad mini 2 (iOS 12.5.8, arm64).
#
#   make -C mac/ipad              mac/build/ipad/Aquarium.app, pour l'iPad, sans signature
#   make -C mac/ipad simulateur   mac/build/ipad/simulateur/Aquarium.app, pour le simulateur d'iOS
#   make -C mac/ipad clean
#
# Sans Xcode ni son projet : Xcode 27 ne sait plus rien d'iOS 12, mais son compilateur et son éditeur de liens, si ; et le
# SDK d'aujourd'hui a toujours l'arm64 de l'iPad. Le compilateur refuse ce qu'iOS 12 n'avait pas
# (-Werror=unguarded-availability). La page vient de ../build/app/aquarium/ (make -C mac app). Signer et installer : ipad.sh.

RACINE := ..
SORTIE := $(RACINE)/build/ipad
PAGE := $(RACINE)/build/app/aquarium/aquarium.html
DESSIN := $(RACINE)/app/ressources/aquarium/icone.svg
VERSION := $(shell git rev-list --count HEAD 2>/dev/null || echo 1)

CIBLE ?= ipad
ifeq ($(CIBLE),simulateur)
SDK := $(shell xcrun --sdk iphonesimulator --show-sdk-path)
ARCHI := -target arm64-apple-ios15.0-simulator
DOSSIER := $(SORTIE)/simulateur
ALERTES := -Wno-deprecated-declarations
PLATEFORME := iPhoneSimulator
else
SDK := $(shell xcrun --sdk iphoneos --show-sdk-path)
ARCHI := -target arm64-apple-ios12.0
DOSSIER := $(SORTIE)
ALERTES := -Wno-deprecated-declarations -Wunguarded-availability -Werror=unguarded-availability
PLATEFORME := iPhoneOS
endif
APP := $(DOSSIER)/Aquarium.app
CADRES := -framework UIKit -framework WebKit -framework Foundation -framework CoreGraphics

.PHONY: tout simulateur clean
tout: $(APP)/Aquarium $(APP)/Info.plist $(APP)/aquarium.html $(APP)/Icone-76@2x.png $(APP)/Depart@2x.png
	@printf 'APPL????' > $(APP)/PkgInfo
	@echo "$(APP)"

simulateur:
	@$(MAKE) CIBLE=simulateur tout

$(APP)/Aquarium: source/main.m Makefile
	@mkdir -p $(APP)
	xcrun clang $(ARCHI) -isysroot $(SDK) -O2 -fobjc-arc -Wall -Wextra -Wno-unused-parameter $(ALERTES) \
		-Wl,-dead_strip -o $@ source/main.m $(CADRES)

$(APP)/Info.plist: Info.plist Makefile
	@mkdir -p $(APP)
	@cp Info.plist $@
	@plutil -replace CFBundleVersion -string $(VERSION) $@
	@plutil -replace CFBundleSupportedPlatforms -json '["$(PLATEFORME)"]' $@
ifeq ($(CIBLE),simulateur)
	@plutil -replace MinimumOSVersion -string 15.0 $@
	@plutil -remove UIRequiredDeviceCapabilities $@
	@# Le simulateur d'un Mac n'a parfois qu'un iPhone : couché, il montre la même chose.
	@plutil -replace UIDeviceFamily -json '[1,2]' $@
	@plutil -insert UISupportedInterfaceOrientations -json '["UIInterfaceOrientationLandscapeLeft","UIInterfaceOrientationLandscapeRight"]' $@
endif

$(APP)/aquarium.html: $(PAGE)
	@mkdir -p $(APP)
	@cp $< $@

# Les icônes, toutes tirées du même dessin ; et un départ noir.
$(APP)/Icone-76@2x.png: $(DESSIN) Makefile
	@mkdir -p $(APP) $(DOSSIER)/obj
	@for t in 29:29 29@2x:58 40:40 40@2x:80 76:76 76@2x:152; do \
		c=$${t#*:}; sed "s/width=\"1024\" height=\"1024\" viewBox/width=\"$$c\" height=\"$$c\" viewBox/" $(DESSIN) > $(DOSSIER)/obj/i.svg; \
		sips -s format png $(DOSSIER)/obj/i.svg --out "$(APP)/Icone-$${t%:*}.png" > /dev/null; \
	done

$(APP)/Depart@2x.png: Makefile
	@mkdir -p $(APP) $(DOSSIER)/obj
	@printf '<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="1536"><rect width="2048" height="1536"/></svg>' > $(DOSSIER)/obj/d.svg
	@sips -s format png $(DOSSIER)/obj/d.svg --out "$@" > /dev/null

clean:
	rm -rf $(SORTIE)
