# TakoTakt DS : l'app du premier iPad mini (iOS 9, armv7).
#
#   make -C ipad             build/ipad/TakoTaktDS.app et TakoTaktDS.ipa, pour l'iPad (armv7, iOS 9)
#   make -C ipad simulateur  build/ipad/simulateur/TakoTaktDS.app, pour le simulateur d'iOS (arm64)
#   make -C ipad clean
#
# Sans Xcode ni son projet : Xcode ne compile plus pour armv7 ni pour iOS 9,
# mais son compilateur et son éditeur de liens le savent encore. Il ne manque
# que les bibliothèques d'iOS 9 à lier : le SDK d'aujourd'hui n'a plus que de
# l'arm64. L'app se lie donc à des souches faites ici (souches.py), d'après
# la liste de ce qu'elle prend à iOS 9 (souches.txt) ; les en-têtes sont ceux
# du SDK d'aujourd'hui, et le compilateur refuse ce qu'iOS 9 n'avait pas
# (-Werror=unguarded-availability).
#
# Le même code se compile pour le simulateur d'iOS (arm64, le SDK entier),
# pour voir l'app sur le Mac : ses écrans, ses touches. Signer et installer :
# outils/ipad.sh.

RACINE := ..
COEUR := $(RACINE)/source/coeur
DS := $(RACINE)/source/ds
IOS := $(RACINE)/ios/TakoTaktDS
SORTIE := $(RACINE)/build/ipad

# La console de l'app iPhone (console.c, son.c, reseau_iphone.c, maj.c), le
# cœur, l'interface et la carte de la DS, le dessin de la DS (dans
# dessin_ipad.c), la coque de l'iPad.
SRC := synthe.c rendu.itcm.arm.c accords.c projet.c sequenceur.c rtpmidi.c batterie.arm.c ensemble.c envoi.c \
       fichier_son.c ui.c samples.c images.c stockage.c console.c son.c reseau_iphone.c maj.c \
       dessin_ipad.c disposition.c main.m Coque.m Touches.m Sortie.m
vpath %.c $(COEUR) $(DS) $(IOS) source
vpath %.m source

CADRES := UIKit Foundation CoreFoundation CoreGraphics QuartzCore AudioToolbox AVFoundation
# L'identifiant de l'app iPhone : un seul profil signe les deux (elles ne vont pas sur le même appareil).
# Dans le simulateur, un autre : l'app iPhone peut y être, et celle-ci la remplacerait.
IDENTIFIANT ?= com.takotakt.ds
IDENTIFIANT_SIMULATEUR ?= com.takotakt.ds.ipad
VERSION := $(shell git rev-list --count HEAD 2>/dev/null || echo 0)

CIBLE ?= ipad
ifeq ($(CIBLE),simulateur)
ARCHI := -target arm64-apple-ios15.0-simulator
SDK := $(shell xcrun --sdk iphonesimulator --show-sdk-path)
SDK_LIENS := $(SDK)
DOSSIER := $(SORTIE)/simulateur
# Le SDK d'aujourd'hui trouve vieux ce qu'iOS 9 demande.
ALERTES := -Wno-deprecated-declarations
else
# En mode ARM, pas en Thumb (le choix du compilateur pour armv7) : l'éditeur de liens d'aujourd'hui ne
# marque plus l'entrée du programme comme du Thumb, et iOS 9 l'exécuterait en ARM (« Illegal
# instruction » dès le lancement). Sans Thumb, rien à marquer ; c'est aussi le mode du calcul du son sur
# la DS (rendu.itcm.arm.c y retrouve son SMULWB).
ARCHI := -target armv7-apple-ios9.0 -marm
SDK := $(shell xcrun --sdk iphoneos --show-sdk-path)
SDK_LIENS := $(SORTIE)/souches
DOSSIER := $(SORTIE)
ALERTES := -Wno-deprecated-declarations -Wunguarded-availability -Werror=unguarded-availability
endif

CC := $(shell xcrun -f clang)
OBJ := $(DOSSIER)/obj
APP := $(DOSSIER)/TakoTaktDS.app
OBJETS := $(addprefix $(OBJ)/,$(addsuffix .o,$(basename $(SRC))))
# Comme l'app iPhone : les samples, et 32 voix au plus (Réglages › Lecture : le processeur).
OPTIONS := $(ARCHI) -isysroot $(SDK) -O2 -Wall -Wextra -Wno-unused-parameter $(ALERTES) \
           -DSAMPLES=1 -DNB_VOIX_MAX=32 -I$(RACINE)/essais/hote -MMD -MP

.PHONY: tout objets app ipa simulateur clean
tout: ipa

# Compiler sans lier.
objets: $(OBJETS)

simulateur:
	$(MAKE) CIBLE=simulateur IDENTIFIANT=$(IDENTIFIANT_SIMULATEUR) app

$(OBJ):
	mkdir -p $@

$(OBJ)/%.o: %.c Makefile | $(OBJ)
	$(CC) $(OPTIONS) -std=gnu11 -c -o $@ $<

$(OBJ)/%.o: %.m Makefile | $(OBJ)
	$(CC) $(OPTIONS) -fobjc-arc -c -o $@ $<

# Les souches : une par bibliothèque de souches.txt, pour l'iPad seulement.
$(SORTIE)/souches/fait: souches.txt souches.py
	rm -rf $(SORTIE)/souches
	python3 souches.py souches.txt $(SORTIE)/souches
	touch $@

ifeq ($(CIBLE),simulateur)
LIENS := -Wl,-dead_strip
PLATEFORME := iPhoneSimulator
else
# iOS 9.3 est le SDK que l'app dit avoir connu.
LIENS := -Wl,-dead_strip -Wl,-platform_version,ios,9.0,9.3
PLATEFORME := iPhoneOS
$(APP)/TakoTaktDS: $(SORTIE)/souches/fait
endif

$(APP)/TakoTaktDS: $(OBJETS)
	mkdir -p $(APP)
	$(CC) $(ARCHI) -isysroot $(SDK_LIENS) -fobjc-arc $(LIENS) -o $@ $(OBJETS) $(addprefix -framework ,$(CADRES))
ifneq ($(CIBLE),simulateur)
	@if xcrun nm -m $@ | grep -q '\[Thumb\]'; then echo "Du code Thumb dans l'app : iOS 9 ne saurait pas l'appeler (voir -marm)."; rm -f $@; exit 1; fi
endif

# L'app : le programme, ses icônes, et ce qu'elle dit d'elle à iOS.
app: $(APP)/TakoTaktDS Info.plist Icone-76.png Icone-76@2x.png
	cp Icone-76.png Icone-76@2x.png $(APP)/
	cp Info.plist $(APP)/Info.plist
	plutil -replace CFBundleIdentifier -string $(IDENTIFIANT) $(APP)/Info.plist
	plutil -replace CFBundleVersion -string $(VERSION) $(APP)/Info.plist
	plutil -replace CFBundleSupportedPlatforms -json '["$(PLATEFORME)"]' $(APP)/Info.plist
ifeq ($(CIBLE),simulateur)
	plutil -replace MinimumOSVersion -string 15.0 $(APP)/Info.plist
	plutil -remove UIRequiredDeviceCapabilities $(APP)/Info.plist
endif
	printf 'APPL????' > $(APP)/PkgInfo
	codesign -f -s - $(APP)

# Sans signature d'équipe : pour un iPad débridé, ou un outil qui signe lui-même (outils/ipad.sh le fait
# avec un profil).
ipa: app
	rm -rf $(SORTIE)/Payload $(SORTIE)/TakoTaktDS.ipa
	mkdir -p $(SORTIE)/Payload
	cp -R $(APP) $(SORTIE)/Payload/
	cd $(SORTIE) && zip -qry TakoTaktDS.ipa Payload
	rm -rf $(SORTIE)/Payload

clean:
	rm -rf $(SORTIE)

-include $(OBJETS:.o=.d)
